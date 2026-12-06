# PROGRESS

Resume instructions for a new session: read `AGENTS.md` and this file, then
continue from the **first unticked** task. Tick a task only after
`npx tsc --noEmit && npx vitest run && npm run build` passes and it is
committed. If a task is reverted, note the reason on its line.

## Architecture

- [x] A1 AGENTS.md rules + workflow (<40 lines)
- [ ] A2 Domain model (`src/domain`, zod schemas)
- [x] A3 Zustand stores per module + selectors + global audit log
- [ ] A4 Exam cycle state machine + checklist + close/lock
- [ ] A5 Roles, maker-checker workflow, unlock reasons
- [ ] A6 Safety layer (demo/live, persist, auto-backup, save status, PIN, production launcher)

## Modules

- [ ] M1 Masters (institution, years, sessions, programmes, patterns, subjects, heads of passing, staff, rooms, holidays)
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
