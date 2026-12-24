import React, { useState } from "react";
import { useLocation, useNavigate, Link } from "react-router-dom";
import { Building2, ArrowLeft, GraduationCap, AlertCircle, Lightbulb, Filter, Star, SearchX, Clock, Sparkles, Bot } from "lucide-react";
import logoOnly from "../assets/logo-only.png";
import Button from "../components/ui/Button";
import { sortAwardLevels } from "../utils/pathwaySorting";

const CareerPathwayResults = () => {
  const location = useLocation();
  const navigate = useNavigate();
  let persistedState = null;
  if (!location.state) {
    try {
      const raw = sessionStorage.getItem("careerPathwayResults");
      if (raw) persistedState = JSON.parse(raw);
    } catch {
      persistedState = null;
    }
  }
  const resolvedState = location.state || persistedState;
  const {
    aiPowered = false,
    aiSummary = "",
    extractedProfile = null,
    preferences = null,
    results = [],
    nextStep,
    recommendedNextSteps,
    allEligible,
    alternativePathways,
    allLevels,
    needsInformation = [],
    suggestions = [],
    formData = {},
  } = resolvedState || {};
  const [activeCategory, setActiveCategory] = useState("recommended");

  const handleOpenCourse = (course) => {
    try {
      sessionStorage.setItem("careerPathwaySelectedCourse", JSON.stringify(course));
    } catch {
      // Ignore storage quota errors
    }
    navigate(`/career-pathway/course/${course._id}`, { state: { course } });
  };

  // Determine which levels are "next step" (higher than current qualification)
  const currentLevel = formData.currentQualification || "";
  const levelRank = {
    "O/L": 0,
    "A/L": 1,
    "Foundation": 0.5,
    "Certificate": 0.5,
    "Diploma": 2,
    "HND": 3,
    "Bachelor": 4,
    "Postgraduate Diploma": 5,
    "Master": 5,
    "PhD": 6,
  };
  const currentRank = levelRank[currentLevel] ?? -1;

  // Backend supplies categorized views; keep local fallbacks for older cached state.
  const recommendedResults = Array.isArray(recommendedNextSteps)
    ? recommendedNextSteps
    : Array.isArray(nextStep)
    ? nextStep
    : results.filter((c) => (levelRank[c.awardLevel] ?? -1) > currentRank);
  const allEligibleResults = Array.isArray(allEligible) ? allEligible : results;
  const alternativeResults = Array.isArray(alternativePathways)
    ? alternativePathways
    : results.filter((c) => (levelRank[c.awardLevel] ?? -1) <= currentRank);
  const needsInfoResults = Array.isArray(needsInformation) ? needsInformation : [];
  const allLevelsResults = Array.isArray(allLevels) ? allLevels : results;

  const categoryMap = {
    recommended: recommendedResults,
    eligible: allEligibleResults,
    alternatives: alternativeResults,
    needs_info: needsInfoResults,
    all_levels: allLevelsResults,
  };
  const filteredResults = categoryMap[activeCategory] || recommendedResults;
  const showStatusBadges = activeCategory === "needs_info" || activeCategory === "all_levels";

  // Group results by award level for cleaner display
  const groupedResults = filteredResults.reduce((acc, course) => {
    const level = course.awardLevel || "Other";
    if (!acc[level]) acc[level] = [];
    acc[level].push(course);
    return acc;
  }, {});

  const sortedLevels = sortAwardLevels(Object.keys(groupedResults));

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

  if (!resolvedState) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <AlertCircle className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-gray-900 mb-2">No results found</h2>
          <p className="text-gray-500 mb-6">Please fill out the Career Pathway form first.</p>
          <Link to="/career-pathway">
            <Button variant="primary">Go to Career Pathway</Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 relative overflow-hidden font-sans">
      {/* Background Decorative Blobs */}
      <div className="absolute top-0 left-1/4 w-[500px] h-[500px] bg-primary-300/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-[600px] h-[600px] bg-indigo-300/10 rounded-full blur-3xl pointer-events-none" />

      {/* Immersive Hero Header */}
      <div className="relative bg-gradient-to-br from-primary-900 via-primary-800 to-indigo-900 overflow-hidden shadow-lg pb-16 pt-12 z-10">
        <div 
          className="absolute inset-0 opacity-70 mix-blend-overlay bg-cover bg-center"
          style={{ backgroundImage: "url('https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&q=80&w=2070')" }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-primary-900/90 to-transparent" />
        
        <div className="max-w-6xl mx-auto px-4 relative z-10">
          <button onClick={() => navigate("/career-pathway")} className="inline-flex items-center gap-2 text-primary-200 hover:text-white mb-6 transition-colors text-sm font-medium bg-white/5 hover:bg-white/10 px-4 py-2 rounded-xl backdrop-blur-md border border-white/10">
            <ArrowLeft className="w-4 h-4" /> Back to Career Pathway
          </button>
          
          <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
            <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-5">
              <div className="bg-white p-2.5 rounded-2xl shadow-lg border border-white/20 w-14 h-14 sm:w-16 sm:h-16 flex items-center justify-center shrink-0 self-center sm:self-auto">
                <img
                  src={logoOnly}
                  alt="CareerBridge"
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="space-y-1.5">
                <span className="inline-block text-xs font-semibold uppercase tracking-wider text-primary-200">
                  CareerBridge Pathway Results
                </span>
                <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-white tracking-tight leading-tight">
                  Your Academic Pathways
                </h1>
                <p className="text-sm sm:text-base text-primary-100/90 max-w-2xl leading-relaxed">
                  {filteredResults.length > 0
                    ? `Showing ${filteredResults.length} course${filteredResults.length !== 1 ? "s" : ""} for ${formData.currentQualification || "your"} holders.`
                    : "Explore your eligible pathways, alternatives, and courses needing additional information."}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:w-auto shrink-0">
              <div className="bg-white/10 backdrop-blur-sm border border-white/15 rounded-2xl px-4 py-3 min-w-[130px]">
                <span className="block text-[11px] font-semibold uppercase tracking-wider text-primary-200">
                  Showing
                </span>
                <span className="block text-xl sm:text-2xl font-bold text-white tabular-nums mt-0.5">
                  {filteredResults.length}
                </span>
              </div>
              <div className="bg-white/10 backdrop-blur-sm border border-white/15 rounded-2xl px-4 py-3 min-w-[140px]">
                <span className="block text-[11px] font-semibold uppercase tracking-wider text-primary-200">
                  Qualification
                </span>
                <span className="block text-sm sm:text-base font-bold text-white truncate mt-1">
                  {formData.currentQualification || extractedProfile?.currentQualification || "All Levels"}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="relative z-20 max-w-6xl mx-auto px-4 -mt-8 pb-24 space-y-8">
        
        {/* AI Pathway Summary */}
        {aiPowered && aiSummary && (
          <div className="bg-white rounded-2xl sm:rounded-3xl border border-gray-200/80 shadow-sm overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* Header Bar */}
            <div className="px-5 py-4 sm:px-7 sm:py-5 border-b border-gray-100 bg-gray-50/60 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-primary-600 text-white flex items-center justify-center shrink-0">
                  <Bot className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-gray-900 leading-tight">
                    CareerBridge Advisor
                  </h2>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Personalized Pathway Analysis
                  </p>
                </div>
              </div>

              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-primary-50 text-primary-700 border border-primary-100">
                <Sparkles className="w-3.5 h-3.5" />
                Database Verified
              </span>
            </div>

            {/* Summary & Extracted Profile */}
            <div className="p-5 sm:p-7 space-y-5">
              <p className="text-sm sm:text-base text-gray-700 leading-relaxed text-justify">
                {aiSummary}
              </p>

              {(extractedProfile || preferences?.careerGoal) && (
                <div className="pt-4 border-t border-gray-100 flex flex-wrap gap-2">
                  {extractedProfile?.currentQualification && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs bg-gray-50 border border-gray-200/80 text-gray-700">
                      <span className="text-gray-500 font-medium">Qualification:</span>
                      <span className="font-semibold text-gray-900">{extractedProfile.currentQualification}</span>
                    </span>
                  )}
                  {extractedProfile?.alStream && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs bg-gray-50 border border-gray-200/80 text-gray-700">
                      <span className="text-gray-500 font-medium">Stream:</span>
                      <span className="font-semibold text-gray-900">{extractedProfile.alStream}</span>
                    </span>
                  )}
                  {extractedProfile?.fieldOfStudy && extractedProfile.fieldOfStudy !== "Any" && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs bg-gray-50 border border-gray-200/80 text-gray-700">
                      <span className="text-gray-500 font-medium">Field:</span>
                      <span className="font-semibold text-gray-900">{extractedProfile.fieldOfStudy}</span>
                    </span>
                  )}
                  {extractedProfile?.gpa != null && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs bg-gray-50 border border-gray-200/80 text-gray-700">
                      <span className="text-gray-500 font-medium">GPA:</span>
                      <span className="font-semibold text-gray-900">{extractedProfile.gpa}</span>
                    </span>
                  )}
                  {preferences?.careerGoal && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs bg-primary-50 border border-primary-100 text-primary-700">
                      <span className="text-primary-600 font-medium">Goal:</span>
                      <span className="font-semibold">{preferences.careerGoal}</span>
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Pathway Category Tabs */}
        {(results.length > 0 || allLevelsResults.length > 0 || needsInfoResults.length > 0) && (
          <div className="bg-white rounded-2xl sm:rounded-3xl border border-gray-200/80 shadow-sm p-4 sm:p-5 space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-gray-100">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-primary-50 border border-primary-100 text-primary-600 flex items-center justify-center shrink-0">
                  <Filter className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-gray-900 leading-tight">
                    Pathway Categories
                  </h3>
                  <p className="text-xs text-gray-500 hidden sm:block">
                    Filter courses by eligibility and pathway fit
                  </p>
                </div>
              </div>
              <span className="text-xs font-medium text-gray-500 tabular-nums">
                {filteredResults.length} showing
              </span>
            </div>

            <div className="bg-gray-100/80 border border-gray-200/70 p-1.5 rounded-2xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-1.5">
              {[
                { id: "recommended", label: "Recommended Next Steps", count: recommendedResults.length },
                { id: "eligible", label: "All Eligible Courses", count: allEligibleResults.length },
                { id: "alternatives", label: "Alternative Pathways", count: alternativeResults.length },
                { id: "needs_info", label: "Needs Information", count: needsInfoResults.length },
                { id: "all_levels", label: "All Courses (Status)", count: allLevelsResults.length },
              ].map((tab, idx) => {
                const isActive = activeCategory === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveCategory(tab.id)}
                    className={`w-full flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-left text-xs sm:text-sm font-semibold transition-all ${
                      idx === 4 ? "sm:col-span-2 lg:col-span-1" : ""
                    } ${
                      isActive
                        ? "bg-primary-600 text-white shadow-sm"
                        : "text-gray-600 hover:text-gray-900 hover:bg-white/80"
                    }`}
                  >
                    <span className="leading-snug">{tab.label}</span>
                    <span
                      className={`px-2 py-0.5 rounded-lg text-xs tabular-nums font-bold shrink-0 ${
                        isActive
                          ? "bg-white/20 text-white"
                          : "bg-white text-gray-700 border border-gray-200/80"
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Grouped Direct Matches */}
        {filteredResults.length > 0 && (
          <div className="space-y-12">
            {sortedLevels.map((level, levelIdx) => (
              <div key={level} className="animate-in fade-in slide-in-from-bottom-4 duration-500" style={{ animationDelay: `${levelIdx * 100}ms`, animationFillMode: 'both' }}>
                
                <div className="flex items-center gap-4 mb-6">
                  <div className="h-px flex-1 bg-gradient-to-r from-transparent via-gray-200 to-transparent" />
                  <div className="flex items-center gap-3">
                    <span className="px-4 py-1.5 rounded-full text-sm font-bold bg-primary-100 text-primary-800 border border-primary-200 shadow-sm">
                      {level === "Bachelor" ? "Bachelor's Degrees" : level}
                    </span>
                    <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">
                      {groupedResults[level].length} course{groupedResults[level].length !== 1 ? "s" : ""}
                    </span>
                  </div>
                  <div className="h-px flex-1 bg-gradient-to-r from-transparent via-gray-200 to-transparent" />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {groupedResults[level].map((course) => (
                    <div
                      key={course._id}
                      onClick={() => handleOpenCourse(course)}
                      className="group bg-white/90 backdrop-blur-xl rounded-3xl border border-white shadow-lg shadow-gray-200/40 hover:shadow-2xl hover:shadow-primary-500/15 hover:-translate-y-1.5 transition-all duration-300 overflow-hidden flex flex-col h-full cursor-pointer"
                    >
                      {/* Top image */}
                      <div className="relative h-44 w-full bg-gray-100 overflow-hidden">
                        {course.institution?.image ? (
                          <>
                            <img
                              src={course.institution.image}
                              alt={course.institution.name}
                              className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                              onError={(e) => { e.target.style.display = 'none'; }}
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent opacity-60" />
                          </>
                        ) : (
                          <div className="w-full h-full bg-gradient-to-br from-emerald-100 to-sky-100 flex items-center justify-center">
                            <GraduationCap className="w-12 h-12 text-emerald-400" />
                          </div>
                        )}
                        {course.entryType && course.entryType !== "Normal Entry" && (
                          <span className="absolute top-4 right-4 px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-400 text-amber-950 shadow-md border border-amber-300 backdrop-blur-md">
                            {course.entryType}
                          </span>
                        )}
                      </div>

                      {/* Body */}
                      <div className="p-6 flex flex-col flex-1">
                        {/* Org row */}
                        <div className="flex items-center gap-2.5 mb-3">
                          {course.institution?.image ? (
                            <img
                              src={course.institution.image}
                              alt=""
                              className="w-6 h-6 rounded-md object-cover border border-gray-200 shadow-sm"
                            />
                          ) : (
                            <div className="p-1 bg-gray-100 rounded-md">
                              <Building2 className="w-4 h-4 text-gray-500" />
                            </div>
                          )}
                          <span className="text-xs font-bold text-gray-600 uppercase tracking-wide">{course.institution?.name}</span>
                        </div>

                        {/* Title */}
                        <h3 className="font-extrabold text-gray-900 text-lg leading-snug mb-3 line-clamp-2 group-hover:text-primary-700 transition-colors">
                          {course.name}
                        </h3>

                        {course.recommendationLabel && !showStatusBadges && (
                          <div className="mb-3">
                            <span
                              className={`inline-flex items-center px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                                course.recommendationSource === "verified_pathway"
                                  ? "bg-primary-50 text-primary-700 border-primary-200"
                                  : "bg-slate-100 text-slate-700 border-slate-200"
                              }`}
                            >
                              {course.recommendationLabel}
                            </span>
                          </div>
                        )}

                        {showStatusBadges && (
                          <div className="mb-3 space-y-1.5">
                            <span
                              className={`inline-flex items-center px-2.5 py-1 rounded-lg text-[11px] font-bold border ${getEligibilityBadge(course.eligibilityStatus).className}`}
                            >
                              {getEligibilityBadge(course.eligibilityStatus).label}
                            </span>
                            {course.eligibilityStatus === "NEEDS_INFORMATION" &&
                              course.missingInformation?.length > 0 && (
                                <p className="text-xs font-medium text-amber-700">
                                  Missing: {course.missingInformation.join(", ")}
                                </p>
                              )}
                            {course.requirementsStatus === "REQUIREMENTS_MISSING" && (
                              <p className="text-xs font-medium text-red-600">
                                Admission requirements are not configured.
                              </p>
                            )}
                          </div>
                        )}

                        {course.aiReason && (
                          <div className="mb-4 p-3 rounded-xl bg-primary-50/80 border border-primary-100 text-xs text-primary-900 leading-relaxed">
                            <span className="font-bold inline-flex items-center gap-1 text-primary-700 mr-1">
                              <Sparkles className="w-3 h-3" /> CareerBridge Match:
                            </span>
                            {course.aiReason}
                          </div>
                        )}

                        {/* Skills */}
                        <p className="text-sm text-gray-600 mb-4 line-clamp-2 leading-relaxed">
                          <span className="font-bold text-gray-900">Skills:</span>{" "}
                          {!course.entryRequirements?.acceptsAnyField &&
                          course.entryRequirements?.acceptedFields?.some((f) => f && f !== "Any")
                            ? course.entryRequirements.acceptedFields
                                .filter((f) => f && f !== "Any")
                                .join(", ")
                            : course.description || "Relevant industry skills and certification pathways."}
                        </p>

                        {/* Verified match / entry metadata */}
                        {(course.matchedBecause?.length > 0 || course.awardingBody || course.studyMode) && (
                          <div className="flex flex-wrap items-center gap-1.5 mb-4 text-xs font-medium text-gray-600">
                            {course.awardingBody && (
                              <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">
                                {course.awardingBody}
                              </span>
                            )}
                            {course.studyMode && (
                              <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">
                                {course.studyMode}
                              </span>
                            )}
                            {course.matchedBecause?.[0] && (
                              <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700">
                                {course.matchedBecause[0]}
                              </span>
                            )}
                          </div>
                        )}

                        {/* Bottom meta */}
                        <div className="mt-auto pt-4 border-t border-gray-100/80 flex items-center justify-between text-xs font-semibold text-gray-500">
                          <span className="bg-gray-100 px-3 py-1.5 rounded-lg">{course.awardLevel}</span>
                          <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> {course.duration || "Varied"}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Empty state for selected category when eligible or needs-info courses exist */}
        {(results.length > 0 || needsInfoResults.length > 0 || allLevelsResults.length > 0) && filteredResults.length === 0 && (
          <div className="bg-white/90 backdrop-blur-xl rounded-3xl border border-white shadow-xl shadow-gray-200/50 p-12 text-center relative z-10 animate-in fade-in zoom-in-95 duration-500">
            <div className="w-20 h-20 bg-gray-50 rounded-2xl flex items-center justify-center mx-auto mb-5 border border-gray-100 shadow-sm">
              <SearchX className="w-10 h-10 text-gray-400" />
            </div>
            <h2 className="text-2xl font-extrabold text-gray-900 mb-2">
              {activeCategory === "recommended"
                ? "No next-step courses found"
                : "No courses in this category"}
            </h2>
            <p className="text-gray-500 text-base max-w-md mx-auto mb-8 font-medium">
              {activeCategory === "recommended" && needsInfoResults.length > 0
                ? `You have ${needsInfoResults.length} course${needsInfoResults.length !== 1 ? "s" : ""} needing additional information or manual verification.`
                : "Switch to All Eligible Courses, Alternative Pathways, or Needs Information to view other options."}
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              {allEligibleResults.length > 0 && (
                <button
                  onClick={() => setActiveCategory("eligible")}
                  className="px-6 py-3 rounded-xl bg-primary-600 text-white font-bold hover:bg-primary-700 transition-all shadow-lg shadow-primary-600/30"
                >
                  View All Eligible ({allEligibleResults.length})
                </button>
              )}
              {needsInfoResults.length > 0 && (
                <button
                  onClick={() => setActiveCategory("needs_info")}
                  className="px-6 py-3 rounded-xl bg-amber-500 text-white font-bold hover:bg-amber-600 transition-all shadow-lg shadow-amber-500/30"
                >
                  View Needs Information ({needsInfoResults.length})
                </button>
              )}
            </div>
          </div>
        )}

        {/* No matches at all */}
        {results.length === 0 && filteredResults.length === 0 && (
          <div className="space-y-8 relative z-10">
            <div className="bg-white/90 backdrop-blur-xl rounded-3xl border border-white shadow-xl shadow-gray-200/50 p-12 text-center animate-in fade-in zoom-in-95 duration-500">
              <div className="w-20 h-20 bg-gray-50 rounded-2xl flex items-center justify-center mx-auto mb-5 border border-gray-100 shadow-sm">
                <SearchX className="w-10 h-10 text-gray-400" />
              </div>
              <h2 className="text-2xl font-extrabold text-gray-900 mb-2">No suitable courses found</h2>
              <p className="text-gray-500 text-base max-w-md mx-auto mb-2 font-medium">
                {formData.currentQualification === "Bachelor"
                  ? "We could not find any suitable postgraduate or alternative courses for your Bachelor's qualification right now."
                  : `We could not find any suitable courses matching your ${formData.currentQualification || "current"} qualification right now.`}
              </p>
              <p className="text-sm text-gray-400 max-w-md mx-auto mb-8 font-medium">
                Try adjusting your qualification details, or check back later as new courses are added regularly.
              </p>
              <button 
                onClick={() => navigate("/career-pathway")} 
                className="px-8 py-3.5 rounded-xl bg-primary-600 text-white font-bold hover:bg-primary-700 transition-all hover:-translate-y-0.5 shadow-lg shadow-primary-600/30"
              >
                Adjust Details
              </button>
            </div>

            {/* Fallback suggestions */}
            {suggestions.length > 0 && (
              <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 delay-200 fill-both">
                <div className="flex items-center gap-3 mb-6">
                  <div className="p-2 bg-amber-100 rounded-xl">
                    <Lightbulb className="w-5 h-5 text-amber-600" />
                  </div>
                  <h3 className="text-2xl font-extrabold text-gray-900">You may also qualify for</h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {suggestions.map((course) => (
                    <div
                      key={course._id}
                      onClick={() => handleOpenCourse(course)}
                      className="group bg-white/90 backdrop-blur-xl rounded-3xl border border-white shadow-lg shadow-gray-200/40 hover:shadow-2xl hover:shadow-primary-500/15 hover:-translate-y-1.5 transition-all duration-300 overflow-hidden flex flex-col h-full cursor-pointer"
                    >
                      {/* Suggestion cards use same rich UI as main results */}
                      <div className="relative h-44 w-full bg-gray-100 overflow-hidden">
                        {course.institution?.image ? (
                          <>
                            <img
                              src={course.institution.image}
                              alt={course.institution.name}
                              className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                              onError={(e) => { e.target.style.display = 'none'; }}
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent opacity-60" />
                          </>
                        ) : (
                          <div className="w-full h-full bg-gradient-to-br from-emerald-100 to-sky-100 flex items-center justify-center">
                            <GraduationCap className="w-12 h-12 text-emerald-400" />
                          </div>
                        )}
                      </div>
                      <div className="p-6 flex flex-col flex-1">
                        <div className="flex items-center gap-2.5 mb-3">
                          {course.institution?.image ? (
                            <img src={course.institution.image} alt="" className="w-6 h-6 rounded-md object-cover border border-gray-200 shadow-sm" />
                          ) : (
                            <div className="p-1 bg-gray-100 rounded-md"><Building2 className="w-4 h-4 text-gray-500" /></div>
                          )}
                          <span className="text-xs font-bold text-gray-600 uppercase tracking-wide">{course.institution?.name}</span>
                        </div>
                        <h3 className="font-extrabold text-gray-900 text-lg leading-snug mb-3 line-clamp-2 group-hover:text-primary-700 transition-colors">
                          {course.name}
                        </h3>
                        <p className="text-sm text-gray-600 mb-4 line-clamp-2 leading-relaxed">
                          <span className="font-bold text-gray-900">Skills:</span> {course.description || "Relevant industry skills."}
                        </p>
                        <div className="mt-auto pt-4 border-t border-gray-100/80 flex items-center justify-between text-xs font-semibold text-gray-500">
                          <span className="bg-gray-100 px-3 py-1.5 rounded-lg">{course.awardLevel}</span>
                          <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> {course.duration || "Varied"}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default CareerPathwayResults;
