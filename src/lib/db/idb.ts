import { todayIST } from "../date-utils";
// src/lib/db/idb.ts
/**
 * Low-level IndexedDB access for the ERP storage schema (db/schema.ts).
 * Owns database versioning, index creation and the one-time migration of the
 * legacy single-record `ems_state` blob into per-entity stores.
 */

import {
  CONFIG_PROFILE,
  CONFIG_SCHEMA,
  CONFIG_SCALARS,
  CONFIG_STORE,
  DatabaseState,
  ENTITIES,
  ENTITY_BY_FIELD,
  ENTITY_STORES,
  EntityField,
  SCHEMA_VERSION,
} from "./schema";
import { snapshotFromRows, EntitySnapshot } from "./diff";
import { sanitizeDatabaseState } from "./validate";

export const DB_NAME = "SPPU_EMS_DATABASE";
/** Legacy (v1) single-blob store — kept read-only for migration. */
export const LEGACY_STORE = "ems_state";
export const LEGACY_KEY = "current_state";

export function isIdbAvailable(): boolean {
  return typeof window !== "undefined" && !!window.indexedDB;
}

/** Opens (and, when needed, upgrades) the EMS database. */
export function openEmsDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!isIdbAvailable()) {
      reject(new Error("IndexedDB is not supported in this environment."));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, SCHEMA_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;

      // Legacy blob store: create only if the DB itself is brand new.
      if (!db.objectStoreNames.contains(LEGACY_STORE)) {
        db.createObjectStore(LEGACY_STORE);
      }

      // One store per collection, integer out-of-line keys (insertion order).
      for (const entity of ENTITIES) {
        if (db.objectStoreNames.contains(entity.store)) continue;
        const store = db.createObjectStore(entity.store);
        for (const index of entity.indexes) {
          // Index creation is guarded: a row may simply not carry the field.
          try {
            store.createIndex(index, index, { unique: false });
          } catch {
            /* index skipped — never blocks the upgrade */
          }
        }
      }

      if (!db.objectStoreNames.contains(CONFIG_STORE)) {
        db.createObjectStore(CONFIG_STORE);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () =>
      reject(new Error("Database upgrade blocked by another tab."));
  });
}

/** Resolves when a transaction has fully committed. */
export function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export interface StoreEntry {
  key: number;
  row: unknown;
}

/** Reads every row of a store with its integer primary key. */
export function readStore(db: IDBDatabase, store: string): Promise<StoreEntry[]> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, "readonly");
    const request = tx.objectStore(store).openCursor(null, "next");
    const rows: StoreEntry[] = [];
    request.onsuccess = () => {
      const cursor = request.result;
      if (cursor) {
        rows.push({ key: cursor.key as number, row: cursor.value });
        cursor.continue();
      } else {
        resolve(rows);
      }
    };
    request.onerror = () => reject(request.error);
  });
}

export interface ConfigScalars {
  academicYear?: string;
  examSession?: string;
  slot?: string;
  examDate?: string;
  lastSavedAt?: string;
}

export function readConfigRecord<T>(
  db: IDBDatabase,
  key: string
): Promise<T | null> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(CONFIG_STORE, "readonly");
    const request = tx.objectStore(CONFIG_STORE).get(key);
    request.onsuccess = () => resolve((request.result as T) ?? null);
    request.onerror = () => reject(request.error);
  });
}

export interface SchemaMarker {
  version: number;
  migratedFromLegacy?: boolean;
  migratedAt?: string;
  createdAt?: string;
}

/** Hydrated application state plus the snapshots its rows came from. */
export interface LoadedState {
  state: DatabaseState;
  snapshots: Map<EntityField, EntitySnapshot>;
  nextKeys: Map<EntityField, number>;
}

/** Reads all entity stores + config into a DatabaseState. */
export async function readAllState(db: IDBDatabase): Promise<LoadedState | null> {
  const [scalars, profile, schemaMarker] = await Promise.all([
    readConfigRecord<ConfigScalars>(db, CONFIG_SCALARS),
    readConfigRecord<DatabaseState["collegeProfile"]>(db, CONFIG_PROFILE),
    readConfigRecord<SchemaMarker>(db, CONFIG_SCHEMA),
  ]);

  if (!schemaMarker && !scalars) return null; // nothing persisted yet

  const entries = await Promise.all(
    ENTITIES.map((entity) => readStore(db, entity.store).then((rows) => ({ entity, rows })))
  );

  const state = {
    academicYear: (scalars?.academicYear ?? "2026-2027") as DatabaseState["academicYear"],
    examSession: (scalars?.examSession ?? "WINTER_OCT_NOV") as DatabaseState["examSession"],
    slot: (scalars?.slot ?? "MORNING (10:00 - 13:00)") as DatabaseState["slot"],
    examDate: scalars?.examDate ?? todayIST(),
    lastSavedAt: scalars?.lastSavedAt ?? "",
    collegeProfile: profile ?? undefined,
  } as DatabaseState;

  const snapshots = new Map<EntityField, EntitySnapshot>();
  const nextKeys = new Map<EntityField, number>();

  for (const { entity, rows } of entries) {
    (state as unknown as Record<string, unknown>)[entity.field] = rows.map((r) => r.row);
    const { snapshot, nextKey } = snapshotFromRows(rows, entity.keyOf);
    snapshots.set(entity.field, snapshot);
    nextKeys.set(entity.field, nextKey);
  }

  return { state, snapshots, nextKeys };
}

/** Legacy v1 blob: one record holding the whole application state. */
export async function readLegacyState(db: IDBDatabase): Promise<DatabaseState | null> {
  if (!db.objectStoreNames.contains(LEGACY_STORE)) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(LEGACY_STORE, "readonly");
      const request = tx.objectStore(LEGACY_STORE).get(LEGACY_KEY);
      // Sanitise: a legacy blob written by an older build may miss fields.
      request.onsuccess = () =>
        resolve(
          request.result ? sanitizeDatabaseState(request.result) : null
        );
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function writeSchemaMarker(
  db: IDBDatabase,
  marker: SchemaMarker
): Promise<void> {
  const tx = db.transaction(CONFIG_STORE, "readwrite");
  tx.objectStore(CONFIG_STORE).put(marker, CONFIG_SCHEMA);
  await txDone(tx);
}

/** Writes a singleton into the config store (e.g. the backup folder handle). */
export async function writeConfigRecord(
  db: IDBDatabase,
  key: string,
  value: unknown
): Promise<void> {
  const tx = db.transaction(CONFIG_STORE, "readwrite");
  tx.objectStore(CONFIG_STORE).put(value, key);
  await txDone(tx);
}

/** Removes a singleton from the config store. */
export async function deleteConfigRecord(
  db: IDBDatabase,
  key: string
): Promise<void> {
  const tx = db.transaction(CONFIG_STORE, "readwrite");
  tx.objectStore(CONFIG_STORE).delete(key);
  await txDone(tx);
}

/** Per-store row counts + bytes on disk — powers the Database health panel. */
export interface StoreStats {
  store: string;
  count: number;
}

export async function collectStats(db: IDBDatabase): Promise<StoreStats[]> {
  const stores = [CONFIG_STORE, ...ENTITY_STORES];
  const tx = db.transaction(stores, "readonly");
  const results: StoreStats[] = [];
  await Promise.all(
    stores.map(
      (store) =>
        new Promise<void>((resolve) => {
          const request = tx.objectStore(store).count();
          request.onsuccess = () => {
            results.push({ store, count: request.result });
            resolve();
          };
          request.onerror = () => resolve();
        })
    )
  );
  await txDone(tx);
  return results.sort((a, b) => a.store.localeCompare(b.store));
}

/** Deletes every entity row (used by "Reset database" — backup first!). */
export async function clearAllEntities(db: IDBDatabase): Promise<void> {
  const stores = [...ENTITY_STORES, CONFIG_STORE];
  const tx = db.transaction(stores, "readwrite");
  for (const store of stores) tx.objectStore(store).clear();
  await txDone(tx);
}

/** Convenience used by callers that only need the def for a field. */
export function entityFor(field: EntityField) {
  const def = ENTITY_BY_FIELD.get(field);
  if (!def) throw new Error(`Unknown entity field: ${field}`);
  return def;
}
