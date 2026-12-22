# Discover Your Pathway — UI & End-to-End Manual Testing Guide (With Test Data)

Use this checklist to test every feature and fix (**P1–P19**) one by one in the running application, using the exact test data below.

---

## Prerequisites

1. Start the backend and frontend servers (`start.cmd` or `npm run dev` in `server/` and `client/`).
2. Seed the database safely (non-destructive):
   ```bash
   cd server
   npm run seed
   ```
3. Open `http://localhost:5173` in your browser.
4. **Demo Accounts:**
   - **Admin:** `admin@skills2career.lk` / `Admin@123`
   - **Seeker:** `seeker1@test.com` / `Test@123`
   - **Employer:** `employer1@test.com` / `Test@123`

---

## Test 1 — Homepage Navigation (P18)

- **Where:** `http://localhost:5173/`
- **Test Data:** No login required.
- **Steps:**
  1. Scroll to the Hero section cards.
  2. Verify the **Career Pathway** card (`"Discover courses and programs you qualify for based on your education."`) is visible.
  3. Click **Career Pathway**.
- **Expected Result:** Navigates to `/career-pathway`.

---

## Test 2 — Student Form Labels & Postgraduate Options (P7, P18)

- **Where:** `/career-pathway`
- **Test Data:** Check Step 1 and Step 2 for each qualification type:
  - `O/L (Ordinary Level)` → label reads `Subjects Passed (Recommended — required by some courses)`
  - `A/L (Advanced Level)` → label reads `A/L Subjects Passed (Recommended — required by some courses)`
  - `Diploma`, `HND`, `Bachelor's Degree`, `Postgraduate Diploma`, `Master's Degree`, `PhD / Doctorate` → labels read:
    - `Qualification Name (Recommended — required by top-up courses)`
    - `GPA (Required for GPA-based courses)`
    - `Awarding Body (Required by some courses)`
    - `Credits (Required by credit-gated courses)`
    - `Qualification Level (Required by SLQF/NVQ-gated courses)`
- **Expected Result:** All 8 qualification levels appear in Step 1 and no misleading `(Optional)` labels remain on required/recommended fields.

---

## Test 3 — O/L Student Matching & No False GPA Prompts (P2, P11)

- **Where:** `/career-pathway` → `/career-pathway/results`
- **Test Data:**
  - **Current Qualification:** `O/L (Ordinary Level)`
  - **Number of O/L Passes:** `6 passes`
  - **Subjects Passed:** `Mathematics`, `English`
- **Steps:** Fill the above and click **Find Courses**.
- **Expected Result:**
  - **Recommended Next Steps** includes eligible O/L-entry courses such as:
    - `Diploma in Business Management` (BCAS)
    - `Foundation in IT` (BCAS)
    - `Certificate in English for Careers` (ESOFT — Open Entry)
  - **Needs Information** does **not** show `"GPA is required"` on Bachelor courses.
  - `BSc (Hons) Engineering`, `BSc in Nursing`, and postgraduate courses are **not** in **All Eligible Courses**.

---

## Test 4 — A/L Commerce Student Matching (P5, P11)

- **Where:** `/career-pathway` → `/career-pathway/results`
- **Test Data:**
  - **Current Qualification:** `A/L (Advanced Level)`
  - **A/L Stream:** `Commerce`
  - **Number of A/L Passes:** `3 passes`
  - **A/L Subjects Passed:** `Accounting`, `Economics`, `Business Studies`
- **Steps:** Fill the above and click **Find Courses**.
- **Expected Result:**
  - **Recommended Next Steps** includes `HND in Business` (Royal Institute) without asking for GPA.
  - `BSc (Hons) Engineering` and `BSc in Nursing` are **not** in **All Eligible Courses**.

---

## Test 5 — A/L Science Broad Stream & Subject Normalization (P15)

- **Where:** `/career-pathway` → `/career-pathway/results`
- **Test Data A (Broad Science — Physical):**
  - **Current Qualification:** `A/L (Advanced Level)`
  - **A/L Stream:** `Science`
  - **Number of A/L Passes:** `3 passes`
  - **A/L Subjects Passed:** `Combined Mathematics`, `Physics`, `Chemistry`
- **Test Data B (Biological Science):**
  - **Current Qualification:** `A/L (Advanced Level)`
  - **A/L Stream:** `Biological Science`
  - **Number of A/L Passes:** `3 passes`
  - **A/L Subjects Passed:** `Biology`, `Chemistry`, `Physics`
- **Expected Result:**
  - **Test Data A:** Broad `Science` stream satisfies `BSc (Hons) Engineering` (`Physical Science` + `Combined Mathematics` + `Physics`), while `BSc in Nursing` is **not** eligible. (Note: if `BSc (Hons) Engineering` has `otherRequirements` in the seed, it appears in **Needs Information** for manual verification rather than `Not eligible`.)
  - **Test Data B:** Matches `BSc in Nursing` requirements and rejects `BSc (Hons) Engineering`.
  - Verify `"Biosystems Technology"` appears with consistent spelling in the A/L subject chips.

---

## Test 6 — Free-Text `otherRequirements` Manual Verification (P1)

- **Where:** `/career-pathway` → `/career-pathway/results`
- **Test Data:**
  - **Current Qualification:** `A/L (Advanced Level)`
  - **A/L Stream:** `Commerce`
  - **Number of A/L Passes:** `2 passes`
  - **A/L Subjects Passed:** `Accounting`, `Economics`
- **Steps:** Submit and open the **Needs Information** tab.
- **Expected Result:**
  - `HND in Computing` (BCAS, which has `alPasses: 2` + `otherRequirements: "Pass in Mathematics at O/L"`) appears under **Needs Information** with `"Manual verification required: Pass in Mathematics at O/L"` — it does **not** auto-qualify into **Recommended Next Steps** or **All Eligible Courses**.

---

## Test 7 — Field-of-Study Enforcement & Over-Qualification Protection (P2, P4)

- **Where:** `/career-pathway` → `/career-pathway/results`
- **Test Data A (Diploma in IT):**
  - **Current Qualification:** `Diploma`
  - **Qualification Name:** `NIBM Diploma`
  - **Field of Study:** `IT / Computing`
  - **GPA:** `2.8`
  - **Awarding Body:** `NIBM`
  - **Credits:** `120`
  - **Qualification Level:** `SLQF 5`
- **Test Data B (Pearson HND in IT):**
  - **Current Qualification:** `HND`
  - **Qualification Name:** `Pearson HND`
  - **Field of Study:** `IT / Computing`
  - **GPA:** `2.8`
  - **Awarding Body:** `Pearson`
  - **Credits:** `240`
  - **Qualification Level:** `SLQF 5`
- **Expected Result:**
  - **Test Data A:** `BSc (Hons) Engineering` and `BSc in Nursing` do **not** appear as eligible (A/L subject prerequisites are not bypassed). `BSc (Hons) Business Management` (requires `Business / Management`) does **not** match `IT / Computing`.
  - **Test Data B:** `BSc (Hons) Information Technology` (ICBT Top-Up) matches `IT / Computing`, while `BSc (Hons) Business Management` (BCAS Top-Up) is rejected due to field mismatch.

---

## Test 8 — Postgraduate Progression (P7)

- **Where:** `/career-pathway` → `/career-pathway/results`
- **Test Data A (Bachelor's Holder):**
  - **Current Qualification:** `Bachelor's Degree`
  - **Qualification Name:** `General Bachelor's Degree`
  - **Field of Study:** `IT / Computing`
  - **GPA:** `3.0`
  - **Awarding Body:** `SLIIT`
  - **Credits:** `120`
  - **Qualification Level:** `SLQF 6`
- **Test Data B (Master's Holder):**
  - **Current Qualification:** `Master's Degree`
  - **Qualification Name:** `MSc in Information Technology`
  - **Field of Study:** `IT / Computing`
  - **GPA:** `3.4`
  - **Awarding Body:** `SLIIT`
  - **Credits:** `60`
  - **Qualification Level:** `SLQF 10`
- **Expected Result:**
  - **Test Data A:** Evaluates postgraduate courses (`Postgraduate Diploma in Data Science`, `MSc in Business Analytics`, etc.).
  - **Test Data B:** Submits cleanly without 400 validation errors; only `PhD`-level courses appear in **Recommended Next Steps**.

---

## Test 9 — Results Categories, Sorting, Persistence & No Fake Ratings (P11, P13, P18)

- **Where:** `/career-pathway/results` (using Test Data A from Test 7 or Test 8)
- **Steps:**
  1. Check all 5 tabs:
     - **Recommended Next Steps**
     - **All Eligible Courses**
     - **Alternative Pathways**
     - **Needs Information**
     - **All Courses (Status)**
  2. Check group headers order from top to bottom.
  3. Inspect course cards for ratings vs real metadata.
  4. Press **F5 / Refresh** on `/career-pathway/results`.
- **Expected Result:**
  - Groups are ordered highest-first (`PhD` → `Master` → `Postgraduate Diploma` → `Bachelor` → `HND` → `Diploma` → `Certificate` → `Foundation`).
  - No fake `4.7` star rating appears; cards show real `awardingBody`, `studyMode`, and primary `matchedBecause` reason.
  - Refreshing the page preserves the results via `sessionStorage`.

---

## Test 10 — API Error Handling (P18)

- **Where:** `/career-pathway`
- **Test Data:** Any valid profile (e.g., `O/L`, `6 passes`), with backend server stopped.
- **Steps:** Stop the backend server on port `5000` and click **Find Courses**.
- **Expected Result:** A red error banner displays `"Unable to match courses right now. Please check your inputs and try again."` above the submit button. (Restart the backend afterward.)

---

## Test 11 — Admin Course Requirement Configuration (P6, P14, P17)

- **Where:** `/admin/courses` (login with `admin@skills2career.lk` / `Admin@123`)
- **Test Data:**
  - **Edit existing course:** `Diploma in Business Management` (BCAS)
  - **Create test course:**
    - **Name:** `BSc (Hons) Data Engineering`
    - **Institution:** `SLIIT`
    - **Award Level:** `Bachelor`
    - **Minimum Qualification:** `A/L or higher`
    - **Accept higher qualifications:** Checked
    - **Accepted Fields:** Click `IT / Computing`
- **Steps:**
  1. Edit `Diploma in Business Management` → verify **Min O/L Passes Required** (`6`) and **Mandatory Subjects** (`Mathematics`, `English`) are visible even though `qualificationTypes` is empty.
  2. Click **Add Course**, toggle **Open Entry** on → verify structured fields collapse with `"Open entry is enabled — all other admission requirements are cleared when saved."`
  3. Toggle **Open Entry** off, click `IT / Computing` in **Accepted Fields** → verify `"Any"` is automatically deselected.
  4. Verify `"Any"`, `"Postgraduate Diploma"`, `"Master"`, and `"PhD"` are selectable in **Accepted Qualification Types**.

---

## Test 12 — Admin Course Approval Workflow UI (P8)

- **Where:** `/admin/courses` (logged in as `admin@skills2career.lk` / `Admin@123`)
- **Test Data (API submission or admin status check):**
  - Check existing courses show `published` status badges in the table.
  - To test a `submitted` course from a campus account (optional API check via Postman/Thunder Client/curl):
    - Create/assign a `campus` user and set `owner` on an Institution, `POST /api/courses` (creates `draft`), then `POST /api/courses/:id/submit` (sets `submitted`).
- **Steps:**
  1. In `/admin/courses`, locate the `submitted` or `draft` course.
  2. Click **Approve** (or **Reject** and enter `"Missing A/L stream details"`).
- **Expected Result:**
  - **Approve** changes status badge to `published` and makes the course visible on `/career-pathway`.
  - **Reject** changes status badge to `rejected` and keeps it hidden from `/career-pathway`.

---

## Test 13 — Non-Destructive Seeding Verification (P10)

- **Where:** `/admin/courses` + Terminal (`server/`)
- **Test Data:**
  - **Custom Course Name:** `Custom Admin Test Diploma`
  - **Institution:** Any institution (e.g., `BCAS Campus`)
  - **Award Level:** `Diploma`
  - **Open Entry:** Checked
- **Steps:**
  1. Create `Custom Admin Test Diploma` in `/admin/courses`.
  2. Run `npm run seed` in `server/` (without `--reset`).
  3. Refresh `/admin/courses` and search for `Custom Admin Test Diploma`.
- **Expected Result:** `Custom Admin Test Diploma` is still present and untouched.
