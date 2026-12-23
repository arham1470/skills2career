import React from "react";
import { useLocation, useNavigate, Link } from "react-router-dom";
import {
  ArrowLeft,
  GraduationCap,
  MapPin,
  Clock,
  Award,
  CheckCircle,
  ListChecks,
  Star,
  AlertCircle,
  Sparkles,
  Building2,
} from "lucide-react";
import Button from "../components/ui/Button";

const CareerPathwayCourseDetails = () => {
  const location = useLocation();
  const navigate = useNavigate();

  let persistedCourse = null;
  if (!location.state?.course) {
    try {
      const raw = sessionStorage.getItem("careerPathwaySelectedCourse");
      if (raw) persistedCourse = JSON.parse(raw);
    } catch {
      persistedCourse = null;
    }
  }

  const course = location.state?.course || persistedCourse;

  if (!course) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center px-4">
        <div className="text-center max-w-md bg-white rounded-3xl p-8 shadow-xl border border-gray-100">
          <AlertCircle className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-gray-900 mb-2">Course details not found</h2>
          <p className="text-sm text-gray-500 mb-6">
            Please select a course from your Career Pathway results first.
          </p>
          <Link to="/career-pathway/results">
            <Button variant="primary">Back to Results</Button>
          </Link>
        </div>
      </div>
    );
  }

  const requirements = course.entryRequirements || {};
  const hasRequirements = Boolean(
    requirements.openEntry ||
      requirements.olPasses != null ||
      requirements.olMandatorySubjects?.length > 0 ||
      requirements.alStream ||
      requirements.alPasses != null ||
      requirements.alMandatorySubjects?.length > 0 ||
      requirements.alSubjectCombinations?.length > 0 ||
      requirements.gpa != null ||
      (requirements.requiredField && requirements.requiredField !== "Any") ||
      (requirements.acceptedFields &&
        requirements.acceptedFields.some((field) => field !== "Any")) ||
      requirements.otherRequirements ||
      requirements.qualificationTypes?.length > 0 ||
      requirements.qualificationNames?.length > 0 ||
      requirements.acceptedAwardingBodies?.length > 0 ||
      requirements.minCredits != null ||
      requirements.acceptedQualificationLevels?.length > 0
  );

  const getEligibilityBadge = (status) => {
    if (status === "NEEDS_INFORMATION") {
      return {
        label: "Needs information",
        className: "bg-amber-50 text-amber-800 border-amber-200",
      };
    }
    if (status === "NOT_ELIGIBLE") {
      return {
        label: "Not eligible",
        className: "bg-red-50 text-red-700 border-red-200",
      };
    }
    return {
      label: "Eligible",
      className: "bg-emerald-50 text-emerald-700 border-emerald-200",
    };
  };

  const getRecognitionLabel = (value, positive, negative) =>
    value === true ? positive : value === false ? negative : "Unverified";

  return (
    <div className="min-h-screen bg-slate-50 relative overflow-hidden font-sans">
      {/* Background Decorative Blobs */}
      <div className="absolute top-0 left-1/4 w-[500px] h-[500px] bg-primary-300/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-[600px] h-[600px] bg-indigo-300/10 rounded-full blur-3xl pointer-events-none" />

      {/* Hero Header */}
      <div className="relative bg-gradient-to-br from-primary-900 via-primary-800 to-indigo-900 overflow-hidden shadow-lg pb-20 pt-10 z-10">
        {course.institution?.image && (
          <div
            className="absolute inset-0 opacity-45 mix-blend-overlay bg-cover bg-center"
            style={{ backgroundImage: `url('${course.institution.image}')` }}
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-primary-950/95 via-primary-900/75 to-transparent" />

        <div className="max-w-5xl mx-auto px-4 relative z-10">
          <button
            onClick={() => navigate("/career-pathway/results")}
            className="inline-flex items-center gap-2 text-primary-100 hover:text-white mb-6 transition-colors text-sm font-medium bg-white/10 hover:bg-white/20 px-4 py-2 rounded-xl backdrop-blur-md border border-white/15"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Results
          </button>

          <div className="flex flex-col md:flex-row md:items-end gap-5">
            <div className="w-16 h-16 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center shrink-0 overflow-hidden shadow-xl">
              {course.institution?.image ? (
                <img
                  src={course.institution.image}
                  alt={course.institution.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <Building2 className="w-8 h-8 text-white" />
              )}
            </div>
            <div>
              <p className="text-sm font-bold text-primary-200 uppercase tracking-wider mb-1">
                {course.institution?.name || "Institution"}
              </p>
              <h1 className="text-3xl md:text-4xl font-extrabold text-white tracking-tight drop-shadow-md">
                {course.name}
              </h1>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="relative z-20 max-w-5xl mx-auto px-4 -mt-10 pb-24">
        <div className="bg-white/95 backdrop-blur-xl rounded-3xl shadow-xl shadow-gray-200/50 border border-white p-6 md:p-10 space-y-8">
          {/* Badges Row */}
          <div className="flex flex-wrap items-center gap-3">
            <span className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-primary-100 text-primary-800 border border-primary-200">
              {course.awardLevel}
            </span>
            {course.eligibilityStatus && (
              <span
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border ${getEligibilityBadge(course.eligibilityStatus).className}`}
              >
                {getEligibilityBadge(course.eligibilityStatus).label}
              </span>
            )}
            {course.entryType && course.entryType !== "Normal Entry" && (
              <span className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-amber-100 text-amber-800 border border-amber-200">
                {course.entryType}
              </span>
            )}
            {course.duration && (
              <span className="flex items-center gap-1.5 text-xs font-bold text-gray-600 bg-gray-100 px-3.5 py-1.5 rounded-xl">
                <Clock className="w-4 h-4" /> {course.duration}
              </span>
            )}
            {course.institution?.location && (
              <span className="flex items-center gap-1.5 text-xs font-bold text-gray-600 bg-gray-100 px-3.5 py-1.5 rounded-xl">
                <MapPin className="w-4 h-4" /> {course.institution.location}
              </span>
            )}
            {course.slqfLevel != null && (
              <span className="text-xs font-bold text-gray-600 bg-gray-100 px-3.5 py-1.5 rounded-xl">
                SLQF {course.slqfLevel}
              </span>
            )}
            {course.nvqLevel != null && (
              <span className="text-xs font-bold text-gray-600 bg-gray-100 px-3.5 py-1.5 rounded-xl">
                NVQ {course.nvqLevel}
              </span>
            )}
            {course.credits != null && (
              <span className="text-xs font-bold text-gray-600 bg-gray-100 px-3.5 py-1.5 rounded-xl">
                {course.credits} credits
              </span>
            )}
            {course.studyMode && (
              <span className="text-xs font-bold text-gray-600 bg-gray-100 px-3.5 py-1.5 rounded-xl">
                {course.studyMode}
              </span>
            )}
          </div>

          {/* AI Match Callout */}
          {course.aiReason && (
            <div className="p-4 rounded-2xl bg-primary-50/90 border border-primary-100 text-sm text-primary-900 leading-relaxed">
              <span className="font-bold inline-flex items-center gap-1.5 text-primary-700 mr-1.5">
                <Sparkles className="w-4 h-4" /> CareerBridge Advisor Match:
              </span>
              {course.aiReason}
            </div>
          )}

          {/* Description */}
          {course.description && (
            <div>
              <h2 className="text-lg font-extrabold text-gray-900 mb-2">About this course</h2>
              <p className="text-sm text-gray-600 leading-relaxed font-medium">
                {course.description}
              </p>
            </div>
          )}

          {/* Sri Lankan education metadata */}
          {(course.awardingBody ||
            course.mediumOfInstruction?.length > 0 ||
            course.fees ||
            course.ugcRecognized != null ||
            course.tvecRegistered != null ||
            course.recognitionSource ||
            course.institution?.ugcRecognized != null ||
            course.institution?.tvecRegistered != null) && (
            <div>
              <h2 className="text-lg font-extrabold text-gray-900 mb-3">Course Information</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-sm">
                {course.awardingBody && (
                  <div className="rounded-2xl bg-slate-50 border border-gray-100 p-4">
                    <span className="block text-xs font-bold text-gray-400 uppercase mb-1">
                      Awarding Body
                    </span>
                    <span className="font-semibold text-gray-800">{course.awardingBody}</span>
                  </div>
                )}
                {course.mediumOfInstruction?.length > 0 && (
                  <div className="rounded-2xl bg-slate-50 border border-gray-100 p-4">
                    <span className="block text-xs font-bold text-gray-400 uppercase mb-1">
                      Medium
                    </span>
                    <span className="font-semibold text-gray-800">
                      {course.mediumOfInstruction.join(", ")}
                    </span>
                  </div>
                )}
                {course.fees && (
                  <div className="rounded-2xl bg-slate-50 border border-gray-100 p-4">
                    <span className="block text-xs font-bold text-gray-400 uppercase mb-1">
                      Fees
                    </span>
                    <span className="font-semibold text-gray-800">{course.fees}</span>
                  </div>
                )}
                <div className="rounded-2xl bg-slate-50 border border-gray-100 p-4">
                  <span className="block text-xs font-bold text-gray-400 uppercase mb-1">
                    UGC Recognition
                  </span>
                  <span className="font-semibold text-gray-800">
                    {getRecognitionLabel(
                      course.ugcRecognized ?? course.institution?.ugcRecognized,
                      "Recognized",
                      "Not recognized"
                    )}
                  </span>
                </div>
                <div className="rounded-2xl bg-slate-50 border border-gray-100 p-4">
                  <span className="block text-xs font-bold text-gray-400 uppercase mb-1">
                    TVEC Registration
                  </span>
                  <span className="font-semibold text-gray-800">
                    {getRecognitionLabel(
                      course.tvecRegistered ?? course.institution?.tvecRegistered,
                      "Registered",
                      "Not registered"
                    )}
                  </span>
                </div>
                {course.recognitionSource && (
                  <div className="sm:col-span-2 lg:col-span-3 rounded-2xl bg-slate-50 border border-gray-100 p-4">
                    <span className="block text-xs font-bold text-gray-400 uppercase mb-1">
                      Recognition Source
                    </span>
                    <span className="font-semibold text-gray-800">{course.recognitionSource}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Requirements & Skills Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* Requirements */}
            <div>
              <h2 className="text-lg font-extrabold text-gray-900 mb-4 flex items-center gap-2">
                <ListChecks className="w-5 h-5 text-primary-600" /> Entry Requirements
              </h2>
              <div className="bg-slate-50 rounded-2xl border border-gray-100 p-5 space-y-3">
                {course.missingInformation?.length > 0 && (
                  <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-sm text-amber-800 font-medium">
                    <strong>Information needed:</strong>{" "}
                    {course.missingInformation.join(", ")}
                  </div>
                )}
                {course.missingRequirements?.length > 0 && (
                  <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-sm text-red-700 font-medium">
                    {course.missingRequirements.join(", ")}
                  </div>
                )}
                {requirements.openEntry && (
                  <div className="flex items-start gap-3 text-sm text-gray-700 font-medium">
                    <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0" />
                    <span>Open entry — no admission requirements.</span>
                  </div>
                )}
                {requirements.olPasses != null && (
                  <div className="flex items-start gap-3 text-sm text-gray-700 font-medium">
                    <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0" />
                    <span>{requirements.olPasses}+ O/L passes required</span>
                  </div>
                )}
                {requirements.olMandatorySubjects?.length > 0 && (
                  <div className="flex items-start gap-3 text-sm text-gray-700 font-medium">
                    <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0" />
                    <span>
                      Mandatory subjects:{" "}
                      <strong className="text-gray-900">
                        {requirements.olMandatorySubjects.join(", ")}
                      </strong>
                    </span>
                  </div>
                )}
                {requirements.alStream && (
                  <div className="flex items-start gap-3 text-sm text-gray-700 font-medium">
                    <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0" />
                    <span>
                      A/L Stream: <strong className="text-gray-900">{requirements.alStream}</strong>
                    </span>
                  </div>
                )}
                {requirements.alPasses != null && (
                  <div className="flex items-start gap-3 text-sm text-gray-700 font-medium">
                    <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0" />
                    <span>{requirements.alPasses}+ A/L passes required</span>
                  </div>
                )}
                {requirements.alMandatorySubjects?.length > 0 && (
                  <div className="flex items-start gap-3 text-sm text-gray-700 font-medium">
                    <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0" />
                    <span>
                      Mandatory A/L subjects:{" "}
                      <strong className="text-gray-900">
                        {requirements.alMandatorySubjects.join(", ")}
                      </strong>
                    </span>
                  </div>
                )}
                {requirements.alSubjectCombinations?.length > 0 && (
                  <div className="flex items-start gap-3 text-sm text-gray-700 font-medium">
                    <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0" />
                    <span>
                      Accepted A/L combinations:{" "}
                      <strong className="text-gray-900">
                        {requirements.alSubjectCombinations
                          .map((combo) => combo.join(" + "))
                          .join("; ")}
                      </strong>
                    </span>
                  </div>
                )}
                {requirements.gpa != null && (
                  <div className="flex items-start gap-3 text-sm text-gray-700 font-medium">
                    <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0" />
                    <span>
                      Minimum GPA: <strong className="text-gray-900">{requirements.gpa}</strong>
                    </span>
                  </div>
                )}
                {requirements.requiredField && requirements.requiredField !== "Any" && (
                  <div className="flex items-start gap-3 text-sm text-gray-700 font-medium">
                    <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0" />
                    <span>
                      Required field:{" "}
                      <strong className="text-gray-900">{requirements.requiredField}</strong>
                    </span>
                  </div>
                )}
                {requirements.otherRequirements && (
                  <div className="flex items-start gap-3 text-sm text-gray-700 font-medium">
                    <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0" />
                    <span>{requirements.otherRequirements}</span>
                  </div>
                )}
                {requirements.qualificationTypes?.length > 0 && (
                  <div className="flex items-start gap-3 text-sm text-gray-700 font-medium">
                    <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0" />
                    <span>
                      Accepted types:{" "}
                      <strong className="text-gray-900">
                        {requirements.qualificationTypes.join(", ")}
                      </strong>
                    </span>
                  </div>
                )}
                {requirements.qualificationNames?.length > 0 && (
                  <div className="flex items-start gap-3 text-sm text-gray-700 font-medium">
                    <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0" />
                    <span>
                      Recognizes:{" "}
                      <strong className="text-gray-900">
                        {requirements.qualificationNames.join(", ")}
                      </strong>
                    </span>
                  </div>
                )}
                {requirements.acceptedAwardingBodies?.length > 0 && (
                  <div className="flex items-start gap-3 text-sm text-gray-700 font-medium">
                    <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0" />
                    <span>
                      Accepted awarding bodies:{" "}
                      <strong className="text-gray-900">
                        {requirements.acceptedAwardingBodies.join(", ")}
                      </strong>
                    </span>
                  </div>
                )}
                {requirements.minCredits != null && (
                  <div className="flex items-start gap-3 text-sm text-gray-700 font-medium">
                    <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0" />
                    <span>
                      Minimum credits:{" "}
                      <strong className="text-gray-900">{requirements.minCredits}</strong>
                    </span>
                  </div>
                )}
                {requirements.acceptedQualificationLevels?.length > 0 && (
                  <div className="flex items-start gap-3 text-sm text-gray-700 font-medium">
                    <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0" />
                    <span>
                      Accepted qualification levels:{" "}
                      <strong className="text-gray-900">
                        {requirements.acceptedQualificationLevels.join(", ")}
                      </strong>
                    </span>
                  </div>
                )}
                {!requirements.openEntry && !hasRequirements && (
                  <p className="text-sm text-gray-500 font-medium">
                    Admission requirements are not configured.
                  </p>
                )}
              </div>
            </div>

            {/* Skills & Match Reason */}
            <div className="space-y-8">
              <div>
                <h2 className="text-lg font-extrabold text-gray-900 mb-4 flex items-center gap-2">
                  <Award className="w-5 h-5 text-primary-600" /> Accepted Fields / Skills
                </h2>
                <div className="flex flex-wrap gap-2">
                  {!requirements.acceptsAnyField &&
                  requirements.acceptedFields?.some((f) => f && f !== "Any") ? (
                    requirements.acceptedFields
                      .filter((f) => f && f !== "Any")
                      .map((f) => (
                        <span
                          key={f}
                          className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-white border-2 border-gray-100 text-gray-700 shadow-sm"
                        >
                          {f}
                        </span>
                      ))
                  ) : (
                    <span className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-white border-2 border-gray-100 text-gray-700 shadow-sm">
                      Any field accepted
                    </span>
                  )}
                </div>
              </div>

              {course.matchedBecause?.length > 0 && (
                <div>
                  <h2 className="text-lg font-extrabold text-gray-900 mb-3 flex items-center gap-2">
                    <Star className="w-5 h-5 text-amber-500" /> Why this matches you
                  </h2>
                  <div className="flex flex-wrap gap-2">
                    {course.matchedBecause.map((reason, idx) => (
                      <span
                        key={idx}
                        className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200"
                      >
                        {reason}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Bottom Back Button */}
          <div className="pt-6 border-t border-gray-100 flex justify-start">
            <Button
              variant="outline"
              onClick={() => navigate("/career-pathway/results")}
              className="inline-flex items-center gap-2"
            >
              <ArrowLeft className="w-4 h-4" /> Back to Results
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CareerPathwayCourseDetails;
