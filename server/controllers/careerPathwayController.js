const Course = require("../models/Course");

const OUTCOMES = {
  ELIGIBLE: "ELIGIBLE",
  NOT_ELIGIBLE: "NOT_ELIGIBLE",
  NEEDS_INFORMATION: "NEEDS_INFORMATION",
};

const REQUIREMENTS_STATUS = {
  OPEN_ENTRY: "OPEN_ENTRY",
  REQUIREMENTS_CONFIGURED: "REQUIREMENTS_CONFIGURED",
  REQUIREMENTS_MISSING: "REQUIREMENTS_MISSING",
};

const QUALIFICATION_RANK = {
  "O/L": 0,
  "A/L": 1,
  "Diploma": 2,
  "HND": 3,
  "Bachelor": 4,
  "Postgraduate Diploma": 5,
  "Master": 5,
  "PhD": 6,
};

const HIGHER_ED_QUALIFICATIONS = new Set([
  "Diploma",
  "HND",
  "Bachelor",
  "Postgraduate Diploma",
  "Master",
  "PhD",
]);
const VALID_STUDENT_QUALIFICATIONS = Object.keys(QUALIFICATION_RANK);

function validateStudentInput(body = {}) {
  const { currentQualification } = body;

  if (!currentQualification) {
    return "Current qualification is required";
  }
  if (!VALID_STUDENT_QUALIFICATIONS.includes(currentQualification)) {
    return `Invalid current qualification. Must be one of: ${VALID_STUDENT_QUALIFICATIONS.join(", ")}`;
  }

  return null;
}

function sanitizeStudentProfile(body = {}) {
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
    awardingBody,
    credits,
    qualificationLevel,
  } = body;

  const isHigherEd = HIGHER_ED_QUALIFICATIONS.has(currentQualification);
  const isALOrHigher = currentQualification !== "O/L";

  return {
    currentQualification,
    olPasses,
    olMandatorySubjects,
    alStream: isALOrHigher ? alStream : undefined,
    alPasses: isALOrHigher ? alPasses : undefined,
    alSubjects: isALOrHigher ? alSubjects : undefined,
    gpa: isHigherEd ? gpa : undefined,
    fieldOfStudy,
    qualificationName,
    awardingBody,
    credits: isHigherEd ? credits : undefined,
    qualificationLevel: isHigherEd ? qualificationLevel : undefined,
  };
}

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

const SUBJECT_ALIASES = {
  "maths": "mathematics",
  "math": "mathematics",
  "combined maths": "combined mathematics",
  "combined math": "combined mathematics",
  "higher maths": "higher mathematics",
  "higher math": "higher mathematics",
  "bio systems technology": "biosystems technology",
  "bst": "biosystems technology",
  "engineering tech": "engineering technology",
  "et": "engineering technology",
  "sft": "science for technology",
  "information technology": "ict",
  "information and communication technology": "ict",
  "information & communication technology": "ict",
  "english language": "english",
  "sinhala language": "sinhala",
  "tamil language": "tamil",
};

function normalizeSubject(subject) {
  const normalized = String(subject)
    .trim()
    .toLowerCase()
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ");
  return SUBJECT_ALIASES[normalized] || normalized;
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

  // Broad streams and their specific Sri Lankan stream variants are compatible
  if (required === "science") {
    return student === "biological science" || student === "physical science";
  }
  if (student === "science") {
    return required === "biological science" || required === "physical science";
  }
  if (required === "technology") {
    return student === "engineering technology" || student === "biosystems technology";
  }
  if (student === "technology") {
    return required === "engineering technology" || required === "biosystems technology";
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

/**
 * Convert verified A/L pass conditions stored in free-text `otherRequirements`
 * into structured A/L entry requirements without inventing unverified rules.
 */
function normalizeEntryRequirements(rawReq = {}) {
  const req = { ...rawReq };
  if (hasALRequirements(req) || typeof req.otherRequirements !== "string") {
    return req;
  }

  const text = req.otherRequirements.trim();
  if (!text) return req;

  // Match verified patterns like:
  // - "3 passes in A/L (any stream)"
  // - "3 passes in A/L"
  // - "A/L with 3 passes" / "A/L 3 passes"
  // - "3 passes in A/L + defence clearance"
  const pureMatch = text.match(
    /^(?:(\d)\s+passes\s+in\s+A\/L(?:\s*\(any\s+stream\))?|A\/L\s+(?:with\s+)?(\d)\s+passes(?:\s*\(any\s+stream\))?)$/i
  );
  if (pureMatch) {
    const passes = Number(pureMatch[1] || pureMatch[2]);
    if (passes >= 1 && passes <= 4) {
      req.alStream = "Any";
      req.alPasses = passes;
      req.otherRequirements = "";
      return req;
    }
  }

  const compoundMatch = text.match(
    /^(?:(\d)\s+passes\s+in\s+A\/L(?:\s*\(any\s+stream\))?|A\/L\s+(?:with\s+)?(\d)\s+passes)\s*\+\s*(.+)$/i
  );
  if (compoundMatch) {
    const passes = Number(compoundMatch[1] || compoundMatch[2]);
    const remainder = compoundMatch[3].trim();
    if (passes >= 1 && passes <= 4) {
      req.alStream = "Any";
      req.alPasses = passes;
      req.otherRequirements = remainder;
      return req;
    }
  }

  return req;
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
 * Evaluate mandatory O/L subject prerequisites.
 * Never bypassed by higher qualifications.
 */
function evaluateOLMandatorySubjects(req, student) {
  const acc = createAccumulator();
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

  acc.apply(evaluateOLMandatorySubjects(req, student));

  return acc.result();
}

/**
 * Evaluate A/L admission conditions.
 * Missing or invalid information produces NEEDS_INFORMATION, never success.
 */
function evaluateALRequirements(req, student, { skipPasses = false } = {}) {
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

  if (!skipPasses && req.alPasses != null) {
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

function evaluateQualificationTypeRequirement(
  acceptedTypes,
  currentQualification,
  { acceptHigherQualifications = false } = {}
) {
  if (!Array.isArray(acceptedTypes) || acceptedTypes.length === 0) {
    return eligibleResult();
  }
  if (
    acceptedTypes.includes(currentQualification) ||
    acceptedTypes.includes("Any")
  ) {
    return eligibleResult([`Accepts ${currentQualification}`]);
  }
  if (acceptHigherQualifications) {
    const studentRank = QUALIFICATION_RANK[currentQualification];
    const acceptedRanks = acceptedTypes
      .map((type) => QUALIFICATION_RANK[type])
      .filter((rank) => rank != null);
    if (
      studentRank != null &&
      acceptedRanks.length > 0 &&
      studentRank >= Math.min(...acceptedRanks)
    ) {
      return eligibleResult([
        `${currentQualification} accepted (higher than ${acceptedTypes.join(", ")})`,
      ]);
    }
  }
  return notEligibleResult();
}

function evaluateMinimumQualificationRequirement(
  minimumQualification,
  currentQualification
) {
  if (!minimumQualification) {
    return eligibleResult();
  }
  const minRank = QUALIFICATION_RANK[minimumQualification];
  const studentRank = QUALIFICATION_RANK[currentQualification];
  if (minRank == null || studentRank == null || studentRank < minRank) {
    return notEligibleResult();
  }
  return eligibleResult([`Meets minimum qualification (${minimumQualification})`]);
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

function normalizeComparable(value) {
  return String(value)
    .trim()
    .toLowerCase()
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ");
}

function evaluateAwardingBodyRequirement(acceptedBodies, rawBody, qualificationName) {
  if (!Array.isArray(acceptedBodies) || acceptedBodies.length === 0) {
    return eligibleResult();
  }

  const providedBody = typeof rawBody === "string" ? rawBody.trim() : "";
  const normalizedAccepted = acceptedBodies.map(normalizeComparable);

  if (!providedBody) {
    // Only infer from an explicit qualification name when it clearly contains
    // one of the accepted awarding bodies.
    const name = typeof qualificationName === "string" ? qualificationName : "";
    const inferred = acceptedBodies.find((body) => {
      const normalizedBody = normalizeComparable(body);
      return normalizedBody && normalizeComparable(name).includes(normalizedBody);
    });
    if (inferred) {
      return eligibleResult([`Awarding body ${inferred} accepted`]);
    }
    return needsInformationResult("Awarding body is required");
  }

  if (!normalizedAccepted.includes(normalizeComparable(providedBody))) {
    return notEligibleResult();
  }
  return eligibleResult([`Awarding body ${providedBody} accepted`]);
}

function evaluateCreditsRequirement(requiredCredits, rawCredits) {
  const creditValue = toFiniteNumber(rawCredits);
  const isMissing =
    rawCredits === null ||
    rawCredits === undefined ||
    rawCredits === "" ||
    creditValue == null ||
    creditValue < 0;

  if (isMissing) {
    return needsInformationResult("Credit value is required");
  }
  if (creditValue < requiredCredits) {
    return notEligibleResult();
  }
  return eligibleResult([`Credits ${creditValue} meets ${requiredCredits} minimum`]);
}

function evaluateQualificationLevelRequirement(acceptedLevels, rawLevel) {
  if (!Array.isArray(acceptedLevels) || acceptedLevels.length === 0) {
    return eligibleResult();
  }

  const providedLevel = typeof rawLevel === "string" ? rawLevel.trim() : "";
  if (!providedLevel) {
    return needsInformationResult("Qualification level is required");
  }

  const normalizedAccepted = acceptedLevels.map(normalizeComparable);
  if (!normalizedAccepted.includes(normalizeComparable(providedLevel))) {
    return notEligibleResult();
  }
  return eligibleResult([`Qualification level ${providedLevel} accepted`]);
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
  const acceptsAny =
    acceptedFields.length === 1 && acceptedFields[0] === "Any";

  if (acceptsAny) {
    return eligibleResult(providedField ? ["Any field accepted"] : []);
  }

  if (!providedField || providedField === "Any") {
    return needsInformationResult("Field of study is required");
  }

  const normalizedAccepted = acceptedFields.map((f) =>
    String(f).trim().toLowerCase()
  );
  if (!normalizedAccepted.includes(providedField.toLowerCase())) {
    return notEligibleResult();
  }
  return eligibleResult([`${providedField} background accepted`]);
}

function hasSpecificFieldRequirement(req) {
  if (req.acceptsAnyField === true) return false;
  const accepted = Array.isArray(req.acceptedFields)
    ? req.acceptedFields.filter(Boolean)
    : [];
  const hasSpecificAccepted = accepted.some((field) => field !== "Any");
  return (
    hasSpecificAccepted || Boolean(req.requiredField && req.requiredField !== "Any")
  );
}

function resolveAcceptedFields(req) {
  if (req.acceptsAnyField === true) return ["Any"];

  const accepted = Array.isArray(req.acceptedFields)
    ? req.acceptedFields.filter(Boolean)
    : [];
  const specificAccepted = accepted.filter((field) => field !== "Any");

  if (specificAccepted.length > 0) {
    if (
      req.requiredField &&
      req.requiredField !== "Any" &&
      !specificAccepted.includes(req.requiredField)
    ) {
      return [...specificAccepted, req.requiredField];
    }
    return specificAccepted;
  }

  if (req.requiredField && req.requiredField !== "Any") return [req.requiredField];
  return ["Any"];
}

function hasConfiguredRequirements(req) {
  if (!req) return false;
  return (
    (Array.isArray(req.qualificationTypes) && req.qualificationTypes.length > 0) ||
    Boolean(req.minimumQualification) ||
    (Array.isArray(req.qualificationNames) && req.qualificationNames.length > 0) ||
    (Array.isArray(req.acceptedAwardingBodies) &&
      req.acceptedAwardingBodies.length > 0) ||
    req.olPasses != null ||
    (Array.isArray(req.olMandatorySubjects) && req.olMandatorySubjects.length > 0) ||
    Boolean(req.alStream) ||
    req.alPasses != null ||
    (Array.isArray(req.alMandatorySubjects) && req.alMandatorySubjects.length > 0) ||
    (Array.isArray(req.alSubjectCombinations) &&
      req.alSubjectCombinations.length > 0) ||
    req.gpa != null ||
    req.minCredits != null ||
    (Array.isArray(req.acceptedQualificationLevels) &&
      req.acceptedQualificationLevels.length > 0) ||
    hasSpecificFieldRequirement(req) ||
    (typeof req.otherRequirements === "string" &&
      req.otherRequirements.trim().length > 0)
  );
}

/**
 * Classify how a course's admission requirements are configured:
 * - OPEN_ENTRY: administrator explicitly confirmed open entry
 * - REQUIREMENTS_CONFIGURED: at least one admission requirement is configured
 * - REQUIREMENTS_MISSING: administrator has not configured requirements
 */
function getRequirementsStatus(course) {
  const req = course.entryRequirements || {};
  if (req.openEntry === true) return REQUIREMENTS_STATUS.OPEN_ENTRY;
  if (hasConfiguredRequirements(req)) {
    return REQUIREMENTS_STATUS.REQUIREMENTS_CONFIGURED;
  }
  return REQUIREMENTS_STATUS.REQUIREMENTS_MISSING;
}

/**
 * Evaluate a single course against a student's qualification details.
 * Every configured structured requirement is evaluated in one consistent flow.
 * Returns an explicit outcome: ELIGIBLE, NOT_ELIGIBLE or NEEDS_INFORMATION.
 */
function evaluateCourseRequirements(course, student) {
  const {
    currentQualification,
    qualificationName,
    awardingBody,
    gpa,
    fieldOfStudy,
    credits,
    qualificationLevel,
  } = student;

  const req = normalizeEntryRequirements(course.entryRequirements || {});
  const requirementsStatus = getRequirementsStatus({ ...course, entryRequirements: req });

  if (requirementsStatus === REQUIREMENTS_STATUS.OPEN_ENTRY) {
    return {
      outcome: OUTCOMES.ELIGIBLE,
      isMatch: true,
      reasons: ["Open entry"],
      missingInformation: [],
      requirementsStatus,
    };
  }

  if (requirementsStatus === REQUIREMENTS_STATUS.REQUIREMENTS_MISSING) {
    return {
      outcome: OUTCOMES.NOT_ELIGIBLE,
      isMatch: false,
      reasons: [],
      missingInformation: [],
      missingRequirements: ["Admission requirements are not configured"],
      requirementsStatus,
    };
  }

  const acc = createAccumulator();

  const qualificationTypes = Array.isArray(req.qualificationTypes)
    ? req.qualificationTypes
    : [];
  const qualificationNames = Array.isArray(req.qualificationNames)
    ? req.qualificationNames
    : [];
  const acceptedAwardingBodies = Array.isArray(req.acceptedAwardingBodies)
    ? req.acceptedAwardingBodies
    : [];
  const acceptedQualificationLevels = Array.isArray(req.acceptedQualificationLevels)
    ? req.acceptedQualificationLevels
    : [];
  const hasOLReqs = hasOLRequirements(req);
  const hasALReqs = hasALRequirements(req);
  const hasFieldReqs = hasSpecificFieldRequirement(req);
  const hasGpaReq = req.gpa != null;
  const hasCreditsReq = req.minCredits != null;
  const hasQualificationLevelReq = acceptedQualificationLevels.length > 0;
  const isHigherEdStudent = HIGHER_ED_QUALIFICATIONS.has(currentQualification);
  const hasLowerLevelEntryPath =
    (currentQualification === "O/L" &&
      (hasOLReqs || qualificationTypes.includes("O/L"))) ||
    (currentQualification === "A/L" &&
      (hasALReqs || qualificationTypes.includes("A/L")));

  // 1. Minimum qualification & qualification type
  if (req.minimumQualification) {
    acc.apply(
      evaluateMinimumQualificationRequirement(
        req.minimumQualification,
        currentQualification
      )
    );
  }

  if (qualificationTypes.length > 0) {
    acc.apply(
      evaluateQualificationTypeRequirement(qualificationTypes, currentQualification, {
        acceptHigherQualifications: req.acceptHigherQualifications === true,
      })
    );
  }

  // 2. Qualification name
  if (qualificationNames.length > 0) {
    acc.apply(
      evaluateQualificationNameRequirement(qualificationNames, qualificationName)
    );
  }

  // 3. Awarding body
  if (acceptedAwardingBodies.length > 0) {
    acc.apply(
      evaluateAwardingBodyRequirement(
        acceptedAwardingBodies,
        awardingBody,
        qualificationName
      )
    );
  }

  // 4. GPA (applicable only to higher-education qualifications)
  if (hasGpaReq) {
    if (isHigherEdStudent) {
      acc.apply(evaluateGPARequirement(req.gpa, gpa));
    } else if (!hasLowerLevelEntryPath) {
      acc.apply(notEligibleResult());
    }
  }

  // 5. Field of study (for dual-entry A/L + GPA courses, fieldOfStudy applies to higher-ed entrants)
  const hasProvidedField =
    typeof fieldOfStudy === "string" && fieldOfStudy.trim().length > 0;
  const hasHigherEdPathway = hasGpaReq || hasCreditsReq;
  const skipFieldForALDualEntry =
    currentQualification === "A/L" &&
    hasALReqs &&
    hasHigherEdPathway &&
    !hasProvidedField;

  if (hasFieldReqs && !skipFieldForALDualEntry) {
    acc.apply(evaluateFieldRequirement(resolveAcceptedFields(req), fieldOfStudy));
  } else if (req.acceptsAnyField === true && !skipFieldForALDualEntry) {
    acc.apply(evaluateFieldRequirement(["Any"], fieldOfStudy));
  }

  // 6. Credit value (applicable only to higher-education qualifications)
  if (hasCreditsReq) {
    if (isHigherEdStudent) {
      acc.apply(evaluateCreditsRequirement(req.minCredits, credits));
    } else if (!hasLowerLevelEntryPath) {
      acc.apply(notEligibleResult());
    }
  }

  // 7. Qualification level
  if (hasQualificationLevelReq) {
    acc.apply(
      evaluateQualificationLevelRequirement(
        acceptedQualificationLevels,
        qualificationLevel
      )
    );
  }

  // 8. O/L requirements (mandatory O/L subjects are never bypassed by higher qualifications)
  if (hasOLReqs) {
    if (currentQualification === "O/L") {
      acc.apply(evaluateOLRequirements(req, student));
    } else {
      if (req.olPasses != null) {
        acc.apply(
          eligibleResult([
            `${currentQualification} holder satisfies ${req.olPasses}+ O/L passes`,
          ])
        );
      }
      acc.apply(evaluateOLMandatorySubjects(req, student));
    }
  }

  // 9. A/L requirements (mandatory subjects/streams are never bypassed; pass count only
  // bypassed when the course explicitly accepts the student's higher qualification)
  if (hasALReqs) {
    if (currentQualification === "A/L") {
      acc.apply(evaluateALRequirements(req, student));
    } else if (currentQualification === "O/L") {
      const explicitlyAcceptsOL =
        qualificationTypes.includes("O/L") || qualificationTypes.includes("Any");
      // O/L applicants cannot satisfy A/L conditions unless the course is an
      // O/L-entry course (O/L requirements present or O/L explicitly accepted).
      if (!hasOLReqs && !explicitlyAcceptsOL) {
        acc.apply(notEligibleResult());
      }
    } else {
      const acceptedByTypePolicy =
        qualificationTypes.length > 0 &&
        evaluateQualificationTypeRequirement(qualificationTypes, currentQualification, {
          acceptHigherQualifications: req.acceptHigherQualifications === true,
        }).outcome === OUTCOMES.ELIGIBLE;
      const explicitlyAcceptsHigherQual =
        acceptedByTypePolicy ||
        (Boolean(req.minimumQualification) &&
          (QUALIFICATION_RANK[currentQualification] ?? -1) >=
            (QUALIFICATION_RANK[req.minimumQualification] ?? Infinity));
      acc.apply(
        evaluateALRequirements(req, student, {
          skipPasses: explicitlyAcceptsHigherQual,
        })
      );
    }
  }

  // 10. Unverified free-text additional requirements always require manual verification
  // and must never be ignored or automatically produce ELIGIBLE.
  const additionalRequirements =
    typeof req.otherRequirements === "string" ? req.otherRequirements.trim() : "";
  if (additionalRequirements) {
    acc.apply(
      needsInformationResult(`Manual verification required: ${additionalRequirements}`)
    );
  }

  const result = acc.result();
  return {
    outcome: result.outcome,
    isMatch: result.outcome === OUTCOMES.ELIGIBLE,
    reasons: result.reasons,
    missingInformation: result.missingInformation,
    requirementsStatus,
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
      awardingBody,
      credits,
      qualificationLevel,
    } = req.body;

    const validationError = validateStudentInput(req.body);
    if (validationError) {
      return res.status(400).json({ success: false, message: validationError });
    }

    // Query published active courses only — draft, submitted, rejected and archived courses
    // must not appear in public pathway matching.
    const courses = await Course.find({
      isActive: true,
      status: "published",
    }).populate(
      "institution",
      "name location image ugcRecognized tvecRegistered recognitionSource"
    );

    const student = sanitizeStudentProfile(req.body);

    const matchedCourses = [];
    const nextStepCourses = [];
    const allLevelsCourses = [];
    const needsInformationCourses = [];
    const missingRequirementsCourses = [];
    // Used only to order results and identify next-step award levels for display.
    const levelOrder = {
      "Foundation": 0.5,
      "Certificate": 0.5,
      "Diploma": 2,
      "HND": 3,
      "Bachelor": 4,
      "Postgraduate Diploma": 5,
      "Master": 5,
      "PhD": 6,
    };
    const currentRank = QUALIFICATION_RANK[currentQualification] ?? 0;
    const isNextStepAward = (awardLevel) =>
      (levelOrder[awardLevel] ?? 0) > currentRank;
    const isRelevantFallbackAward = (awardLevel) =>
      (levelOrder[awardLevel] ?? 0) >= currentRank;
    const relevantAwardLevels = Object.entries(levelOrder)
      .filter(([, rank]) => rank >= currentRank)
      .map(([level]) => level);

    for (const course of courses) {
      if (course.status && course.status !== "published") continue;
      // Eligibility is decided solely by the course's actual entry requirements.
      const evaluation = evaluateCourseRequirements(course, student);
      const courseData = course.toObject();

      if (evaluation.outcome === OUTCOMES.ELIGIBLE) {
        const eligibleCourse = {
          ...courseData,
          eligibilityStatus: OUTCOMES.ELIGIBLE,
          requirementsStatus: evaluation.requirementsStatus,
          matchedBecause: evaluation.reasons,
        };
        matchedCourses.push(eligibleCourse);
        allLevelsCourses.push(eligibleCourse);
        if (isNextStepAward(course.awardLevel)) {
          nextStepCourses.push(eligibleCourse);
        }
      } else if (evaluation.outcome === OUTCOMES.NEEDS_INFORMATION) {
        const needsInfoCourse = {
          ...courseData,
          eligibilityStatus: OUTCOMES.NEEDS_INFORMATION,
          requirementsStatus: evaluation.requirementsStatus,
          missingInformation: evaluation.missingInformation,
        };
        needsInformationCourses.push(needsInfoCourse);
        allLevelsCourses.push(needsInfoCourse);
      } else if (
        evaluation.requirementsStatus === REQUIREMENTS_STATUS.REQUIREMENTS_MISSING
      ) {
        const missingCourse = {
          ...courseData,
          eligibilityStatus: OUTCOMES.NOT_ELIGIBLE,
          requirementsStatus: REQUIREMENTS_STATUS.REQUIREMENTS_MISSING,
          missingRequirements: evaluation.missingRequirements,
        };
        missingRequirementsCourses.push(missingCourse);
        allLevelsCourses.push(missingCourse);
      } else {
        allLevelsCourses.push({
          ...courseData,
          eligibilityStatus: OUTCOMES.NOT_ELIGIBLE,
          requirementsStatus: evaluation.requirementsStatus,
        });
      }
    }

    const sortCourses = (a, b) => {
      const diff = (levelOrder[b.awardLevel] || 0) - (levelOrder[a.awardLevel] || 0);
      return diff !== 0 ? diff : a.name.localeCompare(b.name);
    };

    // Sort results: higher-level courses first, then by name
    matchedCourses.sort(sortCourses);
    nextStepCourses.sort(sortCourses);
    allLevelsCourses.sort(sortCourses);
    needsInformationCourses.sort(sortCourses);
    missingRequirementsCourses.sort(sortCourses);

    // Fallback suggestions when no direct matches
    let suggestions = [];
    if (matchedCourses.length === 0) {
      const candidates = await Course.find({
        isActive: true,
        awardLevel: { $in: relevantAwardLevels },
      })
        .populate("institution", "name location image ugcRecognized tvecRegistered recognitionSource")
        .sort({ awardLevel: 1 });

      // Suggestions must be at a relevant level and satisfy eligibility rules
      suggestions = candidates
        .filter(
          (course) =>
            isRelevantFallbackAward(course.awardLevel) &&
            evaluateCourseRequirements(course, student).outcome === OUTCOMES.ELIGIBLE
        )
        .slice(0, 6);
    }

    res.json({
      success: true,
      count: matchedCourses.length,
      courses: matchedCourses,
      nextStep: nextStepCourses,
      allLevels: allLevelsCourses,
      needsInformation: needsInformationCourses,
      missingRequirements: missingRequirementsCourses,
      suggestions,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getEducationLevels = async (req, res) => {
  try {
    const levels = [
      "O/L",
      "A/L",
      "Diploma",
      "HND",
      "Bachelor",
      "Postgraduate Diploma",
      "Master",
      "PhD",
    ];
    res.json({ success: true, levels });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.OUTCOMES = OUTCOMES;
exports.REQUIREMENTS_STATUS = REQUIREMENTS_STATUS;
exports.evaluateCourseRequirements = evaluateCourseRequirements;
exports.getRequirementsStatus = getRequirementsStatus;
