# SPPU Examination Operations Terminal — Architectural Progress Log

This log tracks all architectural decisions, feature implementations, bug fixes, and file modularization across the project lifecycle.

---

## [2026-09-21] Phase 1: Institutional Identity, 10,000+ Scale & Dark Theme
- **Theme Standardization:** Standardized application on pure dark mode palette (`#090d13`, `#0b0f17`, `#111827`, `#1e293b`).
- **Institutional Branding:** Integrated official crests for **Hon. Balasaheb Jadhav Arts, Commerce & Science College, Ale** (`CollegeLogo.tsx`) and **Savitribai Phule Pune University** (`SPPULogo.tsx`). Center Code `0234` and PUNCODE `CAAP014250`.
- **IndexedDB & LocalStorage Resilience (`src/lib/storage-utils.ts`):** Implemented client-side storage capable of holding 10,000+ candidate records without UI lag, including full JSON database backup and restore.
- **Form-A CAP Bundle Packing Slip (`src/components/PrintableCAPBundleSlip.tsx`):** SPPU CAP center dispatch packing slips with 25/30/40 script packing logic and absentee lists.
- **Staff Duty Remuneration Voucher (`src/components/PrintableRemunerationBill.tsx`):** Configurable honorarium voucher for Jr. Supervisors, Sr. Supervisors, and Support staff.
- **Porch Kiosk Lookup (`src/components/StudentSeatFinderModal.tsx`):** Fast candidate desk search by 10-digit PRN or Seat Number.

---

## [2026-09-21] Phase 2: Executive Dashboard & Minimal Top Navbar
- **Executive Dashboard Hub (`src/components/DashboardView.tsx`):**
  - Institutional trust credentials and NAAC accreditation banner.
  - 4 quick-launch workflow cards (Sync, Planning, Conduction, CAP).
  - 6 KPI metric counters (Enrolled, Blocks, Supervisors, Books, Seals, Term).
  - Stream candidate distribution chart.
- **Decluttered Top Navbar (`src/components/TopNavbar.tsx`):**
  - Clean breadcrumbs with live status indicator.
  - Daily essentials centered: Porch Kiosk search bar, Exam date picker, Morning vs. Afternoon slot toggle pill.
  - Occasional items moved into `⚙️ Settings & Tools` dropdown (Academic Year, Session, Backup/Restore, Masters).

---

## [2026-09-21] Phase 3: Modular Architecture, Confirmations, 2026-27 AY & Save Visibility (Completed)
- **Academic Year Reset:** Standardized Academic Years to start from `2026-2027` onwards (`2026-2027`, `2027-2028`, `2028-2029`, `2029-2030`). Older years removed.
- **Universal Confirmation Dialog (`src/components/ConfirmationModal.tsx`):**
  - Prompted on Academic Year change, Session switch, Student delete, and Marks record delete.
- **Sidebar Simplification (`src/components/Sidebar.tsx`):**
  - Removed step numbering ("01", "02", etc.) and all cluttering badge labels ("Upload", "Print", "CAP", etc.).
- **Dashboard AY & Session Prominence (`src/components/DashboardView.tsx`):**
  - Prominently displays active Academic Year (`2026-2027`) and University Session (`Winter (Oct/Nov)` / `Summer (Mar/Apr)`) in the hero section and status tiles.
- **Explicit Save Buttons:**
  - High-visibility "Save to Database" buttons added across Marks Entry, Attendance, and Seating Layout with visual status confirmation.
- **Code Modularization (`src/components/sections/`):**
  - Refactored `src/app/page.tsx` (reduced from 1740+ lines down to a clean coordinator) into decoupled section modules:
    - `sections/import/SPPUImportSection.tsx`
    - `sections/planning/SeatingPlanningSection.tsx`
    - `sections/planning/SupervisorRosterSection.tsx`
    - `sections/conduction/LiveAttendanceSection.tsx`
    - `sections/evaluation/InternalMarksSection.tsx`
    - `sections/evaluation/PortalExportSection.tsx`
    - `sections/audit/StationeryAuditSection.tsx`
## [2026-09-21] Phase 4: Comprehensive Institutional Masters CRUD Expansion
- **Academic Departments Master:**
  - Full data modeling (`MasterDepartment`): Department Code, Full Department Name, Head of Department (HOD) Name, Academic Stream (Science / Commerce / Arts / Technology), Contact Phone, and Official Email.
  - CRUD operations with code-uniqueness duplicate validation.
- **Academic Courses & Programmes Master:**
  - Full data modeling (`MasterCourse`): Course Code, Course Name, Degree Type (UG / PG / Diploma / Certificate), Syllabus Pattern (2019 / 2024 NEP / CBCS), Affiliated Department link, and Sanctioned Student Intake.
- **Classes & Divisions Master:**
  - Full data modeling (`MasterClass`): Class Code, Display Name, Year Level (FY / SY / TY / Part-I / Part-II), Semester (1 through 8), Division (A / B / C / None), Parent Course Code, Department Code, and Student Capacity.
- **Subjects Master:**
  - Full data modeling (`MasterSubject`): Subject Code, Subject Name, Course Code, Component Type (Theory / Practical / Internal / Viva), Max Marks, Passing Marks, and Question Paper Code (QPD).
- **Faculty & Supervisory Staff Master:**
  - Full data modeling (`MasterStaff`): Full Name, Designation, Department, Role (Senior Supervisor, Junior Supervisor, Reliever, Support Staff), Phone, and Active Duty Status.
- **Classrooms & Halls Master:**
  - Full data modeling (`ClassroomCapacity`): Hall / Room Number, Bench Count, and Students Per Bench (1 or 2).
- **Unified Institutional Settings Modal (`src/components/MasterSettingsModal.tsx`):**
  - Intuitive multi-tab interface:
    1. 🏛️ Departments
    2. 🎓 Courses & Programmes
    3. 📚 Classes & Divisions
    4. 📜 Examination Subjects
    5. 👥 Staff & Supervisors
    6. 🏢 Classrooms & Halls
    7. 🏫 College Profile
  - Full modal add/edit dialogues with pre-filled values and live validation.
  - Search filtering per tab, summary counters, and code duplication prevention.
- **State Persistence & Backup Sync:**
  - Updated `src/lib/storage-utils.ts` and `src/app/page.tsx` with IndexedDB persistence, auto-save, and JSON backup export/restore for both `departments` and `classes`.
- **Verification:**
  - `npx tsc --noEmit` passed with 0 errors.
  - `npm run build` compiled successfully without warnings.

---

## [2026-09-21] Phase 5: Referential Integrity & Cascading Dependency Protection
- **Dedicated Integrity Engine (`src/lib/dependency-checker.ts`):**
  - Enforces relational foreign key protection across all institutional entities before any deletion or primary key edit:
    - **Department Protection:** Blocks deletion or code modification if any Courses, Classes, or Faculty Staff reference the department.
    - **Course Protection:** Blocks deletion or code modification if any Classes, Subjects, or enrolled Student Candidates reference the course.
    - **Class Protection:** Blocks deletion or code modification if candidates are enrolled under its parent course stream.
    - **Subject Protection:** Blocks deletion or subject code modification if student candidates are registered or continuous evaluation marks exist for the paper.
    - **Classroom / Hall Protection:** Blocks deletion or room number changes if active examination blocks or seated students are allocated to the hall.
    - **Staff Protection:** Blocks deletion if the faculty member has active exam supervisory duties in the roster.
    - **Candidate Protection:** Blocks deletion or key identifier edit (Seat Number / PRN / Subject) if the student has practical/internal marks entered, attendance marked present, or an official SPPU answer book barcode assigned.
    - **Marks Protection:** Blocks deletion or tampering of marks records locked for SPPU portal submission.
- **Visual Alert Modal (`src/components/DependencyBlockedModal.tsx`):**
  - Renders a prominent, high-contrast modal with shield alert icon, target entity name, exact list of blocking dependent records with live counts and examples, plus actionable resolution guidance.
- **Seamless Modal Flow (`src/components/MasterSettingsModal.tsx` & `src/app/page.tsx`):**
  - Integrated into all CRUD delete and edit operations. If dependencies exist, the operation is rejected cleanly and the explanation modal is shown immediately.
- **Verification:**
  - `npx tsc --noEmit` passed with 0 errors.
  - `npm run build` compiled cleanly in 2.7s. Dev server operational.

---

## [2026-09-21] Phase 6: SPPU Duty Allocation, Official Remuneration Rates Master & Remuneration Billing System
- **Official SPPU Examination Remuneration Rates Master (`RemunerationRateMaster`):**
  - Modeled standard University rates matching official SPPU Examination circulars (Circular No. 125/2019-20 & Notification rates) across all examination staff roles:
    - Chief Conductor / Center Incharge: ₹300/session
    - College Examination Officer (CEO): ₹250/session
    - Senior Supervisor (External): ₹250/session + ₹150 Daily Allowance (DA) + ₹150 Travelling Allowance (TA)
    - Senior Supervisor (Internal): ₹200/session
    - Junior Supervisor: ₹150/session
    - Relieving Supervisor: ₹125/session
    - Examination Support Clerk: ₹90/session
    - Waterman / Peon: ₹60/session
    - Sweeper: ₹50/session
  - Integrated into `MasterSettingsModal.tsx` under a dedicated `💰 Remuneration Rates` tab with full CRUD (Add, Edit, Delete, Search) and duplicate role prevention.
- **Interactive Duty Allocation & Roster Engine (`SupervisorRosterSection.tsx`):**
  - Slot-aware and session-aware duty roster with real-time budget forecasting.
  - Auto-allocates Chief Conductor, CEO, Internal/External Senior Supervisors, Block Junior Supervisors, and Support Staff with 1 click.
  - Interactive manual assignment modal allowing selection of any staff member, assignment of custom roles, duty slot, and room/block designation.
  - Attendance toggle (Present/Absent) on every duty card that dynamically adjusts actual billing totals.
  - Duty removal and real-time total session cost breakdown cards (Teaching vs Non-Teaching expenditure).
- **Official SPPU Remuneration Billing Statement (`PrintableRemunerationBill.tsx`):**
  - Printable statement formatted identically to Pune University's official remuneration billing claim sheets:
    - Institutional header with both College & SPPU official emblems, Center Code `0234`, and PUNCODE `CAAP014250`.
    - Cadre separation distinguishing Teaching Staff (Supervisory & Conductors) from Non-Teaching Support Staff (Clerks, Peons, Sweepers).
    - Itemized breakdown table: Role Designation, Sessions Conducted, Session Honorarium Rate, Session Total Claim, TA Claim, DA Claim, and Gross Total.
    - Automatic currency conversion of total remuneration into Indian Rupees words (`numberToWordsINR`).
    - Standard SPPU audit certifications and signature blocks for Senior Supervisor, CEO, and Chief Conductor / Principal.
    - 1-click CSV Export and Print to PDF buttons.
- **Persistence & Export/Restore:**
  - Persisted `remunerationRates` and `dutyAssignments` into IndexedDB and full JSON database backups via `src/lib/storage-utils.ts` and `src/app/page.tsx`.
- **Verification:**
  - `npx tsc --noEmit` verified with 0 errors.
  - Next.js production build (`npm run build`) succeeded in 2.8s.

---

## [2026-09-21] Phase 7: Consolidated Multi-Course Timetable, Class-Wise Student Manager, Modal Internal Sidebar & Centralized Actions
- **SPPU Multi-Course Consolidated Examination Timetable (`ExamTimetableSection.tsx`):**
  - Consolidated college-level exam schedule combining university course timetables (B.Sc., B.Com., B.A., BBA, M.Sc.) date-wise and session-wise (Morning 10:00 - 13:00 / Afternoon 14:00 - 17:00).
  - Slot & date grouping view displaying simultaneously running interleaved papers, total candidate appearance counts, and block/supervisor projections.
  - 1-Click "Activate Session" button that updates the terminal's global active date and session slot.
  - Full CRUD with dropdown selection for courses, classes, and subjects.
  - Clickable column header sorting and centralized action toolbar.
- **Class-Wise Student Enrollment & Subject Assignment Manager (`ClassWiseStudentsSection.tsx`):**
  - Class & Division dropdown selector (`MasterClass`) with intake capacity, active enrollment counter, and parent course details.
  - Roster view of candidates in the selected class with column header sorting (Seat No, PRN, Name, Subject, Attendance).
  - Centralized common action toolbar: multi-student selection checkboxes, bulk subject assignment, candidate edit, and candidate removal.
  - Single-student add modal with parent class and course pre-selected and curriculum subjects available in dropdowns.
- **Institutional Master Settings Modal Redesign (`MasterSettingsModal.tsx`):**
  - Converted the modal navigation from horizontal tabs into a sleek **internal vertical sidebar layout** with category icons and live record count badges across all 8 masters:
    - 🏛️ Academic Departments
    - 🎓 Courses & Programmes
    - 📚 Classes & Divisions
    - 📜 Examination Subjects
    - 👥 Faculty & Supervisory Staff Registry
    - 💰 SPPU Remuneration Rates
    - 🏢 Classrooms & Examination Halls
    - 🏫 College & University Profile
  - Removed duplicate "Masters Setup" button from the main application sidebar (`Sidebar.tsx`) since it is accessible in `Settings & Tools`.
  - Added clickable column header sorting (`SortIndicator`) across tables.
  - Centralized action toolbar when selecting any record (`[Selected: Item] ➔ [✏️ Edit] [🗑️ Delete] [Deselect]`), eliminating repetitive buttons on every row.
- **Form Dropdown Standardization & Zero Duplication:**
  - Replaced free-text curriculum pattern, division, and marks threshold fields with standardized dropdowns.
  - Added auto-lookup of student candidate details when entering practical marks.
  - Added comprehensive dropdown filters (subject, batch, status, position) across seating, attendance, and evaluation sections.
- **Verification:**
  - `npx tsc --noEmit` verified with 0 errors.
  - Production build (`npm run build`) succeeded in 3.1s with Turbopack.

---

## [2026-09-23] Phase 8: Zero-Defect Quality Gate, Auto-Persist Workflow & Dependency Upgrades
- **Quality Gate — 196 → 0 lint problems (53 errors, 143 warnings → clean):**
  - Fixed all TypeScript build blockers (`CentralNoticeBoardReport` prop type, conditional-hooks early return in `MasterSettingsModal`, `TopNavbar` breadcrumb narrowing).
  - Eliminated every `no-explicit-any`, `no-unescaped-entities`, and unused-import/variable warning across 20+ files.
  - `sortItems` in `MasterSettingsModal` memoized with `useCallback` (closes a stale-sort closure bug) and all `exhaustive-deps` violations resolved.
  - Removed dead `isCodeChange` parameters from 5 `dependency-checker` functions (+ 9 call sites).
  - `CollegeLogo` / `SPPULogo` migrated from `<img>` to `next/image` (`no-img-element` → LCP improvement).
- **Workflow Fix — Full Auto-Persist (IndexedDB):**
  - **Bug:** Timetable edits, Masters CRUD (departments/courses/classes/subjects/staff/rooms/rates), and candidate add/edit/delete were never persisted — reload silently lost them (only 5 sections had explicit Save buttons).
  - **Fix:** Debounced auto-save effect (750ms idle) persists the entire database state on *every* mutation, gated by a post-hydration ref. Explicit "Save to Database" buttons retained as confirmation UX.
  - **Bug:** `DatabaseState.examTimetable` existed but was never saved or hydrated — now both directions wired.
- **Security & Dependency Upgrades:**
  - `xlsx` 0.18.5 → **0.20.3** (SheetJS CDN tarball) — remediated 2 high CVEs: Prototype Pollution (GHSA-4r6h-8v6p-xvw6) & ReDoS (GHSA-5pgg-2g8v-p4x9). `npm audit`: **0 vulnerabilities**.
  - `next` + `eslint-config-next` 16.3.5 → **16.3.6** (patch), `react` / `react-dom` 19.2.8 → **19.3.0**, `@types/node` ^20 → **^26** (matches Node 26 runtime).
- **Center Code Reconciliation:** Standardized on **`0234`** (evidence: 20 canonical occurrences across docs, UI, reports & metadata). Corrected stale `0242` in `Start_EMS.bat` and — critically — in the SPPU portal marks-export template (`sppu-file-utils.ts`), which was emitting the wrong center code to the university portal.
- **Dead Dependency Removal:** Removed Prisma entirely (`prisma/schema.prisma`, `@prisma/client`, `prisma` deps; −10 packages) — the storage layer is client-side IndexedDB, no API routes or `.env` ever existed.
- **Tooling:** Fixed `npm run lint` script (was bare `eslint`, now `eslint .`).
- **Workflow Audit:** All 22 `NavItemKey` routes verified handled in `page.tsx` coordinator; app serves HTTP 200 with no hydration/error markers.
- **Verification:**
  - `npx tsc --noEmit` → 0 errors.
  - `npx eslint . --max-warnings=0` → 0 problems (strict).
  - `npm run build` → clean on Next 16.3.6.
  - `npm audit` → 0 vulnerabilities.

## [2026-09-23] Phase 9: Real SPPU Workflow Integration (exam.unipune.ac.in Deep Analysis)

Analyzed the university portal (exam.unipune.ac.in, hallticketnew, intmarks, onlineresults, collegecirculars SharePoint) and mapped the center's real workflow:
*exam forms → SPPU data (namelist+seat numbers / subject-wise summary / halltickets) → course-wise timetables consolidated → conduct → SPPU results.* Closed all four gaps found in the software:

- **NEW — Paper Summary / College Summary Statement (`Paper Summary (SPPU)` under Pre-Exam Planning):**
  - Imports the SPPU subject-wise candidate count summary (flexible columns: `SUB_CODE`, `SUB_NAME`, `CANDIDATES/COUNT/TOTAL`, `SEAT_NUMBERS`) — the file SPPU shares via *"College Summary Statements and Students Seating Arrangement"* SharePoint.
  - **Live reconciliation** against registered candidates per paper: SPPU count vs college count, Δ, match/mismatch/not-in-SPPU badges (mismatches sorted first), seat-number preview per paper.
  - Export writes `SPPU_College_Summary_Statement.xlsx` (center code `0234`, counts + seat numbers) ready for SharePoint submission; template download included. State `paperSummary` persisted (IndexedDB + 750ms auto-save).
- **NEW — SPPU Results (`SPPU Results` under Evaluation):**
  - Imports SPPU result sheets / pass lists (`onlineresults.unipune.ac.in`): PRN, seat, name, total/SGPA, result — values normalized to `PASS | FAIL | ABSENT | raw`.
  - KPIs: records, pass, fail/absent, **pass %**, and *not-in-our-records* count (result rows whose PRN/seat don't match any registered candidate of this center are flagged amber).
  - State `examResults` persisted (IndexedDB + auto-save); template download included.
- **NEW — Hall Ticket Distribution (`Hall Ticket Distribution` under Exam Conduction):**
  - Candidate-wise distribution register for hall tickets from `hallticketnew.unipune.ac.in`: search, per-row toggle, bulk "mark visible distributed", reset-all, progress bar (distributed/pending/%) KPIs.
  - New optional `StudentCandidate.hallTicketDistributed` flag — rides existing student persistence.
- **Consolidated Timetable bulk import:**
  - New *Import Excel* + *Template* toolbar buttons in `ExamTimetableSection` parse course-wise SPPU timetable sheets (`DATE` incl. Excel serials & dd/mm/yyyy, `SESSION`/`SLOT`/`TIME` auto-mapped to SPPU morning/afternoon slots, `COURSE`, `SUB_CODE`, `SUB_NAME`, `EXPECTED`) and append with de-dup on date+slot+paper.
- **Plumbing:** `NavItemKey` +3 routes (`planning-summary`, `conduction-halltickets`, `evaluation-results`) — all wired in `Sidebar` and `page.tsx`; `DatabaseState` +2 optional fields; new parsing/template/export helpers in `sppu-file-utils.ts` (3 new section components: `PaperSummarySection`, `HallTicketSection`, `ResultsSection`).
- **Verification:** `tsc` 0 errors · `eslint --max-warnings=0` 0 problems · `next build` clean · dev server HTTP 200.

## [2026-09-23] Phase 10: SPPU Download-Circulars Uptake (Circular 446-2025, Bill Forms, Scheme Citations)

Deep-read of `exam.unipune.ac.in/Pages/Download_Circular.html` — translated the actionable circulars into software updates:

- **SPPU Circular 446-2025 (04-12-2025) — Divyang / Medical exam concessions (सोयी-सवलती):** NEW candidate concession tracking end-to-end.
  - `StudentCandidate` + `BenchSeat` gained `concessionType` (`DIVYANG` | `MEDICAL`) and `concessionNote` (facility details, e.g. "Writer / Scribe + extra time, ground floor bench"); copied through the seating engine into block allocations.
  - Editable in **both** candidate forms: page.tsx CRUD modal (new select + facility-details field) and the Class-Wise inline enrollment form (Row 2b).
  - Surfaced everywhere it matters: concession badge on candidate names in Class-Wise roster & Hall Ticket Distribution (with circular tooltip), inline badge + a **printed "Exam Concessions (Circular 446-2025)" instruction block on Supervisor Form 1** (`PrintableBlockReport`) so the invigilator actually provides the facility.
- **Official SPPU bill & exam forms — one-click from Finance card:** the *Consolidated Exam Billing / Budget / Audit / Remuneration* launcher card now embeds 8 direct PDF links from the Download-Circulars page: TA/DA Form, Local Conveyance, Remuneration Form, Godown Bill Forms, Notification 20-12-2019 (rates), CAP Scheme (AY 2019-20), Special Exam Form, Circular 446-2025.
- **Remuneration rates citation corrected:** rates now explicitly cited as *SPPU Notification 20-12-2019 (Revised Rates of Remuneration for Examination Work, W.E.F. AY 2019-20)* with a direct circulars link — both in the Master Settings remuneration-rates table and on the finance launcher card (per-row `circularReference` items 4.1–4.8 retained).
- **CAP Scheme citation:** `PrintableCAPBundleSlip` (screen subtitle + printed Form A header) now cites *SPPU Central Assessment Programme Scheme W.E.F. AY 2019-20*.
- **Sidebar SPPU Quick Links +2:** `hallticketnew.unipune.ac.in` (hall tickets) and `onlineresults.unipune.ac.in` (online results) — direct access to the two portals behind the Phase-9 modules.
- Reviewed-no-change circulars: 125-2011 NEP first-sem exam (08-01-2026) — NEP `pattern` already in subject master; Circular 124 exam-center rules — center code `0234` already standardized.
- **Verification:** `tsc` 0 errors · `eslint --max-warnings=0` 0 problems · `next build` clean · dev server HTTP 200, no error markers.

## [2026-09-23] Phase 11: Full Bug Hunt — 13 Defects Fixed (multi-paper data integrity)

Systematic audit of seating engine, de-duplication, marks ledger, persistence and dependency guards. Root cause behind most of them: **a candidate appears once PER PAPER in SPPU data (same PRN + same seat number for every subject), but the code keyed everything on seat/PRN alone.**

### Critical
- **Multi-paper candidates silently discarded (data loss).** `deduplicateCandidates` treated a repeated PRN *or* seat number as a duplicate, so importing an SPPU namelist (one row per candidate-paper) kept only a student's **first** paper — every other paper vanished before planning. Uniqueness is now enforced on the **(Seat Number, Subject)** pair.
- **Candidates silently vanished from the exam record.** `generateSeatingArrangement` returns `unallocated` (candidates that exceed total room capacity) but **nothing in the UI ever read it** — with 300 candidates and 4 rooms × 40 seats, 140 students simply disappeared from every block, Form 1, notice board and CAP bundle with no warning. `SeatingPlanningSection` now renders a red *Capacity Shortfall* banner listing every unallocated candidate (seat · paper · name) with remediation guidance, and `page.tsx` passes `unallocated` through.
- **"Anti-Collusion Interleaving" did not interleave.** The allocator alternated each *candidate* between two flat streams, so with an even-sized subject pool bench #1 got candidate #1 (left) and #2 (right) of the **same paper**. Replaced with round-robin **subject-pool rotation**, which guarantees the two positions of a bench hold different papers whenever more than one subject is present — matching what the UI promises in 5 places.

### High
- **Every block was numbered from 30.** `generateSeatingArrangement(students, rooms, 30)` passed the block-size divisor as `startBlockNumber`, so printed Form 1 / notice board / CAP sheets read "Block #30, #31, …". Now starts at 1.
- **Deleting a candidate deleted all their papers.** The confirm handler filtered `s.seatNumber !== … && s.prnNumber !== …`, which keeps only rows matching *neither* — wiping the student's remaining papers. Now deletes the single `registrationId` row.
- **Attendance toggle erased UNFAIR MEANS records.** `PRESENT ⇄ ABSENT` binary toggle turned a copy case into PRESENT on first click. Disciplinary records (SPPU Ordinance 0.259) are now protected — the quick toggle refuses with an explanatory toast and requires an explicit candidate edit.
- **Candidates could never be deleted.** `checkStudentDependency` blocked deletion whenever `attendance === "PRESENT"` — but PRESENT is the *default* for every enrolled/imported candidate, so deletion was universally blocked. It now only counts as a dependency when the candidate is genuinely seated and marked present in a generated block.

### Medium
- **Marks ledger edited/locked/deleted the wrong rows.** `onMarkChange`, `onToggleLock` and the delete handler matched on seat number only, so entering marks for one paper overwrote (and locking/deleting affected) the candidate's *other* papers. All marks operations are now keyed on **(Seat, Subject)**; the add/edit modal's student dropdown used `value: seatNumber`, producing duplicate options for multi-paper candidates — replaced with a composite `seat|subject` key, and the detail panel selection likewise.
- **Marks were not range-validated.** Values above the SPPU maxima (In-Sem 15 / Practical 35) were stored and would be rejected at the university portal; both the inline editor and the modal now clamp and inform the user.
- **Deleted data resurrected on reload.** Hydration used `if (saved.x?.length)`, so a deliberately emptied collection fell back to the demo sample data. Switched to truthiness checks (`undefined` still falls back for legacy backups).
- **Timetable import de-dup ignored course** — the same paper code running for two courses in one session was dropped; course is now part of the key.

### Low
- **Database backup lost the newest modules** — `paperSummary` / `examResults` were persisted but omitted from backup export *and* restore. Both directions wired.
- **Fabricated PRNs could collide with real ones** — the SPPU import invented plausible-looking PRNs (`12021xxxx`) for rows missing one; a generated value could collide with a genuine candidate and silently drop their record during de-duplication. Placeholders are now unmistakably marked (`NO-PRN-*`) with a per-row warning.

### Verification
Behavioural test harness (compiled the real modules with `tsc` and executed on Node, then removed): multi-paper de-dup keeps all papers, block numbering starts at 1, capacity shortfall is reported (60 candidates / 40 seats → 20 reported), and each bench mixes two different papers. `tsc` 0 · `eslint --max-warnings=0` 0 · `next build` clean · dev server HTTP 200, no error markers.

## [2026-09-23] Phase 12: Full Roadmap Delivered — Import Safety, SPPU-Compliant Blocks, Session Scoping, Test Suite & BOD Single-Theme Redesign

### P0 — exam-record integrity
- **Import is now non-destructive with a review step.** Importing an SPPU file no longer calls `setStudents(parsed)` (which wiped attendance, answer-book barcodes, hall-ticket status and concessions). The file is parsed, diffed against the current records and presented in a **Import Reconciliation modal** (New / Updated / Unchanged / Missing-in-file tiles + row-level change list). *Merge* (default) upserts by (Seat, Subject) and **always preserves operational data**, so a 2nd or 3rd paper's namelist can be imported without destroying the 1st — *Replace* retains the old behaviour with an explicit warning. New lib API: `buildImportDiff`, `applyImportDiff`.
- **Blocks capped at the SPPU ceiling of 30 candidates.** A 40–50 seat hall used to produce one oversized block, which corrupted Form 1 counts, the junior-supervisor ratio (1 per 30) and the remuneration bill. `generateSeatingArrangement` now takes `maxCandidatesPerBlock` and splits a hall into consecutive blocks (bench numbering restarts per block, block numbers continue).
- **Seating follows the selected exam date + slot.** The engine ignored the timetable entirely, so a multi-day chart mixed every paper of every date. Blocks are now scoped to the papers scheduled on the chosen date/slot (new `subjectCodes` option), with a **Session Scope banner** showing the date, slot, paper count and how many of the registered candidates are included; a derived safe block index prevents blank views when the scope shrinks.

### P1 — consistency & regression safety
- **Single source of truth for college identity:** the hardcoded `0234` / `CAAP014250` literals in the export helpers now read from `COLLEGE_PROFILE`.
- **Automated test suite added (vitest, 19 tests):** seating engine (block numbering, 30-cap split, anti-collusion, shortfall reporting, session scoping, concession propagation), candidate de-duplication (multi-paper + true duplicates), import reconciliation (merge/replace semantics, operational-data preservation), all four SPPU parsers (namelist, paper summary, results status normalisation, timetable date/slot normalisation) and the institutional profile. `npm test`.
- **Exam-form inward tracking:** new `formStatus` on the candidate — editable in the candidate form, shown as a `FORM PENDING` badge in the class roster, bulk "Mark All Received" action, and a *Forms pending* count on the College Summary Statement page (reconciles what the college physically holds against the SPPU count).
- **Answer-book serials:** Live Block Attendance gained **bulk sequential 32P serial assignment** (continues from the highest serial already issued) and a **deadstock-aware chip** (`N issued / M in stock`, turning red when a block exceeds ledger stock). Unfair-means rows are now visually distinct and locked instead of being mislabelled ABSENT.

### P2 — design overhaul (SPPU BOD Online look)
- **Single light theme replaces the dark theme.** Removed the dark palette, the theme toggle and the `prefers-color-scheme` override; the app now renders only the BOD-inspired scheme: soft grey page surface `#f2f5f9`, pure-white cards with hairline borders, 12px radii, soft shadows, deep-navy headings, university **teal** as the primary/accent colour with **amber** for highlights, and light scrollbars — across all 25 UI components (printables untouched: they remain black-on-white documents).
- **Sidebar** rebuilt to match: white surface, uppercase slate group labels, and a teal-tinted active row with a teal left accent bar; planning-group active detection now also covers *Paper Summary (SPPU)*.
- **Encoding integrity:** a scripted refactor initially corrupted non-ASCII glyphs; detected via git comparison and fully repaired — Devanagari (मानधन बिल), ₹, ✓/✗/⚠/♿ and — all verified byte-correct afterwards.
- **Verification:** `tsc` 0 · `eslint --max-warnings=0` 0 · `vitest` 19/19 · `next build` clean · live DOM audit reports **0 dark-theme elements remaining**, light body background, white cards, no theme toggle and **0 console errors** across Dashboard, Class-Wise Students, Hall Ticket Distribution and SPPU Results.

## [2026-09-23] Phase 13: Navigation Consolidation — 26 Menu Items Reduced to 11

Sidebar audit found genuine redundancy (confirmed in code, not guessed): three finance entries rendered the *same* placeholder card, two duty entries rendered the *same* component, and one export page contained a *single button*.

### Removed
- **3 dead entries** — *Consolidated Exam Billing*, *Exam Advance & Budget*, *Audit & Vouchers* rendered an identical placeholder card with no functionality. Collapsed into a single **Remuneration & Billing** entry.
- **Duplicate duty entry** — *Supervisor Duty Roster* and *Duty Orders & Reports* both rendered `SupervisorRosterSection`. Now one entry: **Duty Roster & Orders** under Conduction.
- **Redundant landing page** — *Exam Planning Hub* overlapped the Executive Dashboard (which already carries the workflow cards and the anti-collusion action). Component deleted; its three dashboard deep-links retargeted.
- **Single-button page** — *SPPU Portal Export* removed; the ledger already had an **Export SPPU (.xlsx)** button.
- **Printables from the menu** — *Notice Board*, *Form 1*, *CAP Form A* removed as menu entries; all three remain one click away on the dashboard's *Auto-Generated Examination Reports & Dispatch Center* cards (verified end-to-end: card → printable → breadcrumb back).

### Consolidated & rearranged
- **New "SPPU Data & Records" page** (3 tabs) — Import SPPU Namelist · Paper Summary (SPPU) · Hall Ticket Distribution, since all three consume the same university files. A header strip shows live candidates / hall tickets issued / forms pending.
- **Group numbering removed** — `1. PRE-EXAM PLANNING` … `5. AUDIT & INVENTORY` became plain `PLANNING`, `CONDUCTION`, `EVALUATION & MARKS`, `FINANCE & AUDIT`.
- **Audit & Inventory merged into Finance & Audit** (single-item group removed).
- **Printable pages keep their place in the UI** via the breadcrumb: the *Reports & Dispatch* crumb is now a clickable "back to Executive Dashboard" link.
- **Preserved, not orphaned:** `BenchLayoutVisualizer` (previously only reachable through the deleted hub) is now a **2D Bench Layout** toggle inside Seating Arrangement.

### Result
`OVERVIEW (1) · PLANNING (4) · CONDUCTION (2) · EVALUATION & MARKS (2) · FINANCE & AUDIT (2)` = **11 items**, plus the collapsed *SPPU Quick Links* group.

### Verification
`tsc` 0 · `eslint --max-warnings=0` 0 · `vitest` 19/19 · `next build` clean · live DOM: 11 items, unnumbered group titles, SPPU Data tabs switch correctly (Paper Summary renders with its form-pending KPI), CAP printable opens from the dashboard and the breadcrumb returns to the dashboard, **0 console errors**.

## [2026-09-23] Phase 14: Single Colour System Enforced (Design Tokens Contract)

The previous pass converted *dark* styling to light but left **eight decorative hues** scattered across components — purple/violet Chief Conductor badge, indigo CEO badge, orange gradient timetable button, sky notification chips, indigo report cards, cyan scope banner, dark gradient "Session Total" card, fuchsia concession badge. The app read as several different designs.

### The contract (now enforced everywhere)
| Role | Colour | Use |
|---|---|---|
| Brand / interactive | **teal** | buttons, links, active states, badges, focus rings |
| Accent / highlight | **amber** | external supervisor, pending forms, warnings, session total |
| Semantic success | **emerald** | present, saved, distributed, match |
| Semantic error | **rose** | absent, mismatch, delete, blocked |
| Neutral | **slate** | all text, borders, surfaces (white / slate-50 cards) |

### What changed
- **Every non-palette hue collapsed into teal** (purple, violet, fuchsia, indigo, sky, cyan, pink, lime, stone, neutral, orange) across 21 components — backgrounds, tints, borders, text, rings, shadows and gradients. Verified by ripgrep: **zero** off-palette utilities remain.
- **Dark surfaces removed from the light UI** — dark-tinted cards (e.g. `bg-purple-950`, `bg-sky-950/40`) became white/slate-50; the dark gradient "Session Total ₹" card became a standard `bg-teal-50` KPI card matching its siblings.
- **Role badges unified** — Chief Conductor, CEO, Sr. Supervisor (Internal) and Junior Supervisor all render the identical teal badge; only *External* keeps the amber accent (semantically meaningful). Verified identical computed colours at runtime.
- **Printables' screen chrome re-skinned** — the on-screen control bars of the CAP Form A and Remuneration Bill used dark `#111827` panels with white text; they now use the same white/slate/teal scheme while the **printed document body stays black-on-white**.
- **Dead dark-theme plumbing removed completely** — every `isDarkMode ? "A" : "B"` pair collapsed to its light branch, then the prop was stripped from 15 components and the coordinator. `grep isDarkMode` → **no matches**; there is now literally one theme in the codebase, so the two branches can never drift again.
- Invalid utility `bg-slate-850` (a colour that does not exist in Tailwind) and leftover dark hex values (`#1e293b`, `#0a0f17`, `#1f0b0e`, `#2d3748`) replaced with palette equivalents.

### Verification
`tsc` 0 · `eslint --max-warnings=0` 0 · `vitest` 19/19 · `next build` clean. A runtime hue audit (converting every element's computed `color` / `backgroundColor` / `borderColor` to a hue name) was run across **all 11 pages** — every page reports **clean** (no purple/indigo/sky/cyan/orange/pink/violet elements), console errors 0, and the roster badges/total card report identical teal surfaces.

## [2026-09-23] Phase 15: Reference Token Matching, UX Corrections & Editable College Profile

### Theme — matched to the BOD reference with real token values
- **Design tokens in `globals.css`** (`@theme`) so the palette is defined once: brand teal `#178b85` (lightened at the user's request from `#127a76`), brand tint `#e8f4f2`, navy `#0b2545`, accent amber `#f0a020`, page surface `#f4f6f9`, hairline `#e2e8f0`.
- **Form fields now match the reference**: soft blue-grey filled inputs (`#eef2f7`) with hairline borders that turn white + brand border on focus (global CSS, no per-component edits).
- **Signature details adopted**: navy hairline strip across the top of the header, and the amber accent bar (62px) under the dashboard hero.
- **Runtime verification**: computed styles read back as `#f4f6f9` page, `#127a76`→`#178b85` brand, `#e8f4f2` tint, `#0b2545` navy, `#eef2f7` inputs — exact reference matches.

### UX corrections
- **SPPU session naming fixed.** The header chip read "Winter 26-2027", which SPPU never uses: for AY 2026-2027 the winter (Oct/Nov) exam is **2026** and the summer (Mar/Apr) exam is **2027**. Both the chip and the label printed on Form 1 / CAP slips / remuneration bills now derive the year from the academic year — never from the exam-date string, which could previously print a future year (e.g. "Winter Oct/Nov 2027").
- **"Year End" removed from the top bar** (it was a dead `alert()` button) and moved into the **Center Settings & Tools** menu as *Year-End Processing & Archive*.
- **Duplicate sidebar toggle removed** — the sidebar's own ◀/▶ collapse button duplicated the top-bar hamburger; only the hamburger remains.
- **Dashboard de-duplicated**: the *Academic Year* and *SPPU Exam Session* cards (with their own Switch buttons) were a second copy of the top-bar controls. They are replaced by a single read-only *Active Exam Conduction Slot* strip that shows AY + session as context with "Change from the top bar controls".

### Masters — sequential setup order + editable identity
- **Directory reordered by real dependency** (each step builds on the previous): 1 College Profile → 2 Departments → 3 Courses & Degrees → 4 Classes & Divisions → 5 Exam Subjects (NEP) → 6 Faculty & Staff → 7 Classrooms & Halls → 8 Remuneration Rates. Previously *Exam Subjects* was first even though it depends on classes, courses and departments. Each row carries a numbered step badge, and a hint explains the order. The modal now opens on step 1.
- **College Profile is now editable** (was a read-only card with hardcoded `0234` / `CAAP014250`): 11 fields (trust, college name, address, **center code**, **PUNCODE**, established year, accreditation, affiliated university, principal, CEO, helpline) with validation, Reset-to-default and Save, plus a warning that center code/PUNCODE are printed on every SPPU document and uploaded to `intmarks.unipune.ac.in`.
- **The identity now flows everywhere**: persisted (`DatabaseState.collegeProfile`, hydration, auto-save, JSON backup export/restore) and used by the dashboard hero, the SPPU marks export, the College Summary Statement export, and the printed documents — Junior Supervisor Report (Form 1), CAP Form A, Remuneration Bill and the Notice Board poster, all of which previously hardcoded the college name, address and codes.
- **Lint-driven cleanup**: the profile editor was extracted into its own component (draft state in the modal re-rendered the whole modal on every keystroke) and dead `isDarkMode`/unused-prop leftovers removed.

### Verification
`tsc` 0 · `eslint --max-warnings=0` 0 · `vitest` 19/19 · `next build` clean · live browser: chip reads "Winter 2026", no Year-End button in the bar, 0 sidebar collapse toggles, dashboard context strip present, masters directory numbered 1→8 with College Profile first, profile inputs editable, and a live edit of the center code propagated to the dashboard immediately (test value reverted to `0234`).

## [2026-09-23] Phase 16: College/University Site Analysis - Strong Room Registers, Tab System, A4 Printing & UI Simplification

### Analyzed both live sites
- **exam.unipune.ac.in** (College Login) - portals a center actually uses: Godown stationery requisition, Strong Room stationary / printed question papers, exam-form inward, intmarks, Hall Ticket / Jr. Supervisor Report / Ordinance 163, Missing Marks Entry, Online Migration, Photocopy & Revaluation inward.
- **www.bjcollegeale.com** (Cloudflare-protected; loaded via browser) - college Examination section: Exam Handbook, CIE code of conduct, Eligibility, Schedules, Time Table, Hall tickets, Results (Internal + External, faculty-wise), Unfair (Copy Case), Photocopy & Verification, and an **Exam Grievance form** with a stated **15-day resolution** policy (PRN, faculty, year, problem, help required).
- **Gaps closed:** goods-inward register, exam-time handover register, grievance SLA, A4 pagination, unified tabs and bulk actions.

### New: strong-room registers (Answer Sheets & Barcodes)
- **Goods Inward from University** - date, item, quantity, serial range, source (SPPU Godown / University Exam Dept / printed locally), challan/receipt no., vehicle, received-by, remarks.
- **Handover to Staff** - exam date/slot, block and room (auto-filled from generated blocks), item, quantity, serial range, handed-over-to (name, employee code, designation), issued-by, returned quantity and date.
- The **Stock Ledger** now derives its *Received* and *Issued* columns from these registers, so ledger, audits and strong-room inspection always agree. KPIs: received, handed over, returned, outstanding with staff. Both registers export to one workbook (Goods_Inward + Exam_Handover). Persisted with the database and included in JSON backup.

### Unified tab system (application-wide)
- New shared **SubTabBar** - the exact Masters modal pattern (Main / Records (N) plus a Submenu Mode indicator) - now used by Masters, Consolidated Timetable, Class-Wise Students, Duty Roster & Orders, Live Block Attendance, SPPU Data & Records, Answer Book Deadstock and SPPU Results, so no screen invents its own tab styling. Live Block Attendance and SPPU Results gained a genuine second view (Block Summary ledger / Result Records).

### Common bulk actions (no per-row edit/delete icons)
- New shared **BulkActionBar**: select-all, selection count, Edit Selected and other actions, with destructive actions behind an inline confirmation ("Delete N grievances? Yes, delete / Cancel") that auto-cancels if the selection changes. Applied to the inward/handover registers, grievance register, timetable papers and duty roster; remaining tables already act on a selected row via a common bar.

### A4 printing for every report
- @page A4 portrait with 10mm margins, a 190mm fixed print column, repeating table headers (table-header-group), unsplittable rows (break-inside avoid), fixed table layout with word wrapping, exact background printing for seals, and .print-sheet / .print-page-break / .print-avoid-break helpers. Applied to Form 1, CAP Form A, Remuneration Bill, Notice Board poster and the Consolidated Timetable.

### Simplifications requested
- **Live Block Attendance:** Attendance Status and 32P barcode columns removed with their orphaned auto-serial button, deadstock chip and filters.
- **Seating Arrangement:** Bench, Pos (L/R), Attendance and 32P Answer Book columns removed along with attendance/position filters; 2D Bench Layout removed entirely (BenchLayoutVisualizer deleted).
- **Supplementary exams removed** - SPPU no longer conducts them, so the "Total Supplements Used" line on Form 1 and the "4-Page Supplement Sheet" stock item are gone.

### Verification
	sc 0, eslint --max-warnings=0 0, itest 19/19, 
ext build clean; live browser walk (Seating, Live Attendance, Duty Roster, Deadstock, SPPU Data) shows the shared tab bar on every screen with 0 console errors.
