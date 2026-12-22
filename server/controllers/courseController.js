const Course = require("../models/Course");
const Institution = require("../models/Institution");

const INSTITUTION_POPULATE_FIELDS =
  "name location image ugcRecognized tvecRegistered recognitionSource owner";

function isInstitutionManagedByUser(institution, user) {
  if (!institution || !user) return false;
  if (user.role === "admin") return true;
  const userId = String(user._id || user.id || "");
  if (!userId) return false;
  if (institution.owner && String(institution.owner) === userId) return true;
  return (
    Array.isArray(institution.managers) &&
    institution.managers.some((id) => String(id) === userId)
  );
}

exports.getCourses = async (req, res) => {
  try {
    const { institution, awardLevel, educationLevel } = req.query;
    const filter = { isActive: true, status: { $in: ["published", null] } };
    if (institution) filter.institution = institution;
    const requestedLevel = awardLevel || educationLevel;
    if (requestedLevel) filter.awardLevel = requestedLevel;

    const courses = await Course.find(filter)
      .populate("institution", INSTITUTION_POPULATE_FIELDS)
      .sort({ name: 1 });
    res.json({ success: true, courses });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getPublicCourse = async (req, res) => {
  try {
    const course = await Course.findOne({
      _id: req.params.id,
      isActive: true,
      status: { $in: ["published", null] },
    }).populate("institution", INSTITUTION_POPULATE_FIELDS);
    if (!course) {
      return res.status(404).json({ success: false, message: "Course not found" });
    }
    res.json({ success: true, course });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getAllCourses = async (req, res) => {
  try {
    const filter = {};
    if (req.query?.status && Course.COURSE_STATUSES.includes(req.query.status)) {
      filter.status = req.query.status;
    }
    const courses = await Course.find(filter)
      .populate("institution", INSTITUTION_POPULATE_FIELDS)
      .sort({ createdAt: -1 });
    res.json({ success: true, courses });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getCampusCourses = async (req, res) => {
  try {
    const userId = req.user._id || req.user.id;
    const institutions = await Institution.find({
      $or: [{ owner: userId }, { managers: userId }],
    }).select("_id");
    const institutionIds = institutions.map((inst) => inst._id);

    const courses = await Course.find({ institution: { $in: institutionIds } })
      .populate("institution", INSTITUTION_POPULATE_FIELDS)
      .sort({ createdAt: -1 });
    res.json({ success: true, courses });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getCourse = async (req, res) => {
  try {
    const course = await Course.findById(req.params.id).populate(
      "institution",
      INSTITUTION_POPULATE_FIELDS
    );
    if (!course) {
      return res.status(404).json({ success: false, message: "Course not found" });
    }
    if (req.user?.role === "campus" && !isInstitutionManagedByUser(course.institution, req.user)) {
      return res.status(403).json({
        success: false,
        message: "Access denied: you do not manage this course's institution",
      });
    }
    res.json({ success: true, course });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createCourse = async (req, res) => {
  try {
    const {
      name,
      institution,
      awardLevel,
      description,
      duration,
      entryRequirements,
      entryType,
      ugcRecognized,
      tvecRegistered,
      recognitionSource,
      slqfLevel,
      nvqLevel,
      awardingBody,
      credits,
      mediumOfInstruction,
      studyMode,
      fees,
      status: requestedStatus,
    } = req.body;

    const institutionDoc = await Institution.findById(institution);
    if (!institutionDoc) {
      return res.status(404).json({ success: false, message: "Institution not found" });
    }

    const isCampusUser = req.user?.role === "campus";
    if (isCampusUser && !isInstitutionManagedByUser(institutionDoc, req.user)) {
      return res.status(403).json({
        success: false,
        message: "Access denied: you do not manage this institution",
      });
    }

    const reqValidationError =
      Course.validateEntryRequirementsConfig?.(entryRequirements);
    if (reqValidationError) {
      return res.status(400).json({ success: false, message: reqValidationError });
    }

    // Campuses cannot self-publish; they create drafts or submit for admin review.
    let initialStatus = "published";
    if (isCampusUser) {
      if (requestedStatus === "published") {
        return res.status(403).json({
          success: false,
          message: "Campus accounts cannot publish courses directly; submit for admin approval",
        });
      }
      initialStatus = requestedStatus === "submitted" ? "submitted" : "draft";
    } else if (
      requestedStatus &&
      Course.COURSE_STATUSES.includes(requestedStatus)
    ) {
      initialStatus = requestedStatus;
    }

    const course = await Course.create({
      name,
      institution,
      awardLevel,
      description,
      duration,
      entryRequirements,
      entryType,
      ugcRecognized,
      tvecRegistered,
      recognitionSource,
      slqfLevel,
      nvqLevel,
      awardingBody,
      credits,
      mediumOfInstruction,
      studyMode,
      fees,
      status: initialStatus,
      submittedBy: req.user?._id || null,
      submittedAt: initialStatus === "submitted" ? new Date() : null,
      isActive: initialStatus !== "archived",
    });

    const populatedCourse = await Course.findById(course._id).populate(
      "institution",
      INSTITUTION_POPULATE_FIELDS
    );
    res.status(201).json({ success: true, course: populatedCourse });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.updateCourse = async (req, res) => {
  try {
    const existing = await Course.findById(req.params.id).populate(
      "institution",
      INSTITUTION_POPULATE_FIELDS
    );
    if (!existing) {
      return res.status(404).json({ success: false, message: "Course not found" });
    }

    const isCampusUser = req.user?.role === "campus";
    if (isCampusUser && !isInstitutionManagedByUser(existing.institution, req.user)) {
      return res.status(403).json({
        success: false,
        message: "Access denied: you do not manage this course's institution",
      });
    }

    if (isCampusUser && req.body?.institution && String(req.body.institution) !== String(existing.institution?._id || existing.institution)) {
      const targetInstitution = await Institution.findById(req.body.institution);
      if (!targetInstitution || !isInstitutionManagedByUser(targetInstitution, req.user)) {
        return res.status(403).json({
          success: false,
          message: "Access denied: you do not manage the target institution",
        });
      }
    }

    const reqValidationError = Course.validateEntryRequirementsConfig?.(
      req.body?.entryRequirements
    );
    if (reqValidationError) {
      return res.status(400).json({ success: false, message: reqValidationError });
    }

    const updates = { ...req.body };
    if (isCampusUser) {
      if (updates.status === "published") {
        return res.status(403).json({
          success: false,
          message: "Campus accounts cannot publish courses directly",
        });
      }
      delete updates.reviewedBy;
      delete updates.reviewedAt;
      delete updates.reviewNotes;
      delete updates.rejectionReason;
      if (updates.status === "submitted") {
        updates.submittedBy = req.user._id;
        updates.submittedAt = new Date();
      } else if (existing.status === "published" || existing.status === "rejected") {
        updates.status = "draft";
      }
    }

    const course = await Course.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    }).populate("institution", INSTITUTION_POPULATE_FIELDS);

    res.json({ success: true, course });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.submitCourse = async (req, res) => {
  try {
    const course = await Course.findById(req.params.id).populate(
      "institution",
      INSTITUTION_POPULATE_FIELDS
    );
    if (!course) {
      return res.status(404).json({ success: false, message: "Course not found" });
    }

    if (req.user?.role === "campus" && !isInstitutionManagedByUser(course.institution, req.user)) {
      return res.status(403).json({
        success: false,
        message: "Access denied: you do not manage this course's institution",
      });
    }

    if (course.status === "archived") {
      return res.status(400).json({
        success: false,
        message: "Archived courses cannot be submitted directly",
      });
    }

    course.status = "submitted";
    course.submittedBy = req.user?._id || course.submittedBy;
    course.submittedAt = new Date();
    course.rejectionReason = "";
    await course.save();

    res.json({ success: true, course });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.reviewCourse = async (req, res) => {
  try {
    const { action, status, reason, rejectionReason, notes, reviewNotes } = req.body || {};
    const decision = action || status;

    const statusMap = {
      approve: "published",
      published: "published",
      reject: "rejected",
      rejected: "rejected",
      archive: "archived",
      archived: "archived",
    };

    const nextStatus = statusMap[decision];
    if (!nextStatus) {
      return res.status(400).json({
        success: false,
        message: "Invalid review action. Use approve, reject, or archive.",
      });
    }

    const finalRejectionReason = (rejectionReason ?? reason ?? "").trim();
    if (nextStatus === "rejected" && !finalRejectionReason) {
      return res.status(400).json({
        success: false,
        message: "Rejection reason is required when rejecting a course",
      });
    }

    const course = await Course.findById(req.params.id).populate(
      "institution",
      INSTITUTION_POPULATE_FIELDS
    );
    if (!course) {
      return res.status(404).json({ success: false, message: "Course not found" });
    }

    course.status = nextStatus;
    course.reviewedBy = req.user?._id || null;
    course.reviewedAt = new Date();
    course.reviewNotes = (reviewNotes ?? notes ?? "").trim();
    course.rejectionReason = nextStatus === "rejected" ? finalRejectionReason : "";
    course.isActive = nextStatus !== "archived";
    await course.save();

    res.json({ success: true, course });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.deleteCourse = async (req, res) => {
  try {
    const existing = await Course.findById(req.params.id).populate(
      "institution",
      INSTITUTION_POPULATE_FIELDS
    );
    if (!existing) {
      return res.status(404).json({ success: false, message: "Course not found" });
    }

    if (req.user?.role === "campus" && !isInstitutionManagedByUser(existing.institution, req.user)) {
      return res.status(403).json({
        success: false,
        message: "Access denied: you do not manage this course's institution",
      });
    }

    const course = await Course.findByIdAndUpdate(
      req.params.id,
      { isActive: false, status: "archived" },
      { new: true }
    );
    res.json({ success: true, message: "Course archived", course });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.isInstitutionManagedByUser = isInstitutionManagedByUser;
