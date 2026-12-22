const express = require("express");
const router = express.Router();
const {
  matchCourses,
  aiMatchCourses,
  getEducationLevels,
} = require("../controllers/careerPathwayController");

router.get("/levels", getEducationLevels);
router.post("/match", matchCourses);
router.post("/ai-match", aiMatchCourses);

module.exports = router;
