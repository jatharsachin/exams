# DATA MAP — where the SPPU EMS stores data

> Migration source of truth for D4. Written before the repository layer was
> introduced; it describes the **old** storage exactly as deployed.

## 1. Primary store — IndexedDB `SPPU_EMS_DATABASE` (version 3)

Opened by `src/lib/db/idb.ts` (`openEmsDatabase`). One object store per
collection, integer out-of-line primary keys (insertion order), secondary
indexes on the fields listed below. Rows are stored **as-is** (no envelope).

### 1.1 Entity stores (`src/lib/db/schema.ts` → `ENTITIES`)

| # | Store | Row shape (source type) | Natural key used by diff engine | Indexes | Est. row size | Typical volume |
|---|-------|------------------------|-------------------------------|---------|---------------|----------------|
| 1 | `students` | `StudentCandidate` (paper-wise candidate row) | registrationId+seatNumber+prnNumber+subjectCode | seatNumber, prnNumber, subjectCode, courseCode, classCode | ~260 B | 10k–50k rows (one per student-paper) |
| 2 | `rooms` | `ClassroomCapacity` | roomNumber → id/hash | roomNumber | ~120 B | 20–100 |
| 3 | `courses` | `MasterCourse` | id → hash | code, stream | ~220 B | 10–60 |
| 4 | `subjects` | `MasterSubject` | courseCode+subjectCode → id/hash | subjectCode, courseCode, componentType | ~380 B | 100–2 000 |
| 5 | `departments` | `MasterDepartment` | id → hash | code | ~180 B | 5–30 |
| 6 | `classes` | `MasterClass` | id → hash | courseCode, departmentCode | ~200 B | 20–200 |
| 7 | `staff` | `MasterStaff` | id → hash | employeeCode, designation, isExternal | ~280 B | 30–300 |
| 8 | `inventory` | `InventoryRecord` | id → hash | itemType | ~180 B | 10–100 |
| 9 | `practicalMarks` | `PracticalMarkRecord` | seatNo+subjectCode | seatNo, subjectCode, prnNumber | ~180 B | 10k–50k |
| 10 | `remunerationRates` | `RemunerationRateMaster` | id → hash | roleCode | ~300 B | 5–20 |
| 11 | `dutyAssignments` | `DutyAssignmentRecord` | id → hash | examDate, role, staffId, assignedBlockNumber | ~320 B | 500–5 000 / session |
| 12 | `examTimetable` | `ExamScheduleEntry` | id → hash | examDate, subjectCode, slot | ~300 B | 100–1 000 |
| 13 | `paperSummary` | `PaperSummaryRecord` | content hash | subjectCode | ~250 B | 100–1 000 |
| 14 | `examResults` | `ExamResultRecord` | content hash | seatNumber, prnNumber | ~200 B | 10k–50k |
| 15 | `grievances` | `ExamGrievanceRecord` | id → hash | status, prnNumber, receivedDate | ~450 B | 10–500 |
| 16 | `examOrders` | `ExamOrderRecord` | id → hash | orderNo, cycleId, status, orderType | ~1.5 KB (body text) | 50–1 000 |
| 17 | `examCycles` | `ExamCycle` | id → hash | startDate, endDate, sessionName | ~250 B | 5–30 |
| 18 | `stockReceipts` | `StockReceiptRecord` | id → hash | receiptDate, itemType, receiptNo | ~280 B | 50–500 |
| 19 | `stockIssues` | `StockIssueRecord` | id → hash | issueDate, examDate, itemType | ~300 B | 100–2 000 |
| 20 | `revaluations` | `RevaluationRecord` | id → hash | status, prnNumber, subjectCode | ~280 B | 50–2 000 |
| 21 | `unfairMeansCases` | `UnfairMeansCase` | id → hash | status, prnNumber, examDate, referenceNo | ~400 B | 5–100 |
| 22 | `auditLogs` | `AuditRecord` | id → hash | timestamp, action, entity, user | ~600 B–4 KB (before/after) | grows unbounded, trimmed by app |

Natural-key fallback: `#:<FNV-1a hash>` (`src/lib/db/diff.ts`).

### 1.2 `config` store (singletons, string keys)

| Key | Shape | Notes |
|-----|-------|-------|
| `scalars` | `{ academicYear, examSession, slot, examDate, lastSavedAt }` | current working context |
| `collegeProfile` | `CollegeProfile` (trust, college, location, centre code, PUN code, principal, CEO, helpline, …) | printed on every document |
| `schema` | `{ version, migratedFromLegacy?, migratedAt?, createdAt? }` | schema marker; absence = first run |
| `backupDir` | `FileSystemDirectoryHandle` (structured-cloneable) | chosen backup folder |

### 1.3 Legacy store `ems_state`

Key `current_state`, one record = the whole pre-v3 `DatabaseState` blob
(~4.6 MB at 20k students). Read once by `readLegacyState()`, sanitised, split
into per-entity stores, then marked migrated. **Never written by v3 code.**

## 2. Secondary stores (outside IndexedDB)

| Store | Key | Content | Owner |
|-------|-----|---------|-------|
| localStorage | `sppu_ems_fallback` | JSON `DatabaseState` when IndexedDB is unavailable (≤ 4 MB) | `db/persist.ts` |
| localStorage | `sppu_ems_mode` | `demo` / `live` installation mode | `lib/app-mode.ts` |
| localStorage | `sppu_ems_demo_manifest` | natural keys of demo-seeded rows | `lib/app-mode.ts` |
| localStorage | `sppu_ems_last_backup_at` | ISO timestamp of last successful backup | `lib/backup.ts` |
| localStorage | `sppu_ems_users` | user accounts + salted PIN hashes (never plaintext PIN) | `lib/auth.ts` |
| localStorage | `sppu_ems_guard` | failed-PIN attempt guard | `lib/auth.ts` |
| sessionStorage | session JSON | signed-in user for the tab | `lib/session-store.ts` |

## 3. Writers / readers

- **Only writer of entity stores:** `src/lib/db/persist.ts`
  (`persistDatabaseState`) via the incremental planner `db/diff.ts`.
- **Only reader:** `db/persist.ts` (`loadDatabaseState`) → `db/idb.ts`
  (`readAllState`) → `src/app/page.tsx` hydration into Zustand/React state.
- **Backup/restore:** `src/lib/storage-utils.ts` (JSON export/import of the
  whole `DatabaseState`), `src/lib/backup.ts` (file-system backup folder).
- **Search/lookups:** `src/lib/data-service.ts` over the in-memory arrays.

## 4. Size budget

At 10 000 students × 6 papers = 60 000 paper rows plus 60 000 mark rows:
roughly **35–45 MB** serialized, dominated by `students` (~16 MB),
`practicalMarks` (~11 MB) and `examResults` (~12 MB). The old localStorage
fallback cannot hold this (4 MB cap) — IndexedDB is mandatory at scale.

## 5. Migration invariants (for D4)

1. `SPPU_EMS_DATABASE` is opened **read-only** and never written, renamed or
   deleted by migration code.
2. Copy every store + `config` singleton into the new database in chunks.
3. Verify per collection: equal record count and equal checksum over
   `sorted(natural key + id fields)`; on any mismatch keep the old database
   active and show the red failure banner.
4. The old database stays until the operator deletes it with a typed
   confirmation after at least one successful exam cycle.
