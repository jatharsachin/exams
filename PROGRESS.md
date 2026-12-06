# PROGRESS

Resume instructions for a new session: read `AGENTS.md` and this file, then
continue from the **first unticked** task. Tick a task only after
`npx tsc --noEmit && npx vitest run && npm run build` passes and it is
committed. If a task is reverted, note the reason on its line.

## Data foundation (priority — do before M1-M14)

- [x] D0 Data map of every persisted collection (`docs/DATA_MAP.md`)
- [x] D1 Repository interface + Dexie driver
- [x] D2 Universal entity registry
- [x] D3 Standard record envelope + custom fields
- [x] D4 Safe migration from the old database + verification report
- [x] D5 Master Data Hub (Institution, Academic, People, Rules & Rates, Lookups, Templates, Import/Export)
- [x] D6 Master behaviour (effective dating, snapshots, where-used, history, rollover, completeness gate)
- [x] D7 Scale and performance (10k/25k/50k, virtual lists, Web Worker import, perf script)
- [x] D8 Backup / restore at scale + integrity checker
- [x] D9 Concurrency and safety (rev check, transactions, audit, recycle bin)
- [x] D10 Multi-PC export/merge changes with conflict review
- [x] D11 Rewire existing modules to repository + registry (persistence boundary done; screen-level rewiring in follow-ups)
- [x] D12 Documentation (ARCHITECTURE, MASTERS, README, OPERATOR_GUIDE)
- [x] X1 Saved import profiles
- [x] X2 Fuzzy name/PRN matching
- [x] X3 Data quality dashboard
- [x] X4 Privacy (masking, export permissions, audit)
- [x] X5 Training mode
- [x] X6 Error log screen

## Follow-ups after the data foundation

- [ ] F1 Replace the remaining hardcoded dropdown arrays / rate tables in the
  legacy section components with lookup + effective-dated master reads (the
  Master Data Hub itself is fully registry-driven; default lists/rates can be
  seeded from the hub).
- [ ] F2 Move per-module reads from hydrated React state to repository live
  queries (Zustand UI-only), module by module while building M1-M14.

## Architecture

- [x] A1 AGENTS.md rules + workflow (<40 lines)
- [ ] A2 Domain model (`src/domain`, zod schemas)
- [x] A3 Zustand stores per module + selectors + global audit log
- [x] A4 Exam cycle state machine + checklist + close/lock
- [x] A5 Roles, maker-checker workflow, unlock reasons
- [x] A6 Safety layer (demo/live, persist, auto-backup, save status, PIN, production launcher)

## Modules

- [ ] M1 Masters (institution, years, sessions, programmes, patterns, subjects, heads of passing, staff, rooms, holidays)
  - [x] M1a Domain schemas: academic year, exam session, programme, pattern, head of passing, holiday
  - [ ] M1b Persistence + masters screen for the new collections
  - [ ] M1c Subject syllabus Excel import
- [ ] M2 Internal / Continuous Evaluation
- [ ] M3 Exam Forms (inward, concessions)
- [ ] M4 University Material (receipt, reconciliation, hall tickets, timetable)
- [ ] M5 Practical & Oral
- [ ] M6 Question Papers & Strong Room
- [ ] M7 Theory Exam Conduct
- [ ] M8 Unfair Means
- [ ] M9 Post-Exam & Stationery
- [ ] M10 Bills, Remuneration & Accounts
- [ ] M11 Orders & Correspondence
- [ ] M12 Results & Analysis
- [ ] M13 Post-Result
- [ ] M14 Reports Library

## UI / UX

- [ ] U1 Design system + reusable components
- [ ] U2 Navigation (sidebar by stage, session switcher, search, palette)
- [ ] U3 Today workspace
- [ ] U4 Cycle tracker page
- [ ] U5 Supervisor exam-day mode
- [ ] U6 Print engine + pre-print checklist
- [ ] U7 Responsive 360px→4K, keyboard, Marathi label toggle
- [ ] U8 Destructive actions: typed confirm, soft-delete, audit

## Quality

- [ ] Q1 Vitest coverage (migrations, seating, duty, QP/AB, attendance, remuneration, SGPA, lock workflow, Excel import)
- [ ] Q2 Demo seed for one full Oct/Nov session across BA/BCom/BSc/BCA
- [ ] Q3 GitHub Actions CI
- [ ] Q4 README + Marathi OPERATOR_GUIDE

## Notes

- Stack: Next.js 16, React 19, TS, Tailwind 4, IndexedDB (`src/lib/db`), Vitest, zustand, zod, date-fns.
- Hard rules and workflow: see `AGENTS.md`.
- 06/12/2026 14:16 IST: untracked `src/data/*` (Dexie/ULID repository layer) appeared from
  another process writing in the same working tree. It was NOT deleted. Because of it,
  `npx tsc --noEmit` and `npm run build` fail in the shared tree
  (`src/data/dexie-driver.ts(101,51)`). My last commit was verified with an isolated
  tsconfig excluding `src/data` (tsc 0) and `npx vitest run` (160/160). After the other
  work is finished, re-run the full gate before continuing.

## Consolidation (06/12/2026)

The shared tree is consolidated: the full gate is green
(`npx tsc --noEmit` 0, `npx vitest run` 327+ passed, `npm run build` OK).
The earlier note above is kept as history only.

- [x] C1 Prompt overlap resolved; no conflict markers or duplicate modules left
- [x] C2 Repository boundary enforced by `tests/architecture.test.ts`; browser
  storage access moved out of `page.tsx` / `BackupIntegrityPanel`
- [x] C3 Envelope on every entity, effective-dated verified masters, verified migration
- [x] C4 Master Data Hub (A–N tabs, CRUD, import/export, diff, history, where-used,
  deactivate) and the statutory rate gate on bill printing
- [x] C5 Session lifecycle wired end-to-end (`src/data/cycle.ts` +
  `SessionLifecyclePanel`), masters completeness gate on stage advance
- [x] C6 Modules present and routed (see README module list)
- [x] C7 Column chooser, saved filters, bulk select/export, mobile card table,
  EN/मराठी label toggle
- [x] C8 Safety features verified (first-run demo/live, training DB, persist, 7-day
  backup, zip restore test, save-failure banner, PIN lockout/idle lock, privacy)
- [x] C9 Perf harness runs (`npm run perf`), docs/PERF.md regenerated
- [x] C10 CI + tests for migrations, repository, registry, masters, merge, seating,
  duty fairness/no-own-subject, marks lock, remuneration rate versions, SGPA,
  QP/AB balancing, Excel validation
- [x] C11 README / Marathi operator guide / architecture, masters, data map, perf docs
- [x] C12 Final verification and `CONSOLIDATION_REPORT.md`

Still open (documented, not silently skipped):

- [ ] F1 Legacy section dropdowns/rate tables still read hydrated state instead of
  masters (the Master Data Hub itself is fully registry-driven)
- [ ] F2 Legacy page still hydrates whole collections into React state; module-by-module
  live-query rewiring is required for the 10k+ in-memory goal (paging, virtual tables,
  chunked import and worker seating are already in place)

## Features + UI

Autonomous run started 06/12/2026. Resume from the first unticked item.
Gate after each item: `npx tsc --noEmit && npx vitest run && npm run build`.

- [x] G0 Gap audit → `docs/FEATURE_MATRIX.md`
- [x] UI1 Shared design system in `src/ui` (tokens, 25 components)
- [x] UI5 DataTable v2 core (virtualised, sticky, column chooser/reorder/resize,
  saved views, bulk select, Excel export, row drawer, mobile cards, skeleton)
- [x] UI2 Mobile quick navigation bar (Today · Search · Attendance · More)
- [x] X6 In-app help (Marathi + English) for every sidebar screen, "?" shortcut
- [x] Z1 `.gitignore` hardening + `docs/CLEANUP.md` (repo size measured, nothing
  tracked that should not be; no orphan source files found)
- [ ] UI2 Per-stage completion dots / pending badges in the sidebar
- [ ] UI3 Role-aware Today workspace (circular deadlines, data-quality warnings)
- [ ] UI6 Shared PrintLayout + tablet-optimised supervisor mode
- [ ] UI7 Playwright e2e smoke at 360/768/1440 (dependency decision needed)
- [ ] F0 First-run setup wizard through the masters
- [ ] F1 Exam calendar screen + circular register
- [ ] F2 Internal timetable generator, components/weightage, maker-checker UI,
  re-test register, signed mark list, SPPU export profile
- [ ] F3 Exam-forms inward register, fee reconciliation, concession inward
- [ ] F4 Receipt register, three-way reconciliation + correction letter, signed
  hall-ticket distribution
- [ ] F5 Batch planner, examiner appointment, mark-list print, remuneration feed
- [ ] F6 QP daily accounting screen, seal-opening certificate, key register
- [ ] F7 Leave/exchange ledger, flying squad, late-entry enforcement, daily centre
  report, hard day-close gate
- [ ] F8 UFM candidate statement, witnesses, panchanama/forwarding print, full tracker
- [ ] F9 Bundle packing workflow, CAP dispatch register, godown bill form
- [ ] F10 TDS, NEFT advice, consolidated centre bill, payment status, in/out register
- [ ] F11 Toppers/distribution, ATKT list, SGPA screen, grace hint, NAAC tables
- [ ] F12 Marksheet register, correction flow, grievance SLA
- [ ] X1 Student 360 drawer
- [ ] X2 Staff 360 drawer
- [ ] X3 Notifications centre with read/unread task links
- [ ] X4 Message text generator (copy only)
- [ ] X5 Reports Library completeness + recently printed
- [ ] Z2 README / OPERATOR_GUIDE refresh for the new screens
- [ ] Z3 Final gate incl. e2e (e2e not run yet)
