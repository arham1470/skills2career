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
