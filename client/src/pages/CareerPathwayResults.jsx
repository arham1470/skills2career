import React, { useState } from "react";
import { useLocation, useNavigate, Link } from "react-router-dom";
import { BookOpen, Building2, ArrowLeft, GraduationCap, AlertCircle, Lightbulb, Filter, Star, SearchX, X, MapPin, Clock, Award, CheckCircle, ListChecks, Sparkles, Bot } from "lucide-react";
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
  const [selectedCourse, setSelectedCourse] = useState(null);

  const selectedRequirements = selectedCourse?.entryRequirements || {};
  const hasSelectedRequirements = Boolean(
    selectedRequirements.openEntry ||
      selectedRequirements.olPasses != null ||
      selectedRequirements.olMandatorySubjects?.length > 0 ||
      selectedRequirements.alStream ||
      selectedRequirements.alPasses != null ||
      selectedRequirements.alMandatorySubjects?.length > 0 ||
      selectedRequirements.alSubjectCombinations?.length > 0 ||
      selectedRequirements.gpa != null ||
      (selectedRequirements.requiredField && selectedRequirements.requiredField !== "Any") ||
      (selectedRequirements.acceptedFields &&
        selectedRequirements.acceptedFields.some((field) => field !== "Any")) ||
      selectedRequirements.otherRequirements ||
      selectedRequirements.qualificationTypes?.length > 0 ||
      selectedRequirements.qualificationNames?.length > 0 ||
      selectedRequirements.acceptedAwardingBodies?.length > 0 ||
      selectedRequirements.minCredits != null ||
      selectedRequirements.acceptedQualificationLevels?.length > 0
  );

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
          
          <div className="flex flex-col md:flex-row md:items-center gap-6">
            <div className="bg-white/10 backdrop-blur-md p-4 rounded-2xl shadow-xl border border-white/20 shrink-0 self-start">
              <BookOpen className="w-8 h-8 text-white" />
            </div>
            <div>
              <h1 className="text-3xl md:text-4xl font-extrabold text-white mb-2 tracking-tight drop-shadow-md">
                Your Academic Pathways
              </h1>
              <p className="text-base text-primary-100 max-w-2xl font-medium">
                {filteredResults.length > 0
                  ? `Showing ${filteredResults.length} course${filteredResults.length !== 1 ? "s" : ""} for ${formData.currentQualification || "your"} holders.`
                  : "Explore your eligible pathways, alternatives, and courses needing additional information."}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="relative z-20 max-w-6xl mx-auto px-4 -mt-8 pb-24 space-y-8">
        
        {/* AI Pathway Summary */}
        {aiPowered && aiSummary && (
          <div className="bg-gradient-to-br from-primary-50/95 via-white/95 to-indigo-50/95 backdrop-blur-xl rounded-3xl border border-primary-100 shadow-xl shadow-primary-500/10 p-6 space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="flex items-start gap-4">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-primary-600 to-indigo-600 text-white flex items-center justify-center shadow-md shrink-0">
                <Bot className="w-5 h-5" />
              </div>
              <div className="space-y-2 flex-1">
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-extrabold text-gray-900">AI Pathway Advisor</h2>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-primary-100 text-primary-700">
                    <Sparkles className="w-3 h-3" /> Database Verified
                  </span>
                </div>
                <p className="text-sm text-gray-700 leading-relaxed">{aiSummary}</p>

                {(extractedProfile || preferences?.careerGoal) && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {extractedProfile?.currentQualification && (
                      <span className="px-3 py-1 rounded-lg text-xs font-bold bg-white border border-gray-200 text-gray-700">
                        Qualification: {extractedProfile.currentQualification}
                      </span>
                    )}
                    {extractedProfile?.alStream && (
                      <span className="px-3 py-1 rounded-lg text-xs font-bold bg-white border border-gray-200 text-gray-700">
                        Stream: {extractedProfile.alStream}
                      </span>
                    )}
                    {extractedProfile?.fieldOfStudy && extractedProfile.fieldOfStudy !== "Any" && (
                      <span className="px-3 py-1 rounded-lg text-xs font-bold bg-white border border-gray-200 text-gray-700">
                        Field: {extractedProfile.fieldOfStudy}
                      </span>
                    )}
                    {extractedProfile?.gpa != null && (
                      <span className="px-3 py-1 rounded-lg text-xs font-bold bg-white border border-gray-200 text-gray-700">
                        GPA: {extractedProfile.gpa}
                      </span>
                    )}
                    {preferences?.careerGoal && (
                      <span className="px-3 py-1 rounded-lg text-xs font-bold bg-indigo-50 border border-indigo-100 text-indigo-700">
                        Goal: {preferences.careerGoal}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Pathway Category Tabs */}
        {(results.length > 0 || allLevelsResults.length > 0 || needsInfoResults.length > 0) && (
          <div className="bg-white/90 backdrop-blur-xl rounded-3xl border border-white shadow-xl shadow-gray-200/50 p-4 space-y-3 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="flex items-center gap-2 px-2">
              <div className="p-2 bg-primary-100 rounded-lg text-primary-600">
                <Filter className="w-4 h-4" />
              </div>
              <span className="text-sm font-bold text-gray-700">
                Pathway Categories
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {[
                { id: "recommended", label: "Recommended Next Steps", count: recommendedResults.length },
                { id: "eligible", label: "All Eligible Courses", count: allEligibleResults.length },
                { id: "alternatives", label: "Alternative Pathways", count: alternativeResults.length },
                { id: "needs_info", label: "Needs Information", count: needsInfoResults.length },
                { id: "all_levels", label: "All Courses (Status)", count: allLevelsResults.length },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveCategory(tab.id)}
                  className={`px-4 py-2 rounded-xl text-sm font-bold transition-all inline-flex items-center gap-2 border ${
                    activeCategory === tab.id
                      ? "bg-primary-600 text-white border-primary-600 shadow-md shadow-primary-600/20"
                      : "bg-slate-50 text-gray-600 border-gray-200 hover:bg-slate-100"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs ${
                      activeCategory === tab.id
                        ? "bg-white/20 text-white"
                        : "bg-gray-200 text-gray-700"
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              ))}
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
                      onClick={() => setSelectedCourse(course)}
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
                              <Sparkles className="w-3 h-3" /> AI Match:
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
                      onClick={() => setSelectedCourse(course)}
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

      {/* Modern Glassmorphic Course Detail Modal */}
      {selectedCourse && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-md px-4 animate-in fade-in duration-300"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedCourse(null);
          }}
        >
          <div className="bg-white/95 backdrop-blur-xl rounded-3xl shadow-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto animate-in zoom-in-95 duration-300 border border-white">
            
            {/* Modal Header Image with Gradient */}
            <div className="relative h-56 w-full bg-gray-100 rounded-t-3xl overflow-hidden">
              {selectedCourse.institution?.image ? (
                <>
                  <img
                    src={selectedCourse.institution.image}
                    alt={selectedCourse.institution.name}
                    className="w-full h-full object-cover"
                    onError={(e) => { e.target.style.display = 'none'; }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                </>
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-emerald-100 to-sky-100 flex items-center justify-center">
                  <GraduationCap className="w-16 h-16 text-emerald-300" />
                </div>
              )}
              
              <button
                onClick={() => setSelectedCourse(null)}
                className="absolute top-4 right-4 bg-white/20 hover:bg-white text-white hover:text-gray-900 rounded-full p-2.5 backdrop-blur-md transition-all"
              >
                <X className="w-5 h-5" />
              </button>

              {/* Title overlay on image if there is an image */}
              <div className="absolute bottom-4 left-6 right-6">
                 <div className="flex items-center gap-2 mb-1">
                   <span className="text-sm font-bold text-white/90 drop-shadow-md">{selectedCourse.institution?.name}</span>
                 </div>
                 <h2 className="text-2xl md:text-3xl font-extrabold text-white drop-shadow-md">{selectedCourse.name}</h2>
              </div>
            </div>

            <div className="p-6 md:p-8 space-y-8">
              
              {/* Badges Row */}
              <div className="flex flex-wrap items-center gap-3">
                <span className="px-3 py-1.5 rounded-xl text-xs font-bold bg-primary-100 text-primary-800 border border-primary-200">
                  {selectedCourse.awardLevel}
                </span>
                {selectedCourse.eligibilityStatus && (
                  <span
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${getEligibilityBadge(selectedCourse.eligibilityStatus).className}`}
                  >
                    {getEligibilityBadge(selectedCourse.eligibilityStatus).label}
                  </span>
                )}
                {selectedCourse.entryType && selectedCourse.entryType !== "Normal Entry" && (
                  <span className="px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-100 text-amber-800 border border-amber-200">
                    {selectedCourse.entryType}
                  </span>
                )}
                {selectedCourse.duration && (
                  <span className="flex items-center gap-1.5 text-xs font-bold text-gray-600 bg-gray-100 px-3 py-1.5 rounded-xl">
                    <Clock className="w-4 h-4" /> {selectedCourse.duration}
                  </span>
                )}
                {selectedCourse.institution?.location && (
                  <span className="flex items-center gap-1.5 text-xs font-bold text-gray-600 bg-gray-100 px-3 py-1.5 rounded-xl">
                    <MapPin className="w-4 h-4" /> {selectedCourse.institution.location}
                  </span>
                )}
                {selectedCourse.slqfLevel != null && (
                  <span className="text-xs font-bold text-gray-600 bg-gray-100 px-3 py-1.5 rounded-xl">
                    SLQF {selectedCourse.slqfLevel}
                  </span>
                )}
                {selectedCourse.nvqLevel != null && (
                  <span className="text-xs font-bold text-gray-600 bg-gray-100 px-3 py-1.5 rounded-xl">
                    NVQ {selectedCourse.nvqLevel}
                  </span>
                )}
                {selectedCourse.credits != null && (
                  <span className="text-xs font-bold text-gray-600 bg-gray-100 px-3 py-1.5 rounded-xl">
                    {selectedCourse.credits} credits
                  </span>
                )}
                {selectedCourse.studyMode && (
                  <span className="text-xs font-bold text-gray-600 bg-gray-100 px-3 py-1.5 rounded-xl">
                    {selectedCourse.studyMode}
                  </span>
                )}
              </div>

              {/* Description */}
              {selectedCourse.description && (
                <div>
                  <h3 className="text-base font-extrabold text-gray-900 mb-2">About this course</h3>
                  <p className="text-sm text-gray-600 leading-relaxed font-medium">{selectedCourse.description}</p>
                </div>
              )}

              {/* Sri Lankan education metadata */}
              {(selectedCourse.awardingBody ||
                selectedCourse.mediumOfInstruction?.length > 0 ||
                selectedCourse.fees ||
                selectedCourse.ugcRecognized != null ||
                selectedCourse.tvecRegistered != null ||
                selectedCourse.recognitionSource ||
                selectedCourse.institution?.ugcRecognized != null ||
                selectedCourse.institution?.tvecRegistered != null) && (
                <div>
                  <h3 className="text-base font-extrabold text-gray-900 mb-3">Course Information</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                    {selectedCourse.awardingBody && (
                      <div className="rounded-xl bg-slate-50 border border-gray-100 p-3">
                        <span className="block text-xs font-bold text-gray-400 uppercase">Awarding Body</span>
                        <span className="font-medium text-gray-800">{selectedCourse.awardingBody}</span>
                      </div>
                    )}
                    {selectedCourse.mediumOfInstruction?.length > 0 && (
                      <div className="rounded-xl bg-slate-50 border border-gray-100 p-3">
                        <span className="block text-xs font-bold text-gray-400 uppercase">Medium</span>
                        <span className="font-medium text-gray-800">{selectedCourse.mediumOfInstruction.join(", ")}</span>
                      </div>
                    )}
                    {selectedCourse.fees && (
                      <div className="rounded-xl bg-slate-50 border border-gray-100 p-3">
                        <span className="block text-xs font-bold text-gray-400 uppercase">Fees</span>
                        <span className="font-medium text-gray-800">{selectedCourse.fees}</span>
                      </div>
                    )}
                    <div className="rounded-xl bg-slate-50 border border-gray-100 p-3">
                      <span className="block text-xs font-bold text-gray-400 uppercase">UGC Recognition</span>
                      <span className="font-medium text-gray-800">
                        {getRecognitionLabel(
                          selectedCourse.ugcRecognized ?? selectedCourse.institution?.ugcRecognized,
                          "Recognized",
                          "Not recognized"
                        )}
                      </span>
                    </div>
                    <div className="rounded-xl bg-slate-50 border border-gray-100 p-3">
                      <span className="block text-xs font-bold text-gray-400 uppercase">TVEC Registration</span>
                      <span className="font-medium text-gray-800">
                        {getRecognitionLabel(
                          selectedCourse.tvecRegistered ?? selectedCourse.institution?.tvecRegistered,
                          "Registered",
                          "Not registered"
                        )}
                      </span>
                    </div>
                    {selectedCourse.recognitionSource && (
                      <div className="sm:col-span-2 rounded-xl bg-slate-50 border border-gray-100 p-3">
                        <span className="block text-xs font-bold text-gray-400 uppercase">Recognition Source</span>
                        <span className="font-medium text-gray-800">{selectedCourse.recognitionSource}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Requirements & Skills Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                
                {/* Requirements */}
                <div>
                  <h3 className="text-base font-extrabold text-gray-900 mb-4 flex items-center gap-2">
                    <ListChecks className="w-5 h-5 text-primary-600" /> Entry Requirements
                  </h3>
                  <div className="bg-slate-50 rounded-2xl border border-gray-100 p-5 space-y-3">
                    {selectedCourse.missingInformation?.length > 0 && (
                      <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-sm text-amber-800 font-medium">
                        <strong>Information needed:</strong>{" "}
                        {selectedCourse.missingInformation.join(", ")}
                      </div>
                    )}
                    {selectedCourse.missingRequirements?.length > 0 && (
                      <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-sm text-red-700 font-medium">
                        {selectedCourse.missingRequirements.join(", ")}
                      </div>
                    )}
                    {selectedCourse.entryRequirements?.openEntry && (
                      <div className="flex items-start gap-3 text-sm text-gray-700 font-medium">
                        <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0" />
                        <span>Open entry — no admission requirements.</span>
                      </div>
                    )}
                    {selectedCourse.entryRequirements?.olPasses != null && (
                      <div className="flex items-start gap-3 text-sm text-gray-700 font-medium">
                        <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0" />
                        <span>{selectedCourse.entryRequirements.olPasses}+ O/L passes required</span>
                      </div>
                    )}
                    {selectedCourse.entryRequirements?.olMandatorySubjects?.length > 0 && (
                      <div className="flex items-start gap-3 text-sm text-gray-700 font-medium">
                        <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0" />
                        <span>Mandatory subjects: <strong className="text-gray-900">{selectedCourse.entryRequirements.olMandatorySubjects.join(", ")}</strong></span>
                      </div>
                    )}
                    {selectedCourse.entryRequirements?.alStream && (
                      <div className="flex items-start gap-3 text-sm text-gray-700 font-medium">
                        <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0" />
                        <span>A/L Stream: <strong className="text-gray-900">{selectedCourse.entryRequirements.alStream}</strong></span>
                      </div>
                    )}
                    {selectedCourse.entryRequirements?.alPasses != null && (
                      <div className="flex items-start gap-3 text-sm text-gray-700 font-medium">
                        <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0" />
                        <span>{selectedCourse.entryRequirements.alPasses}+ A/L passes required</span>
                      </div>
                    )}
                    {selectedCourse.entryRequirements?.alMandatorySubjects?.length > 0 && (
                      <div className="flex items-start gap-3 text-sm text-gray-700 font-medium">
                        <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0" />
                        <span>Mandatory A/L subjects: <strong className="text-gray-900">{selectedCourse.entryRequirements.alMandatorySubjects.join(", ")}</strong></span>
                      </div>
                    )}
                    {selectedCourse.entryRequirements?.alSubjectCombinations?.length > 0 && (
                      <div className="flex items-start gap-3 text-sm text-gray-700 font-medium">
                        <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0" />
                        <span>
                          Accepted A/L combinations:{" "}
                          <strong className="text-gray-900">
                            {selectedCourse.entryRequirements.alSubjectCombinations
                              .map((combo) => combo.join(" + "))
                              .join("; ")}
                          </strong>
                        </span>
                      </div>
                    )}
                    {selectedCourse.entryRequirements?.gpa != null && (
                      <div className="flex items-start gap-3 text-sm text-gray-700 font-medium">
                        <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0" />
                        <span>Minimum GPA: <strong className="text-gray-900">{selectedCourse.entryRequirements.gpa}</strong></span>
                      </div>
                    )}
                    {selectedCourse.entryRequirements?.requiredField && selectedCourse.entryRequirements.requiredField !== "Any" && (
                      <div className="flex items-start gap-3 text-sm text-gray-700 font-medium">
                        <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0" />
                        <span>Required field: <strong className="text-gray-900">{selectedCourse.entryRequirements.requiredField}</strong></span>
                      </div>
                    )}
                    {selectedCourse.entryRequirements?.otherRequirements && (
                      <div className="flex items-start gap-3 text-sm text-gray-700 font-medium">
                        <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0" />
                        <span>{selectedCourse.entryRequirements.otherRequirements}</span>
                      </div>
                    )}
                    {selectedCourse.entryRequirements.qualificationTypes?.length > 0 && (
                      <div className="flex items-start gap-3 text-sm text-gray-700 font-medium">
                        <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0" />
                        <span>Accepted types: <strong className="text-gray-900">{selectedCourse.entryRequirements.qualificationTypes.join(", ")}</strong></span>
                      </div>
                    )}
                    {selectedCourse.entryRequirements.qualificationNames?.length > 0 && (
                      <div className="flex items-start gap-3 text-sm text-gray-700 font-medium">
                        <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0" />
                        <span>Recognizes: <strong className="text-gray-900">{selectedCourse.entryRequirements.qualificationNames.join(", ")}</strong></span>
                      </div>
                    )}
                    {selectedCourse.entryRequirements.acceptedAwardingBodies?.length > 0 && (
                      <div className="flex items-start gap-3 text-sm text-gray-700 font-medium">
                        <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0" />
                        <span>Accepted awarding bodies: <strong className="text-gray-900">{selectedCourse.entryRequirements.acceptedAwardingBodies.join(", ")}</strong></span>
                      </div>
                    )}
                    {selectedCourse.entryRequirements.minCredits != null && (
                      <div className="flex items-start gap-3 text-sm text-gray-700 font-medium">
                        <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0" />
                        <span>Minimum credits: <strong className="text-gray-900">{selectedCourse.entryRequirements.minCredits}</strong></span>
                      </div>
                    )}
                    {selectedCourse.entryRequirements.acceptedQualificationLevels?.length > 0 && (
                      <div className="flex items-start gap-3 text-sm text-gray-700 font-medium">
                        <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0" />
                        <span>Accepted qualification levels: <strong className="text-gray-900">{selectedCourse.entryRequirements.acceptedQualificationLevels.join(", ")}</strong></span>
                      </div>
                    )}
                    {!selectedCourse.entryRequirements?.openEntry && !hasSelectedRequirements && (
                      <p className="text-sm text-gray-500 font-medium">Admission requirements are not configured.</p>
                    )}
                  </div>
                </div>

                {/* Skills & Match Reason */}
                <div className="space-y-8">
                  <div>
                    <h3 className="text-base font-extrabold text-gray-900 mb-4 flex items-center gap-2">
                      <Award className="w-5 h-5 text-primary-600" /> Accepted Fields / Skills
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {!selectedCourse.entryRequirements?.acceptsAnyField &&
                      selectedCourse.entryRequirements?.acceptedFields?.some((f) => f && f !== "Any")
                        ? selectedCourse.entryRequirements.acceptedFields
                            .filter((f) => f && f !== "Any")
                            .map((f) => (
                            <span key={f} className="px-3 py-1.5 rounded-xl text-xs font-bold bg-white border-2 border-gray-100 text-gray-700 shadow-sm">
                              {f}
                            </span>
                          ))
                        : <span className="px-3 py-1.5 rounded-xl text-xs font-bold bg-white border-2 border-gray-100 text-gray-700 shadow-sm">Any field accepted</span>
                      }
                    </div>
                  </div>

                  {selectedCourse.matchedBecause?.length > 0 && (
                    <div>
                      <h3 className="text-base font-extrabold text-gray-900 mb-3 flex items-center gap-2">
                        <Star className="w-5 h-5 text-amber-500" /> Why this matches you
                      </h3>
                      <div className="flex flex-wrap gap-2">
                        {selectedCourse.matchedBecause.map((reason, idx) => (
                          <span key={idx} className="px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            {reason}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Close CTA */}
              <div className="pt-4 border-t border-gray-100">
                <button
                  onClick={() => setSelectedCourse(null)}
                  className="w-full py-4 rounded-xl bg-gray-900 text-white font-bold hover:bg-black transition-all hover:-translate-y-0.5 shadow-lg shadow-gray-900/20"
                >
                  Close Details
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CareerPathwayResults;
