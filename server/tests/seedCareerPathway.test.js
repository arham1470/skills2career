const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const { seedCareerPathwayData } = require("../utils/seedCareerPathway");

function createInMemoryModel(initialDocs = []) {
  const docs = initialDocs.map((d) => ({ ...d }));
  let deleteManyCalls = 0;

  return {
    docs,
    get deleteManyCalls() {
      return deleteManyCalls;
    },
    async deleteMany() {
      deleteManyCalls += 1;
      docs.length = 0;
    },
    async findOne(query) {
      return (
        docs.find((doc) =>
          Object.entries(query).every(
            ([k, v]) => String(doc[k]) === String(v)
          )
        ) || null
      );
    },
    async create(data) {
      const created = { _id: new mongoose.Types.ObjectId(), ...data };
      docs.push(created);
      return created;
    },
    async updateOne(filter, update) {
      const target = docs.find((doc) => String(doc._id) === String(filter._id));
      if (target && update.$set) {
        Object.assign(target, update.$set);
      }
      return { modifiedCount: target ? 1 : 0 };
    },
  };
}

test("seedCareerPathwayData preserves existing admin-created institutions and courses by default", async () => {
  const adminInstId = new mongoose.Types.ObjectId();
  const Institution = createInMemoryModel([
    { _id: adminInstId, name: "Admin Custom Institute", location: "Kandy" },
  ]);
  const Course = createInMemoryModel([
    {
      _id: new mongoose.Types.ObjectId(),
      name: "Admin Custom Degree",
      institution: adminInstId,
      awardLevel: "Bachelor",
    },
  ]);

  const summary = await seedCareerPathwayData({
    Institution,
    Course,
    institutionsData: [{ name: "BCAS Campus", location: "Colombo" }],
    buildCourses: (insts) => [
      {
        name: "HND in Computing",
        institution: insts[0]._id,
        awardLevel: "HND",
      },
    ],
    reset: false,
    logger: { log() {}, warn() {} },
  });

  assert.equal(Institution.deleteManyCalls, 0);
  assert.equal(Course.deleteManyCalls, 0);
  assert.equal(summary.createdInstitutions, 1);
  assert.equal(summary.createdCourses, 1);
  assert.equal(Institution.docs.length, 2);
  assert.equal(Course.docs.length, 2);
  assert.ok(Institution.docs.some((i) => i.name === "Admin Custom Institute"));
  assert.ok(Course.docs.some((c) => c.name === "Admin Custom Degree"));

  // Re-running is idempotent and updates existing seeded records without duplicating
  const rerun = await seedCareerPathwayData({
    Institution,
    Course,
    institutionsData: [{ name: "BCAS Campus", location: "Colombo 03" }],
    buildCourses: (insts) => [
      {
        name: "HND in Computing",
        institution: insts[0]._id,
        awardLevel: "HND",
      },
    ],
    reset: false,
    logger: { log() {}, warn() {} },
  });

  assert.equal(rerun.createdInstitutions, 0);
  assert.equal(rerun.updatedInstitutions, 1);
  assert.equal(rerun.createdCourses, 0);
  assert.equal(rerun.updatedCourses, 1);
  assert.equal(Institution.docs.length, 2);
  assert.equal(Course.docs.length, 2);
});

test("seedCareerPathwayData only clears collections when reset is explicitly true", async () => {
  const adminInstId = new mongoose.Types.ObjectId();
  const Institution = createInMemoryModel([
    { _id: adminInstId, name: "Admin Custom Institute", location: "Kandy" },
  ]);
  const Course = createInMemoryModel([
    {
      _id: new mongoose.Types.ObjectId(),
      name: "Admin Custom Degree",
      institution: adminInstId,
      awardLevel: "Bachelor",
    },
  ]);

  let warned = false;
  await seedCareerPathwayData({
    Institution,
    Course,
    institutionsData: [{ name: "BCAS Campus", location: "Colombo" }],
    buildCourses: (insts) => [
      {
        name: "HND in Computing",
        institution: insts[0]._id,
        awardLevel: "HND",
      },
    ],
    reset: true,
    logger: {
      log() {},
      warn() {
        warned = true;
      },
    },
  });

  assert.equal(warned, true);
  assert.equal(Institution.deleteManyCalls, 1);
  assert.equal(Course.deleteManyCalls, 1);
  assert.equal(Institution.docs.length, 1);
  assert.equal(Course.docs.length, 1);
});
