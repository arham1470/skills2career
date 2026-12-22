const PathwayRelationship = require("../models/PathwayRelationship");
const Course = require("../models/Course");
const { isInstitutionManagedByUser } = require("./courseController");

exports.getPathwayRelationships = async (req, res) => {
  try {
    const filter = { isActive: true };
    if (req.user?.role === "campus") {
      // Campus users see relationships targeting their own institutions or global ones
      const courses = await Course.find().populate("institution", "owner managers");
      const ownedCourseIds = courses
        .filter((c) => isInstitutionManagedByUser(c.institution, req.user))
        .map((c) => c._id);
      filter.targetCourse = { $in: ownedCourseIds };
    }

    const relationships = await PathwayRelationship.find(filter)
      .populate("sourceCourse", "name awardLevel")
      .populate("targetCourse", "name awardLevel institution status")
      .sort({ priority: -1, createdAt: -1 });

    res.json({ success: true, relationships });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createPathwayRelationship = async (req, res) => {
  try {
    const {
      sourceType,
      sourceQualification,
      sourceCourse,
      sourceField,
      targetCourse,
      relationshipType,
      priority,
      notes,
    } = req.body;

    const target = await Course.findById(targetCourse).populate(
      "institution",
      "owner managers"
    );
    if (!target) {
      return res.status(404).json({ success: false, message: "Target course not found" });
    }

    if (
      req.user?.role === "campus" &&
      !isInstitutionManagedByUser(target.institution, req.user)
    ) {
      return res.status(403).json({
        success: false,
        message: "Access denied: you do not manage the target course's institution",
      });
    }

    const relationship = await PathwayRelationship.create({
      sourceType,
      sourceQualification: sourceType === "qualification" ? sourceQualification : null,
      sourceCourse: sourceType === "course" ? sourceCourse : null,
      sourceField: sourceField || "Any",
      targetCourse,
      relationshipType: relationshipType || "next_step",
      priority: priority ?? 50,
      notes: notes || "",
      isVerified: req.user?.role === "admin" ? true : true,
      institution: target.institution?._id || target.institution || null,
      createdBy: req.user?._id || null,
    });

    res.status(201).json({ success: true, relationship });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.deletePathwayRelationship = async (req, res) => {
  try {
    const rel = await PathwayRelationship.findById(req.params.id).populate({
      path: "targetCourse",
      populate: { path: "institution", select: "owner managers" },
    });
    if (!rel) {
      return res.status(404).json({ success: false, message: "Pathway relationship not found" });
    }

    if (
      req.user?.role === "campus" &&
      !isInstitutionManagedByUser(rel.targetCourse?.institution, req.user)
    ) {
      return res.status(403).json({
        success: false,
        message: "Access denied: you do not manage this pathway relationship",
      });
    }

    await PathwayRelationship.findByIdAndUpdate(req.params.id, { isActive: false });
    res.json({ success: true, message: "Pathway relationship removed" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
