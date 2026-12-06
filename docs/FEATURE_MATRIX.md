# FEATURE MATRIX

Audit of the SPPU EMS against the requested exam-cycle feature list (G0).
Status is evidence-based on the current tree, not on the wish list:

- **exists** — a working screen/flow is present
- **partial** — data model, master, helper or one half of the flow exists
- **missing** — no implementation

| Stage | Feature | Status | File(s) | Gap |
|---|---|---|---|---|
| F0 | Institution profile feeding all print headers | partial | `src/data/registry.ts`, `src/components/ReportLetterhead.tsx`, `src/lib/sample-data.ts` | Institution master exists; legacy prints still read `COLLEGE_PROFILE` |
| F0 | Staff master with bank/IFSC/PAN validation + can-supervise | exists | `src/domain/people.ts`, `src/data/registry.ts` | — |
| F0 | Effective-dated rate cards with circular + Verified flag | exists | `src/data/registry.ts`, `src/data/masters.ts`, `src/components/masters/MasterCrudTable.tsx` | Bill print gated on verified rates |
| F0 | NEP pattern alongside 2019 CBCS | exists | `src/data/registry.ts` (`pattern.kind`) | — |
| F0 | Academic-year rollover with student promotion preview | partial | `src/components/masters/RolloverWizard.tsx`, `src/data/masters.ts` | Masters roll over; no student promotion |
| F0 | First-run Setup Wizard through the masters in order | partial | `src/components/FirstRunSetup.tsx`, `MastersHubSection.tsx` | Demo/live chooser + completeness badge, not a step-by-step wizard |
| F1 | Exam calendar (deadlines, holidays, internal/external windows) | partial | `calendarRule` master (`HOLIDAY`, `DEADLINE_OFFSET`) | No calendar screen |
| F1 | Circular register feeding reminders | missing | `RemunerationCirculars.tsx` covers rates only | No general circular register |
| F2 | Internal exam timetable generator with clash checks | missing | — | — |
| F2 | Assessment components with weightage = CE max | missing | rule tables only | No component editor |
| F2 | Term-eligibility % and defaulter list | partial | `ATTENDANCE_ELIGIBILITY` rule kind | No calculator/list |
| F2 | Maker-checker Teacher → HOD → Principal → lock, unlock reason | partial | `src/domain/approval.ts`, `InternalMarksSection.tsx` | Approval domain exists; UI has lock only |
| F2 | Re-test register | missing | — | — |
| F2 | Internal mark list print with signature lines | partial | `ReportsHubSection.tsx` | No dedicated signed mark list |
| F2 | SPPU Internal Mark System export via saved column profile | partial | `InternalMarksSection.tsx` (`Export SPPU (.xlsx)`), `importProfile` | Export exists; profile not applied |
| F3 | Portal exam-form export import | partial | `StudentCandidate.formStatus`, `SPPUDataSection.tsx` | No dedicated form import |
| F3 | Inward register (regular/ATKT/repeater/ex-student) | partial | form status RECEIVED/PENDING | No category register |
| F3 | Not-inwarded and not-paid lists | partial | form status only | No fee data |
| F3 | Fee reconciliation | missing | — | — |
| F3 | Divyang/medical concession feeding seating and duty | partial | `seating-engine.ts`, `HallTicketSection.tsx`, room `divyangAccessible` | Not driven from the form inward |
| F4 | Receipt register (HT, timetable, summary, namelist, stickers) | missing | — | — |
| F4 | Three-way reconciliation + correction letter draft | missing | `ReconciliationPanel.tsx` is PRN/name matching only | No inward/namelist/summary reconciliation |
| F4 | Hall ticket distribution register with signature column | partial | `HallTicketSection.tsx` | Toggle only, no signature |
| F4 | SPPU timetable import into the paper calendar | exists | `ExamTimetableSection.tsx`, `PaperSummarySection.tsx` | — |
| F5 | Batch planner / lab allotment | partial | `batch` field in marks records | No planner |
| F5 | Internal/external examiner appointment | missing | examiner mentioned in templates only | — |
| F5 | Practical attendance and marks lock | exists | `InternalMarksSection.tsx`, `marks-lock.ts` | — |
| F5 | Mark list print / examiner remuneration feed | missing | — | — |
| F6 | Per-paper QP accounting before day close | missing | `src/lib/qp-ab-balance.ts` (helper added) | No screen or day-close gate |
| F6 | Seal-opening certificate (time, witnesses, CCTV) | missing | — | — |
| F6 | Strong-room key register | missing | — | — |
| F7 | NOT_MARKED attendance default | exists | `seating-engine.ts`, `LiveAttendanceSection.tsx` | — |
| F7 | Duty fairness, no own subject, relievers | exists | `duty-suggestion.ts` (+ tests) | — |
| F7 | Leave/exchange with replacement and reason | partial | `DutyOrdersSection.tsx` | No dedicated leave/exchange ledger |
| F7 | Flying squad | partial | order templates | No roster/register |
| F7 | Late-entry cutoff rule | partial | `LATE_ENTRY` rule kind | Not enforced at attendance |
| F7 | Daily centre report | partial | `CentralNoticeBoardReport.tsx`, cycle checklist text | No daily report register |
| F7 | Day-close checklist blocking mismatches | missing | — | — |
| F7 | Jr Supervisor report in ATD layout | exists | `PrintableBlockReport.tsx` | — |
| F8 | UFM case form | exists | `UnfairMeansSection.tsx` | — |
| F8 | Candidate statement / witnesses / panchanama print | missing | no `panchanama` in source | — |
| F8 | Supervisor report + forwarding letter | partial | order templates | No UFM-specific letter |
| F8 | Tracker forwarded → meeting → decision → communicated | partial | status enum `REPORTED … CLOSED` | No meeting/decision/communication fields |
| F8 | Register print | partial | on-screen table | No dedicated print |
| F9 | Bundle packing with bundle slips | partial | `PrintableCAPBundleSlip.tsx` | No packing workflow |
| F9 | CAP dispatch memo + register with acknowledgment | missing | dispatch text in cycle template only | — |
| F9 | Daily block-wise stationery issue/return and balance | exists | `StationeryAuditSection.tsx`, `stock-reconciliation.ts` | — |
| F9 | Godown bill form | partial | godown fields in stock section | No bill form |
| F10 | Template appointment/duty/change orders, Marathi/English, auto outward number | exists | `PrincipalOrdersSection.tsx`, `exam-order-utils.ts`, `PrintableExamOrder.tsx` | — |
| F10 | Remuneration from roster/actuals with rate snapshots | partial | `RemunerationSection.tsx`, `remuneration.ts` | Uses legacy rates; snapshots not stored |
| F10 | TA/DA and local conveyance | exists | `remuneration.ts`, duty records | — |
| F10 | Per-person bill with amount in words + revenue stamp box | exists | `PrintableRemunerationBill.tsx` | — |
| F10 | Consolidated centre bill | partial | summary totals | No consolidated bill print |
| F10 | TDS field | missing | no `TDS` in source | — |
| F10 | NEFT advice Excel | missing | — | — |
| F10 | Payment status | partial | lookup list only | Not on bills |
| F10 | Inward/outward register | partial | `PrincipalOrdersSection.tsx` | Orders only |
| F11 | Result / pass-list import | exists | `ResultsSection.tsx`, `sppu-file-utils.ts` | — |
| F11 | Pass % by programme, semester, subject, teacher | partial | `ResultsSection.tsx` | Overall only |
| F11 | Toppers / distribution charts | missing | — | — |
| F11 | ATKT / backlog list | missing | checklist text only | — |
| F11 | SGPA/CGPA from pattern config | missing | `src/lib/sgpa.ts` (helper added) | No screen |
| F11 | Grace/condonation as eligibility hint only | partial | `GRACE`, `CONDONATION` rule kinds | No hint UI |
| F11 | NAAC/AQAR tables | missing | — | — |
| F12 | Photocopy/revaluation tracker with deadlines | exists | `RevaluationSection.tsx` | — |
| F12 | Marksheet received/distributed register | missing | — | — |
| F12 | Name/result correction requests | partial | `GrievanceSection.tsx` | No dedicated correction flow |
| F12 | Grievance SLA + closure | partial | `GrievanceSection.tsx` | SLA not enforced |
| F12 | Session close → read-only archive | exists | `src/data/cycle.ts`, `SessionLifecyclePanel.tsx` | — |
| X1 | Student 360 profile drawer | missing | `StudentSeatFinderModal.tsx` is finder only | — |
| X2 | Staff 360 profile | missing | — | — |
| X3 | Notifications centre | partial | Topbar notification menu | No persisted read/unread task links |
| X4 | Message text generator (copy only) | missing | — | — |
| X5 | Reports Library for every register | partial | `ReportsHubSection.tsx` | Not every register, no recently printed |
| X6 | In-app help (Marathi + English per screen) | exists | `src/lib/help-content.ts`, `src/components/HelpButton.tsx` | Covers every sidebar screen; "?" shortcut |
| UI1 | Design system in `src/ui` with tokens + components | exists | `src/ui/*` | Keeps the existing SPPU-portal hue; all requested components present |
| UI2 | App shell grouped by cycle stage, completion dots, drawer/bottom bar | partial | `Sidebar.tsx`, `TopNavbar.tsx`, `navigation.ts`, `page.tsx` | Mobile quick bar added; per-stage dots/badges pending |
| UI3 | Role-aware Today workspace | partial | `TodayStrip.tsx`, `DashboardView.tsx` | Not role-aware, no circular deadlines/quality warnings |
| UI4 | Cycle tracker page | exists | `SessionLifecyclePanel.tsx`, `ExamCycleDashboard.tsx` | Gate message is short |
| UI5 | DataTable v2 (virtual, sticky, views, inline edit, drawer, Excel export) | partial | `src/ui/data-table.tsx`, `MasterCrudTable.tsx` | Column chooser/resize/reorder/saved views/bulk/Excel/drawer/cards done; generic inline edit + paste pending |
| UI6 | Specialised marks grid / supervisor mode / forms / print / feedback | partial | `InternalMarksSection.tsx`, `SupervisorDayMode.tsx`, print components | Supervisor mode not tablet-optimised; no shared PrintLayout |
| UI7 | Playwright e2e smoke at 360/768/1440 | missing | — | Playwright not installed (dependency decision pending) |

## Counts (before)

- exists: 17
- partial: 38
- missing: 27

## Counts (after this run)

- exists: 19
- partial: 37
- missing: 26

Only the rows actually implemented in this run changed (X6, UI1). Everything
else is still tracked, not silently marked done.
