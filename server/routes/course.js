const express = require("express");
const router = express.Router();
const { verifyToken, requireRole } = require("../middleware/auth");
const {
  getCourses,
  getPublicCourse,
  getAllCourses,
  getCampusCourses,
  getCourse,
  createCourse,
  updateCourse,
  submitCourse,
  reviewCourse,
  deleteCourse,
} = require("../controllers/courseController");

// Public routes (published active courses only)
router.get("/public", getCourses);
router.get("/public/:id", getPublicCourse);

// Campus + Admin protected course management
router.get("/campus/my", verifyToken, requireRole("campus", "admin"), getCampusCourses);
router.post("/", verifyToken, requireRole("admin", "campus"), createCourse);
router.put("/:id", verifyToken, requireRole("admin", "campus"), updateCourse);
router.post("/:id/submit", verifyToken, requireRole("admin", "campus"), submitCourse);
router.delete("/:id", verifyToken, requireRole("admin", "campus"), deleteCourse);

// Admin-only listing and review/approval
router.get("/", verifyToken, requireRole("admin"), getAllCourses);
router.get("/:id", verifyToken, requireRole("admin", "campus"), getCourse);
router.post("/:id/review", verifyToken, requireRole("admin"), reviewCourse);

module.exports = router;
