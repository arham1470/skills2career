const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const PathwayRelationship = require("../models/PathwayRelationship");
const Course = require("../models/Course");
const {
  evaluateCourseRequirements,
  OUTCOMES,
} = require("../services/eligibilityEngine");
const {
  recommendPathways,
} = require("../services/pathwayRecommendationService");
const {
  createPathwayRelationship,
} = require("../controllers/pathwayRelationshipController");

const makeCourse = (overrides) => ({
  _id: new mongoose.Types.ObjectId(),
  name: "Course",
  awardLevel: "Bachelor",
  status: "published",
  entryRequirements: {},
  toObject() {
    return this;
  },
  ...overrides,
});

test("eligibilityEngine returns ELIGIBLE, NOT_ELIGIBLE and NEEDS_INFORMATION with clear reasons", () => {
  const hnd = makeCourse({
    name: "HND in Computing",
    awardLevel: "HND",
    entryRequirements: { alStream: "Any", alPasses: 2 },
  });

  const eligible = evaluateCourseRequirements(hnd, {
    currentQualification: "A/L",
    alPasses: 3,
  });
  assert.equal(eligible.outcome, OUTCOMES.ELIGIBLE);
  assert.ok(eligible.reasons.includes("2+ A/L passes"));

  const notEligible = evaluateCourseRequirements(hnd, {
    currentQualification: "A/L",
    alPasses: 1,
  });
  assert.equal(notEligible.outcome, OUTCOMES.NOT_ELIGIBLE);

  const needsInfo = evaluateCourseRequirements(hnd, {
    currentQualification: "A/L",
  });
  assert.equal(needsInfo.outcome, OUTCOMES.NEEDS_INFORMATION);
  assert.ok(needsInfo.missingInformation.includes("A/L pass count is required"));
});

test("pathwayRecommendationService prioritizes verified relationships and labels inferred recommendations", () => {
  const hndComputing = makeCourse({
    name: "HND in Computing",
    awardLevel: "HND",
    entryRequirements: { alStream: "Any", alPasses: 2 },
  });
  const bscIT = makeCourse({
    name: "BSc (Hons) in IT",
    awardLevel: "Bachelor",
    entryRequirements: { alStream: "Any", alPasses: 3 },
  });
  const diplomaIT = makeCourse({
    name: "Diploma in IT",
    awardLevel: "Diploma",
    entryRequirements: { olPasses: 5 },
  });

  const relationships = [
    {
      sourceType: "qualification",
      sourceQualification: "A/L",
      sourceField: "Any",
      targetCourse: hndComputing._id,
      relationshipType: "next_step",
      priority: 90,
      notes: "Direct A/L to HND computing pathway",
      isVerified: true,
      isActive: true,
    },
    {
      sourceType: "qualification",
      sourceQualification: "A/L",
      sourceField: "Any",
      targetCourse: diplomaIT._id,
      relationshipType: "alternative",
      priority: 70,
      notes: "Alternative foundation-level diploma",
      isVerified: true,
      isActive: true,
    },
  ];

  const result = recommendPathways({
    courses: [bscIT, hndComputing, diplomaIT],
    student: { currentQualification: "A/L", alStream: "Science", alPasses: 3 },
    pathwayRelationships: relationships,
  });

  // Verified A/L -> HND pathway appears first in recommendedNextSteps; inferred BSc appears after
  assert.equal(result.recommendedNextSteps.length, 2);
  assert.equal(result.recommendedNextSteps[0].name, "HND in Computing");
  assert.equal(result.recommendedNextSteps[0].recommendationSource, "verified_pathway");
  assert.equal(result.recommendedNextSteps[0].recommendationLabel, "Verified pathway");

  assert.equal(result.recommendedNextSteps[1].name, "BSc (Hons) in IT");
  assert.equal(result.recommendedNextSteps[1].recommendationSource, "inferred");
  assert.equal(result.recommendedNextSteps[1].recommendationLabel, "Inferred next step");

  // Alternative pathway is placed in alternativePathways
  assert.equal(result.alternativePathways.length, 1);
  assert.equal(result.alternativePathways[0].name, "Diploma in IT");
  assert.equal(result.alternativePathways[0].recommendationSource, "verified_pathway");
});

test("pathwayRecommendationService never recommends a course when eligibility is not confirmed", () => {
  const bscEng = makeCourse({
    name: "BSc (Hons) Engineering",
    awardLevel: "Bachelor",
    entryRequirements: {
      alStream: "Physical Science",
      alPasses: 3,
      alMandatorySubjects: ["Combined Mathematics"],
    },
  });

  const relationships = [
    {
      sourceType: "qualification",
      sourceQualification: "A/L",
      sourceField: "Any",
      targetCourse: bscEng._id,
      relationshipType: "next_step",
      priority: 100,
      isVerified: true,
      isActive: true,
    },
  ];

  // Commerce student is NOT_ELIGIBLE even though a verified relationship exists
  const result = recommendPathways({
    courses: [bscEng],
    student: { currentQualification: "A/L", alStream: "Commerce", alPasses: 3 },
    pathwayRelationships: relationships,
  });

  assert.equal(result.recommendedNextSteps.length, 0);
  assert.equal(result.allEligibleCourses.length, 0);
});

test("course-to-course and field-specific verified relationships match HND top-up and Master pathways", () => {
  const hndCourseId = new mongoose.Types.ObjectId();
  const topUp = makeCourse({
    name: "BSc (Hons) IT Top-Up",
    awardLevel: "Bachelor",
    entryRequirements: {
      qualificationTypes: ["HND"],
      gpa: 2.5,
      acceptedFields: ["IT / Computing"],
    },
  });

  const rel = {
    sourceType: "course",
    sourceCourse: hndCourseId,
    targetCourse: topUp._id,
    relationshipType: "next_step",
    priority: 95,
    isVerified: true,
    isActive: true,
  };

  const matched = recommendPathways({
    courses: [topUp],
    student: {
      currentQualification: "HND",
      sourceCourseId: hndCourseId,
      gpa: 3.0,
      fieldOfStudy: "IT / Computing",
    },
    pathwayRelationships: [rel],
  });

  assert.equal(matched.recommendedNextSteps.length, 1);
  assert.equal(matched.recommendedNextSteps[0].recommendationSource, "verified_pathway");
});

test("PathwayRelationship schema and controller enforce source requirements and campus ownership", async () => {
  const invalidQual = new PathwayRelationship({
    sourceType: "qualification",
    targetCourse: new mongoose.Types.ObjectId(),
  });
  assert.ok(invalidQual.validateSync().errors.sourceQualification);

  const invalidCourse = new PathwayRelationship({
    sourceType: "course",
    targetCourse: new mongoose.Types.ObjectId(),
  });
  assert.ok(invalidCourse.validateSync().errors.sourceCourse);

  const campusId = new mongoose.Types.ObjectId();
  const otherId = new mongoose.Types.ObjectId();
  const origFindById = Course.findById;
  Course.findById = () => ({
    populate: async () => ({
      _id: new mongoose.Types.ObjectId(),
      institution: { _id: new mongoose.Types.ObjectId(), owner: otherId, managers: [] },
    }),
  });

  try {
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
    await createPathwayRelationship(
      {
        user: { _id: campusId, role: "campus" },
        body: {
          sourceType: "qualification",
          sourceQualification: "A/L",
          targetCourse: new mongoose.Types.ObjectId(),
        },
      },
      res
    );
    assert.equal(res.statusCode, 403);
  } finally {
    Course.findById = origFindById;
  }
});

test("recommendPathways separates Recommended Next Steps, All Eligible, Alternative Pathways and Needs Information without mixing ineligible courses", () => {
  const hnd = makeCourse({
    name: "HND in IT",
    awardLevel: "HND",
    entryRequirements: { qualificationTypes: ["A/L", "Diploma"], alStream: "Any", alPasses: 2 },
  });
  const diploma = makeCourse({
    name: "Diploma in IT",
    awardLevel: "Diploma",
    entryRequirements: { olPasses: 6 },
  });
  const needsInfo = makeCourse({
    name: "BSc Engineering",
    awardLevel: "Bachelor",
    entryRequirements: {
      alStream: "Physical Science",
      alPasses: 3,
      alMandatorySubjects: ["Combined Mathematics"],
    },
  });
  const ineligible = makeCourse({
    name: "HND in Business",
    awardLevel: "HND",
    entryRequirements: {
      qualificationTypes: ["HND"],
      gpa: 2.5,
      acceptedFields: ["Business / Management"],
    },
  });

  const result = recommendPathways({
    courses: [hnd, diploma, needsInfo, ineligible],
    student: { currentQualification: "Diploma", gpa: 3.0, fieldOfStudy: "IT / Computing" },
  });

  assert.deepEqual(
    result.recommendedNextSteps.map((c) => c.name),
    ["HND in IT"]
  );
  assert.deepEqual(
    result.allEligibleCourses.map((c) => c.name),
    ["HND in IT", "Diploma in IT"]
  );
  assert.deepEqual(
    result.alternativePathways.map((c) => c.name),
    ["Diploma in IT"]
  );
  assert.deepEqual(
    result.needsInformationCourses.map((c) => c.name),
    ["BSc Engineering"]
  );
  assert.ok(
    result.allEligibleCourses.every((c) => c.eligibilityStatus === OUTCOMES.ELIGIBLE)
  );
});

test("frontend sortAwardLevels matches backend highest-first award ordering", async () => {
  const { sortAwardLevels } = await import(
    "../../client/src/utils/pathwaySorting.js"
  );

  const sorted = sortAwardLevels([
    "Foundation",
    "Diploma",
    "Other",
    "HND",
    "Bachelor",
    "Master",
    "PhD",
    "Certificate",
    "Postgraduate Diploma",
  ]);

  assert.deepEqual(sorted, [
    "PhD",
    "Master",
    "Postgraduate Diploma",
    "Bachelor",
    "HND",
    "Diploma",
    "Certificate",
    "Foundation",
    "Other",
  ]);
});
