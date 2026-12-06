# SPPU EMS — Agent Rules

SPPU Exam Management System, B.J. College Ale, centre 0234.
Next.js 16, React 19, TypeScript, Tailwind 4, IndexedDB (`src/lib/db`), Vitest.

## Hard rules (never break)

1. Never add, modify, overwrite or delete existing user-entered data:
   students, marks, attendance, duties, remuneration, stock, grievances,
   revaluation, unfair means, audit logs, backups. Code and schema may change,
   but stored records must load exactly as before. Migrations must be additive
   and safe.
2. PRN is the only student identifier. Never add seat numbers.
3. Use Asia/Kolkata for all dates. No UTC fallbacks.
4. Do not commit real staff names, phone numbers, emails or default PINs.
5. Keep the existing persistence layer, incremental save queue,
   sanitise-on-import and dependency checker working.
6. No new dependencies except zustand. No unrelated refactors.

## Workflow for every task

1. Implement the task.
2. Run: `npx tsc --noEmit && npx vitest run && npm run build`.
3. If anything fails, fix the code (never weaken or delete tests) and rerun
   until green.
4. Commit: `git add -A && git commit -m "<task id>: <short summary>"`.
5. Move straight to the next task.

If a task truly cannot be completed after 3 fix attempts, revert that task
with git, note why, and continue with the next task.
