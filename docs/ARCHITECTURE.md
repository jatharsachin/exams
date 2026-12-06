# ARCHITECTURE

How the SPPU EMS is layered, and how to extend it without touching the
storage engine.

## Layers

```
UI (src/app, src/components)
        │  only calls hooks / repository methods
        ▼
Entity registry (src/data/registry.ts)
        │  schema · indexes · unique keys · labels · fields · relations
        ▼
Repository (src/data/repository.ts)
        │  envelope · validation · rev check · unique check · audit · soft delete
        ▼
Storage driver (src/data/dexie-driver.ts | memory-driver.ts)
        │  IndexedDB via Dexie, or in-memory for tests / blocked browsers
        ▼
Browser storage (IndexedDB `SPPU_EMS_V2`)
```

Rules that keep the layers honest:

1. **Modules never import Dexie or IndexedDB directly.** They use
   `getRepository()` (`src/data/index.ts`) or the live-query hooks
   (`src/data/hooks.ts`).
2. **Every entity is declared once** in the registry. Generic CRUD screens,
   DataTable columns, Excel import mapping, Excel export and print columns are
   generated from it.
3. **Zustand holds UI/working-set state only** (current session, filters,
   selections). Data comes from repository queries / live queries.
4. The **old application state** (`DatabaseState`) is persisted through the
   repository by `src/data/legacy-state.ts`; old modules keep their exact row
   shapes. Removed rows are soft-deleted, never destroyed.

## The record envelope

Every stored row carries:

| Field | Meaning |
|---|---|
| `id` | ULID primary key (or a preserved legacy id) |
| `createdAt`, `createdBy` | first write |
| `updatedAt`, `updatedBy` | last write |
| `rev` | integer, +1 on every change (optimistic concurrency) |
| `deletedAt` | soft-delete timestamp (recycle bin), never hard-deleted |
| `sessionId` | exam-session scope where the entity is session-scoped |
| `extra` | admin-defined custom fields (no schema migration) |

`put`/`update` accept `expectedRev`; a stale edit throws `ConflictError`
with the current revision. A global audit entry is written **inside the same
transaction** as the change (`auditLog` entity). Multi-table operations use
`repository.transaction(scope, fn)` so they commit or roll back together.

## Query model

`query(entity, { filters, search, sort, limit, offset, cursor, includeDeleted })`

- filters use declared indexes where possible (`eq`, `startsWith`,
  `contains`, `gt/gte/lt/lte`, `in`, `exists`),
- cursor is an opaque offset token (server-style paging),
- the Dexie driver picks the most selective declared index,
- the generic table renders one page with a virtual window, so 50k rows never
  become 50k DOM nodes.

Global search (`src/data/search-index.ts`) keeps only `(id, PRN, name, code)`
in memory in a sorted prefix index; everything else stays in IndexedDB.

## How to add an entity

1. Add a zod schema (in `src/domain/*` or `src/data/registry.ts`).
2. Add one registry entry:

```ts
register(
  entity("myEntity", "My Entity", "माझी नोंद", MySchema, {
    group: "academic",
    labelField: "name",
    indexes: ["code", "[sessionId+code]"],
    uniqueKeys: [["code"]],
    relations: [{ field: "programmeCode", target: "programme", references: "code" }],
    fields: [F("code", "Code", "text", { required: true }), /* … */],
    importAliases: { code: ["Code", "संकेत"] },
    printColumns: ["code", "name"],
  })
);
```

3. Dexie schema is generated from the registry. Adding a **table or an
   indexed field** needs a new Dexie version in `dexie-driver.ts`
   (`this.version(2).stores({...})`, additive only). Non-indexed fields need
   no migration.
4. Legacy collections are registered programmatically from
   `LEGACY_COLLECTIONS` (`legacy<Store>` entities).
5. Add a test; run `npx tsc --noEmit && npx vitest run && npm run build`.

## How to add a field

- **Registry field** (developer): add it to the schema and the `fields` array.
  If it is indexed, bump the Dexie version. Existing rows are untouched.
- **Custom field** (admin/CEO): Masters → People → Custom fields. The
  definition lives in the `customField` entity; the value lives in
  `record.extra`. It appears in forms, tables, import mapping and exports
  without a schema migration.

## Migration from the old database

`src/data/legacy-idb.ts` opens `SPPU_EMS_DATABASE` **read-only** (never with a
version, so it can never upgrade or create it). `src/data/migration.ts` copies
each collection in chunks, wraps rows in the envelope while preserving every
old field (envelope-colliding fields go to `extra.legacy`), then verifies:

- record count per collection, and
- a checksum over sorted `(old key, canonical row JSON)`.

The report is written to `migrationLog` + `auditLog`; a `schemaMigration`
row marks the version applied. On any mismatch no marker is written, the old
database stays active and the UI shows the red banner. The old database is
only deleted by an explicit typed confirmation.

## Exam session lifecycle

The ten-stage SPPU cycle (`PLANNING → … → CLOSED`) is a pure state machine in
`src/domain/exam-cycle.ts`. `src/data/cycle.ts` is its repository layer:

- one plan per session is stored as an `appSetting` value (`examCycle:<id>`),
  validated by `ExamCyclePlanSchema` on every read and written with the row's
  `rev` (no stale overwrite),
- advancing is blocked by open required checklist items **and** by
  `sessionCompleteness()` (institution, letterhead, programmes, subjects,
  lookups, staff, rooms, verified effective rates, templates),
- the session row's `stage` is kept in step, and closing sets
  `stage = CLOSED` + `closedAt`, which makes every mutating screen read-only,
- every mutation is a repository write, so it lands in the audit log.

The `SessionLifecyclePanel` on the Exam Cycle Dashboard drives it.

## Enforced boundaries

`tests/architecture.test.ts` scans `src/` and fails when:

- Dexie is imported outside `src/data/`,
- IndexedDB or localStorage is touched outside the storage owners
  (`src/data`, the legacy `src/lib/db` driver, `src/lib/backup.ts` and the
  local PIN lock in `src/lib/auth.ts`),
- an app module imports the legacy persistence engine directly,
- a sidebar entry points at a screen the app shell does not render.

## Backup / restore

`src/data/backup-archive.ts` exports one NDJSON file per table into a single
`.zip` (STORE method, `src/data/zip.ts`, no external dependency) with a
`manifest.json` (schema version, row counts, per-table checksums, manifest
checksum).

Restore:

1. verify the manifest and every table checksum **without writing**
   (`verifyBackupArchive` = "Restore test"),
2. load in chunks into a **new empty** repository,
3. re-verify counts/checksums,
4. only then point the app at the new database (`sppu_ems_active_db`).
   The previous database is kept.

## Multi-PC merge

`src/data/merge-changes.ts`: export changes since a timestamp, classify each
incoming row by `rev + updatedAt + id` (add / update / identical / conflict /
local-newer / ignored-delete), review conflicts side-by-side, apply approved
rows. Deletions are never propagated and local rows are never deleted.

## Safety invariants

- Old user data is never modified, renamed or deleted by migration code.
- Hard deletes do not exist in the UI; soft delete + recycle bin (restore).
- Masters in use cannot be deleted (where-used graph), only deactivated.
- Statutory values are versioned, effective-dated masters marked
  **UNVERIFIED** until the CEO verifies them against a circular; bill printing
  is blocked while unverified.
- Reproducible documents store a snapshot of the master version they used.

## Tests & performance

- `tests/repository.test.ts` — envelope, rev conflicts, unique keys, audit,
  transactions, bulk import, cursor paging, change export.
- `tests/migration.test.ts` — 10k-student old-format fixture, identical
  counts/checksums, source untouched, failure keeps old DB active.
- `tests/masters.test.ts` — effective dating, snapshots, where-used,
  history/restore, completeness gate, rollover.
- `tests/backup-archive.test.ts`, `tests/zip.test.ts`, `tests/integrity.test.ts`
  — backup round-trip, tamper detection, restore into a new DB, integrity
  findings.
- `tests/merge-changes.test.ts` — merge classification and apply.
- `scripts/perf.ts` + `tests/perf.test.ts` — 10k/25k/50k timings; fails the
  build when the 10k budget (first screen 2 s, PRN lookup 100 ms) is exceeded.
  `npm run perf` writes `docs/PERF.md`.
