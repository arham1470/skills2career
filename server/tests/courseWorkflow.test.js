const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const User = require("../models/User");
const Institution = require("../models/Institution");
const Course = require("../models/Course");
const { requireRole } = require("../middleware/auth");
const {
  getCourses,
  getPublicCourse,
  createCourse,
  updateCourse,
  submitCourse,
  reviewCourse,
  deleteCourse,
} = require("../controllers/courseController");
const { matchCourses } = require("../controllers/careerPathwayController");

function makeRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

function stubFindChain(result) {
  const chain = {
    populate() {
      return chain;
    },
    sort() {
      return chain;
    },
    select() {
      return chain;
    },
    then(resolve, reject) {
      return Promise.resolve(result).then(resolve, reject);
    },
  };
  return chain;
}

test("User, Institution and Course schemas support campus role, ownership and workflow statuses", () => {
  const campusUser = new User({
    email: "campus@inst.lk",
    password: "password123",
    role: "campus",
  });
  assert.equal(campusUser.validateSync(), undefined);

  const inst = new Institution({
    name: "Campus Inst",
    location: "Colombo",
    owner: campusUser._id,
  });
  assert.equal(inst.validateSync(), undefined);
  assert.equal(String(inst.owner), String(campusUser._id));

  for (const status of ["draft", "submitted", "published", "rejected", "archived"]) {
    const course = new Course({
      name: `Course ${status}`,
      institution: inst._id,
      awardLevel: "Diploma",
      status,
    });
    assert.equal(course.validateSync(), undefined);
  }
});

test("requireRole enforces campus vs admin authorization", () => {
  const adminOnly = requireRole("admin");
  const campusOrAdmin = requireRole("admin", "campus");

  const campusRes = makeRes();
  let nextCalled = false;
  adminOnly({ user: { role: "campus" } }, campusRes, () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, false);
  assert.equal(campusRes.statusCode, 403);

  const allowedRes = makeRes();
  campusOrAdmin({ user: { role: "campus" } }, allowedRes, () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, true);
});

test("campus user can create draft/submitted courses for owned institution but cannot self-publish", async () => {
  const campusId = new mongoose.Types.ObjectId();
  const otherId = new mongoose.Types.ObjectId();
  const ownedInstId = new mongoose.Types.ObjectId();
  const otherInstId = new mongoose.Types.ObjectId();

  const origInstFindById = Institution.findById;
  const origCourseCreate = Course.create;
  const origCourseFindById = Course.findById;

  Institution.findById = async (id) => {
    if (String(id) === String(ownedInstId)) {
      return { _id: ownedInstId, owner: campusId, managers: [] };
    }
    if (String(id) === String(otherInstId)) {
      return { _id: otherInstId, owner: otherId, managers: [] };
    }
    return null;
  };
  Course.create = async (doc) => ({ _id: new mongoose.Types.ObjectId(), ...doc });
  Course.findById = (id) =>
    stubFindChain({ _id: id, name: "Campus Diploma", status: "draft" });

  try {
    // Campus cannot publish directly
    const publishAttempt = makeRes();
    await createCourse(
      {
        user: { _id: campusId, role: "campus" },
        body: {
          name: "Campus Diploma",
          institution: ownedInstId,
          awardLevel: "Diploma",
          status: "published",
        },
      },
      publishAttempt
    );
    assert.equal(publishAttempt.statusCode, 403);

    // Campus cannot create course for unowned institution
    const unownedAttempt = makeRes();
    await createCourse(
      {
        user: { _id: campusId, role: "campus" },
        body: {
          name: "Other Diploma",
          institution: otherInstId,
          awardLevel: "Diploma",
        },
      },
      unownedAttempt
    );
    assert.equal(unownedAttempt.statusCode, 403);

    // Campus creates draft course for owned institution
    const draftRes = makeRes();
    await createCourse(
      {
        user: { _id: campusId, role: "campus" },
        body: {
          name: "Campus Diploma",
          institution: ownedInstId,
          awardLevel: "Diploma",
        },
      },
      draftRes
    );
    assert.equal(draftRes.statusCode, 201);
    assert.equal(draftRes.body.success, true);
  } finally {
    Institution.findById = origInstFindById;
    Course.create = origCourseCreate;
    Course.findById = origCourseFindById;
  }
});

test("campus submits course and admin reviews (approve, reject, archive)", async () => {
  const campusId = new mongoose.Types.ObjectId();
  const adminId = new mongoose.Types.ObjectId();
  const inst = { _id: new mongoose.Types.ObjectId(), owner: campusId, managers: [] };

  const courseDoc = {
    _id: new mongoose.Types.ObjectId(),
    name: "HND in Computing",
    institution: inst,
    status: "draft",
    isActive: true,
    rejectionReason: "",
    reviewNotes: "",
    async save() {
      return this;
    },
  };

  const origCourseFindById = Course.findById;
  Course.findById = () => stubFindChain(courseDoc);

  try {
    // Campus submits draft
    const submitRes = makeRes();
    await submitCourse(
      { params: { id: courseDoc._id }, user: { _id: campusId, role: "campus" } },
      submitRes
    );
    assert.equal(submitRes.statusCode, 200);
    assert.equal(courseDoc.status, "submitted");

    // Admin reject without reason fails with 400
    const badReject = makeRes();
    await reviewCourse(
      {
        params: { id: courseDoc._id },
        user: { _id: adminId, role: "admin" },
        body: { action: "reject" },
      },
      badReject
    );
    assert.equal(badReject.statusCode, 400);

    // Admin rejects with reason
    const rejectRes = makeRes();
    await reviewCourse(
      {
        params: { id: courseDoc._id },
        user: { _id: adminId, role: "admin" },
        body: { action: "reject", reason: "Missing O/L requirements" },
      },
      rejectRes
    );
    assert.equal(rejectRes.statusCode, 200);
    assert.equal(courseDoc.status, "rejected");
    assert.equal(courseDoc.rejectionReason, "Missing O/L requirements");

    // Admin approves
    const approveRes = makeRes();
    await reviewCourse(
      {
        params: { id: courseDoc._id },
        user: { _id: adminId, role: "admin" },
        body: { action: "approve", notes: "Verified" },
      },
      approveRes
    );
    assert.equal(approveRes.statusCode, 200);
    assert.equal(courseDoc.status, "published");
    assert.equal(courseDoc.isActive, true);
    assert.equal(courseDoc.rejectionReason, "");

    // Admin archives
    const archiveRes = makeRes();
    await reviewCourse(
      {
        params: { id: courseDoc._id },
        user: { _id: adminId, role: "admin" },
        body: { action: "archive" },
      },
      archiveRes
    );
    assert.equal(archiveRes.statusCode, 200);
    assert.equal(courseDoc.status, "archived");
    assert.equal(courseDoc.isActive, false);
  } finally {
    Course.findById = origCourseFindById;
  }
});

test("public course queries and pathway matching exclude non-published courses", async () => {
  const origFind = Course.find;
  const origFindOne = Course.findOne;
  let capturedPublicQuery = null;
  let capturedMatchQuery = null;

  Course.find = (query) => {
    capturedPublicQuery = query;
    return stubFindChain([]);
  };
  Course.findOne = () => stubFindChain(null);

  try {
    const pubRes = makeRes();
    await getCourses({ query: {} }, pubRes);
    assert.equal(pubRes.statusCode, 200);
    assert.equal(capturedPublicQuery.isActive, true);
    assert.deepEqual(capturedPublicQuery.status, { $in: ["published", null] });

    const pubOneRes = makeRes();
    await getPublicCourse({ params: { id: new mongoose.Types.ObjectId() } }, pubOneRes);
    assert.equal(pubOneRes.statusCode, 404);

    // Pathway matching filters query and skips non-published docs
    const draftCourse = {
      _id: new mongoose.Types.ObjectId(),
      name: "Draft Open Course",
      awardLevel: "Certificate",
      status: "draft",
      entryRequirements: { openEntry: true },
      toObject() {
        return this;
      },
    };
    const publishedCourse = {
      _id: new mongoose.Types.ObjectId(),
      name: "Published Open Course",
      awardLevel: "Certificate",
      status: "published",
      entryRequirements: { openEntry: true },
      toObject() {
        return this;
      },
    };
    Course.find = (query) => {
      if (!query.awardLevel) capturedMatchQuery = query;
      return stubFindChain([draftCourse, publishedCourse]);
    };

    const matchRes = makeRes();
    await matchCourses({ body: { currentQualification: "O/L", olPasses: 6 } }, matchRes);
    assert.equal(matchRes.statusCode, 200);
    assert.equal(capturedMatchQuery.isActive, true);
    assert.deepEqual(capturedMatchQuery.status, { $in: ["published", null] });
    assert.deepEqual(
      matchRes.body.courses.map((c) => c.name),
      ["Published Open Course"]
    );
  } finally {
    Course.find = origFind;
    Course.findOne = origFindOne;
  }
});

test("deleteCourse and updateCourse enforce campus ownership", async () => {
  const campusId = new mongoose.Types.ObjectId();
  const otherId = new mongoose.Types.ObjectId();
  const courseDoc = {
    _id: new mongoose.Types.ObjectId(),
    institution: { _id: new mongoose.Types.ObjectId(), owner: otherId, managers: [] },
    status: "draft",
  };

  const origFindById = Course.findById;
  Course.findById = () => stubFindChain(courseDoc);

  try {
    const updateRes = makeRes();
    await updateCourse(
      {
        params: { id: courseDoc._id },
        user: { _id: campusId, role: "campus" },
        body: { name: "Hijack" },
      },
      updateRes
    );
    assert.equal(updateRes.statusCode, 403);

    const deleteRes = makeRes();
    await deleteCourse(
      { params: { id: courseDoc._id }, user: { _id: campusId, role: "campus" } },
      deleteRes
    );
    assert.equal(deleteRes.statusCode, 403);
  } finally {
    Course.findById = origFindById;
  }
});
