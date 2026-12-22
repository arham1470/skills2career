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
  recommendPathways,
} = require("../services/pathwayRecommendationService");
const {
  AiServiceError,
  getAiConfig,
  extractStudentProfileFromPrompt,
  rankCoursesWithAi,
} = require("../services/aiPathwayService");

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
    const validationError = validateStudentInput(req.body);
    if (validationError) {
      return res.status(400).json({ success: false, message: validationError });
    }

    // Query published active courses only (also matching legacy docs without a status field).
    const courses = await Course.find({
      isActive: true,
      status: { $in: ["published", null] },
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
      suggestions,
    } = recommendPathways({
      courses,
      student,
      pathwayRelationships,
      evaluateCourse: evaluateCourseRequirements,
    });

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

function attachAiReasons(courses = [], reasonById) {
  return courses.map((course) => {
    const id = String(course._id);
    const aiReason = reasonById.get(id);
    return aiReason ? { ...course, aiReason } : course;
  });
}

function prioritizeByPreference(courses = [], preferences = {}) {
  const field = preferences.preferredField;
  if (!field || field === "Any") return courses;

  const normalizedField = field.toLowerCase();
  const matching = [];
  const others = [];
  for (const c of courses) {
    const courseField = (c.fieldOfStudy || "").toLowerCase();
    if (courseField === normalizedField || courseField === "any") {
      matching.push(c);
    } else {
      others.push(c);
    }
  }
  return [...matching, ...others];
}

/**
 * AI-powered Career Pathway matching.
 * Extracts student profile & goals from natural-language input, evaluates real
 * database courses via eligibilityEngine + pathwayRecommendationService, and
 * uses the configured AI model to rank and explain the best database matches.
 */
exports.aiMatchCourses = async (req, res) => {
  try {
    const rawPrompt = typeof req.body?.prompt === "string" ? req.body.prompt.trim() : "";
    if (!rawPrompt) {
      return res.status(400).json({
        success: false,
        message: "Please describe your education background and career goals.",
      });
    }
    if (rawPrompt.length > 2000) {
      return res.status(400).json({
        success: false,
        message: "Input is too long. Please keep it under 2000 characters.",
      });
    }

    const config = getAiConfig();
    if (!config.isConfigured) {
      return res.status(503).json({
        success: false,
        code: "AI_NOT_CONFIGURED",
        message:
          "AI service is not configured. Please set AI_BASE_URL, AI_API_KEY, and AI_MODEL_NAME in server/.env.",
      });
    }

    const extracted = await extractStudentProfileFromPrompt({
      prompt: rawPrompt,
      config,
    });

    const courses = await Course.find({
      isActive: true,
      status: { $in: ["published", null] },
    }).populate(
      "institution",
      "name location image ugcRecognized tvecRegistered recognitionSource"
    );

    if (extracted.studentProfile) {
      const pathwayRelationships = await loadActivePathwayRelationships();
      const pathwayResult = recommendPathways({
        courses,
        student: extracted.studentProfile,
        pathwayRelationships,
        evaluateCourse: evaluateCourseRequirements,
      });

      const primaryCandidates =
        pathwayResult.recommendedNextSteps.length > 0
          ? pathwayResult.recommendedNextSteps
          : pathwayResult.allEligibleCourses.length > 0
          ? pathwayResult.allEligibleCourses
          : pathwayResult.needsInformationCourses;

      const prioritizedCandidates = prioritizeByPreference(
        primaryCandidates,
        extracted.preferences
      );

      const { aiSummary, rankedCourses } = await rankCoursesWithAi({
        prompt: rawPrompt,
        extracted,
        candidateCourses: prioritizedCandidates,
        config,
      });

      const reasonById = new Map(
        rankedCourses
          .filter((c) => c.aiReason)
          .map((c) => [String(c._id), c.aiReason])
      );

      const rankedRecommended =
        pathwayResult.recommendedNextSteps.length > 0
          ? rankedCourses
          : attachAiReasons(pathwayResult.recommendedNextSteps, reasonById);

      const rankedEligible =
        pathwayResult.recommendedNextSteps.length === 0 &&
        pathwayResult.allEligibleCourses.length > 0
          ? rankedCourses
          : attachAiReasons(pathwayResult.allEligibleCourses, reasonById);

      return res.json({
        success: true,
        aiPowered: true,
        aiSummary,
        extractedProfile: extracted.studentProfile,
        preferences: extracted.preferences,
        count: rankedCourses.length,
        courses: attachAiReasons(pathwayResult.matchedCourses, reasonById),
        nextStep: attachAiReasons(pathwayResult.nextStepCourses, reasonById),
        recommendedNextSteps: rankedRecommended,
        allEligible: rankedEligible,
        alternativePathways: attachAiReasons(
          pathwayResult.alternativePathways,
          reasonById
        ),
        allLevels: attachAiReasons(pathwayResult.allLevelsCourses, reasonById),
        needsInformation: attachAiReasons(
          pathwayResult.needsInformationCourses,
          reasonById
        ),
        missingRequirements: pathwayResult.missingRequirementsCourses,
        suggestions: pathwayResult.suggestions,
      });
    }

    // No qualification detected: evaluate against published DB courses and let AI rank by goals
    const plainCourses = courses.map((c) => {
      const obj = typeof c.toObject === "function" ? c.toObject() : { ...c };
      return {
        ...obj,
        eligibilityStatus: OUTCOMES.NEEDS_INFORMATION,
        missingInformation: ["currentQualification"],
      };
    });

    const prioritized = prioritizeByPreference(plainCourses, extracted.preferences);
    const { aiSummary, rankedCourses } = await rankCoursesWithAi({
      prompt: rawPrompt,
      extracted,
      candidateCourses: prioritized,
      config,
    });

    return res.json({
      success: true,
      aiPowered: true,
      aiSummary,
      extractedProfile: null,
      preferences: extracted.preferences,
      count: rankedCourses.length,
      courses: rankedCourses,
      nextStep: rankedCourses,
      recommendedNextSteps: rankedCourses,
      allEligible: [],
      alternativePathways: [],
      allLevels: rankedCourses,
      needsInformation: rankedCourses,
      missingRequirements: [],
      suggestions: [],
    });
  } catch (error) {
    if (error instanceof AiServiceError) {
      return res.status(error.statusCode).json({
        success: false,
        code: error.code,
        message: error.message,
      });
    }
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.OUTCOMES = OUTCOMES;
exports.REQUIREMENTS_STATUS = REQUIREMENTS_STATUS;
exports.evaluateCourseRequirements = evaluateCourseRequirements;
exports.getRequirementsStatus = getRequirementsStatus;
