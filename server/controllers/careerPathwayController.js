const mongoose = require("mongoose");
const Course = require("../models/Course");
const PathwayRelationship = require("../models/PathwayRelationship");
const {
  OUTCOMES,
  REQUIREMENTS_STATUS,
  QUALIFICATION_RANK,
  validateStudentInput,
  sanitizeStudentProfile,
  evaluateCourseRequirements,
  getRequirementsStatus,
} = require("../services/eligibilityEngine");
const {
  LEVEL_ORDER,
  recommendPathways,
} = require("../services/pathwayRecommendationService");

async function loadActivePathwayRelationships() {
  const isDbConnected = mongoose.connection?.readyState === 1;
  const isFindStubbed = PathwayRelationship.find !== mongoose.Model.find;
  if (!isDbConnected && !isFindStubbed) {
    return [];
  }

  return PathwayRelationship.find({
    isActive: true,
    isVerified: true,
  }).populate("sourceCourse", "name awardLevel");
}

/**
 * Match courses based on the user's CURRENT qualification.
 * Uses eligibilityEngine for admission checks and pathwayRecommendationService
 * for verified + inferred pathway recommendations.
 */
exports.matchCourses = async (req, res) => {
  try {
    const { currentQualification } = req.body;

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

    const pathwayRelationships = await loadActivePathwayRelationships();
    const student = sanitizeStudentProfile(req.body);

    const {
      matchedCourses,
      nextStepCourses,
      recommendedNextSteps,
      allEligibleCourses,
      alternativePathways,
      allLevelsCourses,
      needsInformationCourses,
      missingRequirementsCourses,
    } = recommendPathways({
      courses,
      student,
      pathwayRelationships,
      evaluateCourse: evaluateCourseRequirements,
    });

    const currentRank = QUALIFICATION_RANK[currentQualification] ?? 0;
    const isRelevantFallbackAward = (awardLevel) =>
      (LEVEL_ORDER[awardLevel] ?? 0) >= currentRank;
    const relevantAwardLevels = Object.entries(LEVEL_ORDER)
      .filter(([, rank]) => rank >= currentRank)
      .map(([level]) => level);

    // Fallback suggestions when no direct matches
    let suggestions = [];
    if (matchedCourses.length === 0) {
      const candidates = await Course.find({
        isActive: true,
        awardLevel: { $in: relevantAwardLevels },
      })
        .populate(
          "institution",
          "name location image ugcRecognized tvecRegistered recognitionSource"
        )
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
      recommendedNextSteps,
      allEligible: allEligibleCourses,
      alternativePathways,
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
