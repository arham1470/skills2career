const express = require("express");
const router = express.Router();
const { verifyToken, requireRole } = require("../middleware/auth");
const {
  getPathwayRelationships,
  createPathwayRelationship,
  deletePathwayRelationship,
} = require("../controllers/pathwayRelationshipController");

router.get("/", verifyToken, requireRole("admin", "campus"), getPathwayRelationships);
router.post("/", verifyToken, requireRole("admin", "campus"), createPathwayRelationship);
router.delete("/:id", verifyToken, requireRole("admin", "campus"), deletePathwayRelationship);

module.exports = router;
