const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const Course = require("../models/Course");
const Institution = require("../models/Institution");
const PathwayRelationship = require("../models/PathwayRelationship");
const { buildCareerPathwayCourses } = require("../scripts/seed");
const { matchCourses } = require("../controllers/careerPathwayController");
const { OUTCOMES } = require("../services/eligibilityEngine");
const {
  createCourse,
  submitCourse,
  reviewCourse,
} = require("../controllers/courseController");
const { requireRole } = require("../middleware/auth");

function makeSeededCourseDocs() {
  const institutions = Array.from({ length: 10 }, (_, idx) => ({
    _id: new mongoose.Types.ObjectId(),
    name: `Seed Institute ${idx + 1}`,
    location: "Colombo",
  }));
  return buildCareerPathwayCourses(institutions).map((course, idx) => ({
    _id: new mongoose.Types.ObjectId(),
    status: "published",
    isActive: true,
    ...course,
    institution: institutions[idx % institutions.length],
    toObject() {
      return this;
    },
  }));
}

function stubSeedCourses(courses, relationships = []) {
  const origCourseFind = Course.find;
  const origRelFind = PathwayRelationship.find;

  Course.find = () => {
    const chain = {
      populate() {
        return chain;
      },
      sort() {
        return chain;
      },
      then(resolve, reject) {
        return Promise.resolve(courses).then(resolve, reject);
      },
    };
    return chain;
  };

  PathwayRelationship.find = () => ({
    populate() {
      return Promise.resolve(relationships);
    },
  });

  return () => {
    Course.find = origCourseFind;
    PathwayRelationship.find = origRelFind;
  };
}

async function runMatch(body) {
  const res = {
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
  await matchCourses({ body }, res);
  return res;
}

test("Integration: O/L student against seeded dataset receives O/L courses and never GPA prompts", async () => {
  const seededCourses = makeSeededCourseDocs();
  const restore = stubSeedCourses(seededCourses);
  try {
    const res = await runMatch({
      currentQualification: "O/L",
      olPasses: 6,
      olMandatorySubjects: ["Mathematics", "English"],
    });
    assert.equal(res.statusCode, 200);
    assert.ok(res.body.courses.some((c) => c.name === "Certificate in English for Careers"));
    assert.ok(res.body.courses.some((c) => c.name === "Diploma in Business Management"));
    assert.ok(!res.body.courses.some((c) => c.name === "BSc (Hons) Engineering"));
    assert.ok(
      !res.body.needsInformation.some((c) =>
        (c.missingInformation || []).includes("GPA is required")
      )
    );
  } finally {
    restore();
  }
});

test("Integration: A/L Commerce student matches Commerce HNDs and rejects Science-only degrees", async () => {
  const seededCourses = makeSeededCourseDocs();
  const structuredBsc = {
    _id: new mongoose.Types.ObjectId(),
    name: "BSc in Business Analytics (Structured)",
    awardLevel: "Bachelor",
    status: "published",
    isActive: true,
    entryRequirements: {
      alStream: "Any",
      alPasses: 3,
    },
    toObject() {
      return this;
    },
  };
  const restore = stubSeedCourses([...seededCourses, structuredBsc]);
  try {
    const res = await runMatch({
      currentQualification: "A/L",
      alStream: "Commerce",
      alPasses: 3,
      alSubjects: ["Accounting", "Economics", "Business Studies"],
    });
    assert.equal(res.statusCode, 200);
    assert.ok(res.body.recommendedNextSteps.some((c) => c.name === "HND in Business"));
    assert.ok(
      res.body.recommendedNextSteps.some(
        (c) => c.name === "BSc in Business Analytics (Structured)"
      )
    );
    assert.ok(!res.body.courses.some((c) => c.name === "BSc (Hons) Engineering"));
    assert.ok(!res.body.courses.some((c) => c.name === "BSc in Nursing"));
  } finally {
    restore();
  }
});

test("Integration: A/L Science student matches Engineering via broad Science stream + subjects without matching Nursing", async () => {
  const seededCourses = makeSeededCourseDocs();
  const structuredEng = {
    _id: new mongoose.Types.ObjectId(),
    name: "BSc (Hons) Engineering (Structured)",
    awardLevel: "Bachelor",
    status: "published",
    isActive: true,
    entryRequirements: {
      alStream: "Physical Science",
      alPasses: 3,
      alMandatorySubjects: ["Combined Mathematics"],
      alSubjectCombinations: [["Combined Mathematics", "Physics"]],
    },
    toObject() {
      return this;
    },
  };
  const restore = stubSeedCourses([...seededCourses, structuredEng]);
  try {
    const physicalRes = await runMatch({
      currentQualification: "A/L",
      alStream: "Science",
      alPasses: 3,
      alSubjects: ["Combined Mathematics", "Physics", "Chemistry"],
    });
    assert.equal(physicalRes.statusCode, 200);
    assert.ok(
      physicalRes.body.courses.some(
        (c) => c.name === "BSc (Hons) Engineering (Structured)"
      )
    );
    // Seeded Engineering with otherRequirements requires manual verification, not NOT_ELIGIBLE
    assert.ok(
      physicalRes.body.needsInformation.some((c) => c.name === "BSc (Hons) Engineering")
    );
    assert.ok(!physicalRes.body.courses.some((c) => c.name === "BSc in Nursing"));
    assert.ok(
      !physicalRes.body.needsInformation.some((c) => c.name === "BSc in Nursing")
    );

    const bioRes = await runMatch({
      currentQualification: "A/L",
      alStream: "Biological Science",
      alPasses: 3,
      alSubjects: ["Biology", "Chemistry", "Physics"],
    });
    assert.equal(bioRes.statusCode, 200);
    assert.ok(
      bioRes.body.needsInformation.some((c) => c.name === "BSc in Nursing")
    );
    assert.ok(
      !bioRes.body.courses.some((c) => c.name === "BSc (Hons) Engineering (Structured)")
    );
  } finally {
    restore();
  }
});

test("Integration: Diploma and HND holders enforce field restrictions and A/L subject prerequisites", async () => {
  const seededCourses = makeSeededCourseDocs();
  const structuredTopUp = {
    _id: new mongoose.Types.ObjectId(),
    name: "BSc (Hons) IT Top-Up (Structured)",
    awardLevel: "Bachelor",
    status: "published",
    isActive: true,
    entryRequirements: {
      qualificationTypes: ["HND", "Diploma"],
      qualificationNames: ["Pearson HND", "SLIATE HND"],
      gpa: 2.5,
      acceptedFields: ["IT / Computing"],
    },
    toObject() {
      return this;
    },
  };
  const restore = stubSeedCourses([...seededCourses, structuredTopUp]);
  try {
    const diplomaRes = await runMatch({
      currentQualification: "Diploma",
      qualificationName: "NIBM Diploma",
      fieldOfStudy: "IT / Computing",
      gpa: 2.8,
      awardingBody: "NIBM",
      credits: 120,
      qualificationLevel: "SLQF 5",
    });
    assert.equal(diplomaRes.statusCode, 200);
    // Does not bypass Engineering or Nursing A/L subject prerequisites
    assert.ok(!diplomaRes.body.courses.some((c) => c.name === "BSc (Hons) Engineering"));
    assert.ok(!diplomaRes.body.courses.some((c) => c.name === "BSc in Nursing"));
    // Does not match Business Management top-up due to field restriction
    assert.ok(!diplomaRes.body.courses.some((c) => c.name === "BSc (Hons) Business Management"));

    const hndRes = await runMatch({
      currentQualification: "HND",
      qualificationName: "Pearson HND",
      fieldOfStudy: "IT / Computing",
      gpa: 2.8,
      awardingBody: "Pearson",
      credits: 240,
      qualificationLevel: "SLQF 5",
    });
    assert.equal(hndRes.statusCode, 200);
    assert.ok(
      hndRes.body.recommendedNextSteps.some(
        (c) => c.name === "BSc (Hons) IT Top-Up (Structured)"
      )
    );
    assert.ok(
      !hndRes.body.courses.some((c) => c.name === "BSc (Hons) Business Management")
    );
  } finally {
    restore();
  }
});

test("Integration: Bachelor and Postgraduate holders receive categorized postgraduate pathways", async () => {
  const seededCourses = makeSeededCourseDocs();
  const structuredMSc = {
    _id: new mongoose.Types.ObjectId(),
    name: "MSc in Information Technology (Structured)",
    awardLevel: "Master",
    status: "published",
    isActive: true,
    entryRequirements: {
      qualificationTypes: ["Bachelor"],
      gpa: 3.0,
      acceptedFields: ["IT / Computing"],
    },
    toObject() {
      return this;
    },
  };
  const customPhD = {
    _id: new mongoose.Types.ObjectId(),
    name: "PhD in Software Engineering",
    awardLevel: "PhD",
    status: "published",
    isActive: true,
    entryRequirements: {
      qualificationTypes: ["Master"],
      minimumQualification: "Master",
      gpa: 3.0,
      acceptedFields: ["IT / Computing"],
    },
    toObject() {
      return this;
    },
  };
  const restore = stubSeedCourses([...seededCourses, structuredMSc, customPhD]);
  try {
    const bachelorRes = await runMatch({
      currentQualification: "Bachelor",
      qualificationName: "General Bachelor's Degree",
      fieldOfStudy: "IT / Computing",
      gpa: 3.0,
      awardingBody: "SLIIT",
      credits: 120,
      qualificationLevel: "SLQF 6",
    });
    assert.equal(bachelorRes.statusCode, 200);
    assert.ok(
      bachelorRes.body.recommendedNextSteps.some(
        (c) => c.name === "MSc in Information Technology (Structured)"
      )
    );
    assert.ok(
      !bachelorRes.body.recommendedNextSteps.some(
        (c) => c.name === "PhD in Software Engineering"
      )
    );
    assert.ok(
      bachelorRes.body.allEligible.every(
        (c) => c.eligibilityStatus === OUTCOMES.ELIGIBLE
      )
    );
    assert.ok(Array.isArray(bachelorRes.body.alternativePathways));

    const masterRes = await runMatch({
      currentQualification: "Master",
      gpa: 3.4,
      fieldOfStudy: "IT / Computing",
    });
    assert.equal(masterRes.statusCode, 200);
    assert.ok(
      masterRes.body.recommendedNextSteps.some(
        (c) => c.name === "PhD in Software Engineering"
      )
    );
  } finally {
    restore();
  }
});

test("Integration: Campus submission -> Admin approval -> Verified PathwayRecommendation end-to-end", async () => {
  const campusId = new mongoose.Types.ObjectId();
  const adminId = new mongoose.Types.ObjectId();
  const inst = { _id: new mongoose.Types.ObjectId(), owner: campusId, managers: [] };

  let storedCourse = null;
  const origInstFindById = Institution.findById;
  const origCourseCreate = Course.create;
  const origCourseFindById = Course.findById;

  Institution.findById = async () => inst;
  Course.create = async (doc) => {
    storedCourse = {
      _id: new mongoose.Types.ObjectId(),
      ...doc,
      institution: inst,
      async save() {
        return this;
      },
      toObject() {
        return this;
      },
    };
    return storedCourse;
  };
  Course.findById = () => ({
    populate() {
      return Promise.resolve(storedCourse);
    },
  });

  try {
    // 1. Role guard blocks campus from admin-only review middleware
    let nextCalled = false;
    const guardRes = {
      statusCode: 200,
      status(c) {
        this.statusCode = c;
        return this;
      },
      json() {
        return this;
      },
    };
    requireRole("admin")({ user: { role: "campus" } }, guardRes, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, false);
    assert.equal(guardRes.statusCode, 403);

    // 2. Campus creates draft course
    const createRes = {
      statusCode: 200,
      body: null,
      status(c) {
        this.statusCode = c;
        return this;
      },
      json(p) {
        this.body = p;
        return this;
      },
    };
    await createCourse(
      {
        user: { _id: campusId, role: "campus" },
        body: {
          name: "HND in AI & Robotics",
          institution: inst._id,
          awardLevel: "HND",
          entryRequirements: {
            minimumQualification: "A/L",
            alStream: "Any",
            alPasses: 2,
          },
        },
      },
      createRes
    );
    assert.equal(createRes.statusCode, 201);
    assert.equal(storedCourse.status, "draft");

    // 3. Draft course does NOT match in pathway matching
    const restoreDraftMatch = stubSeedCourses([storedCourse]);
    const draftMatch = await runMatch({
      currentQualification: "A/L",
      alStream: "Science",
      alPasses: 3,
    });
    restoreDraftMatch();
    assert.equal(draftMatch.body.count, 0);

    // 4. Campus submits, Admin approves
    await submitCourse(
      { params: { id: storedCourse._id }, user: { _id: campusId, role: "campus" } },
      createRes
    );
    assert.equal(storedCourse.status, "submitted");

    await reviewCourse(
      {
        params: { id: storedCourse._id },
        user: { _id: adminId, role: "admin" },
        body: { action: "approve", notes: "Approved for public catalog" },
      },
      createRes
    );
    assert.equal(storedCourse.status, "published");

    // 5. Published course + verified PathwayRelationship now appear as Verified pathway
    const rel = {
      sourceType: "qualification",
      sourceQualification: "A/L",
      sourceField: "Any",
      targetCourse: storedCourse._id,
      relationshipType: "next_step",
      priority: 100,
      isVerified: true,
      isActive: true,
    };
    const restorePublishedMatch = stubSeedCourses([storedCourse], [rel]);
    const pubMatch = await runMatch({
      currentQualification: "A/L",
      alStream: "Science",
      alPasses: 3,
    });
    restorePublishedMatch();

    assert.equal(pubMatch.body.recommendedNextSteps.length, 1);
    assert.equal(pubMatch.body.recommendedNextSteps[0].name, "HND in AI & Robotics");
    assert.equal(
      pubMatch.body.recommendedNextSteps[0].recommendationSource,
      "verified_pathway"
    );
  } finally {
    Institution.findById = origInstFindById;
    Course.create = origCourseCreate;
    Course.findById = origCourseFindById;
  }
});

test("Regression: Mongoose Course document with subdocument entryRequirements evaluates accurately", () => {
  const { evaluateCourseRequirements } = require("../services/eligibilityEngine");
  const doc = new Course({
    name: "Certificate in English for Careers",
    institution: new mongoose.Types.ObjectId(),
    awardLevel: "Certificate",
    entryRequirements: { openEntry: true },
  });

  const openRes = evaluateCourseRequirements(doc, {
    currentQualification: "O/L",
    olPasses: 9,
  });
  assert.equal(openRes.outcome, OUTCOMES.ELIGIBLE);
  assert.ok(openRes.reasons.includes("Open entry"));

  const diplomaDoc = new Course({
    name: "Diploma in Business Management",
    institution: new mongoose.Types.ObjectId(),
    awardLevel: "Diploma",
    entryRequirements: {
      olPasses: 6,
      olMandatorySubjects: ["Mathematics", "English"],
    },
  });

  const olRes = evaluateCourseRequirements(diplomaDoc, {
    currentQualification: "O/L",
    olPasses: 9,
    olMandatorySubjects: ["Mathematics", "English"],
  });
  assert.equal(olRes.outcome, OUTCOMES.ELIGIBLE);
});
