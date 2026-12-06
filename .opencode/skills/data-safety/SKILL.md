---
name: Data Safety
description: Use before any change to storage, schema, migrations, import, backup, restore, delete or bulk update.
---

1. Never modify, overwrite or delete existing user-entered records. Code and schema may change; stored data must load identically.
2. All reads and writes go through src/data/repository.ts. Never import Dexie, indexedDB or localStorage persistence in app modules.
3. Migrations are additive and versioned. Copy into a new store, verify counts and checksums, switch only on success, keep the old store untouched.
4. Delete means soft delete (deletedAt) plus Recycle Bin. A master in use can only be deactivated.
5. Multi-table changes run in one transaction together with the audit log entry.
6. Bulk work runs in chunks of 500 with progress; never hold 10k+ records in React or Zustand state.
7. Add a vitest that proves old data survives every migration you write.
