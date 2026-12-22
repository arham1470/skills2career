import PageLoader from "../../components/ui/PageLoader";
import React, { useState, useEffect } from "react";
import { Plus, BookOpen, Building2, Pencil, Trash2, X, Search, GraduationCap, FileText } from "lucide-react";
import api from "../../utils/api";
import Button from "../../components/ui/Button";

const awardLevels = [
  "Foundation",
  "Certificate",
  "Diploma",
  "HND",
  "Bachelor",
  "Postgraduate Diploma",
  "Master",
  "PhD",
];
const alStreams = [
  "Arts",
  "Commerce",
  "Science",
  "Technology",
  "Biological Science",
  "Physical Science",
  "Engineering Technology",
  "Biosystems Technology",
  "Any",
];
const alSubjectOptions = [
  "Combined Mathematics",
  "Physics",
  "Chemistry",
  "Biology",
  "Higher Mathematics",
  "Agriculture",
  "ICT",
  "Business Studies",
  "Accounting",
  "Economics",
  "Business Statistics",
  "Geography",
  "Political Science",
  "History",
  "Sinhala",
  "Tamil",
  "English",
  "Engineering Technology",
  "Science for Technology",
  "Biosystems Technology",
];
const olSubjects = [
  "Mathematics", "Science", "English", "Sinhala", "Tamil",
  "History", "Geography", "Commerce", "ICT", "Music", "Art"
];

const fieldsOfStudy = [
  "Any",
  "IT / Computing",
  "Business / Management",
  "Engineering",
  "Science",
  "Arts / Humanities",
  "Law",
  "Medicine / Health Sciences",
  "Hospitality / Tourism",
];

const entryTypes = ["Normal Entry", "Top-Up", "Final Year Entry", "Direct Entry"];

const mediumOptions = ["English", "Sinhala", "Tamil"];

const studyModes = [
  "Full-time",
  "Part-time",
  "Online",
  "Hybrid",
  "Distance Learning",
];

const qualificationTypes = [
  "O/L",
  "A/L",
  "Diploma",
  "HND",
  "Bachelor",
  "Postgraduate Diploma",
  "Master",
  "PhD",
  "Any",
];
const minimumQualificationOptions = [
  "O/L",
  "A/L",
  "Diploma",
  "HND",
  "Bachelor",
  "Postgraduate Diploma",
  "Master",
  "PhD",
];

const commonQualificationNames = [
  "Pearson HND",
  "SLIATE HND",
  "NIBM Diploma",
  "ESOFT Diploma",
  "BCAS Diploma",
  "General Bachelor's Degree",
  "Honours Bachelor's Degree",
  "Foundation Certificate",
];

const ManageCourses = () => {
  const [courses, setCourses] = useState([]);
  const [institutions, setInstitutions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [search, setSearch] = useState("");
  const emptyEntryRequirements = {
    openEntry: false,
    qualificationTypes: [],
    minimumQualification: "",
    acceptHigherQualifications: false,
    qualificationNames: [],
    acceptedAwardingBodies: [],
    olPasses: "",
    olMandatorySubjects: [],
    alStream: "",
    alPasses: "",
    alMandatorySubjects: [],
    alSubjectCombinations: [],
    gpa: "",
    minCredits: "",
    acceptedQualificationLevels: [],
    acceptsAnyField: false,
    acceptedFields: ["Any"],
    requiredField: "Any",
    otherRequirements: "",
  };
  const [form, setForm] = useState({
    name: "",
    institution: "",
    awardLevel: "Diploma",
    description: "",
    duration: "",
    entryType: "Normal Entry",
    entryRequirements: emptyEntryRequirements,
    ugcRecognized: "",
    tvecRegistered: "",
    recognitionSource: "",
    slqfLevel: "",
    nvqLevel: "",
    awardingBody: "",
    credits: "",
    mediumOfInstruction: [],
    studyMode: "",
    fees: "",
  });
  const [submitting, setSubmitting] = useState(false);

  const fetchData = async () => {
    try {
      const [coursesRes, instRes] = await Promise.all([
        api.get("/courses"),
        api.get("/institutions"),
      ]);
      setCourses(coursesRes.data.courses || []);
      setInstitutions(instRes.data.institutions || []);
    } catch (error) {
      console.error("Failed to fetch data:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const openAdd = () => {
    setEditing(null);
    setForm({
      name: "",
      institution: "",
      awardLevel: "Diploma",
      description: "",
      duration: "",
      entryType: "Normal Entry",
      entryRequirements: { ...emptyEntryRequirements },
      ugcRecognized: "",
      tvecRegistered: "",
      recognitionSource: "",
      slqfLevel: "",
      nvqLevel: "",
      awardingBody: "",
      credits: "",
      mediumOfInstruction: [],
      studyMode: "",
      fees: "",
    });
    setShowModal(true);
  };

  const openEdit = (course) => {
    setEditing(course);
    const er = course.entryRequirements || {};
    setForm({
      name: course.name,
      institution: course.institution?._id || course.institution || "",
      awardLevel: course.awardLevel,
      description: course.description || "",
      duration: course.duration || "",
      entryType: course.entryType || "Normal Entry",
      entryRequirements: {
        openEntry: er.openEntry || false,
        qualificationTypes: er.qualificationTypes || [],
        minimumQualification: er.minimumQualification || "",
        acceptHigherQualifications: Boolean(er.acceptHigherQualifications),
        qualificationNames: er.qualificationNames || [],
        acceptedAwardingBodies: er.acceptedAwardingBodies || [],
        olPasses: er.olPasses?.toString() || "",
        olMandatorySubjects: er.olMandatorySubjects || [],
        alStream: er.alStream || "",
        alPasses: er.alPasses?.toString() || "",
        alMandatorySubjects: er.alMandatorySubjects || [],
        alSubjectCombinations: er.alSubjectCombinations || [],
        gpa: er.gpa?.toString() || "",
        minCredits: er.minCredits?.toString() || "",
        acceptedQualificationLevels: er.acceptedQualificationLevels || [],
        acceptsAnyField: Boolean(er.acceptsAnyField),
        acceptedFields: (() => {
          const raw = Array.isArray(er.acceptedFields) ? er.acceptedFields.filter(Boolean) : [];
          if (er.acceptsAnyField === true) return ["Any"];
          const specific = raw.filter((f) => f !== "Any");
          return specific.length > 0 ? specific : ["Any"];
        })(),
        requiredField: er.requiredField || "Any",
        otherRequirements: er.otherRequirements || "",
      },
      ugcRecognized:
        course.ugcRecognized === true
          ? "true"
          : course.ugcRecognized === false
          ? "false"
          : "",
      tvecRegistered:
        course.tvecRegistered === true
          ? "true"
          : course.tvecRegistered === false
          ? "false"
          : "",
      recognitionSource: course.recognitionSource || "",
      slqfLevel: course.slqfLevel?.toString() || "",
      nvqLevel: course.nvqLevel?.toString() || "",
      awardingBody: course.awardingBody || "",
      credits: course.credits?.toString() || "",
      mediumOfInstruction: course.mediumOfInstruction || [],
      studyMode: course.studyMode || "",
      fees: course.fees || "",
    });
    setShowModal(true);
  };

  const handleReqChange = (field, value) => {
    setForm((prev) => ({
      ...prev,
      entryRequirements: { ...prev.entryRequirements, [field]: value },
    }));
  };

  const toggleSubject = (subject) => {
    setForm((prev) => {
      const exists = prev.entryRequirements.olMandatorySubjects.includes(subject);
      return {
        ...prev,
        entryRequirements: {
          ...prev.entryRequirements,
          olMandatorySubjects: exists
            ? prev.entryRequirements.olMandatorySubjects.filter((s) => s !== subject)
            : [...prev.entryRequirements.olMandatorySubjects, subject],
        },
      };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const er = form.entryRequirements;
      const payload = {
        name: form.name,
        institution: form.institution,
        awardLevel: form.awardLevel,
        description: form.description,
        duration: form.duration,
        entryType: form.entryType,
        entryRequirements: er.openEntry
          ? {
              openEntry: true,
              qualificationTypes: [],
              minimumQualification: null,
              acceptHigherQualifications: false,
              qualificationNames: [],
              acceptedAwardingBodies: [],
              olPasses: null,
              olMandatorySubjects: [],
              alStream: null,
              alPasses: null,
              alMandatorySubjects: [],
              alSubjectCombinations: [],
              gpa: null,
              minCredits: null,
              acceptedQualificationLevels: [],
              acceptsAnyField: false,
              acceptedFields: ["Any"],
              requiredField: "Any",
              otherRequirements: "",
            }
          : {
              ...er,
              openEntry: false,
              qualificationTypes: er.qualificationTypes || [],
              minimumQualification: er.minimumQualification || null,
              acceptHigherQualifications: Boolean(er.acceptHigherQualifications),
              qualificationNames: er.qualificationNames || [],
              acceptedAwardingBodies: er.acceptedAwardingBodies || [],
              olPasses: er.olPasses !== "" ? parseInt(er.olPasses) : null,
              alStream: er.alStream || null,
              alPasses: er.alPasses !== "" ? parseInt(er.alPasses) : null,
              alMandatorySubjects: er.alMandatorySubjects || [],
              alSubjectCombinations: er.alSubjectCombinations || [],
              gpa: er.gpa !== "" ? parseFloat(er.gpa) : null,
              minCredits: er.minCredits !== "" ? parseFloat(er.minCredits) : null,
              acceptedQualificationLevels: er.acceptedQualificationLevels || [],
              acceptsAnyField: Boolean(er.acceptsAnyField),
              acceptedFields: er.acceptedFields?.length ? er.acceptedFields : ["Any"],
              requiredField: er.requiredField || "Any",
            },
        ugcRecognized:
          form.ugcRecognized === "" ? null : form.ugcRecognized === "true",
        tvecRegistered:
          form.tvecRegistered === "" ? null : form.tvecRegistered === "true",
        recognitionSource: form.recognitionSource.trim(),
        slqfLevel: form.slqfLevel !== "" ? parseInt(form.slqfLevel) : null,
        nvqLevel: form.nvqLevel !== "" ? parseInt(form.nvqLevel) : null,
        awardingBody: form.awardingBody.trim(),
        credits: form.credits !== "" ? parseFloat(form.credits) : null,
        mediumOfInstruction: form.mediumOfInstruction,
        studyMode: form.studyMode || null,
        fees: form.fees.trim(),
      };

      if (editing) {
        await api.put(`/courses/${editing._id}`, payload);
      } else {
        await api.post("/courses", payload);
      }
      setShowModal(false);
      fetchData();
    } catch (error) {
      console.error("Failed to save course:", error);
      alert(error.response?.data?.message || "Failed to save course");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to archive this course?")) return;
    try {
      await api.delete(`/courses/${id}`);
      fetchData();
    } catch (error) {
      console.error("Failed to delete course:", error);
    }
  };

  const handleReview = async (courseId, action) => {
    try {
      let reason = "";
      if (action === "reject") {
        reason = window.prompt("Enter rejection reason:") || "";
        if (!reason.trim()) return;
      }
      await api.post(`/courses/${courseId}/review`, { action, reason });
      fetchData();
    } catch (error) {
      console.error("Failed to review course:", error);
      alert(error.response?.data?.message || "Failed to review course");
    }
  };

  const getInstitutionName = (id) => {
    const inst = institutions.find((i) => i._id === (id?._id || id));
    return inst?.name || "Unknown";
  };

  const filtered = courses.filter((c) =>
    c.name.toLowerCase().includes(search.toLowerCase()) ||
    getInstitutionName(c.institution).toLowerCase().includes(search.toLowerCase())
  );

  if (loading) {
    return (
      <PageLoader />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Manage Courses</h1>
          <p className="text-gray-500 mt-1">Add and manage courses with requirements.</p>
        </div>
        <Button variant="primary" onClick={openAdd} className="flex items-center gap-2">
          <Plus className="w-4 h-4" /> Add Course
        </Button>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <input
          type="text"
          placeholder="Search courses..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 bg-white focus:border-primary-500 focus:ring-2 focus:ring-primary-200 outline-none transition-all"
        />
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="text-left px-4 py-3 font-semibold text-gray-700">Course</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-700">Institution</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-700">Level</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-700">Status</th>
                <th className="text-right px-4 py-3 font-semibold text-gray-700">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.map((course) => (
                <tr key={course._id} className="hover:bg-gray-50/50 transition-colors">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <BookOpen className="w-4 h-4 text-gray-400 shrink-0" />
                      <span className="font-medium text-gray-900">{course.name}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-gray-600">
                    <div className="flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-gray-400" />
                      {getInstitutionName(course.institution)}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-purple-50 text-purple-700">
                      {course.awardLevel}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {(() => {
                      const status = course.status || (course.isActive ? "published" : "archived");
                      const badgeStyles = {
                        published: "bg-emerald-50 text-emerald-700",
                        submitted: "bg-amber-50 text-amber-700",
                        draft: "bg-slate-100 text-slate-700",
                        rejected: "bg-red-50 text-red-700",
                        archived: "bg-gray-100 text-gray-500",
                      };
                      return (
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${badgeStyles[status] || "bg-gray-100 text-gray-600"}`}>
                          {status}
                        </span>
                      );
                    })()}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-2">
                      {(course.status === "submitted" || course.status === "draft") && (
                        <>
                          <button
                            onClick={() => handleReview(course._id, "approve")}
                            className="px-2 py-1 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-lg transition-colors"
                          >
                            Approve
                          </button>
                          <button
                            onClick={() => handleReview(course._id, "reject")}
                            className="px-2 py-1 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg transition-colors"
                          >
                            Reject
                          </button>
                        </>
                      )}
                      <button onClick={() => openEdit(course)} className="p-1.5 text-gray-500 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition-colors">
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button onClick={() => handleDelete(course._id)} className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {filtered.length === 0 && (
          <div className="text-center py-12 text-gray-500">No courses found.</div>
        )}
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-4xl overflow-hidden animate-fade-up my-8 max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <h2 className="text-lg font-semibold text-gray-900">{editing ? "Edit Course" : "Add Course"}</h2>
              <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-gray-600 transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Course Name</label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-primary-500 focus:ring-2 focus:ring-primary-200 outline-none transition-all"
                    placeholder="e.g. BSc Computer Science"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Institution</label>
                  <select
                    required
                    value={form.institution}
                    onChange={(e) => setForm({ ...form, institution: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-primary-500 focus:ring-2 focus:ring-primary-200 outline-none transition-all"
                  >
                    <option value="">Select institution</option>
                    {institutions.map((inst) => (
                      <option key={inst._id} value={inst._id}>{inst.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Award Level</label>
                  <select
                    value={form.awardLevel}
                    onChange={(e) => setForm({ ...form, awardLevel: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-primary-500 focus:ring-2 focus:ring-primary-200 outline-none transition-all"
                  >
                    {awardLevels.map((level) => (
                      <option key={level} value={level}>{level}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Duration</label>
                  <input
                    value={form.duration}
                    onChange={(e) => setForm({ ...form, duration: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-primary-500 focus:ring-2 focus:ring-primary-200 outline-none transition-all"
                    placeholder="e.g. 3 years"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Entry Type</label>
                  <select
                    value={form.entryType}
                    onChange={(e) => setForm((prev) => ({ ...prev, entryType: e.target.value }))}
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-primary-500 focus:ring-2 focus:ring-primary-200 outline-none transition-all"
                  >
                    {entryTypes.map((et) => (
                      <option key={et} value={et}>{et}</option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                  <textarea
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-primary-500 focus:ring-2 focus:ring-primary-200 outline-none transition-all"
                    rows={2}
                    placeholder="Brief description of the course"
                  />
                </div>
              </div>

              {/* Sri Lankan education metadata */}
              <div className="border-t border-gray-100 pt-4">
                <h3 className="text-sm font-semibold text-gray-900 mb-1">Sri Lankan Education Metadata</h3>
                <p className="text-xs text-gray-500 mb-3">
                  Only enter verified information. Recognition status remains unverified unless supported by a source.
                </p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">Awarding Body</label>
                    <input
                      value={form.awardingBody}
                      onChange={(e) => setForm({ ...form, awardingBody: e.target.value })}
                      placeholder="e.g. Pearson, SLIATE, University of Staffordshire"
                      className="w-full px-3 py-2 rounded-lg border border-gray-200 bg-gray-50 focus:bg-white focus:border-primary-500 outline-none transition-all text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">SLQF Level</label>
                    <input
                      type="number"
                      min="1"
                      max="12"
                      value={form.slqfLevel}
                      onChange={(e) => setForm({ ...form, slqfLevel: e.target.value })}
                      placeholder="1–12"
                      className="w-full px-3 py-2 rounded-lg border border-gray-200 bg-gray-50 focus:bg-white focus:border-primary-500 outline-none transition-all text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">NVQ Level</label>
                    <input
                      type="number"
                      min="1"
                      max="7"
                      value={form.nvqLevel}
                      onChange={(e) => setForm({ ...form, nvqLevel: e.target.value })}
                      placeholder="1–7"
                      className="w-full px-3 py-2 rounded-lg border border-gray-200 bg-gray-50 focus:bg-white focus:border-primary-500 outline-none transition-all text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">Credits Awarded</label>
                    <input
                      type="number"
                      min="0"
                      value={form.credits}
                      onChange={(e) => setForm({ ...form, credits: e.target.value })}
                      placeholder="e.g. 120"
                      className="w-full px-3 py-2 rounded-lg border border-gray-200 bg-gray-50 focus:bg-white focus:border-primary-500 outline-none transition-all text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">Study Mode</label>
                    <select
                      value={form.studyMode}
                      onChange={(e) => setForm({ ...form, studyMode: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-gray-200 bg-gray-50 focus:bg-white focus:border-primary-500 outline-none transition-all text-sm"
                    >
                      <option value="">Not specified</option>
                      {studyModes.map((mode) => (
                        <option key={mode} value={mode}>{mode}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">Fees</label>
                    <input
                      value={form.fees}
                      onChange={(e) => setForm({ ...form, fees: e.target.value })}
                      placeholder="e.g. LKR 250,000 per year"
                      className="w-full px-3 py-2 rounded-lg border border-gray-200 bg-gray-50 focus:bg-white focus:border-primary-500 outline-none transition-all text-sm"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs font-medium text-gray-600 mb-1.5">Medium of Instruction</label>
                    <div className="flex flex-wrap gap-1.5">
                      {mediumOptions.map((medium) => (
                        <button
                          key={medium}
                          type="button"
                          onClick={() =>
                            setForm((prev) => {
                              const exists = prev.mediumOfInstruction.includes(medium);
                              return {
                                ...prev,
                                mediumOfInstruction: exists
                                  ? prev.mediumOfInstruction.filter((m) => m !== medium)
                                  : [...prev.mediumOfInstruction, medium],
                              };
                            })
                          }
                          className={`px-2 py-1 rounded-md text-xs font-medium transition-all ${
                            form.mediumOfInstruction.includes(medium)
                              ? "bg-primary-100 text-primary-700 border border-primary-300"
                              : "bg-gray-100 text-gray-600 border border-gray-200 hover:bg-gray-200"
                          }`}
                        >
                          {medium}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">UGC Recognition</label>
                    <select
                      value={form.ugcRecognized}
                      onChange={(e) => setForm({ ...form, ugcRecognized: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-gray-200 bg-gray-50 focus:bg-white focus:border-primary-500 outline-none transition-all text-sm"
                    >
                      <option value="">Unverified</option>
                      <option value="true">Recognized</option>
                      <option value="false">Not recognized</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">TVEC Registration</label>
                    <select
                      value={form.tvecRegistered}
                      onChange={(e) => setForm({ ...form, tvecRegistered: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-gray-200 bg-gray-50 focus:bg-white focus:border-primary-500 outline-none transition-all text-sm"
                    >
                      <option value="">Unverified</option>
                      <option value="true">Registered</option>
                      <option value="false">Not registered</option>
                    </select>
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs font-medium text-gray-600 mb-1">Recognition Source / Supporting Data</label>
                    <input
                      value={form.recognitionSource}
                      onChange={(e) => setForm({ ...form, recognitionSource: e.target.value })}
                      placeholder="e.g. UGC approved programme list URL or TVEC registration number"
                      className="w-full px-3 py-2 rounded-lg border border-gray-200 bg-gray-50 focus:bg-white focus:border-primary-500 outline-none transition-all text-sm"
                    />
                  </div>
                </div>
              </div>

              {/* Admission requirements */}
              <div className="border-t border-gray-100 pt-4">
                <h3 className="text-sm font-semibold text-gray-900 mb-3">Entry Requirements</h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <label className="md:col-span-2 flex items-start gap-3 p-3 rounded-xl border border-gray-200 bg-gray-50 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.entryRequirements.openEntry}
                      onChange={(e) => handleReqChange("openEntry", e.target.checked)}
                      className="mt-0.5"
                    />
                    <span>
                      <span className="block text-sm font-medium text-gray-800">Open Entry</span>
                      <span className="block text-xs text-gray-500">
                        Explicitly confirm this course has no admission requirements. Leave unchecked when requirements are not configured.
                      </span>
                    </span>
                  </label>
                  {form.entryRequirements.openEntry ? (
                    <div className="md:col-span-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
                      Open entry is enabled — all other admission requirements are cleared when saved.
                    </div>
                  ) : (
                    <>
                  <div className="md:col-span-2">
                    <label className="block text-xs font-medium text-gray-600 mb-1">Accepted Qualification Types</label>
                    <div className="flex flex-wrap gap-1.5">
                      {qualificationTypes.map((q) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => {
                            setForm((prev) => {
                              const current = prev.entryRequirements.qualificationTypes || [];
                              const exists = current.includes(q);
                              let nextTypes;
                              if (q === "Any") {
                                nextTypes = exists ? [] : ["Any"];
                              } else {
                                const withoutAny = current.filter((x) => x !== "Any");
                                nextTypes = exists
                                  ? withoutAny.filter((x) => x !== q)
                                  : [...withoutAny, q];
                              }
                              return {
                                ...prev,
                                entryRequirements: {
                                  ...prev.entryRequirements,
                                  qualificationTypes: nextTypes,
                                },
                              };
                            });
                          }}
                          className={`px-2 py-1 rounded-md text-xs font-medium transition-all ${
                            form.entryRequirements.qualificationTypes.includes(q)
                              ? "bg-primary-100 text-primary-700 border border-primary-300"
                              : "bg-gray-100 text-gray-600 border border-gray-200 hover:bg-gray-200"
                          }`}
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                    <p className="text-[10px] text-gray-400 mt-1">Select exact accepted types, "Any", or leave empty</p>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">Minimum Qualification (Optional)</label>
                    <select
                      value={form.entryRequirements.minimumQualification}
                      onChange={(e) => handleReqChange("minimumQualification", e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-gray-200 bg-gray-50 focus:bg-white focus:border-primary-500 outline-none transition-all text-sm"
                    >
                      <option value="">No minimum gate</option>
                      {minimumQualificationOptions.map((q) => (
                        <option key={q} value={q}>{q} or higher</option>
                      ))}
                    </select>
                  </div>

                  <label className="flex items-center gap-2.5 p-3 rounded-xl border border-gray-200 bg-gray-50 cursor-pointer self-end">
                    <input
                      type="checkbox"
                      checked={form.entryRequirements.acceptHigherQualifications}
                      onChange={(e) => handleReqChange("acceptHigherQualifications", e.target.checked)}
                    />
                    <span className="text-xs font-medium text-gray-700">
                      Accept higher qualifications than selected types
                    </span>
                  </label>

                  {(form.entryRequirements.qualificationTypes.includes("O/L") ||
                    form.entryRequirements.olPasses !== "" ||
                    form.entryRequirements.olMandatorySubjects.length > 0 ||
                    form.entryRequirements.minimumQualification === "O/L") && (
                    <>
                      <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1">Min O/L Passes Required</label>
                        <select
                          value={form.entryRequirements.olPasses}
                          onChange={(e) => handleReqChange("olPasses", e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-gray-200 bg-gray-50 focus:bg-white focus:border-primary-500 outline-none transition-all text-sm"
                        >
                          <option value="">Any</option>
                          {[...Array(10)].map((_, i) => (
                            <option key={i} value={i}>{i} passes</option>
                          ))}
                        </select>
                      </div>
                      <div className="md:col-span-2">
                        <label className="block text-xs font-medium text-gray-600 mb-1.5">Mandatory Subjects</label>
                        <div className="flex flex-wrap gap-1.5">
                          {olSubjects.map((sub) => (
                            <button
                              key={sub}
                              type="button"
                              onClick={() => toggleSubject(sub)}
                              className={`px-2 py-1 rounded-md text-xs font-medium transition-all ${
                                form.entryRequirements.olMandatorySubjects.includes(sub)
                                  ? "bg-primary-100 text-primary-700 border border-primary-300"
                                  : "bg-gray-100 text-gray-600 border border-gray-200 hover:bg-gray-200"
                              }`}
                            >
                              {sub}
                            </button>
                          ))}
                        </div>
                      </div>
                    </>
                  )}

                  {(form.entryRequirements.qualificationTypes.includes("A/L") ||
                    form.entryRequirements.minimumQualification === "A/L" ||
                    form.entryRequirements.alStream ||
                    form.entryRequirements.alPasses !== "" ||
                    form.entryRequirements.alMandatorySubjects.length > 0 ||
                    form.entryRequirements.alSubjectCombinations.length > 0) && (
                    <>
                      <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1">Required Stream</label>
                        <select
                          value={form.entryRequirements.alStream}
                          onChange={(e) => handleReqChange("alStream", e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-gray-200 bg-gray-50 focus:bg-white focus:border-primary-500 outline-none transition-all text-sm"
                        >
                          <option value="">Any</option>
                          {alStreams.map((s) => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1">Min A/L Passes</label>
                        <select
                          value={form.entryRequirements.alPasses}
                          onChange={(e) => handleReqChange("alPasses", e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-gray-200 bg-gray-50 focus:bg-white focus:border-primary-500 outline-none transition-all text-sm"
                        >
                          <option value="">Any</option>
                          {[0, 1, 2, 3, 4].map((n) => (
                            <option key={n} value={n}>{n} passes</option>
                          ))}
                        </select>
                      </div>
                      <div className="md:col-span-2">
                        <label className="block text-xs font-medium text-gray-600 mb-1">Mandatory A/L Subjects (Optional)</label>
                        <input
                          list="admin-al-subjects"
                          value={form.entryRequirements.alMandatorySubjects.join(", ")}
                          onChange={(e) =>
                            handleReqChange(
                              "alMandatorySubjects",
                              e.target.value
                                .split(",")
                                .map((s) => s.trim())
                                .filter(Boolean)
                            )
                          }
                          placeholder="e.g., Combined Mathematics, Physics"
                          className="w-full px-3 py-2 rounded-lg border border-gray-200 bg-gray-50 focus:bg-white focus:border-primary-500 outline-none transition-all text-sm"
                        />
                        <datalist id="admin-al-subjects">
                          {alSubjectOptions.map((subject) => (
                            <option key={subject} value={subject} />
                          ))}
                        </datalist>
                        <p className="text-[10px] text-gray-400 mt-1">Comma-separated. Leave empty if no specific subjects are required.</p>
                      </div>
                      <div className="md:col-span-2">
                        <label className="block text-xs font-medium text-gray-600 mb-1">Accepted A/L Subject Combinations (Optional)</label>
                        <input
                          value={form.entryRequirements.alSubjectCombinations
                            .map((combo) => combo.join(" + "))
                            .join("; ")}
                          onChange={(e) =>
                            handleReqChange(
                              "alSubjectCombinations",
                              e.target.value
                                .split(";")
                                .map((group) =>
                                  group
                                    .split("+")
                                    .map((s) => s.trim())
                                    .filter(Boolean)
                                )
                                .filter((combo) => combo.length > 0)
                            )
                          }
                          placeholder="e.g., Combined Mathematics + Physics; Combined Mathematics + Chemistry"
                          className="w-full px-3 py-2 rounded-lg border border-gray-200 bg-gray-50 focus:bg-white focus:border-primary-500 outline-none transition-all text-sm"
                        />
                        <p className="text-[10px] text-gray-400 mt-1">Semicolon-separated combinations; use + between subjects. Student must satisfy at least one combination.</p>
                      </div>
                    </>
                  )}

                  {(["Diploma", "HND", "Bachelor", "Postgraduate Diploma", "Master", "PhD"].includes(form.awardLevel) ||
                    form.entryRequirements.qualificationTypes.some((q) => ["Diploma", "HND", "Bachelor", "Postgraduate Diploma", "Master", "PhD"].includes(q)) ||
                    ["Diploma", "HND", "Bachelor", "Postgraduate Diploma", "Master", "PhD"].includes(form.entryRequirements.minimumQualification) ||
                    form.entryRequirements.gpa !== "" ||
                    form.entryRequirements.minCredits !== "" ||
                    form.entryRequirements.acceptedAwardingBodies.length > 0 ||
                    form.entryRequirements.acceptedQualificationLevels.length > 0 ||
                    form.entryRequirements.qualificationNames.length > 0 ||
                    form.entryRequirements.acceptedFields.some((f) => f && f !== "Any") ||
                    (form.entryRequirements.requiredField && form.entryRequirements.requiredField !== "Any")) && (
                    <>
                      <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1">Min GPA Required</label>
                        <input
                          type="number"
                          step="0.1"
                          min="0"
                          max="4"
                          value={form.entryRequirements.gpa}
                          onChange={(e) => handleReqChange("gpa", e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-gray-200 bg-gray-50 focus:bg-white focus:border-primary-500 outline-none transition-all text-sm"
                          placeholder="e.g. 2.5"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1">Min Credits Required</label>
                        <input
                          type="number"
                          step="1"
                          min="0"
                          value={form.entryRequirements.minCredits}
                          onChange={(e) => handleReqChange("minCredits", e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-gray-200 bg-gray-50 focus:bg-white focus:border-primary-500 outline-none transition-all text-sm"
                          placeholder="e.g. 120"
                        />
                      </div>
                      <div className="md:col-span-2">
                        <label className="block text-xs font-medium text-gray-600 mb-1">Accepted Awarding Bodies (Optional)</label>
                        <input
                          value={form.entryRequirements.acceptedAwardingBodies.join(", ")}
                          onChange={(e) =>
                            handleReqChange(
                              "acceptedAwardingBodies",
                              e.target.value
                                .split(",")
                                .map((s) => s.trim())
                                .filter(Boolean)
                            )
                          }
                          placeholder="e.g., Pearson, SLIATE, NIBM"
                          className="w-full px-3 py-2 rounded-lg border border-gray-200 bg-gray-50 focus:bg-white focus:border-primary-500 outline-none transition-all text-sm"
                        />
                        <p className="text-[10px] text-gray-400 mt-1">Comma-separated awarding bodies accepted for this qualification.</p>
                      </div>
                      <div className="md:col-span-2">
                        <label className="block text-xs font-medium text-gray-600 mb-1">Accepted Qualification Levels (Optional)</label>
                        <input
                          value={form.entryRequirements.acceptedQualificationLevels.join(", ")}
                          onChange={(e) =>
                            handleReqChange(
                              "acceptedQualificationLevels",
                              e.target.value
                                .split(",")
                                .map((s) => s.trim())
                                .filter(Boolean)
                            )
                          }
                          placeholder="e.g., SLQF 5, NVQ 5, Level 5"
                          className="w-full px-3 py-2 rounded-lg border border-gray-200 bg-gray-50 focus:bg-white focus:border-primary-500 outline-none transition-all text-sm"
                        />
                        <p className="text-[10px] text-gray-400 mt-1">Comma-separated qualification levels where verified.</p>
                      </div>
                      <div className="md:col-span-2">
                        <label className="block text-xs font-medium text-gray-600 mb-1">Accepted Fields</label>
                        <div className="flex flex-wrap gap-1.5">
                          {fieldsOfStudy.map((f) => (
                            <button
                              key={f}
                              type="button"
                              onClick={() => {
                                setForm((prev) => {
                                  const current = prev.entryRequirements.acceptedFields || [];
                                  const exists = current.includes(f);
                                  let nextFields;
                                  if (f === "Any") {
                                    nextFields = exists ? [] : ["Any"];
                                  } else {
                                    const withoutAny = current.filter((x) => x !== "Any");
                                    nextFields = exists
                                      ? withoutAny.filter((x) => x !== f)
                                      : [...withoutAny, f];
                                  }
                                  if (nextFields.length === 0) nextFields = ["Any"];
                                  return {
                                    ...prev,
                                    entryRequirements: {
                                      ...prev.entryRequirements,
                                      acceptsAnyField: nextFields.includes("Any"),
                                      acceptedFields: nextFields,
                                    },
                                  };
                                });
                              }}
                              className={`px-2 py-1 rounded-md text-xs font-medium transition-all ${
                                form.entryRequirements.acceptedFields.includes(f)
                                  ? "bg-primary-100 text-primary-700 border border-primary-300"
                                  : "bg-gray-100 text-gray-600 border border-gray-200 hover:bg-gray-200"
                              }`}
                            >
                              {f}
                            </button>
                          ))}
                        </div>
                        <p className="text-[10px] text-gray-400 mt-1">Select specific fields, or select "Any" for open field access.</p>
                      </div>
                      <div className="md:col-span-2">
                        <label className="block text-xs font-medium text-gray-600 mb-1">Accepted Qualification Names (Optional)</label>
                        <input
                          list="admin-qual-names"
                          value={form.entryRequirements.qualificationNames.join(", ")}
                          onChange={(e) => {
                            const vals = e.target.value
                              .split(",")
                              .map((s) => s.trim())
                              .filter(Boolean);
                            handleReqChange("qualificationNames", vals);
                          }}
                          placeholder="e.g., Pearson HND, SLIATE HND"
                          className="w-full px-3 py-2 rounded-lg border border-gray-200 bg-gray-50 focus:bg-white focus:border-primary-500 outline-none transition-all text-sm"
                        />
                        <datalist id="admin-qual-names">
                          {commonQualificationNames.map((n) => (
                            <option key={n} value={n} />
                          ))}
                        </datalist>
                        <p className="text-[10px] text-gray-400 mt-1">Comma-separated. Leave empty to accept any named qualification.</p>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1">Required Field of Study (Legacy)</label>
                        <select
                          value={form.entryRequirements.requiredField}
                          onChange={(e) => handleReqChange("requiredField", e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-gray-200 bg-gray-50 focus:bg-white focus:border-primary-500 outline-none transition-all text-sm"
                        >
                          {fieldsOfStudy.map((f) => (
                            <option key={f} value={f}>{f}</option>
                          ))}
                        </select>
                        <p className="text-[10px] text-gray-400 mt-1">Fallback if Accepted Fields is not set</p>
                      </div>
                    </>
                  )}

                  <div className="md:col-span-2">
                    <label className="block text-xs font-medium text-gray-600 mb-1">Other Requirements</label>
                    <input
                      value={form.entryRequirements.otherRequirements}
                      onChange={(e) => handleReqChange("otherRequirements", e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-gray-200 bg-gray-50 focus:bg-white focus:border-primary-500 outline-none transition-all text-sm"
                      placeholder="Any additional requirements"
                    />
                  </div>
                    </>
                  )}
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <Button type="button" variant="secondary" onClick={() => setShowModal(false)} className="flex-1">
                  Cancel
                </Button>
                <Button type="submit" variant="primary" disabled={submitting} className="flex-1">
                  {submitting ? <FileText className="w-4 h-4 animate-pulse mx-auto" /> : (editing ? "Save Changes" : "Add Course")}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ManageCourses;
