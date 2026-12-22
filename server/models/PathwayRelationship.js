const mongoose = require("mongoose");
const Course = require("./Course");

const QUALIFICATION_SOURCES = Course.QUALIFICATION_TYPES.filter(
  (type) => type !== "Any"
);

const RELATIONSHIP_TYPES = ["next_step", "alternative"];

const pathwayRelationshipSchema = new mongoose.Schema(
  {
    sourceType: {
      type: String,
      enum: ["qualification", "course"],
      required: [true, "Source type is required"],
    },
    sourceQualification: {
      type: String,
      enum: [...QUALIFICATION_SOURCES, null],
      default: null,
      validate: {
        validator(value) {
          return this.sourceType !== "qualification" || Boolean(value);
        },
        message: "sourceQualification is required when sourceType is qualification",
      },
    },
    sourceCourse: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Course",
      default: null,
      validate: {
        validator(value) {
          return this.sourceType !== "course" || Boolean(value);
        },
        message: "sourceCourse is required when sourceType is course",
      },
    },
    sourceField: {
      type: String,
      trim: true,
      default: "Any",
    },
    targetCourse: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Course",
      required: [true, "Target course is required"],
    },
    relationshipType: {
      type: String,
      enum: RELATIONSHIP_TYPES,
      default: "next_step",
    },
    priority: {
      type: Number,
      min: 1,
      max: 100,
      default: 50,
    },
    notes: {
      type: String,
      trim: true,
      default: "",
    },
    isVerified: {
      type: Boolean,
      default: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    institution: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Institution",
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true }
);

const PathwayRelationship = mongoose.model(
  "PathwayRelationship",
  pathwayRelationshipSchema
);

PathwayRelationship.QUALIFICATION_SOURCES = QUALIFICATION_SOURCES;
PathwayRelationship.RELATIONSHIP_TYPES = RELATIONSHIP_TYPES;

module.exports = PathwayRelationship;
