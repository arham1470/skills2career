# Discover Your Pathway — Architecture & Logic Audit Report

**Project:** Skills2Career (CareerBridge)  
**Feature:** Discover Your Pathway  
**Branch audited:** `feat/demo-seed-data` (working tree, including uncommitted changes to `server/scripts/seed.js`, `server/scripts/seednew.js`, `server/tests/courseSchema.test.js`)  
**Audit date:** 2026-12-22  
**Audit type:** Read-only source investigation. No code, schema, seed, or database data was modified.

---

## Audit Method & Verification Limits

**What was inspected**

- Course model: `server/models/Course.js`
- Eligibility/matching controller: `server/controllers/careerPathwayController.js`
- Pathway routes: `server/routes/careerPathway.js`, mounted in `server/server.js:92`
- Course and institution management: `server/controllers/courseController.js`, `server/controllers/institutionController.js`, `server/routes/course.js`, `server/routes/institution.js`, `server/models/User.js`, `server/models/Institution.js`, `server/middleware/auth.js`
- Admin UI: `client/src/pages/admin/ManageCourses.jsx`, `client/src/pages/admin/ManageInstitutions.jsx`
- Student form and results: `client/src/pages/CareerPathway.jsx`, `client/src/pages/CareerPathwayResults.jsx`, `client/src/App.jsx`
- Seed data: `server/scripts/seed.js` (52 courses, 10 institutions), `server/scripts/seednew.js` (60 courses, 12 institutions), `server/scripts/migrateCourseSchema.js`, `server/utils/courseSchemaMigration.js`
- Tests: `server/tests/careerPathwayController.test.js`, `server/tests/courseSchema.test.js`
- Documentation (not treated as authoritative): `pathway.md`, `README.md`

**What was verified at runtime**

- Ran `npm test` in `server/`: **71 tests pass, 0 fail** (`node --test`). Tests are unit tests with stubbed Mongoose queries; they do not connect to MongoDB.
- Ran the actual exported `evaluateCourseRequirements` function from `server/controllers/careerPathwayController.js` in memory against the actual course objects produced by `buildCareerPathwayCourses()` from `server/scripts/seed.js` (no database connection, no writes). The counts and examples in this report come from that execution.
- Verified frontend behaviour by reading source code. The React app was not launched.

**What could NOT be verified**

- The contents of the live MongoDB database were not inspected. If a database was seeded from `seednew.js` (60 courses / 12 institutions) or migrated from older documents via `migrateCourseSchema.js`, counts may differ. `npm run seed` (`server/package.json`) runs `scripts/seed.js`, so `seed.js` is treated as the primary seed dataset.
- The UI's visual rendering and browser runtime behaviour were not observed; findings about the results page come from the JSX logic.

**Important documentation warning**

`pathway.md` describes an older implementation (`educationLevel`, top-level `requirements`, `acceptedQualificationTypes`, strict `courseLevel <= userLevel` filtering, O/L-level fallback suggestions). That model no longer exists — the current schema has `awardLevel` + `entryRequirements`, and `server/tests/courseSchema.test.js` explicitly asserts that the legacy fields are absent. `pathway.md` and the README ("10 institutions with 40 courses") are stale and do not describe the current code.

---

## Executive Verdict

The current implementation is **closer to the intended architecture than `pathway.md` suggests**, but it does **not** implement the intended hybrid architecture end-to-end.

| Intended component | Current reality |
|---|---|
| Admin + campus publish courses | **Only admins** can create/edit courses. There is no campus role, no campus-owned course management, and no review/approval workflow. |
| Structured course admission requirements | Rich schema exists and is configurable by admin, but several requirement types are semantically broken or unused (fields defeated by `"Any"`, free-text ignored, no minimum entry level). |
| Eligibility engine | A single pure-function pipeline (`evaluateCourseRequirements`) exists inside the controller. It evaluates structured requirements consistently and avoids false positives for most missing-input cases, but has critical gaps (free text, over-qualification bypass, no minimum level). It is not extracted into a separate service. |
| Recommendation engine | **Does not exist as a separate engine.** "Next Step" is `eligible && awardLevelRank > currentQualificationRank`. There is no pathway relationship data model, no manual pathway configuration, and no alternative-pathway logic. |
| Results: three categories | No. The UI has "Next Step" (eligible higher-ranked awards) and "All Levels" (every active course, including ineligible courses). There is no dedicated "All Eligible Courses" view and no "Alternative Pathways" category. Backend fallback `suggestions` is unreachable dead code. |

---

# A. Current System Architecture

## A.1 Actual execution flow

```
Student fills client/src/pages/CareerPathway.jsx
  (5 qualification options: O/L, A/L, Diploma, HND, Bachelor)
        |
        |  POST /api/career-pathway/match   (public route, no auth)
        |  server/routes/careerPathway.js:9
        v
careerPathwayController.matchCourses (lines 648-810)
        |
        |-- Course.find({ isActive: true }) + populate institution
        |       (server/controllers/careerPathwayController.js:670)
        |
        |-- for each course: evaluateCourseRequirements(course, student)
        |       (lines 475-641; pure function pipeline)
        |         evaluate* helpers:
        |           qualificationTypes, qualificationNames, awardingBody,
        |           GPA, field, credits, qualificationLevel,
        |           O/L requirements, A/L requirements, free-text
        |
        |-- bucket results:
        |     matchedCourses          = all ELIGIBLE active courses
        |     nextStepCourses         = ELIGIBLE && award rank > user rank
        |     allLevelsCourses        = EVERY active course with eligibilityStatus
        |     needsInformationCourses = NEEDS_INFORMATION
        |     missingRequirementsCourses = NOT_ELIGIBLE because requirements not configured
        |     suggestions             = only if matchedCourses.length === 0
        |                               (unreachable - see D.5)
        v
JSON response { count, courses, nextStep, allLevels, needsInformation,
                missingRequirements, suggestions }
        |
        | navigate("/career-pathway/results", { state: ... })   // client-side state only
        v
client/src/pages/CareerPathwayResults.jsx
   - default view: "Next Step" tab -> backend nextStep (eligible higher-ranked awards only)
   - "All Levels" tab -> backend allLevels (all active courses, with status badges)
   - group by awardLevel; group order bug reverses backend order (see E.3)
   - no section for needsInformation / missingRequirements as a category
   - no Alternative Pathways section
```

## A.2 Code-level responsibilities

- **No separate eligibility service file.** The eligibility functions live in `server/controllers/careerPathwayController.js` (lines 132–641), exported only for tests (`exports.evaluateCourseRequirements`, `exports.getRequirementsStatus`). `server/utils/` contains only `courseSchemaMigration.js` and `sendEmail.js`.
- **No recommendation service.** The next-step classification and sorting are inline inside `matchCourses` (lines 687–775).
- **No pathway data model.** No collection, schema field, or seed data defines "Qualification/Course A leads to Course B". `entryType` (`Normal Entry`, `Top-Up`, `Final Year Entry`, `Direct Entry`, `server/models/Course.js:175-179`) is stored and displayed as a badge but is **never read by any matching logic**.
- **No campus role.** `server/models/User.js:20-24` allows only `seeker`, `employer`, `admin`. `Institution` has no owner/user reference (`server/models/Institution.js`). Every institution and course mutation route is `requireRole("admin")` (`server/routes/course.js:18-22`, `server/routes/institution.js:18-22`).

---

# B. Course Management

## B.1 Answers to the 10 questions

1. **Can both administrators and campuses create courses?**  
   **No.** Only users with role `admin` can reach `POST /api/courses` (`server/routes/course.js:20`). There is no campus/institution user role (`server/models/User.js:22`) and the `Institution` model has no owner link. Institutions are plain catalogue records created by admins (`server/controllers/institutionController.js:33-59`; `client/src/pages/admin/ManageInstitutions.jsx`). The only frontend course management screen is the admin screen `client/src/pages/admin/ManageCourses.jsx` (`/admin/courses`, `client/src/App.jsx:103`).

2. **Are their course creation permissions different?**  
   **Not applicable** — campuses have no course-creation permission at all. The only distinction in the system is admin vs non-admin, enforced by `verifyToken` + `requireRole("admin")` (`server/middleware/auth.js:4-33`).

3. **What information must they enter when creating a course?**  
   Required by schema (`server/models/Course.js`): `name` (line 145), `institution` (line 150), `awardLevel` (line 156). All `entryRequirements` fields are optional with defaults (`default: () => ({})`, line 162-165). The admin form (`ManageCourses.jsx`) also has fields for `description`, `duration`, `entryType`, Sri Lankan metadata, and all entry requirement fields; none of the entry requirement fields are required by the API or UI. A course saved with no requirements becomes `REQUIREMENTS_MISSING` and is treated as NOT_ELIGIBLE by the engine.

4. **Can they configure admission requirements?**  
   **Yes, via the admin UI and API.** `entryRequirements` supports structured admission rules (`server/models/Course.js:52-141`). The admin UI exposes them at `ManageCourses.jsx:641-960`.

5. **Can they define accepted qualifications?**  
   **Yes**, through:
   - `qualificationTypes` (`O/L`, `A/L`, `Diploma`, `HND`, `Bachelor`, `Any`; `Course.js:14, 60-64`) — admin UI at `ManageCourses.jsx:661-692` (does not display the `Any` option even though the schema supports it).
   - `qualificationNames` — arbitrary strings (`Course.js:66-69`; UI `903-933`).
   - `acceptedAwardingBodies` (`Course.js:71-74`; UI `843-860`).
   - `acceptedQualificationLevels` (`Course.js:120-124`; UI `861-878`) — free-text strings such as `"SLQF 6"`.

6. **Can they specify O/L and A/L requirements?**  
   **Yes in schema and API:** `olPasses`, `olMandatorySubjects`, `alStream`, `alPasses`, `alMandatorySubjects`, `alSubjectCombinations` (`Course.js:76-106`).  
   **However the admin UI only renders them conditionally:**
   - O/L fields appear **only** when `qualificationTypes` includes `"O/L"` (`ManageCourses.jsx:694`).
   - A/L fields appear only when `qualificationTypes` includes `"A/L"` or an A/L field already has a value (`ManageCourses.jsx:731-735`).
   - All 19 seeded courses that carry O/L requirements (`olPasses`/`olMandatorySubjects`) have `qualificationTypes: []`, so opening them in the admin editor **hides their existing O/L fields**. To edit them the admin must tick `O/L`, which changes matching semantics (a non-O/L holder now fails the exact `qualificationTypes` check). This is a real configuration trap.

7. **Can they configure GPA requirements?**  
   **Yes:** `entryRequirements.gpa` (0–4, `Course.js:107-113`), shown in admin UI for higher-ed award levels or when a higher-ed qualification type is ticked (`ManageCourses.jsx:815-829`). `minCredits` (`Course.js:114-119`) is also configurable.

8. **Can they define the qualification awarded by the course?**  
   **Yes** through the required `awardLevel` enum (`Foundation`, `Certificate`, `Diploma`, `HND`, `Bachelor`, `Postgraduate Diploma`, `Master`, `PhD`; `Course.js:3-12, 156-160`) plus the course `name` and optional metadata `awardingBody`, `slqfLevel`, `nvqLevel`, `credits`.

9. **Can they define which existing qualifications lead to their course?**  
   **Only as entrance acceptance rules** (`qualificationTypes`, `qualificationNames`, `acceptedAwardingBodies`, `acceptedQualificationLevels`, O/L/A/L/GPA/field conditions). There is **no explicit pathway relationship configuration** (e.g., "Diploma in IT → HND in Software Engineering" or "Course A → Course B"), no pathway collection, and no UI for connecting qualifications/courses. There is also no way to say "minimum qualification is A/L"; `qualificationTypes` is an exact-inclusion list (see G).

10. **Are courses reviewed or approved before becoming publicly available?**  
    **No review workflow exists.** There is no `status`, `approvalStatus`, `submittedBy`, `reviewedBy`, or similar field. `isActive` defaults to `true` (`Course.js:231-234`) and `createCourse` does not set it differently (`server/controllers/courseController.js:71-89`). Any admin-created course is immediately visible to `GET /api/courses/public` and the pathway engine (`isActive: true` filters). "Delete" is a soft deactivate (`courseController.js:114-124`), with no UI to reactivate. Because campuses cannot create courses, there is also no campus-submission-and-admin-approval flow.

## B.2 Stored vs missing

| Information | Stored today? | Where |
|---|---|---|
| Course name, institution ref, award level, description, duration | Yes | `Course.js:143-173` |
| `entryType` (Normal/Top-Up/Final Year/Direct) | Yes, but unused by matching | `Course.js:175-179` |
| Accepted qualification types / names / awarding bodies / qualification levels | Yes | `Course.js:59-74, 120-124` |
| O/L passes, O/L mandatory subjects | Yes | `Course.js:76-85` |
| A/L stream, passes, mandatory subjects, subject combinations | Yes | `Course.js:87-106` |
| GPA, minimum credits | Yes | `Course.js:107-119` |
| Accepted fields / required field | Yes | `Course.js:125-133` |
| Free-text other requirements | Yes, but not enforced | `Course.js:134-138` |
| Open entry flag | Yes | `Course.js:55-58` |
| Recognition metadata (UGC/TVEC/source), SLQF/NVQ, awarding body, credits, medium, study mode, fees | Yes | `Course.js:180-230`; `Institution.js:28-41` |
| Active/published flag | `isActive` only; no draft/review states | `Course.js:231-234` |
| **Campus/institution owner user or author** | **Missing** | — |
| **Course approval/publication workflow** | **Missing** | — |
| **Explicit pathway relationships (qualification/course → course)** | **Missing** | — |
| **Minimum entry qualification level (e.g., "must hold A/L or above")** | **Missing** | — |
| **Master/Postgraduate Diploma/PhD as accepted entry qualification types** | **Missing** from `QUALIFICATION_TYPES` | `Course.js:14` |
| **Structured work experience / aptitude test / portfolio requirement** | **Missing** (only free text) | — |
| **Structured subject-grade / Z-score / district quota requirement** | **Missing** | — |
| **Intake dates, application/deadline data** | **Missing** | — |
| **Verification status per admission requirement** | **Missing** | — |

---

# C. Current Eligibility Logic

## C.1 Algorithm, step by step

`evaluateCourseRequirements(course, student)` (`careerPathwayController.js:475-641`) is the single entry point for eligibility. `matchCourses` calls it for every active course (`lines 719-763`).

1. **Read student fields from `req.body`** (`lines 650-685`): `currentQualification`, `olPasses`, `olMandatorySubjects`, `alStream`, `alPasses`, `alSubjects`, `gpa`, `fieldOfStudy`, `qualificationName`, `awardingBody`, `credits`, `qualificationLevel`. The only validation is truthiness of `currentQualification` (`lines 665-667`); it is not checked against an enum.
2. **Classify the course's requirements** with `getRequirementsStatus(course)` (`lines 461-468`):
   - `entryRequirements.openEntry === true` → `OPEN_ENTRY`.
   - Any configured structured requirement (or non-empty `otherRequirements`) → `REQUIREMENTS_CONFIGURED`.
   - Nothing configured → `REQUIREMENTS_MISSING`.
3. **Short-circuits:**
   - `OPEN_ENTRY` → returns `ELIGIBLE` immediately with reason `"Open entry"` (`lines 489-497`). Any other configured fields on the same course are ignored.
   - `REQUIREMENTS_MISSING` → returns `NOT_ELIGIBLE`, `missingRequirements: ["Admission requirements are not configured"]` (`lines 499-508`).
4. **Accumulator with precedence (`lines 15-23, 111-130`):** starts `ELIGIBLE`; merging any `NOT_ELIGIBLE` makes the whole outcome `NOT_ELIGIBLE`; otherwise any `NEEDS_INFORMATION` makes it `NEEDS_INFORMATION`; else `ELIGIBLE`. Reasons and missing-information messages are collected but dropped by the controller for `NOT_ELIGIBLE` (`lines 756-762`).
5. **Requirement checks, in order** (`lines 512-631`):
   1. **Qualification type** (`270-281`): if `qualificationTypes` is non-empty, `currentQualification` must be an exact member or list must include `"Any"`. Empty list = no check.
   2. **Qualification name** (`283-301`): if `qualificationNames` is non-empty, the student's name (trimmed, case-insensitive) must exactly equal one entry. Blank student name → `NEEDS_INFORMATION("Qualification name is required")`.
   3. **Awarding body** (`311-337`): if `acceptedAwardingBodies` is non-empty, exact normalized match against the student's `awardingBody`; if the student left it blank, it tries to infer an accepted body by checking whether the normalized qualification name *contains* an accepted body string; if no inference → `NEEDS_INFORMATION("Awarding body is required")`; mismatch → `NOT_ELIGIBLE`.
   4. **GPA** (`374-391`): missing, non-numeric, `< 0`, or `> 4` → `NEEDS_INFORMATION("GPA is required")`; below required → `NOT_ELIGIBLE`; else eligible.
   5. **Field of study** (`393-429, 562-564`): only runs if `hasSpecificFieldRequirement(req)`. `resolveAcceptedFields` prefers `acceptedFields` if it contains any non-`"Any"` entry; otherwise falls back to `requiredField`. Then `evaluateFieldRequirement` returns `ELIGIBLE` immediately if the resolved list contains `"Any"`; otherwise missing field → `NEEDS_INFORMATION`, mismatch → `NOT_ELIGIBLE`. **Consequence:** whenever `acceptedFields` includes `"Any"` alongside a specific field, the specific field and the legacy `requiredField` are ignored.
   6. **Minimum credits** (`339-355`): missing/negative → `NEEDS_INFORMATION`; below minimum → `NOT_ELIGIBLE`.
   7. **Qualification level** (`357-372`): missing → `NEEDS_INFORMATION`; exact normalized string match against `acceptedQualificationLevels`; else `NOT_ELIGIBLE`.
   8. **O/L requirements** (`581-593, 136-184`): if the course has `olPasses` or `olMandatorySubjects`:
      - Student is `O/L`: check pass count (0–9 valid) and that every mandatory subject is present in the student's selected subjects (lowercase exact match). Missing pass count/subjects → `NEEDS_INFORMATION`; insufficient → `NOT_ELIGIBLE`.
      - Student is **anything else**: automatically `ELIGIBLE` with reason `"<qual> holder — eligible for entry-level course"`. No O/L data is requested or checked.
   9. **A/L requirements** (`595-611, 190-268`): if the course has `alStream`, `alPasses`, `alMandatorySubjects`, or `alSubjectCombinations`:
      - Student is `A/L`: evaluate stream (alias map at `35-59`; `"Science"` covers Biological/Physical Science; `"Technology"` covers Engineering/Biosystems Technology), passes (0–4 valid), mandatory subjects (AND), and subject combinations (OR across combinations, AND within; lowercase exact). Missing stream/passes/subjects → `NEEDS_INFORMATION`.
      - Student is `O/L`: `NOT_ELIGIBLE` unless the course also has O/L requirements or `qualificationTypes` explicitly includes `O/L` or `Any`.
      - Student is **any higher qualification** (`Diploma`, `HND`, `Bachelor`): automatically `ELIGIBLE` ("over-qualifies"), with **no** stream/subject/pass check.
   10. **Free-text `otherRequirements`** (`613-631`): only evaluated if there are **no structured requirements at all**. If so, a non-empty free-text requirement produces `ELIGIBLE` with reason `"Additional requirement: <text>"`. If any structured requirement exists, `otherRequirements` is not evaluated at all.
6. **Controller bucketing** (`lines 719-806`):
   - `ELIGIBLE` → `matchedCourses` + `allLevels`; also `nextStep` if `levelOrder[awardLevel] > userLevelOrder[currentQualification]`.
   - `NEEDS_INFORMATION` → `needsInformation` + `allLevels`.
   - `REQUIREMENTS_MISSING` → `missingRequirements` + `allLevels` (status `NOT_ELIGIBLE`).
   - Other `NOT_ELIGIBLE` → `allLevels` only.
   - All arrays sorted by award rank descending, then name (`lines 765-775`).

## C.2 Requirement coverage table

| Requirement | Checked? | How | Caveats |
|---|---|---|---|
| Qualification type matching | Yes | Exact inclusion in `qualificationTypes` | No hierarchy/minimum semantics; empty list = accept any; `Any` allowed in schema but not selectable in admin UI; `Master`/`PGDip`/`PhD` are not valid types |
| Qualification name matching | Yes | Exact trimmed case-insensitive string equality | No aliases/abbreviations; UI labels it "Optional" but it is mandatory for courses that configure it; `"Pearson HND in Computing"` fails against `"Pearson HND"` |
| O/L pass requirements | Yes | Only when student is `O/L` | Skipped as "over-qualified" for all higher qualifications; range 0–9 |
| Mandatory O/L subjects | Yes | Only when student is `O/L`; lowercase exact list inclusion | Subjects UI is labelled "Optional", so leaving it empty yields `NEEDS_INFORMATION` for many courses; skipped for higher quals |
| A/L stream requirements | Yes | Alias-normalized; `Science` covers Bio/Physical; `Technology` covers Engineering/Biosystems | Student selecting `"Science"` does **not** satisfy a course requiring `"Physical Science"` or `"Biological Science"` (one-way mapping); higher quals bypass entirely |
| A/L pass requirements | Yes | Only when student is `A/L` (0–4 valid) | Higher quals bypass entirely |
| A/L mandatory subjects | Yes | Lowercase exact, AND | No alias handling; higher quals bypass |
| A/L subject combinations | Yes | OR across combinations, AND within | No alias handling; e.g., `"Combined Maths"` ≠ `"Combined Mathematics"` |
| GPA | Yes | Required only if `req.gpa != null`; missing/out-of-range → `NEEDS_INFORMATION` | Frontend only collects GPA for Diploma/HND/Bachelor; many seeded Bachelor courses require GPA for A/L entrants, who have no GPA field |
| Field of study | Mechanically yes, practically no for seeded data | `acceptedFields` with any non-`Any` triggers check; `"Any"` in list short-circuits | **Every seeded course's `acceptedFields` includes `"Any"`**, so all specific fields and `requiredField` are ignored; `requiredField` only matters when `acceptedFields` is exactly `["Any"]` or empty |
| Awarding body | Yes | Exact normalized comparison; optional substring inference from qualification name | Inference can match accidentally; exact string is brittle |
| Credits | Yes | Missing → `NEEDS_INFORMATION`; lower → `NOT_ELIGIBLE` | — |
| Qualification level | Yes | Exact normalized string equality (`"SLQF 6"` etc.) | Brittle free-text; `"SLQF Level 6"` fails |
| Missing student information | Mostly safe | Structured missing checks return `NEEDS_INFORMATION` | Exceptions: O/L/A/L requirements skipped for higher quals; API can supply cross-type fields (e.g., GPA for A/L); free-text never asks for information |
| Missing course requirements | Yes | `REQUIREMENTS_MISSING` → `NOT_ELIGIBLE` + `missingRequirements` | Treated as `NOT_ELIGIBLE` rather than a separate "course data incomplete" state; no rejection reasons returned for other `NOT_ELIGIBLE` cases |

## C.3 Can missing information accidentally produce a successful eligibility result?

**For well-formed structured requirements, no** — the accumulator and each evaluator return `NEEDS_INFORMATION` rather than success when GPA, qualification name, awarding body, credits, qualification level, field, O/L passes/subjects, or A/L stream/passes/subjects are missing.

**But there are real false-positive / unsafe paths:**

1. **Free-text-only course → universally eligible.** A course with only `otherRequirements: "Interview required"` (illustrative, no structured fields) returns `ELIGIBLE` for any qualification with reason `"Additional requirement: Interview required"` (`controller:613-631`). No student information is checked.
2. **Free-text requirements are ignored when any structured requirement exists.** Example: seeded `HND in Computing` (BCAS, `seed.js:629`) has `otherRequirements: "Pass in Mathematics at O/L"` along with `alPasses: 2`. An A/L student with 2 passes and no O/L information is `ELIGIBLE` with reason `"2+ A/L passes"`, despite the printed O/L Maths requirement. Same for `"3 passes in A/L (any stream)"`, `"UGC selection"`, `"defence clearance"`, `"IIT aptitude test"`, `"two years of work experience"`, `"research proposal"` on seeded Bachelor/Master courses.
3. **Blanket over-qualification bypass.** Any non-`O/L` holder passes O/L requirements without providing O/L data; any non-`A/L` higher qualification (`Diploma`, `HND`, `Bachelor`) passes A/L stream/subject requirements. Example: a **Diploma in IT** (or Diploma in English) is `ELIGIBLE` for `BSc (Hons) Engineering` (requires A/L Physical Science, Combined Mathematics, subject combination) and `BSc in Nursing` (requires A/L Biological Science, Biology). Reasons shown: `"Diploma holder accepted"`. A HND or Bachelor holder receives the same.
4. **API accepts cross-type fields.** `matchCourses` accepts `gpa` and `fieldOfStudy` regardless of `currentQualification`, and `evaluateGPARequirement` only checks `req.gpa != null` — not whether the student's qualification type can have a GPA. Illustrative call (not possible through the current form, but possible over the API): `{ currentQualification: "A/L", alStream: "Physical Science", alPasses: 1, alSubjects: [], gpa: 2.0, fieldOfStudy: "Any" }` returns **6 seeded Bachelor courses ELIGIBLE** (all GPA-2/2.5 courses whose specific `requiredField` is neutralized by `"Any"`), even though the student has 1 A/L pass and the seed states "3 passes in A/L".
5. **Field requirement neutralized by `"Any"`.** A Diploma in English (field `Arts / Humanities`, GPA 3.0) is `ELIGIBLE` for 16 seeded Bachelor courses including `BSc (Hons) Computer Science` (seed `otherRequirements: "A/L with 3 passes or foundation completion"`, `requiredField: "IT / Computing"`, but `acceptedFields: ["IT / Computing", "Engineering", "Any"]`) with reasons `"GPA 3 meets 3 minimum; Any field accepted"`. A Pearson HND in IT is eligible for `BSc (Hons) Business Management` top-up because its `acceptedFields` includes `"Any"`.
6. **Open entry short-circuit.** A course with `openEntry: true` plus other structured requirements returns `ELIGIBLE` immediately; the schema does not prevent contradictory configuration (illustrative: `{ openEntry: true, olPasses: 9 }` is `ELIGIBLE` for an O/L student with 1 pass).
7. **"Any" field sent by the frontend.** For higher-ed qualifications the form defaults `fieldOfStudy` to `"Any"` if the student selects the "Any" option; against a course whose `acceptedFields` does **not** contain `"Any"`, this is treated as a supplied mismatch (`NOT_ELIGIBLE`) rather than "unknown information" (`NEEDS_INFORMATION`).

---

# D. Current Recommendation Logic

## D.1 Answers to the 10 questions

1. **Does the system only filter courses by education level?**  
   **No.** Eligibility is decided by `evaluateCourseRequirements` against course requirements — not by a level gate. However, the **recommendation step** is purely an award-level rank comparison: `isNextStepAward(awardLevel) = levelOrder[awardLevel] > userLevelOrder[currentQualification]` (`controller:693-714, 733-735`).

2. **Does it use actual admission requirements?**  
   **Yes, for eligibility.** It does not use requirements to prioritise or explain recommendations beyond collecting matched courses. `matchedBecause` reasons are generated per requirement.

3. **Does it understand the difference between a course's awarded qualification and its entry requirements?**  
   **Structurally yes:** `awardLevel` (what the course awards) is separate from `entryRequirements` (what is required to enter) in `server/models/Course.js`. **Practically incomplete:** `awardLevel` is only used for ordering/next-step filtering; `entryType` (`Top-Up`, etc.) is ignored by the engine; eligibility does not enforce progression (a Bachelor can be "eligible" for a Certificate); and much seeded entry-requirement data is stored in free-text `otherRequirements` (e.g., "3 passes in A/L") rather than structured fields, so the separation exists in schema but not consistently in data.

4. **Can an A/L student receive suitable HND and Bachelor's pathways?**  
   **HND: yes.** Six seeded HND courses have structured `alStream: "Any", alPasses: 2` (except `HND in Business` requires Commerce), so an A/L Commerce student gets 6 HNDs, an A/L Science student gets 5.  
   **Bachelor: effectively no for most students.** 14 seeded Bachelor courses have no structured A/L requirements at all — only GPA + field + free-text "3 passes in A/L". An A/L student who submits the form provides no GPA (the form has no GPA field for A/L), so all 14 become `NEEDS_INFORMATION: "GPA is required"` and appear only in "All Levels", never in "Next Step". Only `BSc (Hons) Engineering` (requires Physical Science stream + Combined Mathematics + combination) and `BSc in Nursing` (requires Biological Science + Biology) are structured for A/L, and they only match if the student selects that exact specific stream.

5. **Can a Diploma holder receive suitable HND and Bachelor's pathways?**  
   **Yes, with sufficient details.** With full details (NIBM Diploma, IT field, GPA 2.8, 120 credits, SLQF 5): 6 HND + 16 Bachelor eligible → 22 next steps. Top-ups are included, but so are 4-year "Normal Entry" Bachelors and `BSc (Hons) Engineering` / `BSc in Nursing` via A/L over-qualification. With only the required form field (field of study): 30 eligible (6 HND + 2 Bachelor + same/lower level), 16 Bachelor `NEEDS_INFORMATION` (GPA/name), next step 8.

6. **Can an HND holder receive suitable Bachelor's top-up pathways?**  
   **Yes, but not selectively.** With full details (Pearson HND, IT, GPA 2.8): 17 Bachelor courses are eligible, including the three configured top-up/Direct Entry courses and 14 Normal Entry degrees (GPA/field check only). It also returns 1 Master's pathway (`MSc in Project Management`, seeded with `qualificationTypes: ["HND", "Bachelor"]`, `seed.js:924-943`). With minimal details: 2 Bachelor courses eligible (Engineering, Nursing via over-qualification), 16 Bachelor + 1 Master need information.

7. **Can a Bachelor's holder receive postgraduate pathways?**  
   **Yes, when full details are supplied.** With General Bachelor's, IT, SLIIT, GPA 3.0, 120 credits, SLQF 6: 6 next steps — `MSc in Information Technology`, `Postgraduate Diploma in Data Science`, `MSc in Business Analytics`, `MBA`, `PhD in Computer Science`, `MSc in Project Management`. With only field of study: **0 next steps**; 19 higher-level courses are `NEEDS_INFORMATION` (GPA/credits/level/awarding body) and the results page says "No next-step courses found".  
   Limitations: `Master`, `Postgraduate Diploma`, and `PhD` are not selectable current qualifications (`CareerPathway.jsx:9-15`) and are not in `QUALIFICATION_TYPES` (`Course.js:14`), so a Master's holder cannot continue to a PhD; the seeded `PhD in Computer Science` accepts `qualificationTypes: ["Bachelor"]` with GPA 3 and no Master's requirement. The `PhD` course's free-text requirements are ignored; the MBA's "two years of work experience" is ignored.

8. **Does the system use manually configured pathway relationships?**  
   **No.** There is no model, collection, seed data, admin field, or API for pathway edges/relationships.

9. **Does it automatically infer pathways?**  
   **Only trivially**, by comparing `awardLevel` rank with the student's qualification rank (`Foundation/Certificate 0.5, Diploma 2, HND 3, Bachelor 4, Postgraduate Diploma/Master 5, PhD 6`) plus eligibility. It does not infer from qualification names, fields, institutions, or prior course relationships.

10. **How does it decide which courses appear as "recommended next steps"?**  
    `nextStepCourses` = every course whose evaluation is `ELIGIBLE` **and** whose `awardLevel` rank is strictly greater than the student's `currentQualification` rank (`controller:703-717, 733-735`). Sorted by award level descending, then alphabetically by name (`lines 765-772`). No field relevance, pathway priority, institution ranking, or alternative-pathway distinction is applied.

## D.2 Backend bucket summary

| Response key | Contents | Notes |
|---|---|---|
| `courses` (also `count`) | All active courses evaluated `ELIGIBLE` — every award level | Includes same-level and lower-level eligible courses |
| `nextStep` | Subset of `courses` with award rank > current qualification rank | Default view; excludes `NEEDS_INFORMATION` higher-level courses |
| `allLevels` | **Every active course** with `eligibilityStatus` (`ELIGIBLE` / `NEEDS_INFORMATION` / `NOT_ELIGIBLE`) and extra fields | Includes ineligible and lower-level courses |
| `needsInformation` | NEEDS_INFORMATION courses | Frontend does not read this key |
| `missingRequirements` | Courses whose requirements are not configured (also in `allLevels` as NOT_ELIGIBLE) | Frontend does not read this key |
| `suggestions` | Fallback suggestions | **Always empty in real execution** — see D.3 |

## D.3 Fallback suggestions are unreachable

`matchCourses` builds `matchedCourses` from **all** active courses (`Course.find({ isActive: true })`, line 670). `suggestions` is only computed when `matchedCourses.length === 0` (line 779). The fallback query (lines 780-795) then fetches a subset of the **same** active courses (`isActive: true`, `awardLevel: { $in: relevantAwardLevels }`) and filters to those whose evaluation is `ELIGIBLE` (line 792). If the first pass found zero eligible active courses, the subset must also contain zero eligible courses. Therefore `suggestions` is always `[]` in real execution (barring a concurrent DB modification between the two queries). The unit test at `server/tests/careerPathwayController.test.js:228` only passes because it stubs `Course.find` to return `[]` for the first query and a different `[suggestion]` list for the second query — an impossible state in production.

---

# E. Current Results Behaviour

## E.1 Data the backend returns vs what the frontend uses

`CareerPathway.jsx:157-168` posts `/career-pathway/match` and passes `results` (`res.data.courses`), `nextStep`, `allLevels`, `needsInformation`, `missingRequirements`, `suggestions`, and `formData` in React Router navigation state.

`CareerPathwayResults.jsx:9-15` reads only `results`, `nextStep`, `allLevels`, `suggestions`, `formData`. `needsInformation` and `missingRequirements` are passed but ignored as top-level arrays (their contents are visible per card inside `allLevels`).

- `results` is not rendered as its own list. It is used for empty-state conditions and as a local fallback if `nextStep` is missing (`lines 57-60`).
- Default tab (`showAllLevels = false`) renders `nextStep`: **eligible courses with a strictly higher award level only**.
- Toggle "All Levels" (`showAllLevels = true`) renders `allLevels`: **every active course**, grouped by award level and badged `Eligible` / `Needs information` / `Not eligible`.

## E.2 Grouping and sorting

- Backend sorts every returned array by award rank descending, then name (`controller:765-775`).
- Frontend groups courses by `awardLevel` (`Results:67-72`) and computes group order with `levelOrder = ["PhD","Master","Postgraduate Diploma","Bachelor","HND","Diploma","Certificate","Foundation"]` and comparator `(a, b) => levelOrder.indexOf(b) - levelOrder.indexOf(a)` (`lines 74-86`). This comparator is **inverted**: it orders groups from lowest award to highest. Verified with Node: `["PhD","Master","Bachelor","HND","Diploma","Foundation"]` sorts to `["Foundation","Diploma","HND","Bachelor","Master","PhD"]`. So a "Next Step" list containing HNDs and Bachelors displays Bachelors last, and an A/L student's Diplomas appear before HNDs — opposite of the backend order and of the sorting comment.

## E.3 What students see, per element

| Aspect | Current behaviour |
|---|---|
| Three intended categories | **Not present.** Only "Next Step" and "All Levels" tabs. No "Alternative Pathways"; no standalone "All Eligible Courses". |
| Recommended Next Steps | `nextStep` = eligible higher-award courses; shown by default. Hides higher-level courses that are `NEEDS_INFORMATION` (e.g., A/L students' 14 Bachelor courses). |
| All Eligible Courses | Not a distinct view. Eligible same-level/lower-level courses appear only inside "All Levels", interleaved with ineligible and needs-information courses. |
| Alternative Pathways | **Missing.** Same-level/lower-level eligible courses are not labelled or grouped as alternatives. |
| Ineligible courses displayed? | **Yes**, in "All Levels", with a red "Not eligible" badge. Backend does not return rejection reasons for these, so the student sees no explanation. Courses with unconfigured requirements also show a red note "Admission requirements are not configured." |
| How eligibility reasons are generated | `matchedBecause` arrays from each passing evaluator (e.g., `"6+ O/L passes"`, `"Required subjects: Mathematics, English"`, `"Accepts Diploma"`, `"GPA 2.8 meets 2.5 minimum"`, `"Any field accepted"`, `"2+ A/L passes"`, `"Open entry"`). Displayed only in the modal under "Why this matches you" (`Results:738-751`); cards show a hardcoded star rating `4.7 · Recommended pathway` for every course (`lines 308-312`). |
| Missing information explained? | Per-course badges/text in "All Levels" cards (`lines 278-297`: `Missing: ...`) and in the modal (`lines 606-616`). Not surfaced as a category or on the Next Step tab. |
| Fallback suggestions | Rendered only inside the `results.length === 0 && filteredResults.length === 0` branch (`lines 348-431`), as "You may also qualify for" cards. Because backend `suggestions` is always empty (D.3), this section never renders. In the seeded dataset `matchedCourses.length` is never 0 anyway because the open-entry certificate is always eligible. |
| Next Step / All Levels controls | The toggle works mechanically (`setShowAllLevels`). "Next Step" uses the backend `nextStep`; "All Levels" shows all active courses. Both use the same card/modal component. |
| Empty states | If eligible courses exist but none are higher-level (`results.length > 0 && filteredResults.length === 0`), the page shows "No next-step courses found" with a "View Available Courses" button (`lines 329-345`). This is what a Bachelor holder with minimal details sees, even though 19 higher-level postgraduate courses exist and merely need GPA/credits/level. If zero eligible courses exist at all, "No suitable courses found" + fallback suggestions (never populated). |
| API failure handling | `handleFindCourses` only `console.error`s on failure (`CareerPathway.jsx:169-171`); no user-facing error. |
| State persistence | Results live only in `location.state`; refreshing `/career-pathway/results` shows "No results found" (`Results:110-123`). |

## E.4 Frontend form vs backend requirements

| Qualification | Frontend sends (`CareerPathway.jsx:137-155`) | Frontend requires (`isStepValid`, 176-185) | Backend can ask for |
|---|---|---|---|
| O/L | `olPasses` (int/null), `olMandatorySubjects` (array) | pass count | O/L subjects (`"O/L subjects are required"`) although the UI labels subjects "Optional" (`line 389`) |
| A/L | `alStream`, `alPasses` (int/null), `alSubjects` | stream + pass count | A/L subjects (`"A/L subjects are required"`) although labelled "Optional" (`line 436`); no GPA/field/name/body/credits/level are sent |
| Diploma / HND / Bachelor | `gpa`, `fieldOfStudy` (default `"Any"`), `qualificationName` (default `""`), `awardingBody`, `credits`, `qualificationLevel` | only `fieldOfStudy` | GPA, qualification name, awarding body, credits, qualification level — all labelled "(Optional)" in the UI (`lines 466, 487, 500, 509, 521`) but required by many courses |

Consequence: for A/L students, Bachelor courses that require GPA are permanently stuck at `NEEDS_INFORMATION` ("GPA is required") because the form never collects GPA for A/L. For higher-ed students, leaving labelled-optional fields blank hides many postgraduate/top-up courses from "Next Step" and shows them only as "Needs information" in "All Levels".

---

# Worked Examples (Requirement 7)

All counts and outcomes below were produced by running the current `evaluateCourseRequirements` against the 52 courses built by `server/scripts/seed.js` (all active, 10 institutions). The frontend sends no fields beyond those listed; where a profile uses fields the UI cannot supply, it is labelled as an illustrative API test.

## Profile 1 — O/L, 6 passes, Mathematics and English

- **Frontend collects:** `currentQualification: "O/L"`, `olPasses: 6`, `olMandatorySubjects: ["Mathematics", "English"]`.
- **API request:** `POST /api/career-pathway/match` with that JSON.
- **Backend:** Evaluates all 52 active courses. O/L requirement checks run only for the student's `O/L`; A/L-entry courses reject the O/L student unless they also have O/L requirements or accept O/L; Bachelor courses with only GPA/field requirements do not reject the O/L student — they ask for GPA.
- **Matched (Eligible): 16** — 7 Diplomas, 3 Foundations, 6 Certificates. Examples:
  - `Diploma in Business Management` (BCAS) — `"6+ O/L passes; Required subjects: Mathematics, English"`
  - `Foundation in IT` (BCAS) — `"5+ O/L passes; Required subjects: Mathematics"`
  - `Diploma in English` (ESOFT) — `"6+ O/L passes"` (no mandatory subjects)
  - `Certificate in English for Careers` (ESOFT) — `"Open entry"`
- **Needs information: 13** — all 13 seeded Bachelor courses that require GPA/field but no A/L/type requirement: `"GPA is required"`. An O/L student has no GPA to supply, so these can never resolve.
- **Not eligible: 23** — 2 type-restricted top-ups, `BSc in Business Management` (Direct Entry types HND/Diploma/A/L), `BSc (Hons) Engineering` and `BSc in Nursing` (A/L requirements, O/L rejected), all 6 HNDs, 4 diplomas requiring subjects/stream not satisfied (e.g., Finance requires Commerce; Library requires A/L), 2 foundations requiring Science, and all postgraduate courses (type/stream).
- **Next Step:** all 16 eligible courses (Foundation/Certificate/Diploma all rank above O/L). Frontend displays Foundation and Certificate sections before Diploma (inverted sort). **All Levels:** 52 cards with badges; the 13 Bachelor "Needs information: GPA is required" are visible but unactionable.
- **Missing-information handling:** O/L pass count and mandatory subjects are requested correctly; subjects are labelled "Optional" in the UI, and if the student leaves them empty, 28 courses become `NEEDS_INFORMATION` and only 5 are eligible. The core flaw is that 13 Bachelor courses ask an O/L student for a GPA instead of being rejected.

## Profile 2 — A/L Commerce, 3 passes

- **Frontend collects:** `currentQualification: "A/L"`, `alStream: "Commerce"`, `alPasses: 3`, `alSubjects` (e.g., Business Studies, Accounting, Economics; optional).
- **API request:** `{ currentQualification: "A/L", alStream: "Commerce", alPasses: 3, alSubjects: [...] }` (same result with `alSubjects: []`).
- **Matched (Eligible): 28** — 6 HND, 11 Diploma, 5 Foundation, 6 Certificate. Examples:
  - `HND in Computing` (BCAS) — `"2+ A/L passes"`
  - `HND in Business` (Royal Institute) — `"Commerce stream; 2+ A/L passes"`
  - `Diploma in Business Management` — `"A/L holder — eligible for entry-level course"` (O/L requirement skipped via over-qualification)
- **Needs information: 14** — Bachelor courses requiring GPA: `"GPA is required"` (the A/L form never sends GPA).
- **Not eligible: 10** — 2 top-ups (qualification type HND/Diploma), `BSc (Hons) Engineering` (Physical Science stream), `BSc in Nursing` (Biological Science), and all 6 postgraduate courses.
- **Next Step: 17** = 6 HND + 11 Diploma. **No Bachelor is recommended.** Frontend lists Diplomas before HNDs due to inverted group sort.
- **Frontend display:** "Next Step" shows 17; "All Levels" shows 52 including 14 Bachelor cards "Needs information: GPA is required". The student has no way to provide a GPA, and free-text "3 passes in A/L (any stream)" on those degrees is never evaluated.

## Profile 3 — A/L Science, 3 passes

- **Frontend collects:** `currentQualification: "A/L"`, `alStream: "Science"` (a frontend option alongside "Physical Science" and "Biological Science"), `alPasses: 3`, `alSubjects: ["Combined Mathematics","Physics","Chemistry"]`.
- **API request:** `{ currentQualification: "A/L", alStream: "Science", alPasses: 3, alSubjects: [...] }`.
- **Matched (Eligible): 27** — 5 HND (all except Commerce-only HND in Business), 11 Diploma, 5 Foundation, 6 Certificate.
- **Needs information: 14** — Bachelor GPA requests.
- **Not eligible: 11** — 2 top-ups, **`BSc (Hons) Engineering`** and **`BSc in Nursing`**, 1 HND (Business, requires Commerce), 6 postgraduate.
- **Stream nuance (verified):** If the student instead selects `"Physical Science"`, `BSc (Hons) Engineering` becomes eligible (`"Physical Science stream; 2+ A/L passes; Required subjects: Combined Mathematics; Subject combination: combined mathematics + physics"`), giving 28 eligible and 17 next steps. If they select `"Biological Science"` with Biology/Chemistry/Physics, `BSc in Nursing` becomes eligible. Selecting the broad `"Science"` option matches neither, because `streamMatches` only maps a *required* `"Science"` to Biological/Physical student streams — not the reverse (`controller:61-77`).
- **Frontend display:** "Next Step" shows 16 (Science) or 17 (Physical/Biological); 14 Bachelor GPA needs-information only in "All Levels". The stream dropdown's broad vs specific options silently change outcomes with no guidance.

## Profile 4 — Diploma in IT, GPA 2.8

- **Frontend collects (full):** `currentQualification: "Diploma"`, `qualificationName: "NIBM Diploma"`, `fieldOfStudy: "IT / Computing"`, `gpa: 2.8`, `awardingBody: "NIBM"`, `credits: 120`, `qualificationLevel: "SLQF 5"`.
- **API request:** `{ currentQualification: "Diploma", qualificationName: "NIBM Diploma", fieldOfStudy: "IT / Computing", gpa: 2.8, awardingBody: "NIBM", credits: 120, qualificationLevel: "SLQF 5" }`.
- **Matched (Eligible): 44** — 16 Bachelor, 6 HND, 11 Diploma, 5 Foundation, 6 Certificate; 0 needs information; 8 not eligible (6 postgraduate due to `qualificationTypes: ["Bachelor"]`; `BSc (Hons) Computer Science` at ESOFT requires GPA 3; `BSc in Business Management` Direct Entry rejects NIBM Diploma because its `qualificationNames` only list Pearson/SLIATE HND).
- **Next Step: 22** (16 Bachelor + 6 HND), including:
  - Top-ups: `BSc (Hons) Business Management` (BCAS, `"Accepts Diploma; Recognizes NIBM Diploma; GPA 2.8 meets 2.5 minimum; Any field accepted"`), `BSc (Hons) Information Technology` (ICBT)
  - Normal-entry degrees: `BSc (Hons) in Information Technology` (SLIIT, requires GPA 2 + field; `otherRequirements: "3 passes in A/L (any stream) or foundation"` is ignored), `BSc (Hons) Computer Science` (NSBM), etc.
  - Stream-gated degrees via over-qualification: `BSc (Hons) Engineering` (`"Diploma holder accepted"`), `BSc in Nursing` (`"Diploma holder accepted"`).
- **Field limitation:** `BSc in Management and Information Technology` (SLIIT) accepts a Diploma with GPA 2.8 and field IT; a Diploma in English with GPA 3.0 would also be eligible for 16 Bachelors because every seeded `acceptedFields` includes `"Any"` and `requiredField` is bypassed.
- **Minimal-input variant (frontend only requires field of study):** `{ currentQualification: "Diploma", fieldOfStudy: "IT / Computing" }` → 30 eligible (6 HND, 2 Bachelor, 11 Diploma, 5 Foundation, 6 Certificate), 16 needs information (all Bachelor; name/GPA), 6 not eligible (postgraduate), next step **8** (6 HND + Engineering + Nursing). Top-ups become `"Qualification name is required; GPA is required"`.
- **Frontend display:** Next Step 22 grouped by award level. The only next-step groups are Bachelor and HND; because of the inverted comparator (`levelOrder` index HND 4, Bachelor 3), the page renders the HND section before the Bachelor section, reversing the backend order (Bachelor then HND).

## Profile 5 — Pearson HND in IT, GPA 2.8

- **Frontend collects (full):** `currentQualification: "HND"`, `qualificationName: "Pearson HND"`, `fieldOfStudy: "IT / Computing"`, `gpa: 2.8`, `awardingBody: "Pearson"`, `credits: 240`, `qualificationLevel: "SLQF 5"`.
- **API request:** that payload.
- **Matched (Eligible): 46** — 17 Bachelor, 1 Master (`MSc in Project Management`), 6 HND, 11 Diploma, 5 Foundation, 6 Certificate; 0 needs information; 6 not eligible (1 Bachelor with GPA 3, 3 Master, 1 PGDip, 1 PhD).
- **Next Step: 18** = 17 Bachelor + 1 Master:
  - Top-ups accepted by name: `BSc (Hons) Business Management` (BCAS), `BSc (Hons) Information Technology` (ICBT), `BSc in Business Management` (Royal Institute, Direct Entry)
  - 14 Normal-entry Bachelors via GPA + `"Any"` field (e.g., SLIIT `BSc (Hons) in Information Technology`, NSBM `BSc (Hons) Computer Science`)
  - `BSc (Hons) Engineering` and `BSc in Nursing` via over-qualification
  - `MSc in Project Management` (`"Accepts HND; GPA 2.8 meets 2.5 minimum"`) — a Master's pathway for an HND holder because the seed lists `qualificationTypes: ["HND", "Bachelor"]`.
- **Name matching:** `"Pearson HND"` matches; `"Pearson HND in Computing"` returns `NOT_ELIGIBLE` (exact string comparison, `controller:283-301`).
- **Minimal-input variant:** `{ currentQualification: "HND", fieldOfStudy: "IT / Computing" }` → 30 eligible (6 HND, 2 Bachelor [Engineering/Nursing], 11 Diploma, 5 Foundation, 6 Certificate), 17 needs information (16 Bachelor + MSc Project Management), next step **2**.
- **Frontend display:** Next Step 18; All Levels includes the 2 top-ups and 14 degrees all with green "Eligible" without distinguishing top-up entry from normal entry (only the `entryType` badge on the card image). The HND in IT receives a Business Management top-up because `acceptedFields` includes `"Any"`.

## Profile 6 — Bachelor's degree in IT

- **Frontend collects (full):** `currentQualification: "Bachelor"`, `qualificationName: "General Bachelor's Degree"`, `fieldOfStudy: "IT / Computing"`, `gpa: 3`, `awardingBody: "SLIIT"`, `credits: 120`, `qualificationLevel: "SLQF 6"`.
- **API request:** that payload.
- **Matched (Eligible): 49** — 6 postgraduate (4 Master, 1 Postgraduate Diploma, 1 PhD), 15 Bachelor, 6 HND, 11 Diploma, 5 Foundation, 6 Certificate; 0 needs information; 3 not eligible (the three Bachelor courses with explicit `qualificationTypes` HND/Diploma/A/L that exclude Bachelor).
- **Next Step: 6**:
  - `MSc in Information Technology` (SLIIT) — `"Accepts Bachelor; GPA 3 meets 3 minimum; Any field accepted"`
  - `Postgraduate Diploma in Data Science` (SLIIT) — type, GPA 2.5, credits 120 ≥ 90, level SLQF 6
  - `MSc in Business Analytics` (NSBM) — type, **awarding body SLIIT accepted**, GPA 2.75
  - `MBA` (University of Colombo) — type, GPA 2.5 (work-experience text ignored)
  - `PhD in Computer Science` (University of Colombo) — type `Bachelor`, GPA 3 (no Master's requirement; research-proposal text ignored)
  - `MSc in Project Management` (APIIT) — type HND/Bachelor, GPA 2.5
- **Notable:** 15 Bachelor courses (including Engineering/Nursing via over-qualification) are "Eligible" in All Levels for a Bachelor's holder. All postgraduate field requirements are neutralized by `"Any"` in `acceptedFields` (a Business-field bachelor with GPA 3 and SLIIT award would also be eligible for MSc IT).
- **Minimal-input variant (frontend requires only field of study):** `{ currentQualification: "Bachelor", fieldOfStudy: "IT / Computing" }` → 30 eligible (6 HND, 11 Diploma, 2 Bachelor [Engineering/Nursing], 5 Foundation, 6 Certificate), **19 needs information** (13 Bachelor + 4 Master + 1 PGDip + 1 PhD; missing GPA/awarding body/credits/level), next step **0**. Frontend shows "No next-step courses found ... may still qualify for same-level options" and a "View Available Courses" button — even though postgraduate courses exist and only lack details. All Levels shows all 52.
- **Unsupported current levels:** a Master's graduate cannot be entered (form has no option; `QUALIFICATION_TYPES` has no `Master`/`Postgraduate Diploma`/`PhD`), so there is no path from Master's to PhD in the data model.

---

# F. Comparison with Intended Architecture

| Requirement | Current Implementation | Status | Explanation |
|---|---|---|---|
| Separate award level and entry requirements | `Course.awardLevel` enum + `entryRequirements` subdocument (`Course.js:156-165`) | **Partial** | Schema separation exists, and the engine uses `entryRequirements` for eligibility and `awardLevel` for ordering. But `entryType` is unused, seeded entry requirements are inconsistently stored in free text, and progression is not enforced in eligibility. |
| Admin course management | Admin-only CRUD API + `/admin/courses` UI (`routes/course.js`, `courseController.js`, `ManageCourses.jsx`) | **Implemented** | Works for create/edit/deactivate. Caveats: conditional UI hides O/L fields for existing seeded courses; no reactivation; validation is schema-only. |
| Campus course management | No campus/institution user role or ownership; no campus UI/API | **Missing** | `User` roles are only seeker/employer/admin; all course and institution mutations require `admin`. |
| Course admission requirements | Structured `entryRequirements` schema and admin form | **Partial** | Fields exist, but field-of-study is neutralized by `"Any"`, free-text requirements are unenforced, `qualificationTypes` has no minimum-level semantics, and no approval/verification status exists. |
| Eligibility engine | `evaluateCourseRequirements` pipeline in `careerPathwayController.js:132-641` | **Partial** | Consistent structured evaluation with explicit ELIGIBLE / NOT_ELIGIBLE / NEEDS_INFORMATION outcomes, but not a separate service/module, and critical gaps (free text, over-qualification bypass, minimum level, exact matching). |
| Separate recommendation engine | Inline rank comparison in `matchCourses` (`lines 687-775`) | **Missing** | No separate recommendation service; recommendations are just "eligible courses whose awardLevel rank is higher". |
| Pathway relationships | No schema, collection, API, UI, or seed data | **Missing** | Only entrance acceptance rules exist; no qualification→course or course→course relationships, no manual configuration, no inference besides award rank. |
| Missing information handling | `NEEDS_INFORMATION` outcome, `missingInformation[]`, UI badges | **Partial** | Structured missing inputs are mostly handled safely, but A/L GPA is uncollectable, subjects/names are labelled optional but required, free text never asks for info, and missing course requirements are mapped to NOT_ELIGIBLE. |
| Recommended next steps | `nextStep` array + default "Next Step" tab | **Partial** | Exists as eligible higher-level courses, but excludes higher-level NEEDS_INFORMATION courses, has no pathway prioritisation, and frontend group order is inverted. |
| All eligible courses | `courses` array (unused for display); "All Levels" shows all courses with statuses | **Partial** | No dedicated "All Eligible Courses" view; eligible same/lower-level courses are mixed with ineligible ones in "All Levels"; ineligible courses have no rejection reasons. |
| Alternative pathways | No backend field, no UI section, no logic | **Missing** | Same/lower-level eligible courses are not presented or labelled as alternatives; fallback `suggestions` is unreachable. |

---

# G. Identified Problems

## Critical

### P1 — Free-text `otherRequirements` is never enforced and can make a course universally eligible
1. **What happens:** If a course has any structured requirement, `otherRequirements` is not checked at all (`controller:613-631`). If a course has only `otherRequirements`, every student with any qualification is returned `ELIGIBLE` with reason `"Additional requirement: <text>"`.
2. **Why incorrect:** Requirements like "Pass in Mathematics at O/L", "3 passes in A/L (any stream)", "UGC selection", "defence clearance", "IIT aptitude test", "two years of work experience", "research proposal" are advertised admission requirements but have no effect.
3. **Real example:** Seeded `HND in Computing` (BCAS, `seed.js:629`) requires `"Pass in Mathematics at O/L"` in `otherRequirements` and `alPasses: 2`. An A/L student with 2 passes and no O/L details is marked `ELIGIBLE` (reason `"2+ A/L passes"`). Seeded `BSc (Hons) Computer Science` (ESOFT, `seed.js:638`) requires `"A/L with 3 passes or foundation completion"` in text; a Diploma in English with GPA 3.0 is marked `ELIGIBLE` without A/L passes.
4. **Cause:** `evaluateCourseRequirements` lines 613-631; `hasConfiguredRequirements` lines 450-451 treats non-empty text as configured, but evaluation only grants eligibility.
5. **Correct behaviour:** Convert real admission rules to structured fields (A/L passes/subjects, work experience fields, aptitude test flags) and enforce them. Free-text should be marked "additional/verification required" and either force `NEEDS_INFORMATION`/manual review or be shown as an unverified note, never auto-eligibility.

### P2 — No minimum entry qualification level; over-qualification blindly bypasses O/L and A/L requirements
1. **What happens:** There is no "minimum qualification" or prerequisite award-level check. O/L students are asked for a GPA to enter Bachelor courses; A/L students are asked for a GPA (which the form does not collect) for 14 Bachelor courses; any qualification above O/L skips all O/L requirements; any qualification above A/L (`Diploma`, `HND`, `Bachelor`) skips all A/L stream/subject/pass requirements (`controller:581-611`). Empty `qualificationTypes` means "accept any type".
2. **Why incorrect:** It produces impossible "needs information" prompts (O/L → GPA), dead-ends for A/L → Bachelor, and false positives for stream-gated degrees.
3. **Real examples:**
   - O/L 6 passes + Math/English: 13 Bachelor courses shown as "Needs information: GPA is required" (an O/L student has no GPA).
   - A/L Commerce 3 passes: 14 Bachelor courses `NEEDS_INFORMATION` "GPA is required"; the form never asks A/L students for GPA.
   - Diploma in IT (full details) is `ELIGIBLE` for `BSc (Hons) Engineering` and `BSc in Nursing` with reason `"Diploma holder accepted"`, despite requiring A/L Physical/Biological Science and Combined Mathematics/Biology.
   - (Illustrative API call) A/L Physical Science with 1 pass + `gpa: 2.0, fieldOfStudy: "Any"` returns 6 Bachelor degrees `ELIGIBLE`.
4. **Cause:** `evaluateCourseRequirements` lines 581-611; absence of a minimum-level/entry-award rule in `entryRequirementsSchema`; `evaluateQualificationTypeRequirement` lines 270-281 only runs when `qualificationTypes` is non-empty; `matchCourses` passes all body fields without type-specific validation.
5. **Correct behaviour:** Add an explicit minimum entry qualification/award rule per course and enforce it before other checks; do not ask for qualification-inapplicable fields (no GPA for O/L/A/L); treat over-qualification only where the programme explicitly allows it (e.g., top-up rules), and still enforce stream/subject prerequisites for degrees that require them or reject/mark needs-information.

### P3 — No separate pathway recommendation engine or pathway relationships
1. **What happens:** Recommendations are computed inline as `eligible && awardLevelRank > currentQualificationRank` (`controller:703-717, 733-735`). There is no pathway model, no admin/campus pathway configuration, no alternative-pathway classification, and no recommendation service.
2. **Why incorrect:** The intended architecture specifies a hybrid approach where administrators/campuses configure verified pathway relationships and a recommendation engine consumes eligibility + relationships to produce "Recommended Next Steps" and "Alternative Pathways". The current system cannot express "Diploma in IT at X leads to HND in Software Engineering at Y", cannot distinguish recommended from merely eligible, and cannot represent same-level alternatives.
3. **Real example:** An A/L Commerce student gets 17 "next steps" consisting of 6 HNDs and 11 O/L-entry diplomas purely because their award ranks exceed A/L (1). A Diploma in IT holder gets 22 next steps including unrelated Bachelors and Nursing/Engineering; none is prioritised or identified as a configured pathway.
4. **Cause:** `careerPathwayController.js:687-775`; no pathway schema/collection anywhere; `server/models/Course.js` has only `entryType` (unused); no recommendation module under `server/`.
5. **Correct behaviour:** Introduce a pathway relationship model (manual verified edges with type/priority/conditions, owned by admin/campus) and a separate recommendation service that combines eligibility outcomes with configured relationships, with clearly labelled automatic inference only as a fallback.

## High

### P4 — Field-of-study checks are effectively disabled in all seeded courses; `requiredField` is ignored
1. **What happens:** `resolveAcceptedFields` returns `acceptedFields` whenever it contains any non-`"Any"` value (`controller:420-429`); `evaluateFieldRequirement` then returns `ELIGIBLE` because the list includes `"Any"` (`lines 393-410`). Every seeded course's `acceptedFields` includes `"Any"`, while `requiredField` names a specific field. So all 52 seeded courses accept every field, and the frontend modal still displays "Required field: IT / Computing" (`CareerPathwayResults.jsx:672-677`).
2. **Why incorrect:** A configured field restriction must restrict; students are told a field is required while the engine ignores it.
3. **Real example:** Diploma in English, field `Arts / Humanities`, GPA 3.0, ESOFT Diploma → `ELIGIBLE` for `BSc (Hons) Computer Science` (ESOFT, `requiredField: "IT / Computing"`) with reason `"Any field accepted"`. Pearson HND in IT → `ELIGIBLE` for `BSc (Hons) Business Management` top-up (BCAS, `requiredField: "Business / Management"`).
4. **Cause:** `controller:393-429`; seed definitions `seed.js:627-968` (all include `"Any"` in `acceptedFields` and set `requiredField`).
5. **Correct behaviour:** Define unambiguous field semantics (e.g., `acceptedFields` is an explicit list; `acceptsAnyField: true` only when intended). Remove `"Any"` from seeded specific-field courses, honour `requiredField` consistently, and ensure the UI displays the same semantics the engine enforces.

### P5 — A/L → Bachelor pathway is broken by mixed data model and missing GPA collection
1. **What happens:** 14 of 18 seeded Bachelor courses have no structured A/L requirements; the A/L condition is written only in `otherRequirements` (ignored — P1). They have `gpa` and field requirements, but the A/L frontend form does not send `gpa`, so they are permanently `NEEDS_INFORMATION: "GPA is required"`. Only the two special courses (`BSc (Hons) Engineering`, `BSc in Nursing`) have structured A/L requirements.
2. **Why incorrect:** A/L → Bachelor is a core Sri Lankan pathway; students get no Bachelor recommendation unless they happen to select Physical/Biological Science and satisfy those two courses.
3. **Real example:** A/L Commerce with 3 passes gets 28 eligible courses (0 Bachelor) and 14 Bachelor `NEEDS_INFORMATION`. A/L Physical Science 3 passes with Combined Mathematics + Physics + Chemistry gets `BSc (Hons) Engineering` only (17 next steps: 16 HND/Diploma + 1 Bachelor).
4. **Cause:** `seed.js:638, 647-650, 653-660, 665-666, 671-672,...` (Bachelor requirements use `gpa`/`acceptedFields` + free-text A/L); `CareerPathway.jsx:144-147` (A/L payload omits GPA); `controller:556-559` (GPA required regardless of qualification type).
5. **Correct behaviour:** Model A/L entry for Bachelor courses using structured `alStream`/`alPasses`/`alMandatorySubjects`/`alSubjectCombinations`, not GPA or free text; only request GPA where the entry qualification is a degree/diploma; or make requirement applicability conditional on the student's qualification and document it.

### P6 — `qualificationTypes` has exact-list semantics, no hierarchy, and poor admin UI gating
1. **What happens:** `qualificationTypes` is checked as exact membership with no implication (a course accepting `A/L` rejects `HND`/`Bachelor` holders) (`controller:270-281`). An empty list skips the check entirely. Admin UI hides O/L fields unless `O/L` is ticked, and A/L fields unless `A/L` is ticked or an A/L field already exists (`ManageCourses.jsx:694, 731-735`), while ticking those types changes the eligibility semantics. The admin UI also offers no `"Any"` option although the schema has it.
2. **Why incorrect:** Admins cannot express "minimum A/L or above" without listing every higher qualification; editing seeded O/L-entry courses hides their existing O/L conditions and risks changing who is accepted.
3. **Real example:** Seed `Diploma in Business Management` has `qualificationTypes: []`, `olPasses: 6`, `olMandatorySubjects: [Math, English]`, so an A/L/HND/Bachelor holder is eligible via over-qualification. Opening it in admin shows no O/L fields; ticking O/L to edit them makes those higher qualifications `NOT_ELIGIBLE` by type. In seed `BSc in Business Management` (Direct Entry) lists `["HND","Diploma","A/L"]` explicitly; if `Bachelor` were missing it would reject Bachelor holders.
4. **Cause:** `Course.js:14, 60-64`; `controller:270-281`; `ManageCourses.jsx:661-735`.
5. **Correct behaviour:** Replace/augment with explicit minimum-level semantics or hierarchical type matching; always show all relevant requirement editors when the course has those conditions regardless of `qualificationTypes`; validate contradictory combinations; expose `"Any"` explicitly or remove it; migrate seed data to the chosen semantics.

### P7 — Postgraduate qualification modeling is incomplete
1. **What happens:** `QUALIFICATION_TYPES` excludes `Postgraduate Diploma`, `Master`, and `PhD` (`Course.js:14`), the student form only offers `O/L`, `A/L`, `Diploma`, `HND`, `Bachelor` (`CareerPathway.jsx:9-15`), and `userLevelOrder` has no rank for postgraduate input (`controller:703-709` treats unknown qualification rank as 0). The seeded `PhD in Computer Science` uses `qualificationTypes: ["Bachelor"]`, GPA 3, with no Master's requirement (`seed.js:881-901`). The seeded `MSc in Project Management` accepts `HND` (`seed.js:924-943`).
2. **Why incorrect:** Master's/PGDip/PhD holders cannot use the feature; a PhD can be matched by a Bachelor's holder; an HND holder is offered a Master's; and unknown `currentQualification` values (accepted by the API) get rank 0 and can be treated as next-step-ready for every level.
3. **Real example:** Bachelor IT (full details) → PhD in Computer Science eligible (`"Accepts Bachelor; GPA 3 meets 3 minimum; Any field accepted"`). Pearson HND IT GPA 2.8 → MSc in Project Management eligible. A Master's degree input is rejected by the UI and not comparable by the backend enum.
4. **Cause:** `Course.js:14`; `CareerPathway.jsx:9-15`; `controller:703-709, 270-301`; `seed.js:881-901, 924-943`.
5. **Correct behaviour:** Add `Postgraduate Diploma`, `Master`, `PhD` to qualification types and current-qualification options with matching rank order; model PhD prerequisite as Master's (or explicit accepted types); enforce qualification eligibility for postgraduate programmes with structured rules; validate `currentQualification` against the enum and reject unknown values.

### P8 — Campus course management and course approval workflow are missing
1. **What happens:** Only admins can create/edit/deactivate institutions and courses. There is no campus role, no institution ownership, no draft/submitted/reviewed/published status, and no audit fields (`submittedBy`, `reviewedBy`, timestamps/rejection reason).
2. **Why incorrect:** The intended hybrid architecture states administrators **and campuses** configure courses, admission requirements and verified pathways. The current system cannot support campus submissions or an approval gate before public visibility.
3. **Real example:** An institution/campus user cannot log in as a campus; `POST /api/courses` returns 403 for seeker/employer; any course created by admin is immediately public because `isActive` defaults true (`Course.js:231-234`) and `createCourse` does not gate publication.
4. **Cause:** `User.js:20-24`; `routes/course.js:18-22`; `Institution.js` (no owner); `Course.js:231-234`; `courseController.js:44-96`.
5. **Correct behaviour:** Add a campus/institution admin role and ownership link, a course lifecycle (`Draft → Submitted → Under Review → Published/Rejected/Archived`), reviewer fields, and restrict public/matching queries to published courses. Admins retain override/review powers.

### P9 — UI labels require information as optional, and several backend requirements are brittle exact strings
1. **What happens:** The form labels O/L subjects, A/L subjects, qualification name, GPA, awarding body, credits, and qualification level as "(Optional)" (`CareerPathway.jsx:389, 436, 466, 487, 500, 509, 521`), yet the engine returns `NEEDS_INFORMATION` for courses requiring them. Qualification names and qualification levels are compared as exact normalized strings; awarding bodies use exact comparison with a substring inference from the name.
2. **Why incorrect:** Students cannot tell which details they must supply; the UI hides most resulting needs-information cards from the default "Next Step" tab; exact matching rejects reasonable variants.
3. **Real example:** Top-ups require qualification name; entering `"Pearson HND in Computing"` gives `NOT_ELIGIBLE` against `["Pearson HND","SLIATE HND"]`, while blank gives `NEEDS_INFORMATION`. A Diploma student with no GPA gets 16 Bachelor `NEEDS_INFORMATION`; entering `"SLQF Level 6"` fails `"SLQF 6"`.
4. **Cause:** `CareerPathway.jsx` field labels/validation; `controller:283-301, 311-337, 357-372`; `CareerPathwayResults.jsx` (needs-info hidden in Next Step).
5. **Correct behaviour:** Make all fields that can be required clearly required/collected or explain their consequences; normalize qualification names via alias/equivalence tables (e.g., awarding body + type); normalize qualification levels to structured values (SLQF/NVQ enums) instead of free text; surface needs-information higher-level courses as prompts in the recommended view.

### P10 — Re-running the seed destroys all admin-created institutions and courses
1. **What happens:** `seedCareerPathway` executes `Institution.deleteMany({})` and `Course.deleteMany({})` then inserts demo data (`seed.js:980-989`, identical in `seednew.js:833-842`). README claims re-running is safe (upserts).
2. **Why incorrect:** Any real courses/requirements admins or campuses configure are permanently lost on a reseed; course references disappear.
3. **Real example:** Admin creates a custom Bachelor course, then runs `npm run seed` to refresh demo accounts → `Course.deleteMany({})` removes the custom course and all institutions.
4. **Cause:** `server/scripts/seed.js:977-989`; `server/scripts/seednew.js:830-842`.
5. **Correct behaviour:** Make seeding idempotent with upserts keyed by stable identifiers (or only delete/replace demo-owned records), never blanket-delete production collections; require an explicit `--reset` flag for destructive resets and warn loudly.

### P11 — Results page does not implement the three required categories
1. **What happens:** Only "Next Step" (eligible higher award-rank courses) and "All Levels" (all active courses with statuses) exist. There is no category for "All Eligible Courses" separate from ineligible courses, no "Alternative Pathways", and higher-level `NEEDS_INFORMATION` courses are excluded from the default "Next Step" view. Ineligible courses show a red badge with no rejection reason.
2. **Why incorrect:** The intended results experience separates Recommended Next Steps, All Eligible Courses, and Alternative Pathways, and explains missing information. The current page mixes ineligible courses with eligible ones in All Levels, hides needs-info options from Next Step, and omits alternatives.
3. **Real example:** Bachelor IT minimal details: Next Step says "No next-step courses found" while All Levels contains 19 postgraduate/Bachelor courses marked "Needs information"; a Diploma IT full profile's 16 eligible same-level/lower-level courses are mixed among 8 not-eligible courses in All Levels with no alternative label.
4. **Cause:** `CareerPathwayResults.jsx:56-64, 166-203, 205-326, 348-431`; response shape in `controller:797-806`.
5. **Correct behaviour:** Render three explicit sections/tabs: Recommended Next Steps (pathway-driven), All Eligible Courses (including same-level eligible), Alternative Pathways; surface needs-information counts/prompts and rejection reasons; keep ineligible courses in a separate collapsed/optional list.

## Medium

### P12 — Fallback `suggestions` is dead code and tests stub an impossible state
1. **What happens:** As proven in D.3, `suggestions` is always `[]` when derived from the same active course set. The UI's fallback section never renders; the test at `careerPathwayController.test.js:228` passes only by stubbing different results for the two queries.
2. **Why incorrect:** A documented fallback feature cannot trigger; tests give false confidence.
3. **Real example:** No matter the profile, `suggestions` is empty; with the seeded open-entry certificate, `matchedCourses.length` is never 0 anyway.
4. **Cause:** `controller:777-795`; `tests/careerPathwayController.test.js:228-256` (`stubCourseFind([], [suggestion])`).
5. **Correct behaviour:** Decide whether suggestions should be "eligible relevant-level alternatives" (then return them from the same evaluation pass) or "near-miss courses with reasons" (separate query/evaluation); remove dead logic or implement it; test against the same data source.

### P13 — Frontend award-level group order is inverted
1. **What happens:** `sortedLevels` uses `levelOrder.indexOf(b) - levelOrder.indexOf(a)` with `levelOrder` already highest-first, producing lowest-first group display (`Results:74-86`). Backend sorts highest-first.
2. **Why incorrect:** Students see Foundation/Certificate/Diploma before HND/Bachelor/Master, contradicting the "next step" progression and backend ordering.
3. **Real example:** Next Step for A/L has Diploma and HND groups; the page lists Diploma first (verified sort output: `["Foundation","Diploma","HND","Bachelor","Master","PhD"]`).
4. **Cause:** `CareerPathwayResults.jsx:84-86`.
5. **Correct behaviour:** Use `levelOrder.indexOf(a) - levelOrder.indexOf(b)` (or backend-provided order) and add a frontend test for group ordering.

### P14 — Input validation and contradictory configuration are not prevented
1. **What happens:** `matchCourses` only checks that `currentQualification` is truthy; it does not validate the enum or restrict fields by qualification type. `openEntry` short-circuits all other requirements even if configured. `acceptedFields` array values are unvalidated strings. `acceptedQualificationLevels` is free text. `entryRequirements` has no cross-field validation (e.g., `openEntry` plus structured fields).
2. **Why incorrect:** Malformed or contradictory configurations silently produce unintended eligibility (`openEntry` hides requirements; invalid enums get rank 0; cross-type fields unlock courses).
3. **Real example:** API request `{ currentQualification: "A/L", alStream: "Physical Science", alPasses: 1, gpa: 2.0, fieldOfStudy: "Any" }` returns 6 Bachelors eligible. `{ openEntry: true, olPasses: 9 }` returns eligible for 1 O/L pass. An unknown `currentQualification: "Master"` gets rank 0 and can match as if O/L.
4. **Cause:** `controller:648-685, 489-497`; `Course.js:52-141` schema; `courseController.js:44-112`.
5. **Correct behaviour:** Add request validation (enum for qualification, conditional allowed fields, numeric bounds), schema validators for contradictions (`openEntry` mutually exclusive with structured requirements), and normalized enums for fields/levels.

### P15 — Stream/subject normalization is incomplete and asymmetric
1. **What happens:** `streamMatches` maps required broad `"Science"`/`"Technology"` to specific student streams, but the frontend offers broad `"Science"` *and* specific `"Physical Science"`/`"Biological Science"`; a student selecting broad `"Science"` fails a required `"Physical Science"` or `"Biological Science"` course. Subject matching is lowercase exact, with no alias table (`"Combined Maths"` vs `"Combined Mathematics"`, `"Bio Systems Technology"` vs `"Biosystems Technology"`).
2. **Why incorrect:** Equivalent stream/subject labels produce different outcomes depending on which option the student selects.
3. **Real example:** A/L Science 3 passes with Combined Mathematics, Physics, Chemistry → `BSc (Hons) Engineering` `NOT_ELIGIBLE` (required `Physical Science`); selecting `Physical Science` makes it eligible. A course author entering `"Combined Maths"` never matches student option `"Combined Mathematics"`.
4. **Cause:** `controller:35-77, 190-268`; `CareerPathway.jsx:22-32, 34-61`; `seed.js:771-774, 851-854`.
5. **Correct behaviour:** Normalize streams and subjects through a single canonical taxonomy with symmetric broad↔specific implications and aliases; use server-defined option lists shared by student form and admin UI; validate input against them.

### P16 — Test suite does not cover the real integration data path
1. **What happens:** All 71 tests pass, but controller tests stub `Course.find` with hand-built courses and a fake suggestion query. There are no tests evaluating the seeded courses through `matchCourses` end-to-end, no tests for the admin/campus permission boundary or CRUD, no tests for the results-page grouping/sorting, and no tests asserting that free-text requirements are enforced or fields restricted.
2. **Why incorrect:** The dead suggestions code, vacuous field checks, O/L→GPA false needs-information, and degree-overqualification false positives all pass the current suite.
3. **Real example:** `tests/careerPathwayController.test.js:228-256` passes although `suggestions` is unreachable; seed schema test (`courseSchema.test.js:249-374`) checks only structure counts, not eligibility outcomes; `nextStep/allLevels` test uses courses that avoid field/`"Any"` and free-text issues.
4. **Cause:** Test data/stubs in `server/tests/careerPathwayController.test.js`; absence of integration tests.
5. **Correct behaviour:** Add a seed-driven eligibility matrix test (the six profiles above), API-level tests for admin/campus auth and CRUD, results grouping/sort unit tests, and regression tests for P1/P2/P4/P12.

### P17 — Admin UI conditional requirement sections create configuration traps
1. **What happens:** See P6; additionally the admin UI entry requirement sections are inconsistent: O/L section requires `qualificationTypes` to include O/L, A/L section appears when A/L type or A/L fields exist, higher-ed section appears based on `awardLevel` or higher-ed types; `requiredField` is labelled "(Legacy)" and `acceptedFields` can include `"Any"` alongside specifics (`ManageCourses.jsx:694, 731-735, 815-948`). Some seeded `acceptedFields` values (`"Software Engineering"`) are not in the admin field picker (`fieldsOfStudy` at `ManageCourses.jsx:55-65`), and the student form's field list also lacks them.
2. **Why incorrect:** Admins cannot reliably configure or inspect existing seeded requirements; UI and engine semantics diverge.
3. **Real example:** Editing `Diploma in Business Management` (BCAS) hides its `olPasses` and mandatory subjects; editing `BSc (Hons) Computer Science` shows `Required field: IT / Computing` while `acceptedFields` includes `"Any"`, and the engine treats the field as unrestricted.
4. **Cause:** `client/src/pages/admin/ManageCourses.jsx:55-65, 641-960`; `Course.js:29-39, 125-133`; seed `acceptedFields` including `"Software Engineering"`.
5. **Correct behaviour:** Show requirement editors based on course data, not type checkboxes; align field taxonomy across schema, admin UI, student UI, and seed; remove/define `"Any"` semantics; add validation messages when fields conflict.

## Low

### P18 — Results UI polish and reliability issues
- **What happens:** Every card shows a hardcoded `4.7` rating and "Recommended pathway" (`CareerPathwayResults.jsx:308-312`); results are lost on refresh (router state only); API errors only log to console (`CareerPathway.jsx:169-171`); the "All Levels" header counts all courses including not-eligible ones as "available award levels"; the pathway entry card is commented out on the homepage (`client/src/components/sections/Hero.jsx:83-93`) so the page is only reachable by URL; the form's O/L card description says "6-10 subject passes" while options stop at 9 (`CareerPathway.jsx:10, 385`).
- **Why incorrect/incomplete:** Misleading data and poor discoverability/error recovery.
- **Real example:** Any profile sees a 4.7 rating on every course regardless of institution or data.
- **Cause:** `CareerPathwayResults.jsx:155, 308-312`; `CareerPathway.jsx:169-171`; `Hero.jsx:83`; `App.jsx:75-76`.
- **Correct behaviour:** Remove fabricated ratings or store real ratings; show error feedback; allow URL/query-based results; add navigation link; align copy with options.

### P19 — Stale documentation, unused files/endpoints, and seed inconsistencies
1. **What happens:** `pathway.md` describes removed fields (`educationLevel`, `requirements`, `acceptedQualificationTypes`) and old strict progression behaviour; README says 10 institutions/40 courses while `seed.js` builds 52 courses and `seednew.js` builds 60 courses/12 institutions; `seednew.js` is not run by `npm run seed` (only imported in tests); `GET /api/career-pathway/levels` returns a hardcoded stale list (`["O/L","A/L","HND","Bachelor","Diploma"]`) and is unused by the frontend; every seeded course's `awardingBody` is set to the institution name by default (`seed.js:970-973`), conflating course awarding body with provider; README says seed re-runs are idempotent but reseed deletes collections (P10).
2. **Why incorrect:** Confuses maintainers and masks actual behavior; stale endpoint could mislead future consumers.
3. **Real example:** Following `pathway.md` leads to expecting strict level filtering and O/L suggestions, which no longer exist; `getEducationLevels` omits `Master`/`PhD` and has no relation to `Course.AWARD_LEVELS`.
4. **Cause:** `pathway.md:1-286`; `README.md:233`; `server/scripts/seednew.js`; `server/controllers/careerPathwayController.js:812-819`; `server/scripts/seed.js:970-973`.
5. **Correct behaviour:** Rewrite docs to match new schema/flow; keep one canonical seed script (or document both); generate/derive education levels from schema; set accurate awardingBody data or leave blank when unverified; make README counts accurate.

---

# H. Recommended Architecture

## H.1 Target hybrid architecture (aligned with the user's intent)

```
Campus/Admin authoring (role-based)
  Institution owner + Course CRUD + Requirement builder + Pathway relationship builder
  Course lifecycle: Draft -> Submitted -> Under Review -> Published / Rejected / Archived
        |
        v
Published courses + verified pathway relationships (MongoDB)
        |
        v
Student qualification form (validated, dynamic)
        |
        v
Eligibility Engine (pure service, server/services/eligibilityEngine.js)
  Input: course.entryRequirements + student profile
  Output per course: ELIGIBLE | NOT_ELIGIBLE | NEEDS_INFORMATION
                     + reasons[] + missingInformation[] + rejectionReasons[]
  Rules: minimum qualification level, structured O/L/A/L/GPA/credits/level/field/
         awarding body/work experience/aptitude rules, explicit Any semantics,
         free text = manual-verification flag (never automatic eligibility),
         stream/subject canonical taxonomy, over-qualification policy explicit
        |
        v
Eligibility results (for all published courses)
        |
        v
Pathway Recommendation Engine (separate service)
  Inputs: eligibility results + configured pathway relationships +
          deterministic fallback rules (clearly marked "inferred")
  Outputs:
    - recommendedNextSteps: eligible courses linked by verified pathway edges,
      ranked by edge priority then award level/field fit
    - allEligibleCourses: every eligible course (including same-level)
    - alternativePathways: eligible same-level/adjacent courses and explicit
      alternative edges (or "related qualifications" configured)
    - needsInformation: higher-level courses with missing student data and prompts
    - notEligible: with reasons (optional/detail view)
        |
        v
Results API + Results Page (three clear categories)
```

## H.2 What can be reused

| Existing element | Reuse assessment |
|---|---|
| `Course` schema split of `awardLevel` and `entryRequirements` (`server/models/Course.js:52-165`) | **Reuse and extend** — keep the split; add missing fields (minimum level, structured work experience/aptitude, pathway refs, publication status). |
| Pure evaluator helpers (`evaluateOLRequirements`, `evaluateALRequirements`, `evaluate*Requirement`, accumulator, outcome/status constants) in `careerPathwayController.js:1-641` | **Reuse structure, extract and fix** — move to a dedicated service module; keep explicit outcome precedence and reason/missing arrays; fix semantics (P1, P2, P4, P6, P15). |
| Eligibility reason strings and `matchedBecause` / `missingInformation` / `requirementsStatus` response shapes | **Reuse** — extend with `rejectionReasons` and `verificationRequired` flags. |
| Admin course CRUD endpoints/UI (`courseController.js`, `ManageCourses.jsx`) | **Reuse base, improve** — add role/campus ownership and approval states; fix conditional requirement editors and validation. |
| Institution model + admin UI | **Reuse base, extend** — add owner user and verification workflow fields as needed. |
| Student form (`CareerPathway.jsx`) and results card/modal UI (`CareerPathwayResults.jsx`) | **Reuse styling/components**; fix field collection/optional labels, implement three result sections, fix group sort, remove fake ratings, add error handling. |
| Seed builders `buildCareerPathwayCourses()` and schema tests | **Reuse test harness and data builders**, but rewrite seed data correctness and make seeding non-destructive. |
| Existing test framework (`node --test`) and unit test style | **Reuse**; add seed-driven integration and API tests. |

## H.3 What must be improved or added

1. **Eligibility service extraction:** `server/services/eligibilityEngine.js` (pure, no Mongoose; receives plain course/student objects). Public API: `evaluateCourseRequirements(course, profile)` returning `{ status, reasons, missingInformation, rejectionReasons, requirementStatus }`.
2. **Requirement semantics:**
   - `minimumQualificationLevel` / prerequisite award (e.g., `A/L` or above, `Bachelor`) separate from accepted qualification types; hierarchy-aware type matching or explicit `acceptedQualificationTypes` with `acceptsHigherQualifications`.
   - Explicit `acceptsAnyField` boolean alongside `acceptedFields`; eliminate `"Any"` ambiguity; enforce `requiredField` as part of accepted fields or deprecate it.
   - Structured fields for work experience, aptitude tests, portfolio, English/subject grades; free-text `otherRequirements` displayed as unverified/manual-check and never yields automatic eligibility.
   - Canonical stream/subject taxonomy shared by backend, admin UI, and student UI; alias normalization.
   - Qualification name/level normalization (e.g., known qualification registry with awarding body/level/credits or structured values) instead of exact free-text matching.
   - Qualification-specific field applicability: only evaluate/request GPA, credits, level, name for courses whose entry qualification is higher education; do not ask O/L/A/L applicants for GPA.
3. **Course lifecycle and campus ownership:** Add `ownerInstitution`/`createdBy`, roles `campus`/`institution_admin` (or scoped admin), status enum (`draft`, `submitted`, `published`, `rejected`, `archived`), reviewer fields, rejection reason, publication timestamps. Public and matching queries must use `status: "published"` (and `isActive`). Add admin review UI.
4. **Pathway relationship model:** New collection e.g. `EducationPathway`:
   - `fromQualification` (structured: qualification type/name/level/field) and/or `fromCourse` reference;
   - `toCourse` reference;
   - `relationshipType`: `recommended_next_step`, `alternative`, `top_up`, `advanced_standing`;
   - `priority`, `conditions`, `institution`/owner, `source`/`verifiedBy`/`verifiedAt`, `status`, `notes`.
   Admin/campus UI to configure and verify; seed verified relationships for demo data.
5. **Recommendation service:** `server/services/pathwayRecommendationService.js`. Inputs: student profile, all published courses, eligibility evaluations, pathway edges. Outputs the three categories plus `needsInformation`/`notEligible`. Use manual edges first; deterministic fallback (award hierarchy + field compatibility) only when no edges exist, marked `inferred: true`. Exclude lower-level courses from "recommended next steps"; place same-level/adjacent eligible in "alternative pathways".
6. **API contract and validation:** Validate request body with a schema (qualification enum, conditional fields, numeric bounds). Response includes `recommendedNextSteps`, `allEligibleCourses`, `alternativePathways`, `needsInformation`, `notEligible`, counts, and per-course reasons/missing/rejection reasons. Keep backwards-compatible aliases if needed during migration.
7. **Data and seeding:** Non-destructive upsert seeding; migrate legacy documents; correct seed data (structured A/L entry requirements for Bachelor degrees, remove `"Any"` where specific fields required, correct PhD/Master prerequisites, remove HND→Master unless intended, fix broad/specific stream requirements, accurate awardingBody). Add a validation script that flags configured courses with contradictory/unsupported requirements.
8. **Results page:** Implement three explicit sections (Recommended Next Steps, All Eligible Courses, Alternative Pathways), surface `needsInformation` prompts for higher-level courses, show rejection reasons in All Levels/optional details, fix award-level sort, remove fabricated ratings, add navigation entry and error handling.
9. **Testing:** Unit matrix for every requirement type and outcome; seed-driven profile matrix (six profiles above); API tests for auth/campus/admin and approval; recommendation service tests for configured/inferred pathways; frontend tests for grouping/sorting and category rendering; remove the unreachable-suggestion stub or replace with reachable behavior.

---

# I. Implementation Roadmap (Dependency-Aware; Not Implemented)

1. **Phase 0 — Contracts and decisions (no schema/API changes yet)**
   - Agree on qualification level enum (including Postgraduate Diploma/Master/PhD), minimum entry level semantics, `Any` field semantics, free-text policy, stream/subject taxonomy, and pathway relationship shape.
   - Document the target API response contract (three categories + needs-info/not-eligible).
   - Dependencies: none.

2. **Phase 1 — Eligibility engine extraction and correctness fixes**
   - Move `evaluate*` functions into `server/services/eligibilityEngine.js`; preserve current behavior with characterization tests for structured cases.
   - Implement minimum qualification/award gating; stop asking O/L/A/L for GPA; explicit over-qualification policy; fix field/`"Any"` and `requiredField`; enforce or flag free-text; canonical stream/subject matching; strict input validation; return rejection reasons.
   - Update controller to call the service; add outcome tests for all requirement combinations and the six seed profiles.
   - Dependencies: Phase 0 decisions.

3. **Phase 2 — Course schema and data model expansion + non-destructive migration**
   - Extend `Course` schema (publication lifecycle, minimum level, structured requirement fields, verification flags, owner) and add `EducationPathway` model.
   - Write migration utilities and update `seed.js`/`seednew.js` data: structured A/L requirements for Bachelors, corrected field restrictions (remove `"Any"` where specific), fixed Master/PhD prerequisites, corrected `awardingBody`, verified demo pathway edges; make seeding idempotent/upsert with explicit reset flag.
   - Update schema/migration/seed tests; ensure existing admin content is preserved on re-seed.
   - Dependencies: Phase 1 interface decisions (schema fields defined in Phase 0).

4. **Phase 3 — Campus ownership and approval workflow**
   - Add campus/institution user role and ownership on institutions/courses; enforce role-based API authorization; public/matching queries filter `status: "published"`.
   - Build/update admin and campus course management UI: fix conditional requirement editors, add submit/review/publish/reject actions and validation messages.
   - Add permission/CRUD/workflow tests.
   - Dependencies: Phase 2 schema.

5. **Phase 4 — Pathway relationship authoring and recommendation service**
   - Build admin/campus UI and API for pathway edges (source qualification/course → target course, type, priority, conditions, verification).
   - Implement `pathwayRecommendationService.js` consuming eligibility output + edges; deterministic inference fallback clearly marked; generate Recommended Next Steps, All Eligible Courses, Alternative Pathways, Needs Information, Not Eligible.
   - Replace inline rank-based `nextStep`/dead `suggestions`; update response contract and backward compatibility.
   - Add service tests (configured edges, inferred fallback, same-level alternatives, missing info, no false positives).
   - Dependencies: Phase 1 eligibility service, Phase 2 pathway model, Phase 3 published-course filtering.

6. **Phase 5 — Form and results page alignment**
   - Update student form: dynamic required/described fields, remove misleading "Optional" labels, add postgraduate current qualifications if in scope, client-side validation, error feedback.
   - Update results page: render three categories as specified, show needs-info prompts and rejection reasons, fix group sort, remove fake ratings, persist/share results if desired, add navigation link.
   - Add frontend tests (group sorting, categories, missing-info rendering) and end-to-end/API integration checks.
   - Dependencies: Phase 4 response contract; Phase 1 validation.

7. **Phase 6 — Hardening and operations**
   - Performance: limit fields/query projection, cache published course/eligibility metadata if scale requires; pagination for All Levels if catalogue grows.
   - Monitoring/logging for engine outcomes and data-quality validation (courses with missing/contradictory requirements); cleanup of stale docs (`pathway.md`, README) and unused endpoint (`/levels`) or derive from schema.
   - Dependencies: Phases 1–5.

---

## Appendix: Key File / Function Index

| File | Relevant lines / symbols |
|---|---|
| `server/controllers/careerPathwayController.js` | `OUTCOMES` 3-7; `mergeOutcome` 15-23; `streamMatches` 61-77; `evaluateOLRequirements` 136-184; `evaluateALRequirements` 190-268; `evaluateQualificationTypeRequirement` 270-281; `evaluateQualificationNameRequirement` 283-301; `evaluateAwardingBodyRequirement` 311-337; `evaluateCreditsRequirement` 339-355; `evaluateQualificationLevelRequirement` 357-372; `evaluateGPARequirement` 374-391; `evaluateFieldRequirement` 393-410; `resolveAcceptedFields` 420-429; `hasConfiguredRequirements` 431-453; `getRequirementsStatus` 461-468; `evaluateCourseRequirements` 475-641; `matchCourses` 648-810; `getEducationLevels` 812-819 |
| `server/models/Course.js` | `AWARD_LEVELS` 3-12; `QUALIFICATION_TYPES` 14; `AL_STREAMS` 16-27; `FIELDS_OF_STUDY` 29-39; `entryRequirementsSchema` 52-141; `courseSchema` 143-237 |
| `server/models/User.js` | roles 20-24 |
| `server/models/Institution.js` | schema 3-48 (no owner user) |
| `server/routes/course.js` | admin-only mutations 18-22 |
| `server/routes/institution.js` | admin-only mutations 18-22 |
| `server/controllers/courseController.js` | `getCourses` 4-19; `createCourse` 44-96; `updateCourse` 98-112; `deleteCourse` 114-124 |
| `server/middleware/auth.js` | `verifyToken` 4-24; `requireRole` 26-33 |
| `client/src/pages/CareerPathway.jsx` | qualification options 9-15; payload 137-155; `isStepValid` 176-185; optional labels 389, 436, 466, 487, 500, 509, 521 |
| `client/src/pages/CareerPathwayResults.jsx` | state 9-15; `levelRank` 42-54; nextStep/allLevels 57-64; grouping 67-72; inverted sort 74-86; toggle 166-203; cards/status 224-326; empty states 329-431; requirements modal 598-718 |
| `client/src/pages/admin/ManageCourses.jsx` | field lists 7-90; payload 255-311; O/L condition 694; A/L condition 731-735; higher-ed condition 815-948 |
| `server/scripts/seed.js` | course list 627-968; defaults 561-626; `buildCareerPathwayCourses` 624-975; destructive seed 977-989 |
| `server/scripts/seednew.js` | course list 468-821; destructive seed 830-842 |
| `server/tests/careerPathwayController.test.js` | suggestion stub test 228-256; nextStep/allLevels test 1837-1921 |
| `server/tests/courseSchema.test.js` | seed structure tests 249-374 |
| `pathway.md` | Stale description of removed legacy implementation (sections 3-5) |
