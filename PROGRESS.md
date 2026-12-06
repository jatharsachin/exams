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
