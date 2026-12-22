const {
  OUTCOMES,
  REQUIREMENTS_STATUS,
  QUALIFICATION_RANK,
  evaluateCourseRequirements,
} = require("./eligibilityEngine");

const LEVEL_ORDER = {
  "Foundation": 0.5,
  "Certificate": 0.5,
  "Diploma": 2,
  "HND": 3,
  "Bachelor": 4,
  "Postgraduate Diploma": 5,
  "Master": 5,
  "PhD": 6,
};

function sortByAwardAndName(a, b) {
  const diff = (LEVEL_ORDER[b.awardLevel] || 0) - (LEVEL_ORDER[a.awardLevel] || 0);
  return diff !== 0 ? diff : a.name.localeCompare(b.name);
}

function sortRecommendedNextSteps(a, b) {
  const aVerified = a.recommendationSource === "verified_pathway" ? 1 : 0;
  const bVerified = b.recommendationSource === "verified_pathway" ? 1 : 0;
  if (aVerified !== bVerified) return bVerified - aVerified;

  if (aVerified && bVerified) {
    const priorityDiff = (b.pathwayPriority || 50) - (a.pathwayPriority || 50);
    if (priorityDiff !== 0) return priorityDiff;
  }

  return sortByAwardAndName(a, b);
}

function relationshipMatchesStudent(rel, student) {
  if (!rel || rel.isActive === false || rel.isVerified === false) return false;

  if (rel.sourceType === "qualification") {
    if (rel.sourceQualification !== student.currentQualification) return false;
    if (rel.sourceField && rel.sourceField !== "Any") {
      const studentField =
        typeof student.fieldOfStudy === "string" ? student.fieldOfStudy.trim() : "";
      if (
        !studentField ||
        studentField.toLowerCase() !== rel.sourceField.trim().toLowerCase()
      ) {
        return false;
      }
    }
    return true;
  }

  if (rel.sourceType === "course") {
    const relCourseId = rel.sourceCourse?._id || rel.sourceCourse;
    if (
      student.sourceCourseId &&
      relCourseId &&
      String(relCourseId) === String(student.sourceCourseId)
    ) {
      return true;
    }
    const relCourseName = rel.sourceCourse?.name;
    const studentQualName =
      typeof student.qualificationName === "string"
        ? student.qualificationName.trim()
        : "";
    if (
      relCourseName &&
      studentQualName &&
      relCourseName.trim().toLowerCase() === studentQualName.toLowerCase()
    ) {
      return true;
    }
    return false;
  }

  return false;
}

/**
 * Separate pathway recommendation engine.
 * Consumes eligibility outcomes and verified pathway relationships to produce:
 * - recommendedNextSteps (verified pathways prioritized, then clearly labelled inferred)
 * - allEligibleCourses (every confirmed eligible course)
 * - alternativePathways (verified alternatives + same/lower-level eligible alternatives)
 * Never recommends a course unless eligibility is confirmed (OUTCOMES.ELIGIBLE).
 */
function recommendPathways({
  courses = [],
  student,
  pathwayRelationships = [],
  evaluateCourse = evaluateCourseRequirements,
}) {
  const matchedCourses = [];
  const allLevelsCourses = [];
  const needsInformationCourses = [];
  const missingRequirementsCourses = [];
  const eligibleById = new Map();

  const currentRank = QUALIFICATION_RANK[student.currentQualification] ?? 0;

  for (const course of courses) {
    if (course.status && course.status !== "published") continue;

    const evaluation = evaluateCourse(course, student);
    const courseData =
      typeof course.toObject === "function" ? course.toObject() : { ...course };

    if (evaluation.outcome === OUTCOMES.ELIGIBLE) {
      const eligibleCourse = {
        ...courseData,
        eligibilityStatus: OUTCOMES.ELIGIBLE,
        requirementsStatus: evaluation.requirementsStatus,
        matchedBecause: evaluation.reasons,
      };
      matchedCourses.push(eligibleCourse);
      allLevelsCourses.push(eligibleCourse);
      if (courseData._id != null) {
        eligibleById.set(String(courseData._id), eligibleCourse);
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

  const recommendedNextSteps = [];
  const alternativePathways = [];
  const placedNextStepIds = new Set();
  const placedAlternativeIds = new Set();

  // 1. Apply manually configured, verified pathway relationships — ONLY for confirmed eligible courses
  for (const rel of pathwayRelationships) {
    if (!relationshipMatchesStudent(rel, student)) continue;

    const targetId = String(rel.targetCourse?._id || rel.targetCourse || "");
    const eligibleCourse = eligibleById.get(targetId);
    if (!eligibleCourse) continue; // Do not recommend unless eligibility is confirmed

    if (rel.relationshipType === "alternative") {
      if (!placedAlternativeIds.has(targetId)) {
        placedAlternativeIds.add(targetId);
        alternativePathways.push({
          ...eligibleCourse,
          recommendationSource: "verified_pathway",
          recommendationLabel: "Verified alternative pathway",
          pathwayNotes: rel.notes || "",
          pathwayPriority: rel.priority ?? 50,
        });
      }
    } else if (!placedNextStepIds.has(targetId)) {
      placedNextStepIds.add(targetId);
      recommendedNextSteps.push({
        ...eligibleCourse,
        recommendationSource: "verified_pathway",
        recommendationLabel: "Verified pathway",
        pathwayNotes: rel.notes || "",
        pathwayPriority: rel.priority ?? 50,
      });
    }
  }

  // 2. Clearly labelled inferred recommendations for remaining confirmed eligible courses
  for (const course of matchedCourses) {
    const courseId = course._id != null ? String(course._id) : null;
    const awardRank = LEVEL_ORDER[course.awardLevel] ?? 0;

    if (awardRank > currentRank) {
      if (
        !courseId ||
        (!placedNextStepIds.has(courseId) && !placedAlternativeIds.has(courseId))
      ) {
        recommendedNextSteps.push({
          ...course,
          recommendationSource: "inferred",
          recommendationLabel: "Inferred next step",
        });
      }
    } else if (!courseId || (!placedAlternativeIds.has(courseId) && !placedNextStepIds.has(courseId))) {
      alternativePathways.push({
        ...course,
        recommendationSource: "inferred",
        recommendationLabel: "Inferred alternative pathway",
      });
    }
  }

  matchedCourses.sort(sortByAwardAndName);
  recommendedNextSteps.sort(sortRecommendedNextSteps);
  alternativePathways.sort(sortRecommendedNextSteps);
  allLevelsCourses.sort(sortByAwardAndName);
  needsInformationCourses.sort(sortByAwardAndName);
  missingRequirementsCourses.sort(sortByAwardAndName);

  const suggestions = buildFallbackSuggestions({
    recommendedNextSteps,
    alternativePathways,
    needsInformationCourses,
    currentQualification: student.currentQualification,
    currentRank,
  });

  return {
    matchedCourses,
    nextStepCourses: recommendedNextSteps,
    recommendedNextSteps,
    allEligibleCourses: matchedCourses,
    alternativePathways,
    allLevelsCourses,
    needsInformationCourses,
    missingRequirementsCourses,
    suggestions,
  };
}

function buildFallbackSuggestions({
  recommendedNextSteps,
  alternativePathways,
  needsInformationCourses,
  currentQualification,
  currentRank,
}) {
  if (recommendedNextSteps.length > 0) {
    return [];
  }

  const isRelevantLevel = (awardLevel) => {
    const rank = LEVEL_ORDER[awardLevel] ?? 0;
    if (currentQualification === "O/L") return rank >= 0.5;
    if (currentQualification === "A/L") return rank >= 2;
    return rank >= currentRank;
  };

  const suggestions = [];
  const seenIds = new Set();

  for (const course of alternativePathways) {
    if (!isRelevantLevel(course.awardLevel)) continue;
    const id = course._id != null ? String(course._id) : course.name;
    if (seenIds.has(id)) continue;
    seenIds.add(id);
    suggestions.push({
      ...course,
      suggestionType: "eligible_alternative",
    });
    if (suggestions.length >= 6) return suggestions;
  }

  for (const course of needsInformationCourses) {
    if ((LEVEL_ORDER[course.awardLevel] ?? 0) < currentRank) continue;
    const id = course._id != null ? String(course._id) : course.name;
    if (seenIds.has(id)) continue;
    seenIds.add(id);
    suggestions.push({
      ...course,
      suggestionType: "needs_information",
    });
    if (suggestions.length >= 6) break;
  }

  return suggestions;
}

module.exports = {
  LEVEL_ORDER,
  recommendPathways,
  relationshipMatchesStudent,
};
