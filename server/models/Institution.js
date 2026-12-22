const mongoose = require("mongoose");

const institutionSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Institution name is required"],
      trim: true,
    },
    location: {
      type: String,
      required: [true, "Location is required"],
      trim: true,
    },
    type: {
      type: String,
      enum: ["university", "college", "institute", "polytechnic"],
      default: "university",
    },
    website: {
      type: String,
      trim: true,
    },
    image: {
      type: String,
      trim: true,
    },
    // null = not verified; true/false only when supported by recognitionSource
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
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    managers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Institution", institutionSchema);
