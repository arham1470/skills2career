const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const Course = require("../models/Course");
const {
  matchCourses,
  evaluateCourseRequirements,
  getRequirementsStatus,
  OUTCOMES,
  REQUIREMENTS_STATUS,
} = require("../controllers/careerPathwayController");

const makeCourse = (overrides) => ({
  _id: new mongoose.Types.ObjectId(),
  name: "Course",
  awardLevel: "Bachelor",
  entryRequirements: {},
  institution: { name: "Test Institute" },
  toObject() {
    return this;
  },
  ...overrides,
});

const stubCourseFind = (courses, suggestions = []) => {
  const original = Course.find;
  Course.find = (query) => {
    const isSuggestionQuery = Boolean(query && (query.$or || query.awardLevel));
    const list = isSuggestionQuery ? suggestions : courses;
    const chain = {
      populate() {
        return chain;
      },
      sort() {
        return chain;
      },
      limit() {
        return Promise.resolve(list);
      },
      then(resolve, reject) {
        return Promise.resolve(list).then(resolve, reject);
      },
    };
    return chain;
  };
  return () => {
    Course.find = original;
  };
};

const callMatch = async (body) => {
  const req = { body };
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
  await matchCourses(req, res);
  return res;
};

test("A/L student matches HND using awardLevel and entryRequirements", async () => {
  const hnd = makeCourse({
    name: "HND in Computing",
    awardLevel: "HND",
    entryRequirements: {
      qualificationTypes: [],
      alStream: "Any",
      alPasses: 2,
    },
  });

  const restore = stubCourseFind([hnd]);
  try {
    const res = await callMatch({
      currentQualification: "A/L",
      alStream: "Any",
      alPasses: 2,
    });

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.count, 1);
    assert.equal(res.body.courses[0].name, "HND in Computing");
    assert.ok(res.body.courses[0].matchedBecause.includes("2+ A/L passes"));
  } finally {
    restore();
  }
});

test("A/L student with too few passes does not match HND", async () => {
  const hnd = makeCourse({
    name: "HND in Computing",
    awardLevel: "HND",
    entryRequirements: { alStream: "Any", alPasses: 2 },
  });

  const restore = stubCourseFind([hnd]);
  try {
    const res = await callMatch({
      currentQualification: "A/L",
      alStream: "Any",
      alPasses: 1,
    });

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.count, 0);
  } finally {
    restore();
  }
});

test("O/L student matches O/L-entry diploma only when passes and subjects are satisfied", async () => {
  const diploma = makeCourse({
    name: "Diploma in Business Management",
    awardLevel: "Diploma",
    entryRequirements: {
      olPasses: 6,
      olMandatorySubjects: ["Mathematics", "English"],
    },
  });

  const restore = stubCourseFind([diploma]);
  try {
    const eligible = await callMatch({
      currentQualification: "O/L",
      olPasses: 6,
      olMandatorySubjects: ["Mathematics", "English", "Science"],
    });
    assert.equal(eligible.body.count, 1);
    assert.ok(eligible.body.courses[0].matchedBecause.includes("6+ O/L passes"));

    const tooFewPasses = await callMatch({
      currentQualification: "O/L",
      olPasses: 5,
      olMandatorySubjects: ["Mathematics", "English"],
    });
    assert.equal(tooFewPasses.body.count, 0);

    const missingSubject = await callMatch({
      currentQualification: "O/L",
      olPasses: 6,
      olMandatorySubjects: ["Mathematics"],
    });
    assert.equal(missingSubject.body.count, 0);
  } finally {
    restore();
  }
});

test("top-up course enforces explicit qualification types, names, GPA and field", async () => {
  const topUp = makeCourse({
    name: "BSc (Hons) Business Management",
    awardLevel: "Bachelor",
    entryType: "Top-Up",
    entryRequirements: {
      qualificationTypes: ["HND", "Diploma"],
      qualificationNames: ["Pearson HND", "SLIATE HND"],
      gpa: 2.5,
      acceptedFields: ["Business / Management"],
      requiredField: "Business / Management",
    },
  });

  const restore = stubCourseFind([topUp]);
  try {
    const eligible = await callMatch({
      currentQualification: "HND",
      qualificationName: "Pearson HND",
      gpa: 2.5,
      fieldOfStudy: "Business / Management",
    });
    assert.equal(eligible.body.count, 1);
    assert.ok(eligible.body.courses[0].matchedBecause.includes("Accepts HND"));
    assert.ok(eligible.body.courses[0].matchedBecause.includes("Recognizes Pearson HND"));
    assert.ok(eligible.body.courses[0].matchedBecause.includes("GPA 2.5 meets 2.5 minimum"));

    const wrongType = await callMatch({
      currentQualification: "A/L",
      qualificationName: "Pearson HND",
      gpa: 2.5,
      fieldOfStudy: "Business / Management",
    });
    assert.equal(wrongType.body.count, 0);

    const wrongName = await callMatch({
      currentQualification: "HND",
      qualificationName: "Unknown HND",
      gpa: 2.5,
      fieldOfStudy: "Business / Management",
    });
    assert.equal(wrongName.body.count, 0);

    const lowGpa = await callMatch({
      currentQualification: "HND",
      qualificationName: "Pearson HND",
      gpa: 2.0,
      fieldOfStudy: "Business / Management",
    });
    assert.equal(lowGpa.body.count, 0);

    const wrongField = await callMatch({
      currentQualification: "HND",
      qualificationName: "Pearson HND",
      gpa: 2.5,
      fieldOfStudy: "Engineering",
    });
    assert.equal(wrongField.body.count, 0);
  } finally {
    restore();
  }
});

test("missing currentQualification returns 400", async () => {
  const res = await callMatch({});
  assert.equal(res.statusCode, 400);
  assert.equal(res.body.success, false);
});

test("suggestions are returned from eligible alternative pathways when no next-step match exists", async () => {
  const sameLevelDiploma = makeCourse({
    name: "Diploma in Cloud Computing",
    awardLevel: "Diploma",
    entryRequirements: { openEntry: true },
  });
  const higherHnd = makeCourse({
    name: "HND in IT",
    awardLevel: "HND",
    entryRequirements: { qualificationTypes: ["A/L"], alPasses: 2 },
  });

  const restore = stubCourseFind([sameLevelDiploma, higherHnd]);
  try {
    const res = await callMatch({
      currentQualification: "Diploma",
      gpa: 3.0,
      fieldOfStudy: "IT / Computing",
    });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.nextStep.length, 0);
    assert.equal(res.body.suggestions.length, 1);
    assert.equal(res.body.suggestions[0].name, "Diploma in Cloud Computing");
    assert.equal(res.body.suggestions[0].suggestionType, "eligible_alternative");
  } finally {
    restore();
  }
});

test("eligible pathways are matched regardless of strict award-level progression", async () => {
  const courses = [
    makeCourse({
      name: "HND in Computing",
      awardLevel: "HND",
      entryRequirements: {
        minimumQualification: "A/L",
        alStream: "Any",
        alPasses: 2,
      },
    }),
    makeCourse({
      name: "BSc (Hons) Information Technology Top-Up",
      awardLevel: "Bachelor",
      entryRequirements: {
        qualificationTypes: ["HND", "Diploma"],
        gpa: 2.5,
        acceptedFields: ["IT / Computing"],
      },
    }),
    makeCourse({
      name: "MSc in Information Technology",
      awardLevel: "Master",
      entryRequirements: {
        qualificationTypes: ["Bachelor"],
        gpa: 3.0,
        acceptedFields: ["IT / Computing"],
      },
    }),
  ];

  const restore = stubCourseFind(courses);
  try {
    // A/L -> HND
    const al = await callMatch({
      currentQualification: "A/L",
      alStream: "Any",
      alPasses: 2,
    });
    assert.ok(al.body.courses.some((c) => c.name === "HND in Computing"));

    // Diploma -> HND
    const diploma = await callMatch({
      currentQualification: "Diploma",
      gpa: 2.5,
      fieldOfStudy: "IT / Computing",
    });
    assert.ok(diploma.body.courses.some((c) => c.name === "HND in Computing"));

    // HND -> Bachelor's
    const hnd = await callMatch({
      currentQualification: "HND",
      gpa: 2.5,
      fieldOfStudy: "IT / Computing",
    });
    assert.ok(
      hnd.body.courses.some((c) => c.name === "BSc (Hons) Information Technology Top-Up")
    );

    // Bachelor's -> Master's
    const bachelor = await callMatch({
      currentQualification: "Bachelor",
      gpa: 3.2,
      fieldOfStudy: "IT / Computing",
    });
    assert.ok(
      bachelor.body.courses.some((c) => c.name === "MSc in Information Technology")
    );
  } finally {
    restore();
  }
});

test("same-level and lower-level courses match when their admission requirements accept the student", async () => {
  const courses = [
    makeCourse({
      name: "Foundation Bridging Course",
      awardLevel: "Foundation",
      entryRequirements: { qualificationTypes: ["A/L"], acceptedFields: ["Any"] },
    }),
    makeCourse({
      name: "Professional HND",
      awardLevel: "HND",
      entryRequirements: {
        qualificationTypes: ["HND"],
        gpa: 2.5,
        acceptedFields: ["Any"],
      },
    }),
    makeCourse({
      name: "Graduate Conversion Diploma",
      awardLevel: "Diploma",
      entryRequirements: {
        qualificationTypes: ["Bachelor"],
        gpa: 2.0,
        acceptedFields: ["Any"],
      },
    }),
  ];

  const restore = stubCourseFind(courses);
  try {
    // Equal rank (Foundation = 1, A/L = 1) but explicit A/L acceptance
    const al = await callMatch({ currentQualification: "A/L" });
    assert.ok(al.body.courses.some((c) => c.name === "Foundation Bridging Course"));

    // Same award level (HND -> HND) but explicitly accepted
    const hnd = await callMatch({ currentQualification: "HND", gpa: 3.0 });
    assert.ok(hnd.body.courses.some((c) => c.name === "Professional HND"));

    // Lower award level (Diploma < Bachelor) but explicitly accepts Bachelor
    const bachelor = await callMatch({ currentQualification: "Bachelor", gpa: 2.5 });
    assert.ok(bachelor.body.courses.some((c) => c.name === "Graduate Conversion Diploma"));
  } finally {
    restore();
  }
});

test("courses are still rejected when admission requirements are not satisfied", async () => {
  const courses = [
    makeCourse({
      name: "Graduate Conversion Diploma",
      awardLevel: "Diploma",
      entryRequirements: {
        qualificationTypes: ["Bachelor"],
        gpa: 3.0,
        acceptedFields: ["Any"],
      },
    }),
  ];

  const restore = stubCourseFind(courses);
  try {
    const wrongType = await callMatch({ currentQualification: "HND", gpa: 3.5 });
    assert.equal(wrongType.body.count, 0);

    const lowGpa = await callMatch({ currentQualification: "Bachelor", gpa: 2.0 });
    assert.equal(lowGpa.body.count, 0);
  } finally {
    restore();
  }
});

test("O/L requirements reject missing or invalid passes and mandatory subjects", async () => {
  const diploma = makeCourse({
    name: "Diploma in Business Management",
    awardLevel: "Diploma",
    entryRequirements: {
      olPasses: 6,
      olMandatorySubjects: ["Mathematics", "English"],
    },
  });

  const restore = stubCourseFind([diploma]);
  try {
    const missingPasses = await callMatch({ currentQualification: "O/L" });
    assert.equal(missingPasses.body.count, 0);

    const invalidPasses = await callMatch({
      currentQualification: "O/L",
      olPasses: "not-a-number",
      olMandatorySubjects: ["Mathematics", "English"],
    });
    assert.equal(invalidPasses.body.count, 0);

    const negativePasses = await callMatch({
      currentQualification: "O/L",
      olPasses: -1,
      olMandatorySubjects: ["Mathematics", "English"],
    });
    assert.equal(negativePasses.body.count, 0);

    const missingSubjects = await callMatch({
      currentQualification: "O/L",
      olPasses: 6,
    });
    assert.equal(missingSubjects.body.count, 0);

    const missingMandatorySubject = await callMatch({
      currentQualification: "O/L",
      olPasses: 6,
      olMandatorySubjects: ["Mathematics"],
    });
    assert.equal(missingMandatorySubject.body.count, 0);

    // Case and whitespace differences should not fail a valid subject match
    const valid = await callMatch({
      currentQualification: "O/L",
      olPasses: 6,
      olMandatorySubjects: ["mathematics ", "ENGLISH"],
    });
    assert.equal(valid.body.count, 1);
  } finally {
    restore();
  }
});

test("O/L requirements are enforced when a course also has explicit acceptance rules", async () => {
  const course = makeCourse({
    name: "Explicit O/L Diploma",
    awardLevel: "Diploma",
    entryRequirements: {
      qualificationTypes: ["O/L"],
      olPasses: 6,
      olMandatorySubjects: ["Mathematics"],
    },
  });

  const restore = stubCourseFind([course]);
  try {
    const eligible = await callMatch({
      currentQualification: "O/L",
      olPasses: 6,
      olMandatorySubjects: ["Mathematics"],
    });
    assert.equal(eligible.body.count, 1);

    const tooFewPasses = await callMatch({
      currentQualification: "O/L",
      olPasses: 5,
      olMandatorySubjects: ["Mathematics"],
    });
    assert.equal(tooFewPasses.body.count, 0);

    const missingSubject = await callMatch({
      currentQualification: "O/L",
      olPasses: 6,
      olMandatorySubjects: ["English"],
    });
    assert.equal(missingSubject.body.count, 0);
  } finally {
    restore();
  }
});

test("additional configured requirements are not skipped for O/L applicants", async () => {
  const courses = [
    makeCourse({
      name: "O/L Course With Field",
      awardLevel: "Certificate",
      entryRequirements: { olPasses: 5, requiredField: "Science" },
    }),
    makeCourse({
      name: "Explicit O/L Course With Named Qualification",
      awardLevel: "Certificate",
      entryRequirements: {
        qualificationTypes: ["O/L"],
        qualificationNames: ["Foundation Certificate"],
        olPasses: 5,
      },
    }),
  ];

  const restore = stubCourseFind(courses);
  try {
    // Missing required field/qualification name must not be treated as satisfied
    const missingAdditional = await callMatch({
      currentQualification: "O/L",
      olPasses: 6,
      olMandatorySubjects: [],
    });
    assert.equal(missingAdditional.body.count, 0);

    // Providing the configured values satisfies them
    const satisfied = await callMatch({
      currentQualification: "O/L",
      olPasses: 6,
      olMandatorySubjects: [],
      fieldOfStudy: "Science",
    });
    assert.equal(satisfied.body.count, 1);
    assert.equal(satisfied.body.courses[0].name, "O/L Course With Field");
  } finally {
    restore();
  }
});

test("fallback suggestions respect O/L eligibility", async () => {
  const courses = [
    makeCourse({
      name: "Foundation A",
      awardLevel: "Foundation",
      entryRequirements: { olPasses: 5 },
    }),
    makeCourse({
      name: "Diploma B",
      awardLevel: "Diploma",
      entryRequirements: { olPasses: 6 },
    }),
    makeCourse({
      name: "Diploma C",
      awardLevel: "Diploma",
      entryRequirements: {
        olPasses: 5,
        olMandatorySubjects: ["Mathematics", "English"],
      },
    }),
  ];

  const restore = stubCourseFind(courses);
  try {
    // 5 passes + Math -> Foundation A is eligible (nextStep), so no fallback needed
    const partial = await callMatch({
      currentQualification: "O/L",
      olPasses: 5,
      olMandatorySubjects: ["Mathematics"],
    });
    assert.equal(partial.body.count, 1);
    assert.equal(partial.body.suggestions.length, 0);

    // 4 passes -> none eligible, no NEEDS_INFORMATION -> empty suggestions
    const ineligible = await callMatch({
      currentQualification: "O/L",
      olPasses: 4,
      olMandatorySubjects: ["Mathematics", "English"],
    });
    assert.equal(ineligible.body.count, 0);
    assert.equal(ineligible.body.suggestions.length, 0);
  } finally {
    restore();
  }
});

test("A/L stream and pass requirements are enforced for matching and rejected when missing", async () => {
  const hndBusiness = makeCourse({
    name: "HND in Business",
    awardLevel: "HND",
    entryRequirements: { alStream: "Commerce", alPasses: 2 },
  });

  const restore = stubCourseFind([hndBusiness]);
  try {
    const commerce = await callMatch({
      currentQualification: "A/L",
      alStream: "Commerce",
      alPasses: 2,
    });
    assert.equal(commerce.body.count, 1);
    assert.ok(commerce.body.courses[0].matchedBecause.includes("Commerce stream"));
    assert.ok(commerce.body.courses[0].matchedBecause.includes("2+ A/L passes"));

    const science = await callMatch({
      currentQualification: "A/L",
      alStream: "Science",
      alPasses: 2,
    });
    assert.equal(science.body.count, 0);

    const arts = await callMatch({
      currentQualification: "A/L",
      alStream: "Arts",
      alPasses: 2,
    });
    assert.equal(arts.body.count, 0);

    const tooFewPasses = await callMatch({
      currentQualification: "A/L",
      alStream: "Commerce",
      alPasses: 1,
    });
    assert.equal(tooFewPasses.body.count, 0);

    const missingPasses = await callMatch({
      currentQualification: "A/L",
      alStream: "Commerce",
    });
    assert.equal(missingPasses.body.count, 0);

    const invalidPasses = await callMatch({
      currentQualification: "A/L",
      alStream: "Commerce",
      alPasses: "two",
    });
    assert.equal(invalidPasses.body.count, 0);

    const missingStream = await callMatch({
      currentQualification: "A/L",
      alPasses: 2,
    });
    assert.equal(missingStream.body.count, 0);

    // Case/whitespace normalization
    const normalized = await callMatch({
      currentQualification: "A/L",
      alStream: " commerce ",
      alPasses: 2,
    });
    assert.equal(normalized.body.count, 1);
  } finally {
    restore();
  }
});

test("A/L Any-stream course accepts any stream but still enforces passes", async () => {
  const course = makeCourse({
    name: "HND in Computing",
    awardLevel: "HND",
    entryRequirements: { alStream: "Any", alPasses: 2 },
  });

  const restore = stubCourseFind([course]);
  try {
    const science = await callMatch({
      currentQualification: "A/L",
      alStream: "Science",
      alPasses: 2,
    });
    assert.equal(science.body.count, 1);

    const missingStream = await callMatch({
      currentQualification: "A/L",
      alPasses: 2,
    });
    assert.equal(missingStream.body.count, 1);

    const tooFew = await callMatch({
      currentQualification: "A/L",
      alStream: "Arts",
      alPasses: 1,
    });
    assert.equal(tooFew.body.count, 0);
  } finally {
    restore();
  }
});

test("Sri Lankan specific A/L streams match broad streams but not unrelated specific streams", async () => {
  const courses = [
    makeCourse({
      name: "BSc Science",
      awardLevel: "Bachelor",
      entryRequirements: { alStream: "Science", alPasses: 2 },
    }),
    makeCourse({
      name: "BSc Biological Science",
      awardLevel: "Bachelor",
      entryRequirements: { alStream: "Biological Science", alPasses: 2 },
    }),
    makeCourse({
      name: "BEng Technology",
      awardLevel: "Bachelor",
      entryRequirements: { alStream: "Engineering Technology", alPasses: 2 },
    }),
    makeCourse({
      name: "BSc Technology",
      awardLevel: "Bachelor",
      entryRequirements: { alStream: "Technology", alPasses: 2 },
    }),
  ];

  const restore = stubCourseFind(courses);
  try {
    const bio = await callMatch({
      currentQualification: "A/L",
      alStream: "Biological Science",
      alPasses: 2,
    });
    const bioNames = bio.body.courses.map((c) => c.name).sort();
    assert.deepEqual(bioNames, ["BSc Biological Science", "BSc Science"]);

    const physical = await callMatch({
      currentQualification: "A/L",
      alStream: "Physical Science",
      alPasses: 2,
    });
    const physicalNames = physical.body.courses.map((c) => c.name).sort();
    assert.deepEqual(physicalNames, ["BSc Science"]);

    const engTech = await callMatch({
      currentQualification: "A/L",
      alStream: "Engineering Technology",
      alPasses: 2,
    });
    const engTechNames = engTech.body.courses.map((c) => c.name).sort();
    assert.deepEqual(engTechNames, ["BEng Technology", "BSc Technology"]);
  } finally {
    restore();
  }
});

test("A/L requirements are enforced when a course also has explicit acceptance rules", async () => {
  const course = makeCourse({
    name: "Explicit A/L Course",
    awardLevel: "Bachelor",
    entryRequirements: {
      qualificationTypes: ["A/L"],
      acceptedFields: ["Any"],
      alStream: "Commerce",
      alPasses: 2,
    },
  });

  const restore = stubCourseFind([course]);
  try {
    const eligible = await callMatch({
      currentQualification: "A/L",
      alStream: "Commerce",
      alPasses: 2,
    });
    assert.equal(eligible.body.count, 1);

    const wrongStream = await callMatch({
      currentQualification: "A/L",
      alStream: "Science",
      alPasses: 2,
    });
    assert.equal(wrongStream.body.count, 0);

    const tooFewPasses = await callMatch({
      currentQualification: "A/L",
      alStream: "Commerce",
      alPasses: 1,
    });
    assert.equal(tooFewPasses.body.count, 0);

    const missingPasses = await callMatch({
      currentQualification: "A/L",
      alStream: "Commerce",
    });
    assert.equal(missingPasses.body.count, 0);
  } finally {
    restore();
  }
});

test("A/L mandatory subjects are validated", async () => {
  const course = makeCourse({
    name: "BSc Physical Science",
    awardLevel: "Bachelor",
    entryRequirements: {
      alStream: "Physical Science",
      alPasses: 2,
      alMandatorySubjects: ["Combined Mathematics", "Physics"],
    },
  });

  const restore = stubCourseFind([course]);
  try {
    const eligible = await callMatch({
      currentQualification: "A/L",
      alStream: "Physical Science",
      alPasses: 3,
      alSubjects: ["Combined Mathematics", "Physics", "Chemistry"],
    });
    assert.equal(eligible.body.count, 1);
    assert.ok(
      eligible.body.courses[0].matchedBecause.some((r) =>
        r.startsWith("Required subjects:")
      )
    );

    const normalized = await callMatch({
      currentQualification: "A/L",
      alStream: "Physical Science",
      alPasses: 3,
      alSubjects: ["combined mathematics ", "PHYSICS"],
    });
    assert.equal(normalized.body.count, 1);

    const missingSubject = await callMatch({
      currentQualification: "A/L",
      alStream: "Physical Science",
      alPasses: 3,
      alSubjects: ["Combined Mathematics"],
    });
    assert.equal(missingSubject.body.count, 0);

    const missingSubjects = await callMatch({
      currentQualification: "A/L",
      alStream: "Physical Science",
      alPasses: 3,
    });
    assert.equal(missingSubjects.body.count, 0);
  } finally {
    restore();
  }
});

test("A/L subject combinations require at least one complete combination", async () => {
  const course = makeCourse({
    name: "BSc Engineering",
    awardLevel: "Bachelor",
    entryRequirements: {
      alStream: "Physical Science",
      alPasses: 2,
      alSubjectCombinations: [
        ["Combined Mathematics", "Physics"],
        ["Combined Mathematics", "Chemistry"],
      ],
    },
  });

  const restore = stubCourseFind([course]);
  try {
    const physicsCombo = await callMatch({
      currentQualification: "A/L",
      alStream: "Physical Science",
      alPasses: 3,
      alSubjects: ["Combined Mathematics", "Physics", "Chemistry"],
    });
    assert.equal(physicsCombo.body.count, 1);

    const chemistryCombo = await callMatch({
      currentQualification: "A/L",
      alStream: "Physical Science",
      alPasses: 3,
      alSubjects: ["Combined Mathematics", "Chemistry"],
    });
    assert.equal(chemistryCombo.body.count, 1);

    const incomplete = await callMatch({
      currentQualification: "A/L",
      alStream: "Physical Science",
      alPasses: 3,
      alSubjects: ["Physics", "Chemistry"],
    });
    assert.equal(incomplete.body.count, 0);

    const missingSubjects = await callMatch({
      currentQualification: "A/L",
      alStream: "Physical Science",
      alPasses: 3,
    });
    assert.equal(missingSubjects.body.count, 0);
  } finally {
    restore();
  }
});

test("missing required GPA produces NEEDS_INFORMATION and never counts as eligible", async () => {
  const topUp = makeCourse({
    name: "BSc Top-Up",
    awardLevel: "Bachelor",
    entryRequirements: {
      qualificationTypes: ["HND", "Diploma"],
      gpa: 2.5,
      acceptedFields: ["IT / Computing"],
    },
  });

  const direct = evaluateCourseRequirements(topUp, {
    currentQualification: "HND",
    fieldOfStudy: "IT / Computing",
  });
  assert.equal(direct.outcome, OUTCOMES.NEEDS_INFORMATION);
  assert.equal(direct.isMatch, false);
  assert.ok(direct.missingInformation.includes("GPA is required"));

  const restore = stubCourseFind([topUp]);
  try {
    const missing = await callMatch({
      currentQualification: "HND",
      fieldOfStudy: "IT / Computing",
    });
    assert.equal(missing.body.count, 0);
    assert.equal(missing.body.courses.length, 0);
    assert.equal(missing.body.needsInformation.length, 1);
    assert.equal(
      missing.body.needsInformation[0].eligibilityStatus,
      OUTCOMES.NEEDS_INFORMATION
    );
    assert.ok(
      missing.body.needsInformation[0].missingInformation.includes("GPA is required")
    );

    for (const invalidGpa of [null, "", "abc", -1, 5]) {
      const invalid = await callMatch({
        currentQualification: "HND",
        fieldOfStudy: "IT / Computing",
        gpa: invalidGpa,
      });
      assert.equal(invalid.body.count, 0);
      assert.equal(invalid.body.needsInformation.length, 1);
    }

    const lowGpa = await callMatch({
      currentQualification: "HND",
      fieldOfStudy: "IT / Computing",
      gpa: 2.0,
    });
    assert.equal(lowGpa.body.count, 0);
    assert.equal(lowGpa.body.needsInformation.length, 0);

    const eligible = await callMatch({
      currentQualification: "HND",
      fieldOfStudy: "IT / Computing",
      gpa: 2.5,
    });
    assert.equal(eligible.body.count, 1);
    assert.equal(eligible.body.courses[0].eligibilityStatus, OUTCOMES.ELIGIBLE);
  } finally {
    restore();
  }
});

test("missing required qualification name produces NEEDS_INFORMATION", async () => {
  const course = makeCourse({
    name: "Top-Up Degree",
    awardLevel: "Bachelor",
    entryRequirements: {
      qualificationTypes: ["HND", "Diploma"],
      qualificationNames: ["Pearson HND", "SLIATE HND"],
      acceptedFields: ["Any"],
    },
  });

  const restore = stubCourseFind([course]);
  try {
    const missing = await callMatch({
      currentQualification: "HND",
      fieldOfStudy: "IT / Computing",
    });
    assert.equal(missing.body.count, 0);
    assert.equal(missing.body.needsInformation.length, 1);
    assert.ok(
      missing.body.needsInformation[0].missingInformation.includes(
        "Qualification name is required"
      )
    );

    const wrong = await callMatch({
      currentQualification: "HND",
      qualificationName: "Unknown HND",
    });
    assert.equal(wrong.body.count, 0);
    assert.equal(wrong.body.needsInformation.length, 0);

    const eligible = await callMatch({
      currentQualification: "HND",
      qualificationName: "Pearson HND",
    });
    assert.equal(eligible.body.count, 1);

    const normalized = await callMatch({
      currentQualification: "HND",
      qualificationName: " pearson hnd ",
    });
    assert.equal(normalized.body.count, 1);
  } finally {
    restore();
  }
});

test("missing required field of study produces NEEDS_INFORMATION", async () => {
  const course = makeCourse({
    name: "BSc Computing",
    awardLevel: "Bachelor",
    entryRequirements: {
      qualificationTypes: ["HND"],
      acceptedFields: ["IT / Computing"],
    },
  });

  const restore = stubCourseFind([course]);
  try {
    const missing = await callMatch({ currentQualification: "HND" });
    assert.equal(missing.body.count, 0);
    assert.equal(missing.body.needsInformation.length, 1);
    assert.ok(
      missing.body.needsInformation[0].missingInformation.includes(
        "Field of study is required"
      )
    );

    const wrong = await callMatch({
      currentQualification: "HND",
      fieldOfStudy: "Business / Management",
    });
    assert.equal(wrong.body.count, 0);
    assert.equal(wrong.body.needsInformation.length, 0);

    const eligible = await callMatch({
      currentQualification: "HND",
      fieldOfStudy: "IT / Computing",
    });
    assert.equal(eligible.body.count, 1);
  } finally {
    restore();
  }
});

test("fallback higher-education requirements validate missing GPA and field", async () => {
  const course = makeCourse({
    name: "BSc Normal Entry",
    awardLevel: "Bachelor",
    entryRequirements: {
      gpa: 2.0,
      requiredField: "IT / Computing",
    },
  });

  const restore = stubCourseFind([course]);
  try {
    const missingGpa = await callMatch({
      currentQualification: "Diploma",
      fieldOfStudy: "IT / Computing",
    });
    assert.equal(missingGpa.body.count, 0);
    assert.equal(missingGpa.body.needsInformation.length, 1);
    assert.ok(
      missingGpa.body.needsInformation[0].missingInformation.includes("GPA is required")
    );

    const missingField = await callMatch({
      currentQualification: "Diploma",
      gpa: 2.5,
    });
    assert.equal(missingField.body.count, 0);
    assert.equal(missingField.body.needsInformation.length, 1);
    assert.ok(
      missingField.body.needsInformation[0].missingInformation.includes(
        "Field of study is required"
      )
    );

    const wrongField = await callMatch({
      currentQualification: "Diploma",
      gpa: 2.5,
      fieldOfStudy: "Business / Management",
    });
    assert.equal(wrongField.body.count, 0);
    assert.equal(wrongField.body.needsInformation.length, 0);

    const eligible = await callMatch({
      currentQualification: "Diploma",
      gpa: 2.5,
      fieldOfStudy: "IT / Computing",
    });
    assert.equal(eligible.body.count, 1);
  } finally {
    restore();
  }
});

test("O/L and A/L evaluation returns all three outcomes", () => {
  const olCourse = makeCourse({
    name: "Diploma",
    awardLevel: "Diploma",
    entryRequirements: {
      olPasses: 6,
      olMandatorySubjects: ["Mathematics"],
    },
  });

  const olMissing = evaluateCourseRequirements(olCourse, {
    currentQualification: "O/L",
  });
  assert.equal(olMissing.outcome, OUTCOMES.NEEDS_INFORMATION);
  assert.ok(olMissing.missingInformation.includes("O/L pass count is required"));
  assert.ok(olMissing.missingInformation.includes("O/L subjects are required"));

  const olTooFew = evaluateCourseRequirements(olCourse, {
    currentQualification: "O/L",
    olPasses: 5,
    olMandatorySubjects: ["Mathematics"],
  });
  assert.equal(olTooFew.outcome, OUTCOMES.NOT_ELIGIBLE);

  const olWrongSubject = evaluateCourseRequirements(olCourse, {
    currentQualification: "O/L",
    olPasses: 6,
    olMandatorySubjects: ["English"],
  });
  assert.equal(olWrongSubject.outcome, OUTCOMES.NOT_ELIGIBLE);

  const olEligible = evaluateCourseRequirements(olCourse, {
    currentQualification: "O/L",
    olPasses: 6,
    olMandatorySubjects: ["Mathematics"],
  });
  assert.equal(olEligible.outcome, OUTCOMES.ELIGIBLE);

  const alCourse = makeCourse({
    name: "HND Business",
    awardLevel: "HND",
    entryRequirements: {
      alStream: "Commerce",
      alPasses: 2,
      alMandatorySubjects: ["Business Studies"],
    },
  });

  const alMissing = evaluateCourseRequirements(alCourse, {
    currentQualification: "A/L",
  });
  assert.equal(alMissing.outcome, OUTCOMES.NEEDS_INFORMATION);
  assert.ok(alMissing.missingInformation.includes("A/L stream is required"));
  assert.ok(alMissing.missingInformation.includes("A/L pass count is required"));
  assert.ok(alMissing.missingInformation.includes("A/L subjects are required"));

  const alWrongStream = evaluateCourseRequirements(alCourse, {
    currentQualification: "A/L",
    alStream: "Science",
    alPasses: 2,
    alSubjects: ["Business Studies"],
  });
  assert.equal(alWrongStream.outcome, OUTCOMES.NOT_ELIGIBLE);

  const alEligible = evaluateCourseRequirements(alCourse, {
    currentQualification: "A/L",
    alStream: "Commerce",
    alPasses: 2,
    alSubjects: ["Business Studies"],
  });
  assert.equal(alEligible.outcome, OUTCOMES.ELIGIBLE);
});

test("fallback suggestions include relevant needs-information courses when no next-step matches exist", async () => {
  const msc = makeCourse({
    name: "MSc in Information Technology",
    awardLevel: "Master",
    entryRequirements: {
      qualificationTypes: ["Bachelor"],
      gpa: 3.0,
      acceptedFields: ["IT / Computing"],
    },
  });

  const restore = stubCourseFind([msc]);
  try {
    const needsInfo = await callMatch({
      currentQualification: "Bachelor",
      fieldOfStudy: "IT / Computing",
    });
    assert.equal(needsInfo.body.count, 0);
    assert.equal(needsInfo.body.suggestions.length, 1);
    assert.equal(needsInfo.body.suggestions[0].name, "MSc in Information Technology");
    assert.equal(needsInfo.body.suggestions[0].suggestionType, "needs_information");

    // Once GPA is provided, MSc is a direct next-step match and suggestions is empty
    const eligible = await callMatch({
      currentQualification: "Bachelor",
      gpa: 3.2,
      fieldOfStudy: "IT / Computing",
    });
    assert.equal(eligible.body.count, 1);
    assert.equal(eligible.body.suggestions.length, 0);
  } finally {
    restore();
  }
});

test("unified evaluation checks GPA and field alongside A/L requirements for higher-ed entrants", () => {
  const course = makeCourse({
    name: "HND Business Management",
    awardLevel: "HND",
    entryRequirements: {
      qualificationTypes: ["A/L", "Diploma"],
      alStream: "Commerce",
      alPasses: 2,
      gpa: 2.0,
      requiredField: "Business / Management",
    },
  });

  // A/L student is not asked for GPA, only A/L and field
  const alEligible = evaluateCourseRequirements(course, {
    currentQualification: "A/L",
    alStream: "Commerce",
    alPasses: 2,
    fieldOfStudy: "Business / Management",
  });
  assert.equal(alEligible.outcome, OUTCOMES.ELIGIBLE);
  assert.ok(alEligible.reasons.includes("Commerce stream"));
  assert.ok(alEligible.reasons.includes("2+ A/L passes"));
  assert.ok(alEligible.reasons.includes("Business / Management background accepted"));

  // Diploma entrant still must satisfy GPA, field, and A/L stream prerequisite
  const diplomaMissing = evaluateCourseRequirements(course, {
    currentQualification: "Diploma",
    alStream: "Commerce",
  });
  assert.equal(diplomaMissing.outcome, OUTCOMES.NEEDS_INFORMATION);
  assert.ok(diplomaMissing.missingInformation.includes("GPA is required"));
  assert.ok(diplomaMissing.missingInformation.includes("Field of study is required"));

  const lowGpa = evaluateCourseRequirements(course, {
    currentQualification: "Diploma",
    alStream: "Commerce",
    gpa: 1.5,
    fieldOfStudy: "Business / Management",
  });
  assert.equal(lowGpa.outcome, OUTCOMES.NOT_ELIGIBLE);

  const wrongField = evaluateCourseRequirements(course, {
    currentQualification: "Diploma",
    alStream: "Commerce",
    gpa: 2.5,
    fieldOfStudy: "Engineering",
  });
  assert.equal(wrongField.outcome, OUTCOMES.NOT_ELIGIBLE);
});

test("unified evaluation checks accepted fields alongside O/L requirements without asking O/L for GPA", () => {
  const course = makeCourse({
    name: "Diploma in Science",
    awardLevel: "Diploma",
    entryRequirements: {
      qualificationTypes: ["O/L", "Diploma"],
      olPasses: 6,
      acceptedFields: ["Science"],
      gpa: 2.0,
    },
  });

  const eligible = evaluateCourseRequirements(course, {
    currentQualification: "O/L",
    olPasses: 6,
    fieldOfStudy: "Science",
  });
  assert.equal(eligible.outcome, OUTCOMES.ELIGIBLE);
  assert.ok(eligible.reasons.includes("6+ O/L passes"));
  assert.ok(eligible.reasons.includes("Science background accepted"));

  const missing = evaluateCourseRequirements(course, {
    currentQualification: "O/L",
    olPasses: 6,
  });
  assert.equal(missing.outcome, OUTCOMES.NEEDS_INFORMATION);
  assert.ok(!missing.missingInformation.includes("GPA is required"));
  assert.ok(missing.missingInformation.includes("Field of study is required"));

  const wrongField = evaluateCourseRequirements(course, {
    currentQualification: "O/L",
    olPasses: 6,
    fieldOfStudy: "Business / Management",
  });
  assert.equal(wrongField.outcome, OUTCOMES.NOT_ELIGIBLE);
});

test("requiredField remains enforced when acceptedFields is only the Any default", () => {
  const course = makeCourse({
    name: "Diploma in IT",
    awardLevel: "Diploma",
    entryRequirements: {
      olPasses: 6,
      acceptedFields: ["Any"],
      requiredField: "IT / Computing",
    },
  });

  const missingField = evaluateCourseRequirements(course, {
    currentQualification: "O/L",
    olPasses: 6,
  });
  assert.equal(missingField.outcome, OUTCOMES.NEEDS_INFORMATION);
  assert.ok(missingField.missingInformation.includes("Field of study is required"));

  const wrongField = evaluateCourseRequirements(course, {
    currentQualification: "O/L",
    olPasses: 6,
    fieldOfStudy: "Business / Management",
  });
  assert.equal(wrongField.outcome, OUTCOMES.NOT_ELIGIBLE);

  const eligible = evaluateCourseRequirements(course, {
    currentQualification: "O/L",
    olPasses: 6,
    fieldOfStudy: "IT / Computing",
  });
  assert.equal(eligible.outcome, OUTCOMES.ELIGIBLE);
});

test("higher qualifications do not bypass mandatory O/L subjects and still need GPA and field", () => {
  const course = makeCourse({
    name: "Diploma in IT",
    awardLevel: "Diploma",
    entryRequirements: {
      olPasses: 6,
      olMandatorySubjects: ["Mathematics"],
      gpa: 2.0,
      requiredField: "IT / Computing",
    },
  });

  const missingSubject = evaluateCourseRequirements(course, {
    currentQualification: "Diploma",
    gpa: 2.5,
    fieldOfStudy: "IT / Computing",
  });
  assert.equal(missingSubject.outcome, OUTCOMES.NEEDS_INFORMATION);
  assert.ok(missingSubject.missingInformation.includes("O/L subjects are required"));

  const eligible = evaluateCourseRequirements(course, {
    currentQualification: "Diploma",
    olMandatorySubjects: ["Mathematics"],
    gpa: 2.5,
    fieldOfStudy: "IT / Computing",
  });
  assert.equal(eligible.outcome, OUTCOMES.ELIGIBLE);

  const missing = evaluateCourseRequirements(course, {
    currentQualification: "Diploma",
  });
  assert.equal(missing.outcome, OUTCOMES.NEEDS_INFORMATION);
  assert.ok(missing.missingInformation.includes("GPA is required"));
  assert.ok(missing.missingInformation.includes("Field of study is required"));
  assert.ok(missing.missingInformation.includes("O/L subjects are required"));

  const wrongField = evaluateCourseRequirements(course, {
    currentQualification: "Diploma",
    olMandatorySubjects: ["Mathematics"],
    gpa: 2.5,
    fieldOfStudy: "Engineering",
  });
  assert.equal(wrongField.outcome, OUTCOMES.NOT_ELIGIBLE);
});

test("explicit acceptance rules do not bypass other configured requirements", () => {
  const course = makeCourse({
    name: "BSc Business",
    awardLevel: "Bachelor",
    entryRequirements: {
      qualificationTypes: ["A/L"],
      qualificationNames: ["General Certificate"],
      alStream: "Commerce",
      alPasses: 2,
      acceptedFields: ["Business / Management"],
    },
  });

  const eligible = evaluateCourseRequirements(course, {
    currentQualification: "A/L",
    qualificationName: "General Certificate",
    alStream: "Commerce",
    alPasses: 2,
    fieldOfStudy: "Business / Management",
  });
  assert.equal(eligible.outcome, OUTCOMES.ELIGIBLE);
  assert.ok(eligible.reasons.includes("Accepts A/L"));
  assert.ok(eligible.reasons.includes("Recognizes General Certificate"));
  assert.ok(eligible.reasons.includes("Commerce stream"));
  assert.ok(eligible.reasons.includes("2+ A/L passes"));

  const missingNameAndField = evaluateCourseRequirements(course, {
    currentQualification: "A/L",
    alStream: "Commerce",
    alPasses: 2,
  });
  assert.equal(missingNameAndField.outcome, OUTCOMES.NEEDS_INFORMATION);
  assert.ok(missingNameAndField.missingInformation.includes("Qualification name is required"));
  assert.ok(missingNameAndField.missingInformation.includes("Field of study is required"));

  const wrongStream = evaluateCourseRequirements(course, {
    currentQualification: "A/L",
    qualificationName: "General Certificate",
    alStream: "Science",
    alPasses: 2,
    fieldOfStudy: "Business / Management",
  });
  assert.equal(wrongStream.outcome, OUTCOMES.NOT_ELIGIBLE);
});

test("course requirements status distinguishes open entry, configured, and missing", () => {
  const openCourse = makeCourse({
    name: "Open Course",
    awardLevel: "Certificate",
    entryRequirements: { openEntry: true },
  });
  assert.equal(getRequirementsStatus(openCourse), REQUIREMENTS_STATUS.OPEN_ENTRY);
  const openResult = evaluateCourseRequirements(openCourse, {
    currentQualification: "O/L",
  });
  assert.equal(openResult.outcome, OUTCOMES.ELIGIBLE);
  assert.equal(openResult.requirementsStatus, REQUIREMENTS_STATUS.OPEN_ENTRY);
  assert.ok(openResult.reasons.includes("Open entry"));

  const missingCourse = makeCourse({
    name: "Unconfigured Course",
    awardLevel: "Certificate",
    entryRequirements: {},
  });
  assert.equal(
    getRequirementsStatus(missingCourse),
    REQUIREMENTS_STATUS.REQUIREMENTS_MISSING
  );
  const missingResult = evaluateCourseRequirements(missingCourse, {
    currentQualification: "O/L",
  });
  assert.equal(missingResult.outcome, OUTCOMES.NOT_ELIGIBLE);
  assert.equal(
    missingResult.requirementsStatus,
    REQUIREMENTS_STATUS.REQUIREMENTS_MISSING
  );
  assert.ok(
    missingResult.missingRequirements.includes("Admission requirements are not configured")
  );

  const gpaCourse = makeCourse({
    name: "Course With GPA",
    awardLevel: "Certificate",
    entryRequirements: { gpa: 2.0 },
  });
  assert.equal(
    getRequirementsStatus(gpaCourse),
    REQUIREMENTS_STATUS.REQUIREMENTS_CONFIGURED
  );
  // O/L student cannot satisfy GPA-only higher-ed requirement
  const olResult = evaluateCourseRequirements(gpaCourse, {
    currentQualification: "O/L",
  });
  assert.equal(olResult.outcome, OUTCOMES.NOT_ELIGIBLE);

  // Diploma student without GPA gets NEEDS_INFORMATION
  const gpaResult = evaluateCourseRequirements(gpaCourse, {
    currentQualification: "Diploma",
  });
  assert.equal(gpaResult.outcome, OUTCOMES.NEEDS_INFORMATION);
  assert.equal(
    gpaResult.requirementsStatus,
    REQUIREMENTS_STATUS.REQUIREMENTS_CONFIGURED
  );
  assert.ok(gpaResult.missingInformation.includes("GPA is required"));

  // Default-only values do not count as configured requirements
  const defaultsOnly = makeCourse({
    name: "Defaults Only",
    awardLevel: "Certificate",
    entryRequirements: {
      openEntry: false,
      qualificationTypes: [],
      acceptedFields: ["Any"],
      requiredField: "Any",
    },
  });
  assert.equal(
    getRequirementsStatus(defaultsOnly),
    REQUIREMENTS_STATUS.REQUIREMENTS_MISSING
  );
});

test("free-text additional requirements require manual verification and never auto-qualify", () => {
  const course = makeCourse({
    name: "Interview Course",
    awardLevel: "Certificate",
    entryRequirements: { otherRequirements: "Interview required" },
  });

  assert.equal(
    getRequirementsStatus(course),
    REQUIREMENTS_STATUS.REQUIREMENTS_CONFIGURED
  );
  const result = evaluateCourseRequirements(course, {
    currentQualification: "O/L",
  });
  assert.equal(result.outcome, OUTCOMES.NEEDS_INFORMATION);
  assert.equal(result.isMatch, false);
  assert.equal(
    result.requirementsStatus,
    REQUIREMENTS_STATUS.REQUIREMENTS_CONFIGURED
  );
  assert.ok(
    result.missingInformation.some((msg) =>
      msg.includes("Manual verification required: Interview required")
    )
  );
});

test("controller distinguishes explicit open entry from missing requirements", async () => {
  const openCourse = makeCourse({
    name: "Open Course",
    awardLevel: "Certificate",
    entryRequirements: { openEntry: true },
  });
  const missingCourse = makeCourse({
    name: "Unconfigured Course",
    awardLevel: "Certificate",
    entryRequirements: {},
  });

  const restore = stubCourseFind([openCourse, missingCourse]);
  try {
    const res = await callMatch({ currentQualification: "O/L" });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.count, 1);
    assert.equal(res.body.courses[0].name, "Open Course");
    assert.equal(
      res.body.courses[0].requirementsStatus,
      REQUIREMENTS_STATUS.OPEN_ENTRY
    );

    assert.equal(res.body.missingRequirements.length, 1);
    assert.equal(res.body.missingRequirements[0].name, "Unconfigured Course");
    assert.equal(
      res.body.missingRequirements[0].requirementsStatus,
      REQUIREMENTS_STATUS.REQUIREMENTS_MISSING
    );
  } finally {
    restore();
  }
});

test("fallback suggestions exclude courses with missing requirements", async () => {
  const missingSuggestion = makeCourse({
    name: "Unconfigured Master's",
    awardLevel: "Master",
    entryRequirements: {},
  });
  const openSameLevel = makeCourse({
    name: "Open Bachelor's",
    awardLevel: "Bachelor",
    entryRequirements: { openEntry: true },
  });

  const restore = stubCourseFind([missingSuggestion, openSameLevel]);
  try {
    const res = await callMatch({
      currentQualification: "Bachelor",
      fieldOfStudy: "IT / Computing",
    });
    assert.equal(res.body.nextStep.length, 0);
    assert.deepEqual(
      res.body.suggestions.map((c) => c.name),
      ["Open Bachelor's"]
    );
  } finally {
    restore();
  }
});

test("Diploma and HND qualification types are not interchangeable", () => {
  const hndOnly = makeCourse({
    name: "HND Only Programme",
    awardLevel: "Bachelor",
    entryRequirements: {
      qualificationTypes: ["HND"],
      acceptedFields: ["Any"],
    },
  });
  const diplomaOnly = makeCourse({
    name: "Diploma Only Programme",
    awardLevel: "Bachelor",
    entryRequirements: {
      qualificationTypes: ["Diploma"],
      acceptedFields: ["Any"],
    },
  });

  assert.equal(
    evaluateCourseRequirements(hndOnly, { currentQualification: "HND" }).outcome,
    OUTCOMES.ELIGIBLE
  );
  assert.equal(
    evaluateCourseRequirements(hndOnly, { currentQualification: "Diploma" }).outcome,
    OUTCOMES.NOT_ELIGIBLE
  );
  assert.equal(
    evaluateCourseRequirements(diplomaOnly, { currentQualification: "Diploma" }).outcome,
    OUTCOMES.ELIGIBLE
  );
  assert.equal(
    evaluateCourseRequirements(diplomaOnly, { currentQualification: "HND" }).outcome,
    OUTCOMES.NOT_ELIGIBLE
  );
});

test("qualification name differentiates Diploma and HND applicants", () => {
  const course = makeCourse({
    name: "HND Top-Up",
    awardLevel: "Bachelor",
    entryRequirements: {
      qualificationTypes: ["HND", "Diploma"],
      qualificationNames: ["Pearson HND", "SLIATE HND"],
      acceptedFields: ["Any"],
    },
  });

  assert.equal(
    evaluateCourseRequirements(course, {
      currentQualification: "HND",
      qualificationName: "Pearson HND",
    }).outcome,
    OUTCOMES.ELIGIBLE
  );
  assert.equal(
    evaluateCourseRequirements(course, {
      currentQualification: "HND",
      qualificationName: "SLIATE HND",
    }).outcome,
    OUTCOMES.ELIGIBLE
  );
  assert.equal(
    evaluateCourseRequirements(course, {
      currentQualification: "Diploma",
      qualificationName: "NIBM Diploma",
    }).outcome,
    OUTCOMES.NOT_ELIGIBLE
  );

  const missingName = evaluateCourseRequirements(course, {
    currentQualification: "Diploma",
  });
  assert.equal(missingName.outcome, OUTCOMES.NEEDS_INFORMATION);
  assert.ok(missingName.missingInformation.includes("Qualification name is required"));
});

test("awarding body is validated and can be inferred from an explicit qualification name", () => {
  const course = makeCourse({
    name: "Pearson Top-Up",
    awardLevel: "Bachelor",
    entryRequirements: {
      qualificationTypes: ["HND", "Diploma"],
      acceptedAwardingBodies: ["Pearson", "Edexcel"],
      acceptedFields: ["Any"],
    },
  });

  const eligible = evaluateCourseRequirements(course, {
    currentQualification: "HND",
    awardingBody: " pearson ",
  });
  assert.equal(eligible.outcome, OUTCOMES.ELIGIBLE);
  assert.ok(eligible.reasons.some((r) => r.includes("Awarding body")));

  const wrongBody = evaluateCourseRequirements(course, {
    currentQualification: "Diploma",
    awardingBody: "SLIATE",
  });
  assert.equal(wrongBody.outcome, OUTCOMES.NOT_ELIGIBLE);

  const missingBody = evaluateCourseRequirements(course, {
    currentQualification: "HND",
  });
  assert.equal(missingBody.outcome, OUTCOMES.NEEDS_INFORMATION);
  assert.ok(missingBody.missingInformation.includes("Awarding body is required"));

  const inferred = evaluateCourseRequirements(course, {
    currentQualification: "HND",
    qualificationName: "Pearson HND",
  });
  assert.equal(inferred.outcome, OUTCOMES.ELIGIBLE);

  const notInferred = evaluateCourseRequirements(course, {
    currentQualification: "HND",
    qualificationName: "SLIATE HND",
  });
  assert.equal(notInferred.outcome, OUTCOMES.NEEDS_INFORMATION);
});

test("minimum credit value is validated", () => {
  const course = makeCourse({
    name: "Credit Requirement Course",
    awardLevel: "Bachelor",
    entryRequirements: { minCredits: 120 },
  });

  const eligible = evaluateCourseRequirements(course, {
    currentQualification: "Diploma",
    credits: 120,
  });
  assert.equal(eligible.outcome, OUTCOMES.ELIGIBLE);
  assert.ok(eligible.reasons.some((r) => r.includes("Credits 120")));

  const numericString = evaluateCourseRequirements(course, {
    currentQualification: "Diploma",
    credits: "130",
  });
  assert.equal(numericString.outcome, OUTCOMES.ELIGIBLE);

  const tooFew = evaluateCourseRequirements(course, {
    currentQualification: "Diploma",
    credits: 90,
  });
  assert.equal(tooFew.outcome, OUTCOMES.NOT_ELIGIBLE);

  for (const invalidCredits of [null, undefined, "", "abc", -5]) {
    const missing = evaluateCourseRequirements(course, {
      currentQualification: "Diploma",
      credits: invalidCredits,
    });
    assert.equal(missing.outcome, OUTCOMES.NEEDS_INFORMATION);
    assert.ok(missing.missingInformation.includes("Credit value is required"));
  }
});

test("qualification level is validated", () => {
  const course = makeCourse({
    name: "Level Requirement Course",
    awardLevel: "Bachelor",
    entryRequirements: { acceptedQualificationLevels: ["SLQF 5", "NVQ 5"] },
  });

  const eligible = evaluateCourseRequirements(course, {
    currentQualification: "Diploma",
    qualificationLevel: "slqf-5",
  });
  assert.equal(eligible.outcome, OUTCOMES.ELIGIBLE);
  assert.ok(eligible.reasons.some((r) => r.includes("Qualification level")));

  const wrongLevel = evaluateCourseRequirements(course, {
    currentQualification: "Diploma",
    qualificationLevel: "SLQF 4",
  });
  assert.equal(wrongLevel.outcome, OUTCOMES.NOT_ELIGIBLE);

  const missingLevel = evaluateCourseRequirements(course, {
    currentQualification: "Diploma",
  });
  assert.equal(missingLevel.outcome, OUTCOMES.NEEDS_INFORMATION);
  assert.ok(missingLevel.missingInformation.includes("Qualification level is required"));
});

test("all qualification details must match together for Diploma and HND courses", () => {
  const course = makeCourse({
    name: "BSc IT Top-Up",
    awardLevel: "Bachelor",
    entryRequirements: {
      qualificationTypes: ["HND"],
      qualificationNames: ["Pearson HND"],
      acceptedAwardingBodies: ["Pearson"],
      acceptedFields: ["IT / Computing"],
      gpa: 2.5,
      minCredits: 120,
      acceptedQualificationLevels: ["SLQF 5"],
    },
  });

  const eligible = evaluateCourseRequirements(course, {
    currentQualification: "HND",
    qualificationName: "Pearson HND",
    awardingBody: "Pearson",
    fieldOfStudy: "IT / Computing",
    gpa: 3.0,
    credits: 120,
    qualificationLevel: "SLQF 5",
  });
  assert.equal(eligible.outcome, OUTCOMES.ELIGIBLE);
  assert.ok(eligible.reasons.includes("Accepts HND"));
  assert.ok(eligible.reasons.includes("Recognizes Pearson HND"));
  assert.ok(eligible.reasons.includes("Awarding body Pearson accepted"));
  assert.ok(eligible.reasons.includes("GPA 3 meets 2.5 minimum"));
  assert.ok(eligible.reasons.includes("IT / Computing background accepted"));
  assert.ok(eligible.reasons.includes("Credits 120 meets 120 minimum"));
  assert.ok(eligible.reasons.includes("Qualification level SLQF 5 accepted"));

  const diploma = evaluateCourseRequirements(course, {
    currentQualification: "Diploma",
    qualificationName: "Pearson HND",
    awardingBody: "Pearson",
    fieldOfStudy: "IT / Computing",
    gpa: 3.0,
    credits: 120,
    qualificationLevel: "SLQF 5",
  });
  assert.equal(diploma.outcome, OUTCOMES.NOT_ELIGIBLE);

  const missingDetails = evaluateCourseRequirements(course, {
    currentQualification: "HND",
  });
  assert.equal(missingDetails.outcome, OUTCOMES.NEEDS_INFORMATION);
  assert.ok(missingDetails.missingInformation.includes("Qualification name is required"));
  assert.ok(missingDetails.missingInformation.includes("Awarding body is required"));
  assert.ok(missingDetails.missingInformation.includes("GPA is required"));
  assert.ok(missingDetails.missingInformation.includes("Field of study is required"));
  assert.ok(missingDetails.missingInformation.includes("Credit value is required"));
  assert.ok(
    missingDetails.missingInformation.includes("Qualification level is required")
  );
});

test("new qualification fields count as configured requirements", () => {
  assert.equal(
    getRequirementsStatus(
      makeCourse({
        name: "Awarding Body Only",
        awardLevel: "Bachelor",
        entryRequirements: { acceptedAwardingBodies: ["Pearson"] },
      })
    ),
    REQUIREMENTS_STATUS.REQUIREMENTS_CONFIGURED
  );
  assert.equal(
    getRequirementsStatus(
      makeCourse({
        name: "Credits Only",
        awardLevel: "Bachelor",
        entryRequirements: { minCredits: 120 },
      })
    ),
    REQUIREMENTS_STATUS.REQUIREMENTS_CONFIGURED
  );
  assert.equal(
    getRequirementsStatus(
      makeCourse({
        name: "Level Only",
        awardLevel: "Bachelor",
        entryRequirements: { acceptedQualificationLevels: ["SLQF 5"] },
      })
    ),
    REQUIREMENTS_STATUS.REQUIREMENTS_CONFIGURED
  );
});

test("nextStep contains eligible higher-level courses while allLevels includes every course with status", async () => {
  const courses = [
    makeCourse({
      name: "Foundation Eligible",
      awardLevel: "Foundation",
      entryRequirements: { olPasses: 5 },
    }),
    makeCourse({
      name: "HND Eligible",
      awardLevel: "HND",
      entryRequirements: { alStream: "Any", alPasses: 2 },
    }),
    makeCourse({
      name: "Bachelor Eligible",
      awardLevel: "Bachelor",
      entryRequirements: {
        qualificationTypes: ["A/L"],
        alPasses: 2,
        acceptedFields: ["Any"],
      },
    }),
    makeCourse({
      name: "Bachelor Needs Info",
      awardLevel: "Bachelor",
      entryRequirements: {
        alStream: "Science",
        alMandatorySubjects: ["Combined Mathematics"],
      },
    }),
    makeCourse({
      name: "Diploma Not Eligible",
      awardLevel: "Diploma",
      entryRequirements: { alStream: "Commerce", alPasses: 2 },
    }),
    makeCourse({
      name: "Certificate Missing Requirements",
      awardLevel: "Certificate",
      entryRequirements: {},
    }),
  ];

  const restore = stubCourseFind(courses);
  try {
    const res = await callMatch({
      currentQualification: "A/L",
      alStream: "Science",
      alPasses: 2,
    });

    assert.equal(res.statusCode, 200);
    assert.deepEqual(
      res.body.courses.map((c) => c.name),
      ["Bachelor Eligible", "HND Eligible", "Foundation Eligible"]
    );
    assert.deepEqual(
      res.body.nextStep.map((c) => c.name),
      ["Bachelor Eligible", "HND Eligible"]
    );
    assert.equal(res.body.allLevels.length, 6);

    const statusByName = Object.fromEntries(
      res.body.allLevels.map((c) => [c.name, c.eligibilityStatus])
    );
    assert.equal(statusByName["Bachelor Eligible"], OUTCOMES.ELIGIBLE);
    assert.equal(statusByName["HND Eligible"], OUTCOMES.ELIGIBLE);
    assert.equal(statusByName["Foundation Eligible"], OUTCOMES.ELIGIBLE);
    assert.equal(statusByName["Bachelor Needs Info"], OUTCOMES.NEEDS_INFORMATION);
    assert.equal(statusByName["Diploma Not Eligible"], OUTCOMES.NOT_ELIGIBLE);
    assert.equal(
      statusByName["Certificate Missing Requirements"],
      OUTCOMES.NOT_ELIGIBLE
    );

    const missing = res.body.allLevels.find(
      (c) => c.name === "Certificate Missing Requirements"
    );
    assert.equal(
      missing.requirementsStatus,
      REQUIREMENTS_STATUS.REQUIREMENTS_MISSING
    );

    assert.equal(res.body.needsInformation.length, 1);
    assert.equal(res.body.missingRequirements.length, 1);
  } finally {
    restore();
  }
});

test("nextStep and allLevels differ for same-level or lower-level eligible courses", async () => {
  const courses = [
    makeCourse({
      name: "HND for Bachelor Holders",
      awardLevel: "HND",
      entryRequirements: {
        qualificationTypes: ["Bachelor"],
        acceptedFields: ["Any"],
      },
    }),
    makeCourse({
      name: "Master's Programme",
      awardLevel: "Master",
      entryRequirements: {
        qualificationTypes: ["Bachelor"],
        acceptedFields: ["Any"],
      },
    }),
  ];

  const restore = stubCourseFind(courses);
  try {
    const res = await callMatch({
      currentQualification: "Bachelor",
      gpa: 3.0,
      fieldOfStudy: "IT / Computing",
    });

    assert.equal(res.body.courses.length, 2);
    assert.deepEqual(
      res.body.nextStep.map((c) => c.name),
      ["Master's Programme"]
    );
    assert.equal(res.body.allLevels.length, 2);
    assert.ok(
      res.body.allLevels.every((c) => c.eligibilityStatus === OUTCOMES.ELIGIBLE)
    );
  } finally {
    restore();
  }
});

test("O/L nextStep includes eligible Foundation, Certificate and Diploma courses", async () => {
  const courses = [
    makeCourse({
      name: "Foundation",
      awardLevel: "Foundation",
      entryRequirements: { olPasses: 5 },
    }),
    makeCourse({
      name: "Certificate",
      awardLevel: "Certificate",
      entryRequirements: { olPasses: 5 },
    }),
    makeCourse({
      name: "Diploma",
      awardLevel: "Diploma",
      entryRequirements: { olPasses: 6 },
    }),
    makeCourse({
      name: "HND",
      awardLevel: "HND",
      entryRequirements: { alStream: "Any", alPasses: 2 },
    }),
  ];

  const restore = stubCourseFind(courses);
  try {
    const res = await callMatch({
      currentQualification: "O/L",
      olPasses: 6,
      olMandatorySubjects: [],
    });

    assert.deepEqual(
      res.body.nextStep.map((c) => c.name).sort(),
      ["Certificate", "Diploma", "Foundation"]
    );
    const hnd = res.body.allLevels.find((c) => c.name === "HND");
    assert.equal(hnd.eligibilityStatus, OUTCOMES.NOT_ELIGIBLE);
  } finally {
    restore();
  }
});

test("Bachelor fallback returns relevant same-level eligible alternatives when no postgraduate matches exist", async () => {
  const courses = [
    makeCourse({
      name: "Bachelor Top-Up",
      awardLevel: "Bachelor",
      entryRequirements: { openEntry: true },
    }),
    makeCourse({
      name: "MSc in Information Technology",
      awardLevel: "Master",
      entryRequirements: { qualificationTypes: ["Bachelor"], gpa: 3.5, acceptedFields: ["Any"] },
    }),
  ];

  const restore = stubCourseFind(courses);
  try {
    const res = await callMatch({
      currentQualification: "Bachelor",
      gpa: 2.8,
      fieldOfStudy: "IT / Computing",
    });
    assert.equal(res.body.nextStep.length, 0);
    assert.deepEqual(
      res.body.suggestions.map((c) => c.name),
      ["Bachelor Top-Up"]
    );
  } finally {
    restore();
  }
});

test("Bachelor fallback returns no suggestions when only unrelated lower-level courses exist", async () => {
  const courses = [
    makeCourse({
      name: "Foundation in IT",
      awardLevel: "Foundation",
      entryRequirements: { olPasses: 5 },
    }),
    makeCourse({
      name: "Certificate in IT",
      awardLevel: "Certificate",
      entryRequirements: { olPasses: 5 },
    }),
    makeCourse({
      name: "Diploma in Business",
      awardLevel: "Diploma",
      entryRequirements: { olPasses: 6 },
    }),
  ];

  const restore = stubCourseFind(courses);
  try {
    const res = await callMatch({
      currentQualification: "Bachelor",
      gpa: 2.5,
      fieldOfStudy: "Business / Management",
    });
    assert.equal(res.body.nextStep.length, 0);
    assert.equal(res.body.suggestions.length, 0);
  } finally {
    restore();
  }
});

test("A/L fallback suggestions exclude Foundation and Certificate lower-level courses", async () => {
  const courses = [
    makeCourse({
      name: "Foundation in IT",
      awardLevel: "Foundation",
      entryRequirements: { olPasses: 5 },
    }),
    makeCourse({
      name: "Certificate in IT",
      awardLevel: "Certificate",
      entryRequirements: { olPasses: 5 },
    }),
    makeCourse({
      name: "Diploma in IT",
      awardLevel: "Diploma",
      entryRequirements: { qualificationTypes: ["A/L"], alPasses: 2 },
    }),
    makeCourse({
      name: "HND in Computing",
      awardLevel: "HND",
      entryRequirements: {
        minimumQualification: "A/L",
        alStream: "Any",
        alPasses: 3,
      },
    }),
  ];

  const restore = stubCourseFind(courses);
  try {
    // Only 2 passes: Diploma is nextStep (eligible), HND is NOT_ELIGIBLE;
    // since nextStep is non-empty, fallback suggestions is empty.
    const res = await callMatch({
      currentQualification: "A/L",
      alStream: "Any",
      alPasses: 2,
    });
    assert.equal(res.body.nextStep.length, 1);
    assert.equal(res.body.suggestions.length, 0);

    // 1 pass, no nextStep, only Foundation/Certificate open entry -> excluded for A/L
    const lowPasses = await callMatch({
      currentQualification: "A/L",
      alStream: "Any",
      alPasses: 1,
    });
    assert.equal(lowPasses.body.suggestions.length, 0);
  } finally {
    restore();
  }
});

test("postgraduate award levels are supported as eligible next-step pathways", async () => {
  const courses = [
    makeCourse({
      name: "Postgraduate Diploma in IT",
      awardLevel: "Postgraduate Diploma",
      entryRequirements: { qualificationTypes: ["Bachelor"], acceptedFields: ["Any"] },
    }),
    makeCourse({
      name: "Master of Information Technology",
      awardLevel: "Master",
      entryRequirements: { qualificationTypes: ["Bachelor"], acceptedFields: ["Any"] },
    }),
    makeCourse({
      name: "PhD in Computer Science",
      awardLevel: "PhD",
      entryRequirements: { qualificationTypes: ["Bachelor"], acceptedFields: ["Any"] },
    }),
  ];

  const restore = stubCourseFind(courses);
  try {
    const res = await callMatch({
      currentQualification: "Bachelor",
      gpa: 3.2,
      fieldOfStudy: "IT / Computing",
    });
    assert.equal(res.body.count, 3);
    assert.deepEqual(
      res.body.nextStep.map((c) => c.name).sort(),
      [
        "Master of Information Technology",
        "PhD in Computer Science",
        "Postgraduate Diploma in IT",
      ]
    );
    assert.ok(
      res.body.allLevels.every((c) => c.eligibilityStatus === OUTCOMES.ELIGIBLE)
    );
  } finally {
    restore();
  }
});

test("free-text otherRequirements alongside passing structured requirements yields NEEDS_INFORMATION", async () => {
  const hnd = makeCourse({
    name: "HND in Computing",
    awardLevel: "HND",
    entryRequirements: {
      alStream: "Any",
      alPasses: 2,
      otherRequirements: "Pass in Mathematics at O/L",
    },
  });

  const restore = stubCourseFind([hnd]);
  try {
    const res = await callMatch({
      currentQualification: "A/L",
      alStream: "Commerce",
      alPasses: 2,
    });

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.count, 0);
    assert.equal(res.body.nextStep.length, 0);
    assert.equal(res.body.needsInformation.length, 1);
    assert.equal(res.body.needsInformation[0].name, "HND in Computing");
    assert.ok(
      res.body.needsInformation[0].missingInformation.includes(
        "Manual verification required: Pass in Mathematics at O/L"
      )
    );
    assert.equal(res.body.allLevels[0].eligibilityStatus, OUTCOMES.NEEDS_INFORMATION);
  } finally {
    restore();
  }
});

test("failing structured requirements remain NOT_ELIGIBLE even when otherRequirements is present", () => {
  const hnd = makeCourse({
    name: "HND in Computing",
    awardLevel: "HND",
    entryRequirements: {
      alStream: "Any",
      alPasses: 2,
      otherRequirements: "Pass in Mathematics at O/L",
    },
  });

  const result = evaluateCourseRequirements(hnd, {
    currentQualification: "A/L",
    alStream: "Commerce",
    alPasses: 1,
  });

  assert.equal(result.outcome, OUTCOMES.NOT_ELIGIBLE);
  assert.equal(result.isMatch, false);
});

test("whitespace-only or empty otherRequirements does not trigger manual verification", () => {
  const blankOtherOnly = makeCourse({
    name: "Blank Other",
    awardLevel: "Certificate",
    entryRequirements: { otherRequirements: "   " },
  });
  assert.equal(
    getRequirementsStatus(blankOtherOnly),
    REQUIREMENTS_STATUS.REQUIREMENTS_MISSING
  );

  const structuredWithBlankOther = makeCourse({
    name: "Structured With Blank Other",
    awardLevel: "HND",
    entryRequirements: {
      alStream: "Any",
      alPasses: 2,
      otherRequirements: "   ",
    },
  });
  const result = evaluateCourseRequirements(structuredWithBlankOther, {
    currentQualification: "A/L",
    alStream: "Any",
    alPasses: 2,
  });
  assert.equal(result.outcome, OUTCOMES.ELIGIBLE);
  assert.equal(result.isMatch, true);
});

test("minimumQualification enforces minimum entry level and rejects lower qualifications", () => {
  const course = makeCourse({
    name: "HND in Software Engineering",
    awardLevel: "HND",
    entryRequirements: {
      minimumQualification: "A/L",
      alPasses: 2,
    },
  });

  assert.equal(
    getRequirementsStatus(course),
    REQUIREMENTS_STATUS.REQUIREMENTS_CONFIGURED
  );

  const ol = evaluateCourseRequirements(course, {
    currentQualification: "O/L",
    olPasses: 9,
  });
  assert.equal(ol.outcome, OUTCOMES.NOT_ELIGIBLE);

  const al = evaluateCourseRequirements(course, {
    currentQualification: "A/L",
    alPasses: 2,
  });
  assert.equal(al.outcome, OUTCOMES.ELIGIBLE);
  assert.ok(al.reasons.includes("Meets minimum qualification (A/L)"));

  const diploma = evaluateCourseRequirements(course, {
    currentQualification: "Diploma",
  });
  assert.equal(diploma.outcome, OUTCOMES.ELIGIBLE);
});

test("higher qualifications do not bypass mandatory A/L stream or subject prerequisites", () => {
  const engineering = makeCourse({
    name: "BSc (Hons) Engineering",
    awardLevel: "Bachelor",
    entryRequirements: {
      alStream: "Physical Science",
      alPasses: 2,
      alMandatorySubjects: ["Combined Mathematics"],
      alSubjectCombinations: [["Combined Mathematics", "Physics"]],
    },
  });

  const diplomaWithoutAL = evaluateCourseRequirements(engineering, {
    currentQualification: "Diploma",
    gpa: 3.5,
    fieldOfStudy: "IT / Computing",
  });
  assert.equal(diplomaWithoutAL.outcome, OUTCOMES.NEEDS_INFORMATION);

  const diplomaWrongStream = evaluateCourseRequirements(engineering, {
    currentQualification: "Diploma",
    alStream: "Commerce",
    alPasses: 3,
    alSubjects: ["Accounting", "Economics", "Business Studies"],
  });
  assert.equal(diplomaWrongStream.outcome, OUTCOMES.NOT_ELIGIBLE);

  const diplomaWithAL = evaluateCourseRequirements(engineering, {
    currentQualification: "Diploma",
    alStream: "Physical Science",
    alPasses: 3,
    alSubjects: ["Combined Mathematics", "Physics", "Chemistry"],
  });
  assert.equal(diplomaWithAL.outcome, OUTCOMES.ELIGIBLE);
});

test("O/L and A/L students cannot unlock GPA-only Bachelor courses even if gpa is sent", () => {
  const bachelor = makeCourse({
    name: "BSc in Computer Science",
    awardLevel: "Bachelor",
    entryRequirements: {
      gpa: 2.0,
      acceptedFields: ["Any"],
    },
  });

  const ol = evaluateCourseRequirements(bachelor, {
    currentQualification: "O/L",
    olPasses: 6,
  });
  assert.equal(ol.outcome, OUTCOMES.NOT_ELIGIBLE);

  const alWithGpaSpoof = evaluateCourseRequirements(bachelor, {
    currentQualification: "A/L",
    alStream: "Physical Science",
    alPasses: 1,
    gpa: 2.0,
    fieldOfStudy: "Any",
  });
  assert.equal(alWithGpaSpoof.outcome, OUTCOMES.NOT_ELIGIBLE);
});

test("Any in acceptedFields does not override specific field or requiredField restrictions", () => {
  const csCourse = makeCourse({
    name: "BSc (Hons) Computer Science",
    awardLevel: "Bachelor",
    entryRequirements: {
      qualificationTypes: ["Diploma", "HND"],
      gpa: 2.5,
      acceptedFields: ["IT / Computing", "Software Engineering", "Any"],
      requiredField: "IT / Computing",
    },
  });

  const matchingField = evaluateCourseRequirements(csCourse, {
    currentQualification: "Diploma",
    gpa: 3.0,
    fieldOfStudy: "IT / Computing",
  });
  assert.equal(matchingField.outcome, OUTCOMES.ELIGIBLE);
  assert.ok(matchingField.reasons.includes("IT / Computing background accepted"));

  const matchingSecondaryField = evaluateCourseRequirements(csCourse, {
    currentQualification: "HND",
    gpa: 3.0,
    fieldOfStudy: "Software Engineering",
  });
  assert.equal(matchingSecondaryField.outcome, OUTCOMES.ELIGIBLE);

  const wrongField = evaluateCourseRequirements(csCourse, {
    currentQualification: "Diploma",
    gpa: 3.0,
    fieldOfStudy: "Arts / Humanities",
  });
  assert.equal(wrongField.outcome, OUTCOMES.NOT_ELIGIBLE);

  const studentSentAny = evaluateCourseRequirements(csCourse, {
    currentQualification: "Diploma",
    gpa: 3.0,
    fieldOfStudy: "Any",
  });
  assert.equal(studentSentAny.outcome, OUTCOMES.NEEDS_INFORMATION);
  assert.ok(studentSentAny.missingInformation.includes("Field of study is required"));
});

test("explicit acceptsAnyField flag allows any field of study", () => {
  const openFieldCourse = makeCourse({
    name: "MBA",
    awardLevel: "Master",
    entryRequirements: {
      qualificationTypes: ["Bachelor"],
      gpa: 2.5,
      acceptsAnyField: true,
      acceptedFields: ["Business / Management", "Any"],
    },
  });

  const artsHolder = evaluateCourseRequirements(openFieldCourse, {
    currentQualification: "Bachelor",
    gpa: 3.0,
    fieldOfStudy: "Arts / Humanities",
  });
  assert.equal(artsHolder.outcome, OUTCOMES.ELIGIBLE);
  assert.ok(artsHolder.reasons.includes("Any field accepted"));
});

test("A/L students match Bachelor courses with structured A/L rules without GPA or fieldOfStudy", async () => {
  const bscIT = makeCourse({
    name: "BSc (Hons) in Information Technology",
    awardLevel: "Bachelor",
    entryRequirements: {
      alStream: "Any",
      alPasses: 3,
      gpa: 2.0,
      acceptedFields: ["IT / Computing"],
    },
  });

  const restore = stubCourseFind([bscIT]);
  try {
    const eligible = await callMatch({
      currentQualification: "A/L",
      alStream: "Commerce",
      alPasses: 3,
    });
    assert.equal(eligible.statusCode, 200);
    assert.equal(eligible.body.count, 1);
    assert.equal(eligible.body.nextStep.length, 1);
    assert.equal(eligible.body.nextStep[0].name, "BSc (Hons) in Information Technology");

    const tooFewPasses = await callMatch({
      currentQualification: "A/L",
      alStream: "Commerce",
      alPasses: 2,
    });
    assert.equal(tooFewPasses.body.count, 0);
    assert.equal(tooFewPasses.body.needsInformation.length, 0);
  } finally {
    restore();
  }
});

test("verified A/L pass conditions in free text are normalized for A/L to Bachelor matching", () => {
  const bscMaritime = makeCourse({
    name: "BSc in Maritime Studies",
    awardLevel: "Bachelor",
    entryRequirements: {
      gpa: 2.0,
      acceptedFields: ["Any"],
      otherRequirements: "3 passes in A/L (any stream)",
    },
  });

  const eligible = evaluateCourseRequirements(bscMaritime, {
    currentQualification: "A/L",
    alStream: "Arts",
    alPasses: 3,
  });
  assert.equal(eligible.outcome, OUTCOMES.ELIGIBLE);
  assert.ok(eligible.reasons.includes("3+ A/L passes"));

  const insufficient = evaluateCourseRequirements(bscMaritime, {
    currentQualification: "A/L",
    alStream: "Arts",
    alPasses: 2,
  });
  assert.equal(insufficient.outcome, OUTCOMES.NOT_ELIGIBLE);

  const compoundCourse = makeCourse({
    name: "BSc in Defence and Strategic Studies",
    awardLevel: "Bachelor",
    entryRequirements: {
      gpa: 2.0,
      acceptedFields: ["Any"],
      otherRequirements: "3 passes in A/L + defence clearance",
    },
  });

  const needsVerification = evaluateCourseRequirements(compoundCourse, {
    currentQualification: "A/L",
    alStream: "Science",
    alPasses: 3,
  });
  assert.equal(needsVerification.outcome, OUTCOMES.NEEDS_INFORMATION);
  assert.ok(
    needsVerification.missingInformation.includes(
      "Manual verification required: defence clearance"
    )
  );

  const failedPasses = evaluateCourseRequirements(compoundCourse, {
    currentQualification: "A/L",
    alStream: "Science",
    alPasses: 2,
  });
  assert.equal(failedPasses.outcome, OUTCOMES.NOT_ELIGIBLE);
});

test("acceptHigherQualifications enables hierarchical qualification type acceptance", () => {
  const course = makeCourse({
    name: "BSc in Computing",
    awardLevel: "Bachelor",
    entryRequirements: {
      qualificationTypes: ["A/L"],
      acceptHigherQualifications: true,
      alPasses: 2,
    },
  });

  assert.equal(
    evaluateCourseRequirements(course, { currentQualification: "O/L", olPasses: 9 }).outcome,
    OUTCOMES.NOT_ELIGIBLE
  );
  assert.equal(
    evaluateCourseRequirements(course, { currentQualification: "A/L", alPasses: 2 }).outcome,
    OUTCOMES.ELIGIBLE
  );

  const diploma = evaluateCourseRequirements(course, {
    currentQualification: "Diploma",
  });
  assert.equal(diploma.outcome, OUTCOMES.ELIGIBLE);
  assert.ok(diploma.reasons.some((r) => r.includes("Diploma accepted")));
});

test("acceptHigherQualifications false preserves exact qualificationTypes list", () => {
  const topUp = makeCourse({
    name: "BSc Top-Up",
    awardLevel: "Bachelor",
    entryRequirements: {
      qualificationTypes: ["HND", "Diploma"],
      acceptHigherQualifications: false,
    },
  });

  assert.equal(
    evaluateCourseRequirements(topUp, { currentQualification: "HND" }).outcome,
    OUTCOMES.ELIGIBLE
  );
  assert.equal(
    evaluateCourseRequirements(topUp, { currentQualification: "Bachelor" }).outcome,
    OUTCOMES.NOT_ELIGIBLE
  );
});

test("acceptHigherQualifications still enforces mandatory A/L subject prerequisites", () => {
  const eng = makeCourse({
    name: "BSc Engineering",
    awardLevel: "Bachelor",
    entryRequirements: {
      qualificationTypes: ["A/L"],
      acceptHigherQualifications: true,
      alStream: "Physical Science",
      alPasses: 2,
      alMandatorySubjects: ["Combined Mathematics"],
    },
  });

  assert.equal(
    evaluateCourseRequirements(eng, { currentQualification: "Diploma" }).outcome,
    OUTCOMES.NEEDS_INFORMATION
  );
  assert.equal(
    evaluateCourseRequirements(eng, {
      currentQualification: "Diploma",
      alStream: "Physical Science",
      alSubjects: ["Combined Mathematics", "Physics"],
    }).outcome,
    OUTCOMES.ELIGIBLE
  );
});

test("broad Science and Technology student streams match specific stream courses when subjects match", () => {
  const engineering = makeCourse({
    name: "BSc (Hons) Engineering",
    awardLevel: "Bachelor",
    entryRequirements: {
      alStream: "Physical Science",
      alPasses: 3,
      alMandatorySubjects: ["Combined Mathematics"],
      alSubjectCombinations: [["Combined Mathematics", "Physics"]],
    },
  });

  const nursing = makeCourse({
    name: "BSc in Nursing",
    awardLevel: "Bachelor",
    entryRequirements: {
      alStream: "Biological Science",
      alPasses: 3,
      alMandatorySubjects: ["Biology"],
    },
  });

  // Broad "Science" student with Combined Maths + Physics matches Engineering, not Nursing
  const sciencePhysicalStudent = {
    currentQualification: "A/L",
    alStream: "Science",
    alPasses: 3,
    alSubjects: ["Combined Mathematics", "Physics", "Chemistry"],
  };
  assert.equal(
    evaluateCourseRequirements(engineering, sciencePhysicalStudent).outcome,
    OUTCOMES.ELIGIBLE
  );
  assert.equal(
    evaluateCourseRequirements(nursing, sciencePhysicalStudent).outcome,
    OUTCOMES.NOT_ELIGIBLE
  );

  // Broad "Technology" student matches Biosystems Technology course
  const agriTech = makeCourse({
    name: "BTech in Biosystems",
    awardLevel: "Bachelor",
    entryRequirements: {
      alStream: "Biosystems Technology",
      alPasses: 2,
      alMandatorySubjects: ["Biosystems Technology"],
    },
  });
  assert.equal(
    evaluateCourseRequirements(agriTech, {
      currentQualification: "A/L",
      alStream: "Technology",
      alPasses: 2,
      alSubjects: ["Bio Systems Technology", "Science for Technology"],
    }).outcome,
    OUTCOMES.ELIGIBLE
  );
});

test("Sri Lankan A/L and O/L subject aliases normalize consistently", () => {
  const courseWithAliases = makeCourse({
    name: "BSc Engineering",
    awardLevel: "Bachelor",
    entryRequirements: {
      alStream: "Physical Science",
      alPasses: 2,
      alMandatorySubjects: ["Combined Maths"],
      alSubjectCombinations: [["Combined Maths", "Physics"]],
    },
  });

  assert.equal(
    evaluateCourseRequirements(courseWithAliases, {
      currentQualification: "A/L",
      alStream: "Physical Science",
      alPasses: 3,
      alSubjects: ["Combined Mathematics", "Physics", "Chemistry"],
    }).outcome,
    OUTCOMES.ELIGIBLE
  );

  const olCourse = makeCourse({
    name: "Diploma in IT",
    awardLevel: "Diploma",
    entryRequirements: {
      olPasses: 6,
      olMandatorySubjects: ["Maths", "English Language"],
    },
  });
  assert.equal(
    evaluateCourseRequirements(olCourse, {
      currentQualification: "O/L",
      olPasses: 6,
      olMandatorySubjects: ["Mathematics", "English"],
    }).outcome,
    OUTCOMES.ELIGIBLE
  );
});

test("matchCourses rejects invalid currentQualification and strips cross-type fields", async () => {
  const invalidQual = await callMatch({ currentQualification: "InvalidLevel" });
  assert.equal(invalidQual.statusCode, 400);
  assert.equal(invalidQual.body.success, false);
  assert.ok(invalidQual.body.message.includes("Invalid current qualification"));

  const bachelorCourse = makeCourse({
    name: "BSc in IT",
    awardLevel: "Bachelor",
    entryRequirements: { gpa: 2.0, acceptedFields: ["Any"] },
  });
  const alCourse = makeCourse({
    name: "HND in Computing",
    awardLevel: "HND",
    entryRequirements: { alStream: "Science", alPasses: 2 },
  });

  const restore = stubCourseFind([bachelorCourse, alCourse]);
  try {
    const alWithGpa = await callMatch({
      currentQualification: "A/L",
      alStream: "Physical Science",
      alPasses: 1,
      gpa: 2.0,
      fieldOfStudy: "Any",
    });
    assert.equal(alWithGpa.statusCode, 200);
    assert.equal(alWithGpa.body.count, 0);

    const olWithAL = await callMatch({
      currentQualification: "O/L",
      olPasses: 6,
      alStream: "Science",
      alPasses: 3,
    });
    assert.equal(olWithAL.statusCode, 200);
    assert.equal(olWithAL.body.count, 0);
  } finally {
    restore();
  }
});

test("Course schema rejects contradictory openEntry with structured requirements", () => {
  const contradictory = new Course({
    name: "Contradictory Course",
    institution: new mongoose.Types.ObjectId(),
    awardLevel: "Certificate",
    entryRequirements: {
      openEntry: true,
      olPasses: 9,
    },
  });

  const error = contradictory.validateSync();
  assert.ok(error);
  assert.ok(error.errors.entryRequirements);

  const validOpen = new Course({
    name: "Valid Open Course",
    institution: new mongoose.Types.ObjectId(),
    awardLevel: "Certificate",
    entryRequirements: {
      openEntry: true,
    },
  });
  assert.equal(validOpen.validateSync(), undefined);
});

test("postgraduate student qualifications are accepted and progress to PhD", async () => {
  const courses = [
    makeCourse({
      name: "MSc in Data Science",
      awardLevel: "Master",
      entryRequirements: {
        qualificationTypes: ["Bachelor", "Postgraduate Diploma"],
        gpa: 2.5,
        acceptedFields: ["IT / Computing"],
      },
    }),
    makeCourse({
      name: "PhD in Computer Science",
      awardLevel: "PhD",
      entryRequirements: {
        qualificationTypes: ["Master"],
        minimumQualification: "Master",
        gpa: 3.0,
        acceptedFields: ["IT / Computing"],
      },
    }),
  ];

  const restore = stubCourseFind(courses);
  try {
    const masterRes = await callMatch({
      currentQualification: "Master",
      gpa: 3.5,
      fieldOfStudy: "IT / Computing",
    });
    assert.equal(masterRes.statusCode, 200);
    assert.deepEqual(
      masterRes.body.nextStep.map((c) => c.name),
      ["PhD in Computer Science"]
    );

    const pgDipRes = await callMatch({
      currentQualification: "Postgraduate Diploma",
      gpa: 3.0,
      fieldOfStudy: "IT / Computing",
    });
    assert.equal(pgDipRes.statusCode, 200);
    assert.equal(pgDipRes.body.count, 1);
    assert.equal(pgDipRes.body.courses[0].name, "MSc in Data Science");

    const bachelorRes = await callMatch({
      currentQualification: "Bachelor",
      gpa: 3.5,
      fieldOfStudy: "IT / Computing",
    });
    assert.equal(bachelorRes.statusCode, 200);
    assert.deepEqual(
      bachelorRes.body.nextStep.map((c) => c.name),
      ["MSc in Data Science"]
    );
  } finally {
    restore();
  }
});

test("Course schema supports Postgraduate Diploma, Master and PhD in qualificationTypes and minimumQualification", () => {
  const phdCourse = new Course({
    name: "PhD in Engineering",
    institution: new mongoose.Types.ObjectId(),
    awardLevel: "PhD",
    entryRequirements: {
      qualificationTypes: ["Postgraduate Diploma", "Master", "PhD"],
      minimumQualification: "Master",
      gpa: 3.0,
    },
  });
  assert.equal(phdCourse.validateSync(), undefined);
});
