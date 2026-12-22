require("dotenv").config({ path: require("path").join(__dirname, "../.env") });
const mongoose = require("mongoose");
const connectDB = require("../config/db");
const { normalizeLegacyCourse } = require("../utils/courseSchemaMigration");

const LEGACY_FIELDS = [
  "educationLevel",
  "requirements",
  "acceptedFields",
  "acceptedQualificationTypes",
  "acceptedQualificationNames",
];

async function migrateCourseSchema({ dryRun = false } = {}) {
  await connectDB();

  const collection = mongoose.connection.collection("courses");
  const legacyDocs = await collection
    .find({
      $or: [
        { awardLevel: { $exists: false } },
        { entryRequirements: { $exists: false } },
        ...LEGACY_FIELDS.map((field) => ({ [field]: { $exists: true } })),
      ],
    })
    .toArray();

  let migrated = 0;
  let failed = 0;

  for (const doc of legacyDocs) {
    try {
      const { awardLevel, entryRequirements } = normalizeLegacyCourse(doc);

      if (dryRun) {
        console.log(`[dry-run] ${doc.name}: awardLevel=${awardLevel}`);
      } else {
        const unset = {};
        for (const field of LEGACY_FIELDS) {
          if (field in doc) unset[field] = "";
        }
        await collection.updateOne(
          { _id: doc._id },
          {
            $set: {
              awardLevel,
              entryRequirements,
              updatedAt: new Date(),
            },
            ...(Object.keys(unset).length ? { $unset: unset } : {}),
          }
        );
        console.log(`Migrated: ${doc.name} -> ${awardLevel}`);
      }
      migrated++;
    } catch (error) {
      failed++;
      console.error(`Failed: ${doc.name || doc._id} — ${error.message}`);
    }
  }

  console.log(
    `\n${dryRun ? "Dry run complete" : "Migration complete"}: ${migrated} migrated, ${failed} failed.`
  );

  await mongoose.disconnect();
  return { migrated, failed };
}

if (require.main === module) {
  migrateCourseSchema({ dryRun: process.argv.includes("--dry-run") })
    .then(({ failed }) => process.exit(failed > 0 ? 1 : 0))
    .catch((err) => {
      console.error("Migration failed:", err);
      process.exit(1);
    });
}

module.exports = { migrateCourseSchema };
