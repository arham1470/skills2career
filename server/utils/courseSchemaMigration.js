const Course = require("../models/Course");

/**
 * Infer the award level from a course name.
 * Returns null when the name does not clearly identify an award — we never guess.
 */
function inferAwardLevelFromName(name) {
  if (typeof name !== "string") return null;
  const n = name.trim();

  if (/^PhD\b/i.test(n)) return "PhD";
  if (/^MSc\b/i.test(n)) return "Master";
  if (/^Postgraduate Diploma\b/i.test(n)) return "Postgraduate Diploma";
  if (/^B(Sc|Eng|A)\b/i.test(n)) return "Bachelor";
  if (/^HND\b/i.test(n)) return "HND";
  if (/^Level\s+\d+\s+Diploma\b/i.test(n) || /^Diploma\b/i.test(n)) return "Diploma";
  if (/^Foundation Certificate\b/i.test(n) || /^Certificate\b/i.test(n)) return "Certificate";
  if (/^Foundation\b/i.test(n)) return "Foundation";

  return null;
}

/**
 * Derive entry requirements from the legacy course fields.
 * Only existing structured information is carried across — nothing is invented.
 */
function buildEntryRequirements(course) {
  const er = course.entryRequirements || {};
  const legacyReq = course.requirements || {};

  // Only carry across explicitly configured acceptance rules.
  // O/L and A/L entry conditions are already expressed by olPasses/alStream/alPasses,
  // so we do not infer acceptance for higher-qualified students here.
  const explicitTypes = er.qualificationTypes ?? course.acceptedQualificationTypes;
  const qualificationTypes = Array.isArray(explicitTypes) ? [...explicitTypes] : [];

  const qualificationNames =
    er.qualificationNames ?? course.acceptedQualificationNames ?? [];
  const acceptedAwardingBodies =
    er.acceptedAwardingBodies ?? course.acceptedAwardingBodies ?? [];
  const acceptedQualificationLevels =
    er.acceptedQualificationLevels ?? legacyReq.acceptedQualificationLevels ?? [];
  const acceptedFields = er.acceptedFields ?? course.acceptedFields;

  return {
    openEntry: er.openEntry ?? false,
    qualificationTypes,
    minimumQualification: er.minimumQualification ?? null,
    acceptHigherQualifications: Boolean(er.acceptHigherQualifications),
    qualificationNames: Array.isArray(qualificationNames) ? [...qualificationNames] : [],
    acceptedAwardingBodies: Array.isArray(acceptedAwardingBodies)
      ? [...acceptedAwardingBodies]
      : [],
    olPasses: er.olPasses ?? legacyReq.olPasses ?? null,
    olMandatorySubjects:
      er.olMandatorySubjects ?? legacyReq.olMandatorySubjects ?? [],
    alStream: er.alStream ?? legacyReq.alStream ?? null,
    alPasses: er.alPasses ?? legacyReq.alPasses ?? null,
    alMandatorySubjects: er.alMandatorySubjects ?? legacyReq.alMandatorySubjects ?? [],
    minCredits: er.minCredits ?? legacyReq.minCredits ?? null,
    acceptedQualificationLevels: Array.isArray(acceptedQualificationLevels)
      ? [...acceptedQualificationLevels]
      : [],
    alSubjectCombinations: (() => {
      const combos = er.alSubjectCombinations ?? legacyReq.alSubjectCombinations ?? [];
      return Array.isArray(combos)
        ? combos.map((combo) => (Array.isArray(combo) ? [...combo] : combo))
        : [];
    })(),
    gpa: er.gpa ?? legacyReq.gpa ?? null,
    acceptsAnyField: Boolean(er.acceptsAnyField),
    acceptedFields:
      Array.isArray(acceptedFields) && acceptedFields.length > 0
        ? [...acceptedFields]
        : ["Any"],
    requiredField: er.requiredField ?? legacyReq.requiredField ?? "Any",
    otherRequirements:
      er.otherRequirements ?? legacyReq.otherRequirements ?? "",
  };
}

/**
 * Convert a legacy course document (educationLevel + requirements/accepted* fields)
 * into the separated awardLevel + entryRequirements shape.
 */
function normalizeLegacyCourse(course) {
  if (!course || typeof course.name !== "string") {
    throw new Error("Course name is required to determine award level");
  }

  const awardLevel = course.awardLevel || inferAwardLevelFromName(course.name);
  if (!awardLevel || !Course.AWARD_LEVELS.includes(awardLevel)) {
    throw new Error(`Unable to determine award level for course "${course.name}"`);
  }

  const entryRequirements = buildEntryRequirements(course);

  // Validate against the Course schema before returning so migrations never write bad data.
  const probe = new Course({
    name: course.name,
    institution: course.institution,
    awardLevel,
    entryRequirements,
  });
  const validationError = probe.validateSync();
  if (validationError) {
    throw validationError;
  }

  return { awardLevel, entryRequirements };
}

module.exports = {
  inferAwardLevelFromName,
  buildEntryRequirements,
  normalizeLegacyCourse,
};
