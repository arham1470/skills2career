const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const Course = require("../models/Course");
const { matchCourses } = require("../controllers/careerPathwayController");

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
    const isSuggestionQuery = Boolean(query && query.$or);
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

test("suggestions are returned from O/L-entry courses when no direct match exists", async () => {
  const suggestion = makeCourse({
    name: "Foundation in IT",
    awardLevel: "Foundation",
    entryRequirements: { olPasses: 5 },
  });

  const restore = stubCourseFind([], [suggestion]);
  try {
    const res = await callMatch({
      currentQualification: "Bachelor",
      fieldOfStudy: "IT / Computing",
    });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.count, 0);
    assert.equal(res.body.suggestions.length, 1);
    assert.equal(res.body.suggestions[0].name, "Foundation in IT");
  } finally {
    restore();
  }
});

test("eligible pathways are matched regardless of strict award-level progression", async () => {
  const courses = [
    makeCourse({
      name: "HND in Computing",
      awardLevel: "HND",
      entryRequirements: { alStream: "Any", alPasses: 2 },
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
      name: "O/L Course With GPA",
      awardLevel: "Certificate",
      entryRequirements: { olPasses: 5, gpa: 2.0 },
    }),
    makeCourse({
      name: "O/L Course With Field",
      awardLevel: "Certificate",
      entryRequirements: { olPasses: 5, requiredField: "Science" },
    }),
    makeCourse({
      name: "Explicit O/L Course With GPA",
      awardLevel: "Certificate",
      entryRequirements: { qualificationTypes: ["O/L"], olPasses: 5, gpa: 2.0 },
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
    // Missing required GPA/field must not be treated as satisfied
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
      gpa: 2.5,
      fieldOfStudy: "Science",
    });
    assert.equal(satisfied.body.count, 3);
    assert.equal(
      satisfied.body.courses.some(
        (c) => c.name === "Explicit O/L Course With Named Qualification"
      ),
      false
    );
  } finally {
    restore();
  }
});

test("fallback suggestions respect O/L eligibility", async () => {
  const suggestionsPool = [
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

  const restore = stubCourseFind([], suggestionsPool);
  try {
    const partial = await callMatch({
      currentQualification: "O/L",
      olPasses: 5,
      olMandatorySubjects: ["Mathematics"],
    });
    assert.equal(partial.body.count, 0);
    assert.deepEqual(
      partial.body.suggestions.map((c) => c.name),
      ["Foundation A"]
    );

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
