const test = require("node:test");
const assert = require("node:assert/strict");

const {
  AiServiceError,
  getAiConfig,
  parseJsonResponse,
  extractStudentProfileFromPrompt,
  rankCoursesWithAi,
} = require("../services/aiPathwayService");
const Course = require("../models/Course");
const { aiMatchCourses } = require("../controllers/careerPathwayController");

function createRes() {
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
  return res;
}

test("getAiConfig detects placeholder vs configured environment variables", () => {
  const unconfigured = getAiConfig({
    AI_BASE_URL: "https://api.openai.com/v1/",
    AI_API_KEY: "your_ai_api_key",
    AI_MODEL_NAME: "gpt-4o-mini",
  });
  assert.equal(unconfigured.isConfigured, false);
  assert.equal(unconfigured.baseUrl, "https://api.openai.com/v1");

  const configured = getAiConfig({
    AI_BASE_URL: "https://api.example.com/v1///",
    AI_API_KEY: "sk-test-real-key",
    AI_MODEL_NAME: "gpt-4o-mini",
  });
  assert.equal(configured.isConfigured, true);
  assert.equal(configured.baseUrl, "https://api.example.com/v1");
  assert.equal(configured.modelName, "gpt-4o-mini");
});

test("parseJsonResponse handles markdown code fences and rejects invalid JSON", () => {
  const fenced = parseJsonResponse('```json\n{"currentQualification":"A/L"}\n```');
  assert.deepEqual(fenced, { currentQualification: "A/L" });

  assert.throws(
    () => parseJsonResponse("not json at all"),
    (err) => err instanceof AiServiceError && err.code === "AI_INVALID_JSON"
  );
});

test("extractStudentProfileFromPrompt normalizes AI response into studentProfile and preferences", async () => {
  let capturedUrl = null;
  let capturedHeaders = null;
  let capturedBody = null;

  const mockFetch = async (url, options) => {
    capturedUrl = url;
    capturedHeaders = options.headers;
    capturedBody = JSON.parse(options.body);
    return {
      ok: true,
      json: async () => ({
        choices: [
          {
            message: {
              content: JSON.stringify({
                currentQualification: "A/L",
                alStream: "Commerce",
                alPasses: 3,
                alSubjects: ["Accounting", "Economics", "Business Studies"],
                fieldOfStudy: "Business / Management",
                careerGoal: "Business Management degree",
                preferredField: "Business / Management",
                preferredLocation: "Colombo",
              }),
            },
          },
        ],
      }),
    };
  };

  const config = getAiConfig({
    AI_BASE_URL: "https://api.openai.com/v1",
    AI_API_KEY: "sk-test-123",
    AI_MODEL_NAME: "gpt-4o-mini",
  });

  const extracted = await extractStudentProfileFromPrompt({
    prompt: "I have 3 A/L passes in Commerce and want a Business degree in Colombo.",
    config,
    fetchImpl: mockFetch,
  });

  assert.equal(capturedUrl, "https://api.openai.com/v1/chat/completions");
  assert.equal(capturedHeaders.Authorization, "Bearer sk-test-123");
  assert.equal(capturedBody.model, "gpt-4o-mini");
  assert.equal(extracted.studentProfile.currentQualification, "A/L");
  assert.equal(extracted.studentProfile.alStream, "Commerce");
  assert.equal(extracted.studentProfile.alPasses, 3);
  assert.equal(extracted.preferences.preferredLocation, "Colombo");
});

test("normalizeExtractedProfile maps SLIATE HND variants to canonical 'SLIATE HND' for top-up matching", async () => {
  const { normalizeExtractedProfile } = require("../services/aiPathwayService");
  const { evaluateCourseRequirements, OUTCOMES } = require("../services/eligibilityEngine");

  const normalized = normalizeExtractedProfile({
    currentQualification: "HND",
    qualificationName: "SLIATE HND in IT",
    awardingBody: "SLIATE",
    fieldOfStudy: "IT / Computing",
    gpa: 4.0,
    credits: 87,
  });

  assert.equal(normalized.studentProfile.qualificationName, "SLIATE HND");

  const topUpCourse = {
    _id: "topup_1",
    name: "BSc (Hons) Software Engineering (Top-Up)",
    awardLevel: "Bachelor",
    entryType: "Top-Up",
    fieldOfStudy: "IT / Computing",
    entryRequirements: {
      qualificationTypes: ["HND", "Diploma"],
      qualificationNames: ["Pearson HND", "SLIATE HND", "ESOFT Diploma", "NIBM Diploma"],
      gpa: 2.5,
      acceptedFields: ["IT / Computing", "Any"],
      requiredField: "IT / Computing",
    },
  };

  const evalResult = evaluateCourseRequirements(topUpCourse, normalized.studentProfile);
  assert.equal(evalResult.outcome, OUTCOMES.ELIGIBLE);
});

test("rankCoursesWithAi filters out hallucinated IDs and only returns real database courses", async () => {
  const dbCourses = [
    {
      _id: "course_1",
      name: "BSc (Hons) Software Engineering",
      awardLevel: "Bachelor",
      fieldOfStudy: "IT / Computing",
      institution: { name: "SLIIT", location: "Malabe" },
      eligibilityStatus: "ELIGIBLE",
    },
    {
      _id: "course_2",
      name: "HND in Computing",
      awardLevel: "HND",
      fieldOfStudy: "IT / Computing",
      institution: { name: "SLIATE", location: "Colombo" },
      eligibilityStatus: "ELIGIBLE",
    },
  ];

  const mockFetch = async () => ({
    ok: true,
    json: async () => ({
      choices: [
        {
          message: {
            content: JSON.stringify({
              summary: "Great IT options in our database for your A/L Science background.",
              recommendations: [
                { courseId: "hallucinated_999", reason: "Fake course" },
                { courseId: "course_2", reason: "Strong practical HND in Colombo." },
                { courseId: "course_1", reason: "Direct Bachelor's degree in Software Engineering." },
              ],
            }),
          },
        },
      ],
    }),
  });

  const config = getAiConfig({
    AI_BASE_URL: "https://api.openai.com/v1",
    AI_API_KEY: "sk-test-123",
    AI_MODEL_NAME: "gpt-4o-mini",
  });

  const result = await rankCoursesWithAi({
    prompt: "I want to study computing in Colombo",
    extracted: {
      studentProfile: { currentQualification: "A/L" },
      preferences: { preferredField: "IT / Computing" },
    },
    candidateCourses: dbCourses,
    config,
    fetchImpl: mockFetch,
  });

  assert.equal(result.rankedCourses.length, 2);
  assert.equal(result.rankedCourses[0]._id, "course_2");
  assert.equal(result.rankedCourses[0].aiReason, "Strong practical HND in Colombo.");
  assert.equal(result.rankedCourses[1]._id, "course_1");
  assert.ok(result.rankedCourses.every((c) => c._id !== "hallucinated_999"));
});

test("aiMatchCourses validates prompt and returns 503 when AI is not configured", async () => {
  const emptyRes = createRes();
  await aiMatchCourses({ body: { prompt: "   " } }, emptyRes);
  assert.equal(emptyRes.statusCode, 400);
  assert.equal(emptyRes.body.success, false);

  const prevKey = process.env.AI_API_KEY;
  process.env.AI_API_KEY = "your_ai_api_key";
  try {
    const unconfiguredRes = createRes();
    await aiMatchCourses(
      { body: { prompt: "I finished A/L Science and want an IT degree" } },
      unconfiguredRes
    );
    assert.equal(unconfiguredRes.statusCode, 503);
    assert.equal(unconfiguredRes.body.code, "AI_NOT_CONFIGURED");
  } finally {
    if (prevKey === undefined) delete process.env.AI_API_KEY;
    else process.env.AI_API_KEY = prevKey;
  }
});

test("aiMatchCourses matches real database courses end-to-end with configured AI", async () => {
  const originalFind = Course.find;
  const originalFetch = globalThis.fetch;
  const prevBaseUrl = process.env.AI_BASE_URL;
  const prevApiKey = process.env.AI_API_KEY;
  const prevModel = process.env.AI_MODEL_NAME;

  process.env.AI_BASE_URL = "https://api.openai.com/v1";
  process.env.AI_API_KEY = "sk-test-valid";
  process.env.AI_MODEL_NAME = "gpt-4o-mini";

  const mockCourses = [
    {
      _id: "c_it_hnd",
      name: "HND in Software Engineering",
      awardLevel: "HND",
      fieldOfStudy: "IT / Computing",
      status: "published",
      isActive: true,
      institution: { name: "NIBM", location: "Colombo" },
      entryRequirements: {
        qualificationTypes: ["A/L"],
        alStream: "Any",
        alPasses: 2,
      },
    },
    {
      _id: "c_med_bsc",
      name: "BSc Nursing",
      awardLevel: "Bachelor",
      fieldOfStudy: "Medicine / Health Sciences",
      status: "published",
      isActive: true,
      institution: { name: "Health Institute", location: "Kandy" },
      entryRequirements: {
        qualificationTypes: ["A/L"],
        alStream: "Biological Science",
        alPasses: 3,
      },
    },
  ];

  Course.find = () => ({
    populate: async () => mockCourses,
  });

  let callCount = 0;
  globalThis.fetch = async () => {
    callCount += 1;
    if (callCount === 1) {
      return {
        ok: true,
        json: async () => ({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  currentQualification: "A/L",
                  alStream: "Commerce",
                  alPasses: 3,
                  preferredField: "IT / Computing",
                  careerGoal: "Software Engineering",
                }),
              },
            },
          ],
        }),
      };
    }
    return {
      ok: true,
      json: async () => ({
        choices: [
          {
            message: {
              content: JSON.stringify({
                summary: "Based on your 3 A/L passes in Commerce, HND in Software Engineering is an eligible match.",
                recommendations: [
                  {
                    courseId: "c_it_hnd",
                    reason: "Accepts any A/L stream with 2+ passes and aligns with Software Engineering.",
                  },
                ],
              }),
            },
          },
        ],
      }),
    };
  };

  try {
    const res = createRes();
    await aiMatchCourses(
      { body: { prompt: "I have 3 A/L passes in Commerce and want Software Engineering." } },
      res
    );

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.aiPowered, true);
    assert.equal(res.body.recommendedNextSteps.length, 1);
    assert.equal(res.body.recommendedNextSteps[0]._id, "c_it_hnd");
    assert.ok(res.body.recommendedNextSteps[0].aiReason);
    assert.equal(res.body.extractedProfile.currentQualification, "A/L");
  } finally {
    Course.find = originalFind;
    globalThis.fetch = originalFetch;
    if (prevBaseUrl === undefined) delete process.env.AI_BASE_URL;
    else process.env.AI_BASE_URL = prevBaseUrl;
    if (prevApiKey === undefined) delete process.env.AI_API_KEY;
    else process.env.AI_API_KEY = prevApiKey;
    if (prevModel === undefined) delete process.env.AI_MODEL_NAME;
    else process.env.AI_MODEL_NAME = prevModel;
  }
});
