import React from "react";
import { useLocation, useNavigate, Link } from "react-router-dom";
import {
  ArrowLeft,
  MapPin,
  Clock,
  CheckCircle2,
  Building2,
  Sparkles,
  AlertCircle,
  BookOpen,
  ShieldCheck,
  Layers,
  GraduationCap,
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
        <div className="text-center max-w-md bg-white rounded-2xl p-8 border border-slate-200 shadow-sm">
          <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto mb-4">
            <AlertCircle className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-semibold text-slate-900 mb-2">Course details not found</h1>
          <p className="text-sm text-slate-500 mb-6 leading-relaxed">
            Select a course from your Career Pathway results to view its admission requirements and details.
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
        dot: "bg-amber-500",
        className: "bg-amber-50 text-amber-800 border-amber-200/80",
      };
    }
    if (status === "NOT_ELIGIBLE") {
      return {
        label: "Not eligible",
        dot: "bg-red-500",
        className: "bg-red-50 text-red-700 border-red-200/80",
      };
    }
    return {
      label: "Eligible",
      dot: "bg-emerald-500",
      className: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
    };
  };

  const getRecognitionLabel = (value, positive, negative) =>
    value === true ? positive : value === false ? negative : "Unverified";

  const statusBadge = course.eligibilityStatus
    ? getEligibilityBadge(course.eligibilityStatus)
    : null;

  const requirementItems = [];
  if (requirements.openEntry) {
    requirementItems.push("Open entry — no prior admission requirements");
  }
  if (requirements.olPasses != null) {
    requirementItems.push(`${requirements.olPasses}+ O/L passes required`);
  }
  if (requirements.olMandatorySubjects?.length > 0) {
    requirementItems.push(
      `Mandatory O/L subjects: ${requirements.olMandatorySubjects.join(", ")}`
    );
  }
  if (requirements.alStream) {
    requirementItems.push(`A/L stream: ${requirements.alStream}`);
  }
  if (requirements.alPasses != null) {
    requirementItems.push(`${requirements.alPasses}+ A/L passes required`);
  }
  if (requirements.alMandatorySubjects?.length > 0) {
    requirementItems.push(
      `Mandatory A/L subjects: ${requirements.alMandatorySubjects.join(", ")}`
    );
  }
  if (requirements.alSubjectCombinations?.length > 0) {
    requirementItems.push(
      `Accepted A/L combinations: ${requirements.alSubjectCombinations
        .map((combo) => combo.join(" + "))
        .join("; ")}`
    );
  }
  if (requirements.qualificationTypes?.length > 0) {
    requirementItems.push(
      `Accepted qualifications: ${requirements.qualificationTypes.join(", ")}`
    );
  }
  if (requirements.qualificationNames?.length > 0) {
    requirementItems.push(
      `Recognized programmes: ${requirements.qualificationNames.join(", ")}`
    );
  }
  if (requirements.acceptedAwardingBodies?.length > 0) {
    requirementItems.push(
      `Accepted awarding bodies: ${requirements.acceptedAwardingBodies.join(", ")}`
    );
  }
  if (requirements.gpa != null) {
    requirementItems.push(`Minimum GPA: ${requirements.gpa}`);
  }
  if (requirements.minCredits != null) {
    requirementItems.push(`Minimum credits: ${requirements.minCredits}`);
  }
  if (requirements.acceptedQualificationLevels?.length > 0) {
    requirementItems.push(
      `Accepted qualification levels: ${requirements.acceptedQualificationLevels.join(", ")}`
    );
  }
  if (requirements.requiredField && requirements.requiredField !== "Any") {
    requirementItems.push(`Required field: ${requirements.requiredField}`);
  }
  if (requirements.otherRequirements) {
    requirementItems.push(requirements.otherRequirements);
  }

  const keyFacts = [
    { label: "Award level", value: course.awardLevel },
    { label: "Duration", value: course.duration },
    { label: "Study mode", value: course.studyMode },
    { label: "Fees", value: course.fees },
    { label: "Awarding body", value: course.awardingBody },
    {
      label: "Medium",
      value:
        course.mediumOfInstruction?.length > 0
          ? course.mediumOfInstruction.join(", ")
          : null,
    },
    {
      label: "SLQF level",
      value: course.slqfLevel != null ? `Level ${course.slqfLevel}` : null,
    },
    {
      label: "NVQ level",
      value: course.nvqLevel != null ? `Level ${course.nvqLevel}` : null,
    },
    {
      label: "Credits",
      value: course.credits != null ? `${course.credits}` : null,
    },
    { label: "Location", value: course.institution?.location },
  ].filter((item) => item.value);

  const acceptedFields =
    !requirements.acceptsAnyField &&
    requirements.acceptedFields?.some((f) => f && f !== "Any")
      ? requirements.acceptedFields.filter((f) => f && f !== "Any")
      : [];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans">
      {/* Top Sticky Navigation */}
      <header className="sticky top-0 z-30 bg-gradient-to-r from-primary-900 via-primary-800 to-indigo-900 border-b border-white/10 shadow-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => navigate("/career-pathway/results")}
            className="inline-flex items-center gap-2 text-primary-100 hover:text-white transition-colors text-sm font-medium bg-white/10 hover:bg-white/15 px-4 py-2 rounded-xl backdrop-blur-md border border-white/15"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Results</span>
          </button>

          {statusBadge && (
            <span
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-semibold border shadow-sm ${statusBadge.className}`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${statusBadge.dot}`} />
              {statusBadge.label}
            </span>
          )}
        </div>
      </header>

      {/* Editorial Hero Section */}
      <section className="bg-white border-b border-slate-200/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-7 space-y-5">
              {/* Institution Row */}
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-200/80 flex items-center justify-center overflow-hidden shrink-0">
                  {course.institution?.image ? (
                    <img
                      src={course.institution.image}
                      alt={course.institution.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Building2 className="w-5 h-5 text-slate-500" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 truncate">
                    {course.institution?.name || "Institution"}
                  </p>
                  {course.institution?.location && (
                    <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{course.institution.location}</span>
                    </p>
                  )}
                </div>
              </div>

              {/* Course Title */}
              <h1 className="text-2xl sm:text-4xl font-semibold text-slate-900 tracking-tight leading-tight">
                {course.name}
              </h1>

              {/* Description */}
              {course.description && (
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
                  {course.description}
                </p>
              )}

              {/* Compact Meta Pills */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-primary-50 text-primary-700 border border-primary-200/70">
                  <GraduationCap className="w-3.5 h-3.5" />
                  {course.awardLevel}
                </span>
                {course.entryType && course.entryType !== "Normal Entry" && (
                  <span className="inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200/70">
                    {course.entryType}
                  </span>
                )}
                {course.fieldOfStudy && course.fieldOfStudy !== "Any" && (
                  <span className="inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-100 text-slate-700">
                    {course.fieldOfStudy}
                  </span>
                )}
                {course.duration && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-100 text-slate-700">
                    <Clock className="w-3.5 h-3.5 text-slate-500" />
                    {course.duration}
                  </span>
                )}
              </div>
            </div>

            {/* Framed Institution Visual */}
            <div className="lg:col-span-5">
              <div className="aspect-[16/10] w-full rounded-2xl overflow-hidden bg-slate-100 border border-slate-200/80 shadow-sm">
                {course.institution?.image ? (
                  <img
                    src={course.institution.image}
                    alt={course.institution.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 gap-2">
                    <BookOpen className="w-10 h-10" />
                    <span className="text-xs font-medium">
                      {course.institution?.name || "Academic Programme"}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content + Sticky Sidebar */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Main Column */}
          <div className="lg:col-span-8 space-y-6">
            {/* CareerBridge Advisor Match */}
            {course.aiReason && (
              <div className="bg-white rounded-2xl border border-slate-200/80 border-l-4 border-l-primary-600 p-5 sm:p-6 shadow-sm">
                <div className="flex items-center gap-2 text-sm font-semibold text-primary-700 mb-2">
                  <Sparkles className="w-4 h-4" />
                  <span>CareerBridge Advisor Match</span>
                </div>
                <p className="text-sm text-slate-700 leading-relaxed">{course.aiReason}</p>
              </div>
            )}

            {/* Entry Requirements */}
            <section className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base sm:text-lg font-semibold text-slate-900 flex items-center gap-2">
                  <Layers className="w-4 h-4 text-slate-500" />
                  <span>Entry Requirements</span>
                </h2>
              </div>

              {course.missingInformation?.length > 0 && (
                <div className="rounded-xl bg-amber-50 border border-amber-200/80 p-3.5 text-sm text-amber-800">
                  <span className="font-medium">Information needed: </span>
                  {course.missingInformation.join(", ")}
                </div>
              )}

              {course.missingRequirements?.length > 0 && (
                <div className="rounded-xl bg-red-50 border border-red-200/80 p-3.5 text-sm text-red-700">
                  {course.missingRequirements.join(", ")}
                </div>
              )}

              {requirementItems.length > 0 ? (
                <ul className="divide-y divide-slate-100">
                  {requirementItems.map((item, idx) => (
                    <li
                      key={idx}
                      className="py-3 first:pt-0 last:pb-0 flex items-start gap-3 text-sm text-slate-700"
                    >
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span className="leading-relaxed">{item}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                !requirements.openEntry &&
                !hasRequirements && (
                  <p className="text-sm text-slate-500">
                    Admission requirements are not configured for this course.
                  </p>
                )
              )}
            </section>

            {/* Accepted Fields & Why This Matches */}
            <section className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-sm space-y-6">
              <div>
                <h2 className="text-base sm:text-lg font-semibold text-slate-900 mb-3">
                  Accepted Fields
                </h2>
                <div className="flex flex-wrap gap-2">
                  {acceptedFields.length > 0 ? (
                    acceptedFields.map((field) => (
                      <span
                        key={field}
                        className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200/60"
                      >
                        {field}
                      </span>
                    ))
                  ) : (
                    <span className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200/60">
                      Any field accepted
                    </span>
                  )}
                </div>
              </div>

              {course.matchedBecause?.length > 0 && (
                <div className="pt-5 border-t border-slate-100">
                  <h2 className="text-base sm:text-lg font-semibold text-slate-900 mb-3">
                    Eligibility Match Summary
                  </h2>
                  <div className="flex flex-wrap gap-2">
                    {course.matchedBecause.map((reason, idx) => (
                      <span
                        key={idx}
                        className="px-3 py-1.5 rounded-lg text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200/70"
                      >
                        {reason}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* Recognition & Accreditation */}
            <section className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-sm space-y-4">
              <h2 className="text-base sm:text-lg font-semibold text-slate-900 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-slate-500" />
                <span>Recognition &amp; Registration</span>
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl bg-slate-50 border border-slate-200/60 p-4">
                  <span className="block text-xs text-slate-500 mb-1">UGC Recognition</span>
                  <span className="text-sm font-medium text-slate-900">
                    {getRecognitionLabel(
                      course.ugcRecognized ?? course.institution?.ugcRecognized,
                      "Recognized",
                      "Not recognized"
                    )}
                  </span>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200/60 p-4">
                  <span className="block text-xs text-slate-500 mb-1">TVEC Registration</span>
                  <span className="text-sm font-medium text-slate-900">
                    {getRecognitionLabel(
                      course.tvecRegistered ?? course.institution?.tvecRegistered,
                      "Registered",
                      "Not registered"
                    )}
                  </span>
                </div>
                {course.recognitionSource && (
                  <div className="sm:col-span-2 rounded-xl bg-slate-50 border border-slate-200/60 p-4">
                    <span className="block text-xs text-slate-500 mb-1">Recognition Source</span>
                    <span className="text-sm font-medium text-slate-900">
                      {course.recognitionSource}
                    </span>
                  </div>
                )}
              </div>
            </section>
          </div>

          {/* Right Sticky Sidebar: Course At a Glance */}
          <aside className="lg:col-span-4 lg:sticky lg:top-24">
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-sm space-y-5">
              <h2 className="text-base font-semibold text-slate-900">Course at a Glance</h2>

              <dl className="divide-y divide-slate-100">
                {keyFacts.map((fact) => (
                  <div
                    key={fact.label}
                    className="py-3 first:pt-0 last:pb-0 flex items-baseline justify-between gap-4 text-sm"
                  >
                    <dt className="text-slate-500 shrink-0">{fact.label}</dt>
                    <dd className="font-medium text-slate-900 text-right">{fact.value}</dd>
                  </div>
                ))}
              </dl>

              <div className="pt-2 border-t border-slate-100">
                <Button
                  variant="outline"
                  onClick={() => navigate("/career-pathway/results")}
                  className="w-full justify-center inline-flex items-center gap-2"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back to Results</span>
                </Button>
              </div>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
};

export default CareerPathwayCourseDetails;
