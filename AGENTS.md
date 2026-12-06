# SPPU EMS — Agent Rules

Repo: SPPU Exam Management System, Hon. Balasaheb Jadhav Arts, Commerce &
Science College, Ale, Tal. Junnar, Dist. Pune 412411 (SPPU, centre 0234).
Stack: Next.js 16, React 19, TypeScript, Tailwind 4, IndexedDB (`src/lib/db`),
Vitest, zustand, zod, date-fns. Local-first, offline.

## Hard rules (override everything)

1. Never add, modify, overwrite or delete existing user-entered data
   (students, marks, attendance, duties, remuneration, stock, grievances,
   audit, backups). Stored records must load exactly as before. Migrations
   must be additive, versioned and tested.
2. PRN is the primary student key. Seat number is a per-exam-session
   attribute from the SPPU namelist, used only for printing/matching.
3. Asia/Kolkata everywhere. Indian formats: DD/MM/YYYY, ₹ with Indian digit
   grouping, amounts in words.
4. Statutory values (rates, grace/condonation, credits, staff ratios,
   deadlines, print headers) live in versioned masters with "effective from"
   dates, editable by Admin. Old sessions keep the version they used.
5. No real staff names, phones, PINs in source. Print "Savitribai Phule Pune
   University" in full.
6. No new dependencies beyond zustand, zod, date-fns (barcode/QR only if
   needed). Keep the persistence queue, sanitise-on-import and dependency
   checker working.

## Workflow

For every task: implement → `npx tsc --noEmit && npx vitest run && npm run
build` → fix code (never weaken/delete tests) → `git add -A && git commit -m
"<task>: <summary>"` → tick `PROGRESS.md` → next task. After 3 failed
attempts revert the task, note it in `PROGRESS.md`, continue.

Resume: read `PROGRESS.md`, continue from the first unticked task.
