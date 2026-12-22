const mongoose = require("mongoose");

const AWARD_LEVELS = [
  "Foundation",
  "Certificate",
  "Diploma",
  "HND",
  "Bachelor",
  "Postgraduate Diploma",
  "Master",
  "PhD",
];

const QUALIFICATION_TYPES = [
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

const MINIMUM_QUALIFICATIONS = [
  "O/L",
  "A/L",
  "Diploma",
  "HND",
  "Bachelor",
  "Postgraduate Diploma",
  "Master",
  "PhD",
  null,
];

const AL_STREAMS = [
  "Arts",
  "Commerce",
  "Science",
  "Technology",
  "Biological Science",
  "Physical Science",
  "Engineering Technology",
  "Biosystems Technology",
  "Any",
  null,
];

const FIELDS_OF_STUDY = [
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

const MEDIUM_OF_INSTRUCTION = ["English", "Sinhala", "Tamil"];

const STUDY_MODES = [
  "Full-time",
  "Part-time",
  "Online",
  "Hybrid",
  "Distance Learning",
  null,
];

const COURSE_STATUSES = ["draft", "submitted", "published", "rejected", "archived"];

const entryRequirementsSchema = new mongoose.Schema(
  {
    // Administrator explicitly confirms the course has no admission requirements
    openEntry: {
      type: Boolean,
      default: false,
    },
    // Prior qualification types accepted for admission (e.g. ["O/L"], ["A/L"], ["HND", "Diploma"])
    qualificationTypes: {
      type: [String],
      enum: QUALIFICATION_TYPES,
      default: [],
    },
    // Explicit minimum prior qualification level accepted (e.g. "A/L" accepts A/L and above)
    minimumQualification: {
      type: String,
      enum: MINIMUM_QUALIFICATIONS,
      default: null,
    },
    // Whether qualifications higher than qualificationTypes are also accepted
    acceptHigherQualifications: {
      type: Boolean,
      default: false,
    },
    // Specific qualification names accepted (e.g. ["Pearson HND", "SLIATE HND"])
    qualificationNames: {
      type: [String],
      default: [],
    },
    // Awarding bodies accepted (e.g. ["Pearson", "SLIATE", "NIBM"])
    acceptedAwardingBodies: {
      type: [String],
      default: [],
    },
    // O/L academic conditions
    olPasses: {
      type: Number,
      min: 0,
      max: 9,
      default: null,
    },
    olMandatorySubjects: {
      type: [String],
      default: [],
    },
    // A/L academic conditions
    alStream: {
      type: String,
      enum: AL_STREAMS,
      default: null,
    },
    alPasses: {
      type: Number,
      min: 0,
      max: 4,
      default: null,
    },
    alMandatorySubjects: {
      type: [String],
      default: [],
    },
    // Each inner array is an acceptable subject combination (OR across combinations, AND within each)
    alSubjectCombinations: {
      type: [[String]],
      default: [],
    },
    // Higher-education academic conditions
    gpa: {
      type: Number,
      min: 0,
      max: 4,
      default: null,
    },
    // Minimum verified credit value required (e.g. 120)
    minCredits: {
      type: Number,
      min: 0,
      default: null,
    },
    // Accepted qualification levels (e.g. ["SLQF 5", "NVQ 5"])
    acceptedQualificationLevels: {
      type: [String],
      default: [],
    },
    // Explicit flag indicating any prior field of study is accepted
    acceptsAnyField: {
      type: Boolean,
      default: false,
    },
    acceptedFields: {
      type: [String],
      default: ["Any"],
    },
    requiredField: {
      type: String,
      enum: FIELDS_OF_STUDY,
      default: "Any",
    },
    otherRequirements: {
      type: String,
      trim: true,
      default: "",
    },
  },
  { _id: false }
);

function hasContradictoryOpenEntry(er = {}) {
  if (er.openEntry !== true) return false;
  const acceptedFields = Array.isArray(er.acceptedFields)
    ? er.acceptedFields.filter((f) => f && f !== "Any")
    : [];

  return Boolean(
    (Array.isArray(er.qualificationTypes) && er.qualificationTypes.length > 0) ||
      er.minimumQualification ||
      er.acceptHigherQualifications === true ||
      (Array.isArray(er.qualificationNames) && er.qualificationNames.length > 0) ||
      (Array.isArray(er.acceptedAwardingBodies) &&
        er.acceptedAwardingBodies.length > 0) ||
      er.olPasses != null ||
      (Array.isArray(er.olMandatorySubjects) && er.olMandatorySubjects.length > 0) ||
      er.alStream ||
      er.alPasses != null ||
      (Array.isArray(er.alMandatorySubjects) && er.alMandatorySubjects.length > 0) ||
      (Array.isArray(er.alSubjectCombinations) &&
        er.alSubjectCombinations.length > 0) ||
      er.gpa != null ||
      er.minCredits != null ||
      (Array.isArray(er.acceptedQualificationLevels) &&
        er.acceptedQualificationLevels.length > 0) ||
      acceptedFields.length > 0 ||
      (er.requiredField && er.requiredField !== "Any") ||
      (typeof er.otherRequirements === "string" && er.otherRequirements.trim().length > 0)
  );
}

function validateEntryRequirementsConfig(er = {}) {
  if (!er || typeof er !== "object") return null;
  if (hasContradictoryOpenEntry(er)) {
    return "Open entry courses cannot also configure admission requirements";
  }
  return null;
}

const courseSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Course name is required"],
      trim: true,
    },
    institution: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Institution",
      required: [true, "Institution is required"],
    },
    // Qualification awarded by completing the course
    awardLevel: {
      type: String,
      enum: AWARD_LEVELS,
      required: [true, "Award level is required"],
    },
    // Qualifications and academic conditions required for admission
    entryRequirements: {
      type: entryRequirementsSchema,
      default: () => ({}),
      validate: {
        validator(value) {
          return !validateEntryRequirementsConfig(value);
        },
        message(props) {
          return validateEntryRequirementsConfig(props.value);
        },
      },
    },
    description: {
      type: String,
      trim: true,
    },
    duration: {
      type: String,
      trim: true,
    },
    // Entry pathway type — critical for HND/Bachelor audiences
    entryType: {
      type: String,
      enum: ["Normal Entry", "Top-Up", "Final Year Entry", "Direct Entry"],
      default: "Normal Entry",
    },
    // Sri Lankan education metadata. Recognition defaults to unverified (null).
    ugcRecognized: {
      type: Boolean,
      default: null,
    },
    tvecRegistered: {
      type: Boolean,
      default: null,
    },
    recognitionSource: {
      type: String,
      trim: true,
      default: "",
    },
    slqfLevel: {
      type: Number,
      min: 1,
      max: 12,
      default: null,
    },
    nvqLevel: {
      type: Number,
      min: 1,
      max: 7,
      default: null,
    },
    awardingBody: {
      type: String,
      trim: true,
      default: "",
    },
    credits: {
      type: Number,
      min: 0,
      default: null,
    },
    mediumOfInstruction: {
      type: [String],
      enum: MEDIUM_OF_INSTRUCTION,
      default: [],
    },
    studyMode: {
      type: String,
      enum: STUDY_MODES,
      default: null,
    },
    fees: {
      type: String,
      trim: true,
      default: "",
    },
    status: {
      type: String,
      enum: COURSE_STATUSES,
      default: "published",
    },
    submittedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    submittedAt: {
      type: Date,
      default: null,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    reviewNotes: {
      type: String,
      trim: true,
      default: "",
    },
    rejectionReason: {
      type: String,
      trim: true,
      default: "",
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

const Course = mongoose.model("Course", courseSchema);

Course.AWARD_LEVELS = AWARD_LEVELS;
Course.QUALIFICATION_TYPES = QUALIFICATION_TYPES;
Course.MINIMUM_QUALIFICATIONS = MINIMUM_QUALIFICATIONS;
Course.AL_STREAMS = AL_STREAMS;
Course.FIELDS_OF_STUDY = FIELDS_OF_STUDY;
Course.MEDIUM_OF_INSTRUCTION = MEDIUM_OF_INSTRUCTION;
Course.STUDY_MODES = STUDY_MODES;
Course.COURSE_STATUSES = COURSE_STATUSES;
Course.validateEntryRequirementsConfig = validateEntryRequirementsConfig;

module.exports = Course;
