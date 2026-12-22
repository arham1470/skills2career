/**
 * Idempotent, non-destructive seeding for Career Pathway institutions and courses.
 * Preserves administrator-created records unless `reset: true` is explicitly passed.
 */
async function seedCareerPathwayData({
  Institution,
  Course,
  institutionsData,
  buildCourses,
  reset = false,
  logger = console,
}) {
  if (reset) {
    logger.warn(
      "WARNING: --reset flag detected. Clearing existing Institutions and Courses."
    );
    await Institution.deleteMany({});
    await Course.deleteMany({});
  }

  const savedInstitutions = [];
  let createdInstitutions = 0;
  let updatedInstitutions = 0;

  for (const rawInstData of institutionsData) {
    const instData = {
      isActive: true,
      ...rawInstData,
    };
    let existing = await Institution.findOne({ name: instData.name });
    if (!existing) {
      existing = await Institution.create(instData);
      createdInstitutions += 1;
    } else {
      await Institution.updateOne({ _id: existing._id }, { $set: instData });
      updatedInstitutions += 1;
    }
    savedInstitutions.push(existing);
  }

  logger.log(
    `Institutions: ${createdInstitutions} created, ${updatedInstitutions} updated (${savedInstitutions.length} seeded).`
  );

  const coursesData = buildCourses(savedInstitutions);
  let createdCourses = 0;
  let updatedCourses = 0;

  for (const rawCourseData of coursesData) {
    const courseData = {
      status: "published",
      isActive: true,
      ...rawCourseData,
    };
    const existing = await Course.findOne({
      name: courseData.name,
      institution: courseData.institution,
    });
    if (!existing) {
      await Course.create(courseData);
      createdCourses += 1;
    } else {
      await Course.updateOne({ _id: existing._id }, { $set: courseData });
      updatedCourses += 1;
    }
  }

  logger.log(
    `Courses: ${createdCourses} created, ${updatedCourses} updated (${coursesData.length} seeded).`
  );

  return {
    institutions: savedInstitutions,
    createdInstitutions,
    updatedInstitutions,
    createdCourses,
    updatedCourses,
  };
}

module.exports = { seedCareerPathwayData };
