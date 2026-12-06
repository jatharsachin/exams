# SPPU Exam Management System (EMS)

[![CI](https://github.com/jatharsachin/exams/actions/workflows/ci.yml/badge.svg)](https://github.com/jatharsachin/exams/actions/workflows/ci.yml)

Examination operations terminal for **Hon. Balasaheb Jadhav Arts, Commerce & Science College, Ale** (Center Code `0234`, PunCode `CAAP014250`), affiliated to Savitribai Phule Pune University.

Next.js 16 · React 19 · TypeScript · Tailwind 4 · IndexedDB · Vitest

---

## Quick start (Windows, production)

1. First time / after code changes: double-click **`Rebuild_EMS.bat`** (`npm install` + `npm run build`).
2. Double-click **`Start_EMS.bat`** — it builds if `.next/BUILD_ID` is missing or any `src` file is newer, then runs `npm start` and opens http://localhost:3000.
3. Sign in. **No default PIN is shipped** — the first sign-in sets your PIN.
4. On a fresh database choose **Start with demo data** (training only) or **Start empty (real exam use)**.

Development:

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # vitest
npm run perf       # full 10k/25k/50k performance run (writes docs/PERF.md)
npx tsc --noEmit
npm run build
```

---

## Student identity: PRN only

PRN is the only student identifier. The legacy `seatNumber` field still exists in the data shape for compatibility, but its value **is the PRN** — the app never invents or adds a separate seat number.

---

## Modules (sidebar order)

**Masters (data foundation, first)**
- **Master Data Hub** — Institution (A), Academic structure (B), People (C), Rules & Rates (D), Lookups (E), Templates (F), Import/Export (G), Backup & Integrity (H), Migration (I), Recycle Bin (J), Sync & Merge (K). Registry-driven CRUD with effective dating, where-used protection, change history/restore, custom fields, rollover wizard and a completeness gate.

**Overview**
- **Executive Dashboard** — KPIs, Today strip, workflow cards, report launchers.

**Planning (Step 1)**
- **SPPU Data & Records** — SPPU namelist import (merge/replace review), Paper Summary statement, Hall Ticket Distribution.
- **Consolidated Timetable** — multi-course date/session timetable, bulk Excel import.
- **Class-Wise Students** — class roster, enrollment, bulk subject assignment.
- **Seating Arrangement** — anti-collusion interleaving, 30-per-block cap, same-paper bench warnings, capacity-shortfall alert.

**Conduction (Step 2)**
- **Duty Roster & Orders** — supervisor allocation, relievers, duty orders.
- **Live Block Attendance** — attendance register, rapid PRN entry, exam-day mode, answer-book serials.
- **Strong Room & Deadstock** — answer book stock ledger, goods inward, handover, reconciliation.

**Evaluation & Marks (Step 3)**
- **Internal Marks Ledger** — internal/practical marks with SPPU range clamping.
- **SPPU Results** — university result import, pass %, reconciliation against registered candidates.

**Reports & Analysis (Step 4)**
- **Reports & Printables** — Form 1 (Jr. Supervisor report), CAP Form A bundle slip, notice board, remuneration bill, stock reconciliation, exam cycle summary.
- **Exam Cycle Dashboard** — phase-wise MIS (papers, candidates, attendance, duties, stock, orders).
- **Remuneration & Billing** — SPPU rate master, duty-wise bill, printable voucher.

**Registers & Records (Step 5)**
- **Exam Grievance** · **Photocopy & Revaluation** · **Unfair Means Cases** · **Audit Trail**

**SPPU Quick Links** — external university portals (exam, hall ticket, results, intmarks, SPS).

**Masters & Settings** (top-right gear) — the older master modal (College Profile, Departments, Courses, Classes, Subjects, Staff, Remuneration Rates, Classrooms, User PINs, demo → live switch). The **Master Data Hub** in the sidebar is the primary masters screen.

### QPDS

**Not implemented.** The QPDS question-paper delivery register described in older documentation does not exist in the current code. Only what is listed above is present.

---

## Where data lives

- **IndexedDB** in this browser profile on this PC. No server, no cloud sync.
  - `SPPU_EMS_V2` — the repository engine (record envelopes, registry indexes, audit log, masters).
  - `SPPU_EMS_DATABASE` — the OLD database. It is opened **read-only** and copied into `SPPU_EMS_V2` on first run, verified table-by-table, and kept until an operator deletes it with a typed confirmation.
- Demo/live mode is stored in localStorage; demo data is tracked in a manifest so switching to live removes only demo-created rows.
- A 4 MB-capped localStorage fallback exists for browsers where IndexedDB is blocked. Above 4 MB the app refuses the fallback and shows a save-failure banner instead.

## Backup routine (do this daily)

1. Open **Masters → H Backup & Integrity** and create a backup, or use **Settings (gear) → Auto-backup folder** once and choose a folder (Chromium browsers; the handle is stored in IndexedDB).
2. The first successful save of each Asia/Kolkata day writes a dated backup to that folder — or downloads it when no folder/permission is available. The archive backup is `ems-backup-YYYY-MM-DD.zip` (NDJSON per table + checksum manifest); the legacy JSON backup is `ems-backup-YYYY-MM-DD.json`.
3. Only the newest 7 dated backups are pruned; other files in the folder are never touched.
4. The strip under the navbar shows backup age: green < 12 h, amber 12–24 h, red > 24 h. **Backup now** is always available.
5. Copy the folder to a pen drive / Google Drive regularly. A backup left only on the same PC is not a backup.
6. Test a backup with **Restore test** in Backup & Integrity before you need it. Restore loads into a NEW database and switches only after every table verifies.

## If the PC fails

1. Install the project on a new PC (`Rebuild_EMS.bat`).
2. Open the app, sign in (set a PIN on the fresh browser).
3. **Settings → Restore Backup** and choose the latest `ems-backup-YYYY-MM-DD.json`.
4. Check Masters → College Profile and the Dashboard counts.
5. PIN accounts are local to the browser and are **not** in the database backup; re-set PINs as needed.

## Known limits

- Single-PC, single-browser data per installation. Two PCs can exchange data with **Masters → K Sync & Merge** (change packs with conflict review); there is no automatic network sync.
- PIN lock is a local deterrent, not a server security boundary.
- Folder auto-backup needs a Chromium browser (Chrome/Edge) and may ask to re-grant folder permission after a restart; otherwise backups download.
- Service worker/offline shell works in production builds only.
- Demo mode is for training; prints carry a DEMO watermark.
- Windows launchers (`.bat`) only.

## Project docs

- `docs/ARCHITECTURE.md` — layers, registry, how to add an entity or field
- `docs/MASTERS.md` — each master, who maintains it, when
- `docs/DATA_MAP.md` — every stored collection (migration source of truth)
- `docs/PERF.md` — 10k/25k/50k timings and budgets
- `OPERATOR_GUIDE.md` — मराठी मार्गदर्शक (clerk-facing)
- `PROGRESS_LOG.md` — phase-by-phase implementation log
- `AGENTS.md` — repository rules for AI/code agents
