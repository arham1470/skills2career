const Course = require("../models/Course");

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

function hasALRequirements(req) {
  return Boolean(
    req.alStream ||
      req.alPasses != null ||
      (Array.isArray(req.alMandatorySubjects) && req.alMandatorySubjects.length > 0) ||
      (Array.isArray(req.alSubjectCombinations) && req.alSubjectCombinations.length > 0)
  );
}

/**
 * Evaluate A/L admission conditions.
 * Missing or invalid information never counts as satisfying a requirement.
 */
function evaluateALRequirements(req, student) {
  const reasons = [];

  if (req.alStream && canonicalStream(req.alStream) !== "any") {
    if (!streamMatches(req.alStream, student.alStream)) {
      return { eligible: false, reasons };
    }
    reasons.push(`${req.alStream} stream`);
  }

  if (req.alPasses != null) {
    const userPasses = toFiniteNumber(student.alPasses);
    if (userPasses == null || userPasses < 0 || userPasses < req.alPasses) {
      return { eligible: false, reasons };
    }
    reasons.push(`${req.alPasses}+ A/L passes`);
  }

  const mandatorySubjects = Array.isArray(req.alMandatorySubjects)
    ? req.alMandatorySubjects.map(normalizeSubject).filter(Boolean)
    : [];

  if (mandatorySubjects.length > 0) {
    if (!Array.isArray(student.alSubjects)) {
      return { eligible: false, reasons };
    }
    const userSubjects = student.alSubjects.map(normalizeSubject).filter(Boolean);
    if (!mandatorySubjects.every((subject) => userSubjects.includes(subject))) {
      return { eligible: false, reasons };
    }
    reasons.push(`Required subjects: ${req.alMandatorySubjects.join(", ")}`);
  }

  const combinations = Array.isArray(req.alSubjectCombinations)
    ? req.alSubjectCombinations
        .filter((combo) => Array.isArray(combo) && combo.length > 0)
        .map((combo) => combo.map(normalizeSubject).filter(Boolean))
        .filter((combo) => combo.length > 0)
    : [];

  if (combinations.length > 0) {
    if (!Array.isArray(student.alSubjects)) {
      return { eligible: false, reasons };
    }
    const userSubjects = student.alSubjects.map(normalizeSubject).filter(Boolean);
    const matchedCombination = combinations.find((combo) =>
      combo.every((subject) => userSubjects.includes(subject))
    );
    if (!matchedCombination) {
      return { eligible: false, reasons };
    }
    reasons.push(`Subject combination: ${matchedCombination.join(" + ")}`);
  }

  return { eligible: true, reasons };
}

function hasOLRequirements(req) {
  return (
    req.olPasses != null ||
    (Array.isArray(req.olMandatorySubjects) && req.olMandatorySubjects.length > 0)
  );
}

/**
 * Evaluate O/L admission conditions.
 * Missing or invalid information never counts as satisfying a requirement.
 */
function evaluateOLRequirements(req, student) {
  const reasons = [];

  if (req.olPasses != null) {
    const userPasses = toFiniteNumber(student.olPasses);
    if (userPasses == null || userPasses < 0 || userPasses < req.olPasses) {
      return { eligible: false, reasons };
    }
    reasons.push(`${req.olPasses}+ O/L passes`);
  }

  const mandatorySubjects = Array.isArray(req.olMandatorySubjects)
    ? req.olMandatorySubjects.map(normalizeSubject).filter(Boolean)
    : [];

  if (mandatorySubjects.length > 0) {
    if (!Array.isArray(student.olMandatorySubjects)) {
      return { eligible: false, reasons };
    }
    const userSubjects = student.olMandatorySubjects.map(normalizeSubject).filter(Boolean);
    if (!mandatorySubjects.every((subject) => userSubjects.includes(subject))) {
      return { eligible: false, reasons };
    }
    reasons.push(`Required subjects: ${req.olMandatorySubjects.join(", ")}`);
  }

  return { eligible: true, reasons };
}

/**
 * Evaluate a single course against a student's qualification details.
 * Returns whether the course is eligible and the human-readable reasons.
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
  const reasons = [];
  let isMatch = true;

  // Does this course have explicit qualification acceptance rules?
  const hasExplicitRules =
    (req.qualificationTypes && req.qualificationTypes.length > 0) ||
    (req.qualificationNames && req.qualificationNames.length > 0);

  if (hasExplicitRules) {
    // ----- COURSE WITH EXPLICIT ACCEPTANCE RULES -----

    // 1. Check accepted qualification types
    const acceptedTypes = req.qualificationTypes || [];
    if (acceptedTypes.length > 0) {
      if (!acceptedTypes.includes(currentQualification) && !acceptedTypes.includes("Any")) {
        isMatch = false;
      } else if (isMatch) {
        reasons.push(`Accepts ${currentQualification}`);
      }
    }

    // 2. Check accepted qualification names
    const acceptedNames = req.qualificationNames || [];
    if (acceptedNames.length > 0 && qualificationName) {
      if (!acceptedNames.includes(qualificationName)) {
        isMatch = false;
      } else if (isMatch) {
        reasons.push(`Recognizes ${qualificationName}`);
      }
    } else if (currentQualification === "O/L" && acceptedNames.length > 0) {
      // O/L applicants cannot satisfy a required named qualification
      isMatch = false;
    }

    // 3. Check GPA
    if (currentQualification === "O/L" && req.gpa != null && toFiniteNumber(gpa) == null) {
      isMatch = false;
    } else if (req.gpa != null && gpa != null && gpa < req.gpa) {
      isMatch = false;
    } else if (isMatch && req.gpa != null && gpa != null) {
      reasons.push(`GPA ${gpa} meets ${req.gpa} minimum`);
    }

    // 4. Check field acceptance
    const fields = req.acceptedFields && req.acceptedFields.length > 0
      ? req.acceptedFields
      : [req.requiredField || "Any"];

    if (currentQualification === "O/L" && !fields.includes("Any") && !fieldOfStudy) {
      isMatch = false;
    } else if (fieldOfStudy) {
      const acceptsAny = fields.includes("Any");
      if (!acceptsAny && !fields.includes(fieldOfStudy)) {
        isMatch = false;
      } else if (isMatch) {
        reasons.push(acceptsAny ? "Any field accepted" : `${fieldOfStudy} background accepted`);
      }
    }

    // 5. O/L academic conditions still apply when configured
    if (isMatch && currentQualification === "O/L" && hasOLRequirements(req)) {
      const olResult = evaluateOLRequirements(req, student);
      if (!olResult.eligible) {
        isMatch = false;
      } else {
        reasons.push(...olResult.reasons);
      }
    }

    // 6. A/L academic conditions still apply when configured
    if (isMatch && currentQualification === "A/L" && hasALRequirements(req)) {
      const alResult = evaluateALRequirements(req, student);
      if (!alResult.eligible) {
        isMatch = false;
      } else {
        reasons.push(...alResult.reasons);
      }
    }
  } else {
    // ----- COURSE WITHOUT EXPLICIT RULES (fallback by requirements) -----

    const hasOLReqs = hasOLRequirements(req);
    const hasALReqs = hasALRequirements(req);
    const hasHigherReqs = req.gpa != null || (req.requiredField && req.requiredField !== "Any");

    if (hasOLReqs) {
      // This is an O/L-entry course (Certificate, Foundation, some Diploma)
      if (currentQualification === "O/L") {
        const olResult = evaluateOLRequirements(req, student);
        if (!olResult.eligible) {
          isMatch = false;
        } else {
          reasons.push(...olResult.reasons);

          // Additional configured requirements must also be satisfied
          if (req.gpa != null) {
            const userGpa = toFiniteNumber(gpa);
            if (userGpa == null || userGpa < req.gpa) {
              isMatch = false;
            } else {
              reasons.push(`GPA ${userGpa} meets ${req.gpa} minimum`);
            }
          }
          if (isMatch && req.requiredField && req.requiredField !== "Any") {
            if (!fieldOfStudy || req.requiredField !== fieldOfStudy) {
              isMatch = false;
            } else {
              reasons.push(`${req.requiredField} background accepted`);
            }
          }
        }
      } else {
        // A/L, HND, Diploma, Bachelor holders are also eligible (they over-qualify)
        isMatch = true;
        reasons.push(`${currentQualification} holder — eligible for entry-level course`);
      }
    } else if (hasALReqs) {
      // This is an A/L-entry course (HND, some Diploma, some Bachelor)
      if (currentQualification === "O/L") {
        isMatch = false; // O/L alone cannot enter A/L-level courses
      } else if (currentQualification === "A/L") {
        const alResult = evaluateALRequirements(req, student);
        if (!alResult.eligible) {
          isMatch = false;
        } else {
          reasons.push(...alResult.reasons);
        }
      } else {
        // Higher-qualification holders are evaluated as before (over-qualified)
        if (req.alStream && req.alStream !== "Any" && req.alStream !== alStream) {
          isMatch = false;
        } else if (isMatch && req.alStream && req.alStream !== "Any") {
          reasons.push(`${req.alStream} stream`);
        }
        if (req.alPasses != null && alPasses != null && alPasses < req.alPasses) {
          isMatch = false;
        } else if (isMatch && req.alPasses != null) {
          reasons.push(`${req.alPasses}+ A/L passes`);
        }
        if (isMatch) {
          reasons.push(`${currentQualification} holder accepted`);
        }
      }
    } else if (hasHigherReqs) {
      // This is a higher-ed course (Bachelor, Master's) with GPA/field requirements
      if (currentQualification === "O/L") {
        isMatch = false; // O/L alone cannot enter higher-ed courses
      } else {
        if (req.gpa != null && gpa != null && gpa < req.gpa) {
          isMatch = false;
        } else if (isMatch && req.gpa != null && gpa != null) {
          reasons.push(`GPA ${gpa} meets ${req.gpa} minimum`);
        }
        if (req.requiredField && req.requiredField !== "Any") {
          if (fieldOfStudy && req.requiredField !== fieldOfStudy) {
            isMatch = false;
          } else if (isMatch) {
            reasons.push(`${req.requiredField} background accepted`);
          }
        }
      }
    } else {
      // No specific requirements — open to anyone
      reasons.push("Open entry");
    }
  }

  return { isMatch, reasons };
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
      const { isMatch, reasons } = evaluateCourseRequirements(course, student);

      if (isMatch) {
        matchedCourses.push({
          ...course.toObject(),
          matchedBecause: reasons,
        });
      }
    }

    // Sort results: higher-level courses first, then by name
    matchedCourses.sort((a, b) => {
      const diff = (levelOrder[b.awardLevel] || 0) - (levelOrder[a.awardLevel] || 0);
      return diff !== 0 ? diff : a.name.localeCompare(b.name);
    });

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
        .filter((course) => evaluateCourseRequirements(course, student).isMatch)
        .slice(0, 6);
    }

    res.json({
      success: true,
      count: matchedCourses.length,
      courses: matchedCourses,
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
