const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const Course = require("../models/Course");
const {
  inferAwardLevelFromName,
  normalizeLegacyCourse,
} = require("../utils/courseSchemaMigration");
const { buildCareerPathwayCourses: buildSeedCourses } = require("../scripts/seed");
const { buildCareerPathwayCourses: buildSeedNewCourses } = require("../scripts/seednew");

const makeInstitutions = (count) =>
  Array.from({ length: count }, () => ({ _id: new mongoose.Types.ObjectId() }));

test("Course schema separates awardLevel from entryRequirements", () => {
  assert.ok(Course.schema.path("awardLevel"), "awardLevel path exists");
  assert.equal(Course.schema.path("awardLevel").isRequired, true);
  assert.deepEqual(Course.schema.path("awardLevel").enumValues, Course.AWARD_LEVELS);

  assert.equal(Course.schema.path("educationLevel"), undefined);
  assert.equal(Course.schema.path("requirements"), undefined);
  assert.equal(Course.schema.path("acceptedFields"), undefined);
  assert.equal(Course.schema.path("acceptedQualificationTypes"), undefined);
  assert.equal(Course.schema.path("acceptedQualificationNames"), undefined);

  assert.ok(Course.schema.path("entryRequirements"));
  assert.ok(Course.schema.path("entryRequirements.qualificationTypes"));
  assert.ok(Course.schema.path("entryRequirements.qualificationNames"));
  assert.ok(Course.schema.path("entryRequirements.olPasses"));
  assert.ok(Course.schema.path("entryRequirements.olMandatorySubjects"));
  assert.ok(Course.schema.path("entryRequirements.alStream"));
  assert.ok(Course.schema.path("entryRequirements.alPasses"));
  assert.ok(Course.schema.path("entryRequirements.alMandatorySubjects"));
  assert.ok(Course.schema.path("entryRequirements.alSubjectCombinations"));
  assert.ok(Course.schema.path("entryRequirements.gpa"));
  assert.ok(Course.schema.path("entryRequirements.acceptedFields"));
  assert.ok(Course.schema.path("entryRequirements.requiredField"));
  assert.ok(Course.schema.path("entryRequirements.otherRequirements"));
});

test("Course validation accepts a valid separated course", () => {
  const course = new Course({
    name: "HND in Computing",
    institution: new mongoose.Types.ObjectId(),
    awardLevel: "HND",
    entryRequirements: {
      qualificationTypes: ["A/L"],
      alStream: "Any",
      alPasses: 2,
      otherRequirements: "Pass in Mathematics at O/L",
    },
  });

  assert.equal(course.validateSync(), undefined);
  assert.equal(course.awardLevel, "HND");
  assert.deepEqual(course.entryRequirements.qualificationTypes, ["A/L"]);
});

test("Course validation rejects missing or invalid awardLevel", () => {
  const missing = new Course({
    name: "Course without award",
    institution: new mongoose.Types.ObjectId(),
  });
  const missingError = missing.validateSync();
  assert.ok(missingError.errors.awardLevel);

  // Entry-level values are no longer valid awards
  for (const badAward of ["O/L", "A/L", "Degree"]) {
    const invalid = new Course({
      name: "Invalid award course",
      institution: new mongoose.Types.ObjectId(),
      awardLevel: badAward,
    });
    const error = invalid.validateSync();
    assert.ok(error.errors.awardLevel, `${badAward} should be rejected as awardLevel`);
  }
});

test("Course validation rejects invalid entry requirement values", () => {
  const base = {
    name: "Invalid requirements",
    institution: new mongoose.Types.ObjectId(),
    awardLevel: "Bachelor",
  };

  const badOl = new Course({
    ...base,
    entryRequirements: { olPasses: 10 },
  });
  assert.ok(badOl.validateSync().errors["entryRequirements.olPasses"]);

  const badGpa = new Course({
    ...base,
    entryRequirements: { gpa: 5 },
  });
  assert.ok(badGpa.validateSync().errors["entryRequirements.gpa"]);

  const badStream = new Course({
    ...base,
    entryRequirements: { alStream: "Mathematics" },
  });
  assert.ok(badStream.validateSync().errors["entryRequirements.alStream"]);

  const badType = new Course({
    ...base,
    entryRequirements: { qualificationTypes: ["UnknownQualification"] },
  });
  const badTypeError = badType.validateSync();
  assert.ok(
    Object.keys(badTypeError.errors).some((key) =>
      key.startsWith("entryRequirements.qualificationTypes")
    )
  );
});

test("normalizeLegacyCourse maps a legacy HND course to awardLevel HND and A/L entry", () => {
  const result = normalizeLegacyCourse({
    name: "HND in Computing",
    institution: new mongoose.Types.ObjectId(),
    educationLevel: "A/L",
    requirements: {
      alStream: "Any",
      alPasses: 2,
      otherRequirements: "Pass in Mathematics at O/L",
    },
  });

  assert.equal(result.awardLevel, "HND");
  assert.deepEqual(result.entryRequirements.qualificationTypes, []);
  assert.equal(result.entryRequirements.alStream, "Any");
  assert.equal(result.entryRequirements.alPasses, 2);
  assert.equal(result.entryRequirements.otherRequirements, "Pass in Mathematics at O/L");
});

test("normalizeLegacyCourse maps an O/L-entry diploma without inventing data", () => {
  const result = normalizeLegacyCourse({
    name: "Diploma in Business Management",
    institution: new mongoose.Types.ObjectId(),
    educationLevel: "O/L",
    requirements: {
      olPasses: 6,
      olMandatorySubjects: ["Mathematics", "English"],
    },
  });

  assert.equal(result.awardLevel, "Diploma");
  assert.deepEqual(result.entryRequirements.qualificationTypes, []);
  assert.equal(result.entryRequirements.olPasses, 6);
  assert.deepEqual(result.entryRequirements.olMandatorySubjects, [
    "Mathematics",
    "English",
  ]);
  assert.equal(result.entryRequirements.alStream, null);
  assert.equal(result.entryRequirements.alPasses, null);
  assert.equal(result.entryRequirements.gpa, null);
});

test("normalizeLegacyCourse maps a legacy MSc to awardLevel Master", () => {
  const result = normalizeLegacyCourse({
    name: "MSc in Information Technology",
    institution: new mongoose.Types.ObjectId(),
    educationLevel: "Bachelor",
    acceptedFields: ["IT / Computing", "Software Engineering", "Any"],
    acceptedQualificationTypes: ["Bachelor"],
    acceptedQualificationNames: [],
    requirements: {
      gpa: 3.0,
      requiredField: "IT / Computing",
      otherRequirements: "Bachelor's degree in IT/Computing related field",
    },
  });

  assert.equal(result.awardLevel, "Master");
  assert.deepEqual(result.entryRequirements.qualificationTypes, ["Bachelor"]);
  assert.equal(result.entryRequirements.gpa, 3);
  assert.equal(result.entryRequirements.requiredField, "IT / Computing");
  assert.deepEqual(result.entryRequirements.acceptedFields, [
    "IT / Computing",
    "Software Engineering",
    "Any",
  ]);
});

test("normalizeLegacyCourse preserves top-up acceptance rules and does not invent missing qualification types", () => {
  const topUp = normalizeLegacyCourse({
    name: "BSc (Hons) Business Management",
    institution: new mongoose.Types.ObjectId(),
    educationLevel: "Bachelor",
    acceptedFields: ["Business / Management", "Any"],
    acceptedQualificationTypes: ["HND", "Diploma"],
    acceptedQualificationNames: ["Pearson HND", "SLIATE HND"],
    requirements: {
      gpa: 2.5,
      requiredField: "Business / Management",
      otherRequirements: "Completion of HND or equivalent",
    },
  });

  assert.equal(topUp.awardLevel, "Bachelor");
  assert.deepEqual(topUp.entryRequirements.qualificationTypes, ["HND", "Diploma"]);
  assert.deepEqual(topUp.entryRequirements.qualificationNames, [
    "Pearson HND",
    "SLIATE HND",
  ]);
  assert.equal(topUp.entryRequirements.gpa, 2.5);

  const normalEntry = normalizeLegacyCourse({
    name: "BSc (Hons) Computer Science",
    institution: new mongoose.Types.ObjectId(),
    educationLevel: "Bachelor",
    acceptedFields: ["IT / Computing", "Engineering", "Any"],
    acceptedQualificationTypes: [],
    acceptedQualificationNames: [],
    requirements: {
      gpa: 3.0,
      requiredField: "IT / Computing",
      otherRequirements: "A/L with 3 passes or foundation completion",
    },
  });

  assert.equal(normalEntry.awardLevel, "Bachelor");
  assert.deepEqual(normalEntry.entryRequirements.qualificationTypes, []);
  assert.equal(normalEntry.entryRequirements.alPasses, null);
  assert.equal(normalEntry.entryRequirements.olPasses, null);
  assert.equal(
    normalEntry.entryRequirements.otherRequirements,
    "A/L with 3 passes or foundation completion"
  );
});

test("normalizeLegacyCourse refuses to invent an award level for an unrecognised course", () => {
  assert.equal(inferAwardLevelFromName("Advanced Certificate in Design"), null);
  assert.throws(
    () =>
      normalizeLegacyCourse({
        name: "Advanced Certificate in Design",
        institution: new mongoose.Types.ObjectId(),
        educationLevel: "A/L",
      }),
    /Unable to determine award level/
  );
});

for (const [label, builder, institutionCount, expectedCount] of [
  ["seed.js", buildSeedCourses, 16, 106],
  ["seednew.js", buildSeedNewCourses, 12, 60],
]) {
  test(`${label} course data uses separated awardLevel and entryRequirements`, () => {
    const courses = builder(makeInstitutions(institutionCount));
    assert.equal(courses.length, expectedCount);

    for (const course of courses) {
      assert.equal("educationLevel" in course, false, `${course.name} still has educationLevel`);
      assert.equal("requirements" in course, false, `${course.name} still has requirements`);
      assert.equal("acceptedFields" in course, false, `${course.name} still has acceptedFields`);
      assert.equal(
        "acceptedQualificationTypes" in course,
        false,
        `${course.name} still has acceptedQualificationTypes`
      );
      assert.equal(
        "acceptedQualificationNames" in course,
        false,
        `${course.name} still has acceptedQualificationNames`
      );
      assert.ok(Course.AWARD_LEVELS.includes(course.awardLevel), `${course.name} awardLevel`);
      assert.ok(course.entryRequirements, `${course.name} entryRequirements`);

      const error = new Course(course).validateSync();
      assert.equal(error, undefined, `${course.name}: ${error?.message}`);
    }
  });
}

test("seed.js representative courses map to the correct award and entry requirement", () => {
  const courses = buildSeedCourses(makeInstitutions(10));
  const byName = (name) => courses.find((c) => c.name === name);

  const hnd = byName("HND in Computing");
  assert.equal(hnd.awardLevel, "HND");
  assert.deepEqual(hnd.entryRequirements.qualificationTypes, []);
  assert.equal(hnd.entryRequirements.alStream, "Any");
  assert.equal(hnd.entryRequirements.alPasses, 2);

  const diploma = byName("Diploma in Business Management");
  assert.equal(diploma.awardLevel, "Diploma");
  assert.deepEqual(diploma.entryRequirements.qualificationTypes, []);
  assert.equal(diploma.entryRequirements.olPasses, 6);

  const msc = byName("MSc in Information Technology");
  assert.equal(msc.awardLevel, "Master");
  assert.deepEqual(msc.entryRequirements.qualificationTypes, ["Bachelor"]);
  assert.equal(msc.entryRequirements.gpa, 3);

  const foundation = byName("Foundation in IT");
  assert.equal(foundation.awardLevel, "Foundation");

  const foundationCert = byName("Foundation Certificate");
  assert.equal(foundationCert.awardLevel, "Certificate");

  const normalEntryBsc = byName("BSc (Hons) Computer Science");
  assert.equal(normalEntryBsc.awardLevel, "Bachelor");
  assert.deepEqual(normalEntryBsc.entryRequirements.qualificationTypes, []);
  assert.equal(
    normalEntryBsc.entryRequirements.otherRequirements,
    "A/L with 3 passes or foundation completion"
  );
});

test("seednew.js representative courses map to the correct award and entry requirement", () => {
  const courses = buildSeedNewCourses(makeInstitutions(12));
  const byName = (name) => courses.find((c) => c.name === name);

  const hnd = byName("HND in Computing");
  assert.equal(hnd.awardLevel, "HND");
  assert.deepEqual(hnd.entryRequirements.qualificationTypes, []);
  assert.equal(hnd.entryRequirements.alStream, "Any");
  assert.equal(hnd.entryRequirements.alPasses, 2);

  const topUp = byName("BSc (Hons) Business Management");
  assert.equal(topUp.awardLevel, "Bachelor");
  assert.deepEqual(topUp.entryRequirements.qualificationTypes, ["HND", "Diploma"]);
  assert.equal(topUp.entryRequirements.gpa, 2.5);

  const msc = byName("MSc in Information Technology");
  assert.equal(msc.awardLevel, "Master");
  assert.deepEqual(msc.entryRequirements.qualificationTypes, ["Bachelor"]);
});

test("seed demo courses cover every Discover Your Pathway scenario", () => {
  for (const [label, builder, institutionCount] of [
    ["seed.js", buildSeedCourses, 10],
    ["seednew.js", buildSeedNewCourses, 12],
  ]) {
    const courses = builder(makeInstitutions(institutionCount));
    const byName = (name) => courses.find((course) => course.name === name);

    for (const level of Course.AWARD_LEVELS) {
      assert.ok(
        courses.some((course) => course.awardLevel === level),
        `${label} is missing a ${level} course`
      );
    }

    const openEntry = byName("Certificate in English for Careers");
    assert.equal(openEntry.entryRequirements.openEntry, true);

    const engineering = byName("BSc (Hons) Engineering");
    assert.equal(engineering.entryRequirements.alStream, "Physical Science");
    assert.deepEqual(engineering.entryRequirements.alMandatorySubjects, [
      "Combined Mathematics",
    ]);
    assert.equal(engineering.entryRequirements.alSubjectCombinations.length, 2);
    assert.equal(engineering.slqfLevel, 6);
    assert.deepEqual(engineering.mediumOfInstruction, ["English"]);
    assert.ok(engineering.fees);

    const pgDip = byName("Postgraduate Diploma in Data Science");
    assert.equal(pgDip.entryRequirements.minCredits, 90);
    assert.deepEqual(pgDip.entryRequirements.acceptedQualificationLevels, ["SLQF 6"]);

    const analytics = byName("MSc in Business Analytics");
    assert.ok(
      analytics.entryRequirements.acceptedAwardingBodies.includes("University of Colombo")
    );

    const phd = byName("PhD in Computer Science");
    assert.equal(phd.awardLevel, "PhD");
    assert.ok(phd.awardingBody);
    assert.ok(phd.slqfLevel);
  }
});

test("Course schema supports Sri Lankan A/L streams and subject requirements", () => {
  for (const stream of [
    "Biological Science",
    "Physical Science",
    "Engineering Technology",
    "Biosystems Technology",
  ]) {
    assert.ok(Course.AL_STREAMS.includes(stream), `${stream} should be a supported stream`);
  }

  const course = new Course({
    name: "BSc Physical Science",
    institution: new mongoose.Types.ObjectId(),
    awardLevel: "Bachelor",
    entryRequirements: {
      alStream: "Physical Science",
      alPasses: 2,
      alMandatorySubjects: ["Combined Mathematics", "Physics"],
      alSubjectCombinations: [
        ["Combined Mathematics", "Physics"],
        ["Combined Mathematics", "Chemistry"],
      ],
    },
  });

  assert.equal(course.validateSync(), undefined);
  assert.equal(course.entryRequirements.alStream, "Physical Science");
  assert.deepEqual(course.entryRequirements.alMandatorySubjects, [
    "Combined Mathematics",
    "Physics",
  ]);
  assert.equal(course.entryRequirements.alSubjectCombinations.length, 2);
});

test("normalizeLegacyCourse carries A/L subject requirements when present", () => {
  const result = normalizeLegacyCourse({
    name: "BSc Engineering",
    institution: new mongoose.Types.ObjectId(),
    educationLevel: "A/L",
    requirements: {
      alStream: "Physical Science",
      alPasses: 3,
      alMandatorySubjects: ["Combined Mathematics", "Physics"],
      alSubjectCombinations: [["Combined Mathematics", "Physics"]],
    },
  });

  assert.equal(result.awardLevel, "Bachelor");
  assert.equal(result.entryRequirements.alStream, "Physical Science");
  assert.equal(result.entryRequirements.alPasses, 3);
  assert.deepEqual(result.entryRequirements.alMandatorySubjects, [
    "Combined Mathematics",
    "Physics",
  ]);
  assert.deepEqual(result.entryRequirements.alSubjectCombinations, [
    ["Combined Mathematics", "Physics"],
  ]);
});

test("Course schema supports explicit open entry flag", () => {
  assert.ok(Course.schema.path("entryRequirements.openEntry"));

  const defaultCourse = new Course({
    name: "Default Course",
    institution: new mongoose.Types.ObjectId(),
    awardLevel: "Certificate",
  });
  assert.equal(defaultCourse.validateSync(), undefined);
  assert.equal(defaultCourse.entryRequirements.openEntry, false);

  const openCourse = new Course({
    name: "Open Course",
    institution: new mongoose.Types.ObjectId(),
    awardLevel: "Certificate",
    entryRequirements: { openEntry: true },
  });
  assert.equal(openCourse.validateSync(), undefined);
  assert.equal(openCourse.entryRequirements.openEntry, true);
});

test("normalizeLegacyCourse preserves explicit open entry and defaults it to false", () => {
  const open = normalizeLegacyCourse({
    name: "Certificate in Open Studies",
    institution: new mongoose.Types.ObjectId(),
    entryRequirements: { openEntry: true },
  });
  assert.equal(open.awardLevel, "Certificate");
  assert.equal(open.entryRequirements.openEntry, true);

  const legacy = normalizeLegacyCourse({
    name: "HND in Computing",
    institution: new mongoose.Types.ObjectId(),
    educationLevel: "A/L",
    requirements: { alStream: "Any", alPasses: 2 },
  });
  assert.equal(legacy.entryRequirements.openEntry, false);
});

test("Course schema supports awarding body, credits and qualification level requirements", () => {
  assert.ok(Course.schema.path("entryRequirements.acceptedAwardingBodies"));
  assert.ok(Course.schema.path("entryRequirements.minCredits"));
  assert.ok(Course.schema.path("entryRequirements.acceptedQualificationLevels"));

  const course = new Course({
    name: "BSc IT Top-Up",
    institution: new mongoose.Types.ObjectId(),
    awardLevel: "Bachelor",
    entryRequirements: {
      qualificationTypes: ["HND"],
      qualificationNames: ["Pearson HND"],
      acceptedAwardingBodies: ["Pearson"],
      minCredits: 120,
      acceptedQualificationLevels: ["SLQF 5"],
    },
  });
  assert.equal(course.validateSync(), undefined);
  assert.deepEqual(course.entryRequirements.acceptedAwardingBodies, ["Pearson"]);
  assert.equal(course.entryRequirements.minCredits, 120);
  assert.deepEqual(course.entryRequirements.acceptedQualificationLevels, ["SLQF 5"]);

  const negativeCredits = new Course({
    name: "Invalid Credits",
    institution: new mongoose.Types.ObjectId(),
    awardLevel: "Bachelor",
    entryRequirements: { minCredits: -10 },
  });
  assert.ok(negativeCredits.validateSync().errors["entryRequirements.minCredits"]);
});

test("normalizeLegacyCourse carries awarding body, credits and qualification level data", () => {
  const result = normalizeLegacyCourse({
    name: "BSc IT Top-Up",
    institution: new mongoose.Types.ObjectId(),
    educationLevel: "Bachelor",
    acceptedQualificationTypes: ["HND"],
    acceptedQualificationNames: ["Pearson HND"],
    acceptedAwardingBodies: ["Pearson"],
    requirements: {
      gpa: 2.5,
      minCredits: 120,
      acceptedQualificationLevels: ["SLQF 5"],
    },
  });

  assert.equal(result.awardLevel, "Bachelor");
  assert.deepEqual(result.entryRequirements.acceptedAwardingBodies, ["Pearson"]);
  assert.equal(result.entryRequirements.minCredits, 120);
  assert.deepEqual(result.entryRequirements.acceptedQualificationLevels, ["SLQF 5"]);

  const defaults = normalizeLegacyCourse({
    name: "HND in Computing",
    institution: new mongoose.Types.ObjectId(),
    educationLevel: "A/L",
    requirements: { alStream: "Any", alPasses: 2 },
  });
  assert.deepEqual(defaults.entryRequirements.acceptedAwardingBodies, []);
  assert.equal(defaults.entryRequirements.minCredits, null);
  assert.deepEqual(defaults.entryRequirements.acceptedQualificationLevels, []);
});

test("Course schema supports Sri Lankan education metadata with unverified defaults", () => {
  for (const path of [
    "ugcRecognized",
    "tvecRegistered",
    "recognitionSource",
    "slqfLevel",
    "nvqLevel",
    "awardingBody",
    "credits",
    "mediumOfInstruction",
    "studyMode",
    "fees",
  ]) {
    assert.ok(Course.schema.path(path), `${path} should exist`);
  }

  const course = new Course({
    name: "Metadata Course",
    institution: new mongoose.Types.ObjectId(),
    awardLevel: "Bachelor",
  });
  assert.equal(course.validateSync(), undefined);
  assert.equal(course.ugcRecognized, null);
  assert.equal(course.tvecRegistered, null);
  assert.equal(course.recognitionSource, "");
  assert.equal(course.slqfLevel, null);
  assert.equal(course.nvqLevel, null);
  assert.equal(course.awardingBody, "");
  assert.equal(course.credits, null);
  assert.deepEqual(course.mediumOfInstruction, []);
  assert.equal(course.studyMode, null);
  assert.equal(course.fees, "");

  const verified = new Course({
    name: "Verified Course",
    institution: new mongoose.Types.ObjectId(),
    awardLevel: "Bachelor",
    ugcRecognized: true,
    tvecRegistered: false,
    recognitionSource: "https://example.edu/approved",
    slqfLevel: 6,
    nvqLevel: 5,
    awardingBody: "Example University",
    credits: 120,
    mediumOfInstruction: ["English", "Sinhala"],
    studyMode: "Hybrid",
    fees: "LKR 250,000 per year",
  });
  assert.equal(verified.validateSync(), undefined);
  assert.equal(verified.ugcRecognized, true);
  assert.equal(verified.credits, 120);

  const invalid = new Course({
    name: "Invalid Metadata",
    institution: new mongoose.Types.ObjectId(),
    awardLevel: "Bachelor",
    slqfLevel: 13,
    nvqLevel: 8,
    credits: -1,
    mediumOfInstruction: ["French"],
    studyMode: "Weekend",
  });
  const invalidError = invalid.validateSync();
  assert.ok(invalidError.errors.slqfLevel);
  assert.ok(invalidError.errors.nvqLevel);
  assert.ok(invalidError.errors.credits);
  assert.ok(
    Object.keys(invalidError.errors).some((key) =>
      key.startsWith("mediumOfInstruction")
    )
  );
  assert.ok(invalidError.errors.studyMode);
});

test("Institution schema supports unverified recognition metadata", () => {
  const Institution = require("../models/Institution");

  assert.ok(Institution.schema.path("ugcRecognized"));
  assert.ok(Institution.schema.path("tvecRegistered"));
  assert.ok(Institution.schema.path("recognitionSource"));

  const institution = new Institution({
    name: "Example Institute",
    location: "Colombo, Sri Lanka",
  });
  assert.equal(institution.validateSync(), undefined);
  assert.equal(institution.ugcRecognized, null);
  assert.equal(institution.tvecRegistered, null);
  assert.equal(institution.recognitionSource, "");
});

test("seed data does not claim unsupported official recognition", () => {
  const seedCourses = buildSeedCourses(makeInstitutions(10));
  const seedNewCourses = buildSeedNewCourses(makeInstitutions(12));

  for (const course of [...seedCourses, ...seedNewCourses]) {
    assert.doesNotMatch(course.description || "", /UGC-approved|accredited/i);
    assert.notEqual(course.ugcRecognized, true);
    assert.notEqual(course.tvecRegistered, true);
  }
});
