const {
  QUALIFICATION_RANK,
  sanitizeStudentProfile,
} = require("./eligibilityEngine");

const VALID_QUALIFICATIONS = Object.keys(QUALIFICATION_RANK);

const VALID_AL_STREAMS = new Set([
  "Arts",
  "Commerce",
  "Science",
  "Technology",
  "Biological Science",
  "Physical Science",
  "Engineering Technology",
  "Biosystems Technology",
  "Any",
]);

const VALID_FIELDS = new Set([
  "Any",
  "IT / Computing",
  "Business / Management",
  "Engineering",
  "Science",
  "Arts / Humanities",
  "Law",
  "Medicine / Health Sciences",
  "Hospitality / Tourism",
]);

const PLACEHOLDER_KEYS = new Set([
  "",
  "your_ai_api_key",
  "your_openai_api_key",
  "sk-...",
]);

class AiServiceError extends Error {
  constructor(message, statusCode = 500, code = "AI_ERROR") {
    super(message);
    this.name = "AiServiceError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

/**
 * Read AI provider configuration from environment variables.
 */
function getAiConfig(env = process.env) {
  const baseUrl = (env.AI_BASE_URL || "").trim().replace(/\/+$/, "");
  const apiKey = (env.AI_API_KEY || "").trim();
  const modelName = (env.AI_MODEL_NAME || "").trim();

  return {
    baseUrl,
    apiKey,
    modelName,
    isConfigured: Boolean(
      baseUrl && apiKey && modelName && !PLACEHOLDER_KEYS.has(apiKey)
    ),
  };
}

/**
 * Parse a JSON object from an LLM response, stripping optional markdown code fences.
 */
function parseJsonResponse(rawContent) {
  if (typeof rawContent !== "string" || !rawContent.trim()) {
    throw new AiServiceError("AI returned an empty response.", 502, "AI_EMPTY_RESPONSE");
  }

  let cleaned = rawContent.trim();
  const fenceMatch = cleaned.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fenceMatch) {
    cleaned = fenceMatch[1].trim();
  }

  try {
    return JSON.parse(cleaned);
  } catch {
    const firstBrace = cleaned.indexOf("{");
    const lastBrace = cleaned.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      try {
        return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
      } catch {
        // Fall through to error below
      }
    }
    throw new AiServiceError(
      "AI returned an invalid JSON format.",
      502,
      "AI_INVALID_JSON"
    );
  }
}

/**
 * Call an OpenAI-compatible /chat/completions endpoint.
 */
async function callChatCompletion({
  config,
  messages,
  temperature = 0.2,
  fetchImpl = globalThis.fetch,
  timeoutMs = 25000,
}) {
  if (!config?.isConfigured) {
    throw new AiServiceError(
      "AI integration is not configured. Please set AI_BASE_URL, AI_API_KEY, and AI_MODEL_NAME in server/.env.",
      503,
      "AI_NOT_CONFIGURED"
    );
  }

  if (typeof fetchImpl !== "function") {
    throw new AiServiceError(
      "Fetch API is unavailable in this Node.js runtime.",
      500,
      "FETCH_UNAVAILABLE"
    );
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchImpl(`${config.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model: config.modelName,
        temperature,
        messages,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => "");
      throw new AiServiceError(
        `AI provider request failed (${response.status}): ${errorText || response.statusText}`,
        502,
        "AI_PROVIDER_ERROR"
      );
    }

    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content;
    return parseJsonResponse(content);
  } catch (err) {
    if (err instanceof AiServiceError) throw err;
    if (err.name === "AbortError") {
      throw new AiServiceError("AI provider request timed out.", 504, "AI_TIMEOUT");
    }
    throw new AiServiceError(
      `Failed to contact AI provider: ${err.message}`,
      502,
      "AI_NETWORK_ERROR"
    );
  } finally {
    clearTimeout(timer);
  }
}

function normalizeQualificationName(rawName, qualification, awardingBody) {
  const name = typeof rawName === "string" ? rawName.trim() : "";
  const body = typeof awardingBody === "string" ? awardingBody.trim() : "";
  const combined = `${body} ${name}`.toLowerCase();

  if (qualification === "HND" || combined.includes("hnd")) {
    if (combined.includes("sliate")) return "SLIATE HND";
    if (combined.includes("pearson") || combined.includes("btec")) return "Pearson HND";
  }

  if (qualification === "Diploma" || combined.includes("diploma")) {
    if (combined.includes("nibm")) return "NIBM Diploma";
    if (combined.includes("esoft")) return "ESOFT Diploma";
    if (combined.includes("bcas")) return "BCAS Diploma";
  }

  return name;
}

function normalizeExtractedProfile(raw = {}) {
  const qualification = VALID_QUALIFICATIONS.includes(raw.currentQualification)
    ? raw.currentQualification
    : null;

  const alStream = VALID_AL_STREAMS.has(raw.alStream) ? raw.alStream : undefined;
  const fieldOfStudy = VALID_FIELDS.has(raw.fieldOfStudy) ? raw.fieldOfStudy : undefined;

  const olPasses =
    typeof raw.olPasses === "number" && Number.isFinite(raw.olPasses)
      ? Math.max(0, Math.min(9, Math.round(raw.olPasses)))
      : undefined;

  const alPasses =
    typeof raw.alPasses === "number" && Number.isFinite(raw.alPasses)
      ? Math.max(0, Math.min(4, Math.round(raw.alPasses)))
      : undefined;

  const gpa =
    typeof raw.gpa === "number" && Number.isFinite(raw.gpa)
      ? Math.max(0, Math.min(4, raw.gpa))
      : undefined;

  const credits =
    typeof raw.credits === "number" && Number.isFinite(raw.credits) && raw.credits >= 0
      ? raw.credits
      : undefined;

  const olMandatorySubjects = Array.isArray(raw.olMandatorySubjects)
    ? raw.olMandatorySubjects.filter((s) => typeof s === "string" && s.trim())
    : undefined;

  const alSubjects = Array.isArray(raw.alSubjects)
    ? raw.alSubjects.filter((s) => typeof s === "string" && s.trim())
    : undefined;

  const rawQualificationName =
    typeof raw.qualificationName === "string" ? raw.qualificationName.trim() : "";
  const rawAwardingBody =
    typeof raw.awardingBody === "string" ? raw.awardingBody.trim() : "";
  const normalizedQualificationName = normalizeQualificationName(
    rawQualificationName,
    qualification,
    rawAwardingBody
  );

  const studentProfile = qualification
    ? sanitizeStudentProfile({
        currentQualification: qualification,
        olPasses,
        olMandatorySubjects,
        alStream,
        alPasses,
        alSubjects,
        gpa,
        fieldOfStudy: fieldOfStudy || (raw.preferredField && VALID_FIELDS.has(raw.preferredField) ? raw.preferredField : undefined),
        qualificationName: normalizedQualificationName,
        awardingBody: rawAwardingBody,
        credits,
        qualificationLevel: typeof raw.qualificationLevel === "string" ? raw.qualificationLevel.trim() : "",
      })
    : null;

  return {
    studentProfile,
    preferences: {
      careerGoal: typeof raw.careerGoal === "string" ? raw.careerGoal.trim() : "",
      preferredField: VALID_FIELDS.has(raw.preferredField)
        ? raw.preferredField
        : fieldOfStudy || "Any",
      preferredLocation:
        typeof raw.preferredLocation === "string" ? raw.preferredLocation.trim() : "",
      preferredStudyMode:
        typeof raw.preferredStudyMode === "string" ? raw.preferredStudyMode.trim() : "",
    },
  };
}

/**
 * Use AI to extract a structured student profile and career goals from natural-language input.
 */
async function extractStudentProfileFromPrompt({ prompt, config, fetchImpl }) {
  const systemPrompt = [
    "You are an academic admissions assistant for a Sri Lankan career & higher-education platform.",
    "Extract the student's current academic qualification, grades/passes/subjects, and career preferences from their message.",
    "Respond ONLY with a valid JSON object matching this schema (use null if not mentioned):",
    JSON.stringify({
      currentQualification: "One of: O/L, A/L, Diploma, HND, Bachelor, Postgraduate Diploma, Master, PhD, or null",
      olPasses: "number 0-9 or null",
      olMandatorySubjects: ["array of O/L subject names mentioned, e.g. Mathematics, English, Science"],
      alStream: "One of: Arts, Commerce, Science, Technology, Biological Science, Physical Science, Engineering Technology, Biosystems Technology, Any, or null",
      alPasses: "number 0-4 or null",
      alSubjects: ["array of A/L subject names mentioned"],
      gpa: "number 0-4 or null",
      fieldOfStudy: "One of: Any, IT / Computing, Business / Management, Engineering, Science, Arts / Humanities, Law, Medicine / Health Sciences, Hospitality / Tourism, or null",
      qualificationName: "Canonical qualification name if known, e.g. 'SLIATE HND', 'Pearson HND', 'NIBM Diploma', 'ESOFT Diploma', 'BCAS Diploma', or null",
      awardingBody: "string or null (e.g. Pearson, SLIATE, NIBM)",
      credits: "number or null",
      qualificationLevel: "string or null (e.g. SLQF Level 5)",
      careerGoal: "short string describing what the student wants to study or become",
      preferredField: "One of: Any, IT / Computing, Business / Management, Engineering, Science, Arts / Humanities, Law, Medicine / Health Sciences, Hospitality / Tourism, or null",
      preferredLocation: "city or region if mentioned, else null",
      preferredStudyMode: "Full-time, Part-time, Online, Hybrid, Distance Learning, or null",
    }),
  ].join("\n");

  const parsed = await callChatCompletion({
    config,
    fetchImpl,
    temperature: 0.1,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: prompt },
    ],
  });

  return normalizeExtractedProfile(parsed);
}

/**
 * Use AI to rank real database courses and generate personalized explanations.
 * Only courses present in `candidateCourses` can ever be returned.
 */
async function rankCoursesWithAi({
  prompt,
  extracted,
  candidateCourses,
  config,
  fetchImpl,
}) {
  if (!candidateCourses.length) {
    return {
      aiSummary:
        "No published courses in our database currently match your extracted academic profile. Try broadening your criteria or check the Needs Information / All Courses tabs.",
      rankedCourses: [],
    };
  }

  const maxCandidates = 40;
  const trimmedCandidates = candidateCourses.slice(0, maxCandidates);
  const courseById = new Map(
    trimmedCandidates.map((c) => [String(c._id), c])
  );

  const compactCatalog = trimmedCandidates.map((c) => ({
    id: String(c._id),
    name: c.name,
    awardLevel: c.awardLevel,
    fieldOfStudy: c.fieldOfStudy || "Any",
    institution: c.institution?.name || "Unknown",
    location: c.institution?.location || "",
    duration: c.duration || "",
    studyMode: c.studyMode || "",
    eligibilityStatus: c.eligibilityStatus || "ELIGIBLE",
    description: typeof c.description === "string" ? c.description.slice(0, 160) : "",
  }));

  const systemPrompt = [
    "You are an academic advisor. You MUST ONLY recommend courses from the provided DATABASE_COURSES list.",
    "Never invent course names, institutions, or IDs. Every courseId in your output MUST exactly match an id in DATABASE_COURSES.",
    "Prioritize courses that match the student's career goals, preferred field, location, study mode, and higher-priority eligibility.",
    "Respond ONLY with a valid JSON object:",
    JSON.stringify({
      summary: "2-3 sentence helpful summary explaining the best pathway options from our database for this student.",
      recommendations: [
        {
          courseId: "exact id string from DATABASE_COURSES",
          reason: "1-2 sentence personalized reason why this exact course fits the student",
        },
      ],
    }),
  ].join("\n");

  const userMessage = JSON.stringify({
    studentInput: prompt,
    extractedProfile: extracted.studentProfile,
    preferences: extracted.preferences,
    DATABASE_COURSES: compactCatalog,
  });

  const parsed = await callChatCompletion({
    config,
    fetchImpl,
    temperature: 0.2,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userMessage },
    ],
  });

  const seenIds = new Set();
  const rankedCourses = [];

  if (Array.isArray(parsed.recommendations)) {
    for (const rec of parsed.recommendations) {
      const id = rec && typeof rec.courseId === "string" ? rec.courseId.trim() : "";
      if (!id || seenIds.has(id) || !courseById.has(id)) continue;
      seenIds.add(id);
      const course = courseById.get(id);
      rankedCourses.push({
        ...course,
        aiReason:
          typeof rec.reason === "string" && rec.reason.trim()
            ? rec.reason.trim()
            : "Recommended by CareerBridge Advisor based on your goals and eligibility.",
      });
    }
  }

  // Append any remaining eligible candidates that AI didn't explicitly list so nothing valid is lost
  for (const course of candidateCourses) {
    const id = String(course._id);
    if (!seenIds.has(id)) {
      rankedCourses.push(course);
    }
  }

  return {
    aiSummary:
      typeof parsed.summary === "string" && parsed.summary.trim()
        ? parsed.summary.trim()
        : "Here are the most accurate courses from our database matching your profile and goals.",
    rankedCourses,
  };
}

module.exports = {
  AiServiceError,
  getAiConfig,
  parseJsonResponse,
  callChatCompletion,
  normalizeExtractedProfile,
  extractStudentProfileFromPrompt,
  rankCoursesWithAi,
};
