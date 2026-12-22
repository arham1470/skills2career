const Course = require("../models/Course");

const OUTCOMES = {
  ELIGIBLE: "ELIGIBLE",
  NOT_ELIGIBLE: "NOT_ELIGIBLE",
  NEEDS_INFORMATION: "NEEDS_INFORMATION",
};

function mergeOutcome(current, next) {
  if (current === OUTCOMES.NOT_ELIGIBLE || next === OUTCOMES.NOT_ELIGIBLE) {
    return OUTCOMES.NOT_ELIGIBLE;
  }
  if (current === OUTCOMES.NEEDS_INFORMATION || next === OUTCOMES.NEEDS_INFORMATION) {
    return OUTCOMES.NEEDS_INFORMATION;
  }
  return OUTCOMES.ELIGIBLE;
}

function toFiniteNumber(value) {
  if (value === null || value === undefined || value === "") return null;
  const num = typeof value === "number" ? value : Number(value);
  return Number.isFinite(num) ? num : null;
}

function normalizeSubject(subject) {
  return String(subject).trim().toLowerCase();
}

const STREAM_ALIASES = {
  "arts": "arts",
  "commerce": "commerce",
  "science": "science",
  "biological science": "biological science",
  "bio science": "biological science",
  "physical science": "physical science",
  "technology": "technology",
  "engineering technology": "engineering technology",
  "engineering tech": "engineering technology",
  "biosystems technology": "biosystems technology",
  "bio systems technology": "biosystems technology",
  "any": "any",
};

function canonicalStream(stream) {
  if (typeof stream !== "string") return null;
  const normalized = stream
    .trim()
    .toLowerCase()
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ");
  if (!normalized) return null;
  return STREAM_ALIASES[normalized] || normalized;
}

function streamMatches(requiredStream, studentStream) {
  const required = canonicalStream(requiredStream);
  if (!required || required === "any") return true;

  const student = canonicalStream(studentStream);
  if (!student) return false;
  if (required === student) return true;

  // Broad streams cover their specific Sri Lankan stream variants
  if (required === "science") {
    return student === "biological science" || student === "physical science";
  }
  if (required === "technology") {
    return student === "engineering technology" || student === "biosystems technology";
  }
  return false;
}

function hasOLRequirements(req) {
  return (
    req.olPasses != null ||
    (Array.isArray(req.olMandatorySubjects) && req.olMandatorySubjects.length > 0)
  );
}

function hasALRequirements(req) {
  return Boolean(
    req.alStream ||
      req.alPasses != null ||
      (Array.isArray(req.alMandatorySubjects) && req.alMandatorySubjects.length > 0) ||
      (Array.isArray(req.alSubjectCombinations) && req.alSubjectCombinations.length > 0)
  );
}

function eligibleResult(reasons = []) {
  return { outcome: OUTCOMES.ELIGIBLE, reasons, missingInformation: [] };
}

function notEligibleResult() {
  return { outcome: OUTCOMES.NOT_ELIGIBLE, reasons: [], missingInformation: [] };
}

function needsInformationResult(message) {
  return {
    outcome: OUTCOMES.NEEDS_INFORMATION,
    reasons: [],
    missingInformation: [message],
  };
}

function createAccumulator() {
  let outcome = OUTCOMES.ELIGIBLE;
  const reasons = [];
  const missingInformation = [];

  return {
    apply(result) {
      outcome = mergeOutcome(outcome, result.outcome);
      if (Array.isArray(result.reasons)) reasons.push(...result.reasons);
      if (Array.isArray(result.missingInformation)) {
        for (const message of result.missingInformation) {
          if (!missingInformation.includes(message)) missingInformation.push(message);
        }
      }
    },
    result() {
      return { outcome, reasons, missingInformation };
    },
  };
}

/**
 * Evaluate O/L admission conditions.
 * Missing or invalid information produces NEEDS_INFORMATION, never success.
 */
function evaluateOLRequirements(req, student) {
  const acc = createAccumulator();

  if (req.olPasses != null) {
    const rawPasses = student.olPasses;
    const userPasses = toFiniteNumber(rawPasses);
    const isMissing =
      rawPasses === null ||
      rawPasses === undefined ||
      rawPasses === "" ||
      userPasses == null ||
      userPasses < 0 ||
      userPasses > 9;

    if (isMissing) {
      acc.apply(needsInformationResult("O/L pass count is required"));
    } else if (userPasses < req.olPasses) {
      acc.apply(notEligibleResult());
    } else {
      acc.apply(eligibleResult([`${req.olPasses}+ O/L passes`]));
    }
  }

  const mandatorySubjects = Array.isArray(req.olMandatorySubjects)
    ? req.olMandatorySubjects.map(normalizeSubject).filter(Boolean)
    : [];

  if (mandatorySubjects.length > 0) {
    if (
      !Array.isArray(student.olMandatorySubjects) ||
      student.olMandatorySubjects.length === 0
    ) {
      acc.apply(needsInformationResult("O/L subjects are required"));
    } else {
      const userSubjects = student.olMandatorySubjects
        .map(normalizeSubject)
        .filter(Boolean);
      if (!mandatorySubjects.every((subject) => userSubjects.includes(subject))) {
        acc.apply(notEligibleResult());
      } else {
        acc.apply(
          eligibleResult([`Required subjects: ${req.olMandatorySubjects.join(", ")}`])
        );
      }
    }
  }

  return acc.result();
}

/**
 * Evaluate A/L admission conditions.
 * Missing or invalid information produces NEEDS_INFORMATION, never success.
 */
function evaluateALRequirements(req, student) {
  const acc = createAccumulator();

  if (req.alStream && canonicalStream(req.alStream) !== "any") {
    if (canonicalStream(student.alStream) == null) {
      acc.apply(needsInformationResult("A/L stream is required"));
    } else if (!streamMatches(req.alStream, student.alStream)) {
      acc.apply(notEligibleResult());
    } else {
      acc.apply(eligibleResult([`${req.alStream} stream`]));
    }
  }

  if (req.alPasses != null) {
    const rawPasses = student.alPasses;
    const userPasses = toFiniteNumber(rawPasses);
    const isMissing =
      rawPasses === null ||
      rawPasses === undefined ||
      rawPasses === "" ||
      userPasses == null ||
      userPasses < 0 ||
      userPasses > 4;

    if (isMissing) {
      acc.apply(needsInformationResult("A/L pass count is required"));
    } else if (userPasses < req.alPasses) {
      acc.apply(notEligibleResult());
    } else {
      acc.apply(eligibleResult([`${req.alPasses}+ A/L passes`]));
    }
  }

  const mandatorySubjects = Array.isArray(req.alMandatorySubjects)
    ? req.alMandatorySubjects.map(normalizeSubject).filter(Boolean)
    : [];

  if (mandatorySubjects.length > 0) {
    if (!Array.isArray(student.alSubjects) || student.alSubjects.length === 0) {
      acc.apply(needsInformationResult("A/L subjects are required"));
    } else {
      const userSubjects = student.alSubjects.map(normalizeSubject).filter(Boolean);
      if (!mandatorySubjects.every((subject) => userSubjects.includes(subject))) {
        acc.apply(notEligibleResult());
      } else {
        acc.apply(
          eligibleResult([`Required subjects: ${req.alMandatorySubjects.join(", ")}`])
        );
      }
    }
  }

  const combinations = Array.isArray(req.alSubjectCombinations)
    ? req.alSubjectCombinations
        .filter((combo) => Array.isArray(combo) && combo.length > 0)
        .map((combo) => combo.map(normalizeSubject).filter(Boolean))
        .filter((combo) => combo.length > 0)
    : [];

  if (combinations.length > 0) {
    if (!Array.isArray(student.alSubjects) || student.alSubjects.length === 0) {
      acc.apply(needsInformationResult("A/L subjects are required"));
    } else {
      const userSubjects = student.alSubjects.map(normalizeSubject).filter(Boolean);
      const matchedCombination = combinations.find((combo) =>
        combo.every((subject) => userSubjects.includes(subject))
      );
      if (!matchedCombination) {
        acc.apply(notEligibleResult());
      } else {
        acc.apply(
          eligibleResult([`Subject combination: ${matchedCombination.join(" + ")}`])
        );
      }
    }
  }

  return acc.result();
}

function evaluateQualificationTypeRequirement(acceptedTypes, currentQualification) {
  if (!Array.isArray(acceptedTypes) || acceptedTypes.length === 0) {
    return eligibleResult();
  }
  if (
    !acceptedTypes.includes(currentQualification) &&
    !acceptedTypes.includes("Any")
  ) {
    return notEligibleResult();
  }
  return eligibleResult([`Accepts ${currentQualification}`]);
}

function evaluateQualificationNameRequirement(acceptedNames, rawName) {
  if (!Array.isArray(acceptedNames) || acceptedNames.length === 0) {
    return eligibleResult();
  }

  const providedName = typeof rawName === "string" ? rawName.trim() : "";
  if (!providedName) {
    return needsInformationResult("Qualification name is required");
  }

  const normalizedAccepted = acceptedNames.map((name) =>
    String(name).trim().toLowerCase()
  );
  if (!normalizedAccepted.includes(providedName.toLowerCase())) {
    return notEligibleResult();
  }

  return eligibleResult([`Recognizes ${providedName}`]);
}

function evaluateGPARequirement(requiredGpa, rawGpa) {
  const gpaValue = toFiniteNumber(rawGpa);
  const isMissing =
    rawGpa === null ||
    rawGpa === undefined ||
    rawGpa === "" ||
    gpaValue == null ||
    gpaValue < 0 ||
    gpaValue > 4;

  if (isMissing) {
    return needsInformationResult("GPA is required");
  }
  if (gpaValue < requiredGpa) {
    return notEligibleResult();
  }
  return eligibleResult([`GPA ${gpaValue} meets ${requiredGpa} minimum`]);
}

function evaluateFieldRequirement(fields, rawField) {
  const acceptedFields =
    Array.isArray(fields) && fields.length > 0 ? fields : ["Any"];
  const providedField = typeof rawField === "string" ? rawField.trim() : "";
  const acceptsAny = acceptedFields.includes("Any");

  if (acceptsAny) {
    return eligibleResult(providedField ? ["Any field accepted"] : []);
  }

  if (!providedField) {
    return needsInformationResult("Field of study is required");
  }
  if (!acceptedFields.includes(providedField)) {
    return notEligibleResult();
  }
  return eligibleResult([`${providedField} background accepted`]);
}

/**
 * Evaluate a single course against a student's qualification details.
 * Returns an explicit outcome: ELIGIBLE, NOT_ELIGIBLE or NEEDS_INFORMATION.
 */
function evaluateCourseRequirements(course, student) {
  const {
    currentQualification,
    olPasses,
    olMandatorySubjects,
    alStream,
    alPasses,
    alSubjects,
    gpa,
    fieldOfStudy,
    qualificationName,
  } = student;

  const req = course.entryRequirements || {};
  const acc = createAccumulator();

  // Does this course have explicit qualification acceptance rules?
  const hasExplicitRules =
    (req.qualificationTypes && req.qualificationTypes.length > 0) ||
    (req.qualificationNames && req.qualificationNames.length > 0);

  if (hasExplicitRules) {
    // ----- COURSE WITH EXPLICIT ACCEPTANCE RULES -----

    // 1. Check accepted qualification types
    acc.apply(
      evaluateQualificationTypeRequirement(
        req.qualificationTypes || [],
        currentQualification
      )
    );

    // 2. Check accepted qualification names
    acc.apply(
      evaluateQualificationNameRequirement(
        req.qualificationNames || [],
        qualificationName
      )
    );

    // 3. Check GPA
    if (req.gpa != null) {
      acc.apply(evaluateGPARequirement(req.gpa, gpa));
    }

    // 4. Check field acceptance
    const fields =
      req.acceptedFields && req.acceptedFields.length > 0
        ? req.acceptedFields
        : [req.requiredField || "Any"];
    acc.apply(evaluateFieldRequirement(fields, fieldOfStudy));

    // 5. O/L academic conditions still apply when configured
    if (currentQualification === "O/L" && hasOLRequirements(req)) {
      acc.apply(evaluateOLRequirements(req, student));
    }

    // 6. A/L academic conditions still apply when configured
    if (currentQualification === "A/L" && hasALRequirements(req)) {
      acc.apply(evaluateALRequirements(req, student));
    }
  } else {
    // ----- COURSE WITHOUT EXPLICIT RULES (fallback by requirements) -----

    const hasOLReqs = hasOLRequirements(req);
    const hasALReqs = hasALRequirements(req);
    const hasHigherReqs =
      req.gpa != null || (req.requiredField && req.requiredField !== "Any");

    if (hasOLReqs) {
      // This is an O/L-entry course (Certificate, Foundation, some Diploma)
      if (currentQualification === "O/L") {
        acc.apply(evaluateOLRequirements(req, student));

        // Additional configured requirements must also be satisfied
        if (req.gpa != null) {
          acc.apply(evaluateGPARequirement(req.gpa, gpa));
        }
        if (req.requiredField && req.requiredField !== "Any") {
          acc.apply(evaluateFieldRequirement([req.requiredField], fieldOfStudy));
        }
      } else {
        // A/L, HND, Diploma, Bachelor holders are also eligible (they over-qualify)
        acc.apply(
          eligibleResult([
            `${currentQualification} holder — eligible for entry-level course`,
          ])
        );
      }
    } else if (hasALReqs) {
      // This is an A/L-entry course (HND, some Diploma, some Bachelor)
      if (currentQualification === "O/L") {
        acc.apply(notEligibleResult()); // O/L alone cannot enter A/L-level courses
      } else if (currentQualification === "A/L") {
        acc.apply(evaluateALRequirements(req, student));
      } else {
        // Higher-qualification holders are evaluated as before (over-qualified)
        if (req.alStream && req.alStream !== "Any" && req.alStream !== alStream) {
          acc.apply(notEligibleResult());
        } else if (req.alStream && req.alStream !== "Any") {
          acc.apply(eligibleResult([`${req.alStream} stream`]));
        }

        if (req.alPasses != null && alPasses != null && alPasses < req.alPasses) {
          acc.apply(notEligibleResult());
        } else if (req.alPasses != null && alPasses != null) {
          acc.apply(eligibleResult([`${req.alPasses}+ A/L passes`]));
        }

        if (acc.result().outcome !== OUTCOMES.NOT_ELIGIBLE) {
          acc.apply(eligibleResult([`${currentQualification} holder accepted`]));
        }
      }
    } else if (hasHigherReqs) {
      // This is a higher-ed course (Bachelor, Master's) with GPA/field requirements
      if (currentQualification === "O/L") {
        acc.apply(notEligibleResult()); // O/L alone cannot enter higher-ed courses
      } else {
        if (req.gpa != null) {
          acc.apply(evaluateGPARequirement(req.gpa, gpa));
        }
        if (req.requiredField && req.requiredField !== "Any") {
          acc.apply(evaluateFieldRequirement([req.requiredField], fieldOfStudy));
        }
      }
    } else {
      // No specific requirements — open to anyone
      acc.apply(eligibleResult(["Open entry"]));
    }
  }

  const result = acc.result();
  return {
    outcome: result.outcome,
    isMatch: result.outcome === OUTCOMES.ELIGIBLE,
    reasons: result.reasons,
    missingInformation: result.missingInformation,
  };
}

/**
 * Match courses based on the user's CURRENT qualification.
 * The user tells us what they already have, and we find ALL courses
 * across every level that they can enter next.
 */
exports.matchCourses = async (req, res) => {
  try {
    const {
      currentQualification, // "O/L", "A/L", "Diploma", "HND", "Bachelor"
      olPasses,
      olMandatorySubjects,
      alStream,
      alPasses,
      alSubjects,
      gpa,
      fieldOfStudy,
      qualificationName,
    } = req.body;

    if (!currentQualification) {
      return res.status(400).json({ success: false, message: "Current qualification is required" });
    }

    // Query ALL active courses — we filter by eligibility, not by level
    const courses = await Course.find({ isActive: true }).populate("institution", "name location image");

    const student = {
      currentQualification,
      olPasses,
      olMandatorySubjects,
      alStream,
      alPasses,
      alSubjects,
      gpa,
      fieldOfStudy,
      qualificationName,
    };

    const matchedCourses = [];
    const needsInformationCourses = [];
    // Used only to order results for display — not for eligibility decisions.
    const levelOrder = {
      "Foundation": 1,
      "Certificate": 1,
      "Diploma": 2,
      "HND": 3,
      "Bachelor": 4,
      "Postgraduate Diploma": 5,
      "Master": 5,
      "PhD": 6,
    };

    for (const course of courses) {
      // Eligibility is decided solely by the course's actual entry requirements.
      const evaluation = evaluateCourseRequirements(course, student);

      if (evaluation.outcome === OUTCOMES.ELIGIBLE) {
        matchedCourses.push({
          ...course.toObject(),
          eligibilityStatus: OUTCOMES.ELIGIBLE,
          matchedBecause: evaluation.reasons,
        });
      } else if (evaluation.outcome === OUTCOMES.NEEDS_INFORMATION) {
        needsInformationCourses.push({
          ...course.toObject(),
          eligibilityStatus: OUTCOMES.NEEDS_INFORMATION,
          missingInformation: evaluation.missingInformation,
        });
      }
    }

    const sortCourses = (a, b) => {
      const diff = (levelOrder[b.awardLevel] || 0) - (levelOrder[a.awardLevel] || 0);
      return diff !== 0 ? diff : a.name.localeCompare(b.name);
    };

    // Sort results: higher-level courses first, then by name
    matchedCourses.sort(sortCourses);
    needsInformationCourses.sort(sortCourses);

    // Fallback suggestions when no direct matches
    let suggestions = [];
    if (matchedCourses.length === 0) {
      const candidates = await Course.find({
        isActive: true,
        $or: [
          { "entryRequirements.olPasses": { $ne: null } },
          { "entryRequirements.olMandatorySubjects.0": { $exists: true } },
        ],
      })
        .populate("institution", "name location image")
        .sort({ awardLevel: 1 });

      // Suggestions must satisfy the same eligibility rules as direct matches
      suggestions = candidates
        .filter(
          (course) =>
            evaluateCourseRequirements(course, student).outcome === OUTCOMES.ELIGIBLE
        )
        .slice(0, 6);
    }

    res.json({
      success: true,
      count: matchedCourses.length,
      courses: matchedCourses,
      needsInformation: needsInformationCourses,
      suggestions,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getEducationLevels = async (req, res) => {
  try {
    const levels = ["O/L", "A/L", "HND", "Bachelor", "Diploma"];
    res.json({ success: true, levels });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.OUTCOMES = OUTCOMES;
exports.evaluateCourseRequirements = evaluateCourseRequirements;
