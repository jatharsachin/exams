// src/lib/db/persist.ts
/**
 * Public persistence API: `loadDatabaseState` / `persistDatabaseState`.
 *
 * Behaviour:
 *   - FIRST RUN against a v1 database: the legacy single-record blob is read,
 *     split into per-entity stores and marked migrated — no user action.
 *   - Every save is INCREMENTAL: only rows whose object reference changed are
 *     written (see db/diff.ts). Toggling one attendance flag on a 20,000
 *     candidate database writes one row, not 4.6 MB.
 *   - Saves are serialised through a promise queue so two debounced autosaves
 *     can never interleave their snapshots.
 *   - `undefined` collections are skipped (caller does not track them) while
 *     `[]` clears the store — that is how a deliberately emptied list stays
 *     empty after reload.
 *   - IndexedDB failure falls back to localStorage (legacy behaviour) so the
 *     app still works in private-mode / blocked-storage browsers.
 */

import { sanitizeDatabaseState } from "./validate";
import { planEntityWrite, EntitySnapshot, hashKey } from "./diff";
import {
  clearAllEntities,
  collectStats,
  isIdbAvailable,
  openEmsDatabase,
  readAllState,
  readConfigRecord,
  readLegacyState,
  txDone,
  writeSchemaMarker,
  ConfigScalars,
  StoreStats,
} from "./idb";
import {
  CONFIG_PROFILE,
  CONFIG_SCHEMA,
  CONFIG_SCALARS,
  CONFIG_STORE,
  DatabaseState,
  ENTITIES,
  EntityField,
  SCHEMA_VERSION,
} from "./schema";

const FALLBACK_KEY = "sppu_ems_fallback";
/** localStorage fallback is only allowed for payloads up to 4 MB. */
export const LOCAL_STORAGE_LIMIT_BYTES = 4 * 1024 * 1024;

/** UTF-8 byte length of a serialised payload. */
export function payloadByteLength(text: string): number {
  return typeof TextEncoder !== "undefined"
    ? new TextEncoder().encode(text).length
    : text.length * 2;
}

/** False when the payload must NOT be written to the localStorage fallback. */
export function payloadFitsLocalStorage(json: string): boolean {
  return payloadByteLength(json) <= LOCAL_STORAGE_LIMIT_BYTES;
}

/** natural key -> stored row (per entity). Rebuilt on every load. */
const snapshots = new Map<EntityField, EntitySnapshot>();
const nextKeys = new Map<EntityField, number>();
/** Per-entity array reference fast path: untouched arrays are never diffed. */
const writtenArrays = new Map<EntityField, unknown[]>();

let queue: Promise<unknown> = Promise.resolve();
function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const next = queue.then(task, task);
  queue = next.catch(() => undefined);
  return next;
}

function takeSnapshots() {
  const snap = new Map(snapshots);
  const keys = new Map(nextKeys);
  const arrays = new Map(writtenArrays);
  return { snap, keys, arrays };
}

function resetInMemoryState(
  newSnapshots: Map<EntityField, EntitySnapshot>,
  newNextKeys: Map<EntityField, number>,
  state?: DatabaseState
) {
  snapshots.clear();
  nextKeys.clear();
  writtenArrays.clear();
  for (const [field, snap] of newSnapshots) snapshots.set(field, snap);
  for (const [field, key] of newNextKeys) nextKeys.set(field, key);
  if (state) {
    for (const def of ENTITIES) {
      const value = state[def.field];
      if (Array.isArray(value)) writtenArrays.set(def.field, value);
    }
  }
}

/** Serialises a state into entity plans WITHOUT touching the store. */
function buildPlans(state: DatabaseState) {
  const puts: Array<{ store: string; key: number; row: unknown }> = [];
  const deletes: Array<{ store: string; key: number }> = [];
  const touched: EntityField[] = [];

  for (const def of ENTITIES) {
    const rows = state[def.field];
    // `undefined` = this caller does not track the collection → leave it alone.
    if (rows === undefined) continue;
    const list = Array.isArray(rows) ? rows : [];
    const previousArray = writtenArrays.get(def.field);
    if (previousArray === list && snapshots.has(def.field)) continue; // fast path

    const plan = planEntityWrite(
      snapshots.get(def.field) ?? new Map(),
      nextKeys.get(def.field) ?? 0,
      list,
      def.keyOf,
      hashKey
    );

    if (plan.clean && snapshots.has(def.field)) {
      // Content identical (new array, same rows) — record the array ref only.
      snapshots.set(def.field, plan.snapshot);
      writtenArrays.set(def.field, list);
      continue;
    }

    for (const put of plan.puts) puts.push({ store: def.store, ...put });
    for (const key of plan.deletes) deletes.push({ store: def.store, key });

    snapshots.set(def.field, plan.snapshot);
    nextKeys.set(def.field, plan.nextKey);
    writtenArrays.set(def.field, list);
    touched.push(def.field);
  }

  return { puts, deletes, touched };
}

/** Rolls the in-memory snapshots back when a transaction aborts. */
function rollbackInMemory(
  before: ReturnType<typeof takeSnapshots>,
  touched: EntityField[]
) {
  for (const field of touched) {
    const snap = before.snap.get(field);
    const key = before.keys.get(field);
    const array = before.arrays.get(field);
    if (snap) snapshots.set(field, snap);
    else snapshots.delete(field);
    if (key !== undefined) nextKeys.set(field, key);
    else nextKeys.delete(field);
    if (array) writtenArrays.set(field, array);
    else writtenArrays.delete(field);
  }
}

function toScalars(state: DatabaseState): ConfigScalars {
  return {
    academicYear: state.academicYear,
    examSession: state.examSession,
    slot: state.slot,
    examDate: state.examDate,
    lastSavedAt: state.lastSavedAt,
  };
}

/**
 * Saves the application state. Writes ONLY the rows that changed since the
 * previous save (or since the last load) — safe to call on every autosave.
 */
export function persistDatabaseState(state: DatabaseState): Promise<boolean> {
  // Never mutate the caller's state (export/backup snapshots may share it).
  const stamped: DatabaseState = { ...state, lastSavedAt: new Date().toISOString() };
  return enqueue(async () => {
    if (!isIdbAvailable()) return persistToLocalStorage(state);
    try {
      const db = await openEmsDatabase();
      const { puts, deletes, touched } = buildPlans(state);

      const stores = Array.from(
        new Set([...puts.map((p) => p.store), ...deletes.map((d) => d.store), CONFIG_STORE])
      );
      if (stores.length === 0) {
        // Nothing entity-side changed — still refresh scalars/config.
        const tx = db.transaction(CONFIG_STORE, "readwrite");
        tx.objectStore(CONFIG_STORE).put(toScalars(stamped), CONFIG_SCALARS);
        if (state.collegeProfile) {
          tx.objectStore(CONFIG_STORE).put(state.collegeProfile, CONFIG_PROFILE);
        }
        await txDone(tx);
        db.close();
        return true;
      }

      const before = takeSnapshots();
      const tx = db.transaction(stores, "readwrite");
      const store = tx.objectStore.bind(tx);
      try {
        for (const put of puts) store(put.store).put(put.row, put.key);
        for (const del of deletes) store(del.store).delete(del.key);
        const config = store(CONFIG_STORE);
        config.put(toScalars(stamped), CONFIG_SCALARS);
        if (state.collegeProfile) config.put(state.collegeProfile, CONFIG_PROFILE);
        await txDone(tx);
        db.close();
        return true;
      } catch (err) {
        tx.abort?.();
        rollbackInMemory(before, touched);
        db.close();
        throw err;
      }
    } catch (err) {
      console.warn("IndexedDB save failed; attempting localStorage fallback", err);
      return persistToLocalStorage(state);
    }
  });
}

function persistToLocalStorage(state: DatabaseState): boolean {
  try {
    if (typeof window === "undefined") return false;
    const json = JSON.stringify(state);
    // Never silently truncate or overwrite a good fallback with a payload the
    // browser cannot hold: the caller shows the save-failure banner instead.
    if (!payloadFitsLocalStorage(json)) {
      console.warn(
        `localStorage fallback refused: payload is ${Math.round(payloadByteLength(json) / 1048576)} MB (limit 4 MB)`
      );
      return false;
    }
    window.localStorage.setItem(FALLBACK_KEY, json);
    return true;
  } catch (e) {
    console.warn("Storage quota exceeded in localStorage fallback", e);
    return false;
  }
}

function readLocalStorageFallback(): DatabaseState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(FALLBACK_KEY);
    return raw ? sanitizeDatabaseState(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

/**
 * Loads the full application state. Migrates the legacy v1 blob on first use
 * and keeps the in-memory snapshots warm so the first save after boot does
 * not rewrite rows that are already on disk.
 */
export function loadDatabaseState(): Promise<DatabaseState | null> {
  return enqueue(async () => {
    if (!isIdbAvailable()) return readLocalStorageFallback();
    try {
      const db = await openEmsDatabase();

      const marker = await readConfigRecord<{ version: number }>(db, CONFIG_SCHEMA);

      if (!marker) {
        // --- first run on this schema: migrate the legacy single blob ---
        const legacy = await readLegacyState(db);
        if (legacy) {
          resetInMemoryState(new Map(), new Map());
          const { puts, deletes } = buildPlans(legacy);
          const stores = Array.from(
            new Set([...puts.map((p) => p.store), ...deletes.map((d) => d.store), CONFIG_STORE])
          );
          const tx = db.transaction(stores, "readwrite");
          for (const put of puts) tx.objectStore(put.store).put(put.row, put.key);
          for (const del of deletes) tx.objectStore(del.store).delete(del.key);
          tx.objectStore(CONFIG_STORE).put(toScalars(legacy), CONFIG_SCALARS);
          if (legacy.collegeProfile) {
            tx.objectStore(CONFIG_STORE).put(legacy.collegeProfile, CONFIG_PROFILE);
          }
          await txDone(tx);
          await writeSchemaMarker(db, {
            version: SCHEMA_VERSION,
            migratedFromLegacy: true,
            migratedAt: new Date().toISOString(),
          });
          db.close();
          console.info(
            `[storage] migrated legacy database -> ${puts.length} rows across ${new Set(puts.map((p) => p.store)).size} stores`
          );
          return legacy;
        }
        // Brand-new database: mark the schema but keep returning "nothing
        // saved yet" (null) so the seeded sample data survives the first boot.
        await writeSchemaMarker(db, {
          version: SCHEMA_VERSION,
          createdAt: new Date().toISOString(),
        });
        db.close();
        return readLocalStorageFallback();
      }

      const loaded = await readAllState(db);
      db.close();
      if (loaded) {
        resetInMemoryState(loaded.snapshots, loaded.nextKeys, loaded.state);
        return loaded.state;
      }
      return readLocalStorageFallback();
    } catch (err) {
      console.error("Storage hydration warning:", err);
      return readLocalStorageFallback();
    }
  });
}

export interface DatabaseHealth {
  schemaVersion: number | null;
  stores: StoreStats[];
  totalRecords: number;
  /** Rough payload size of the collections, in MB. */
  approxSizeMB: number;
  quota?: { usageMB: number; quotaMB: number };
  lastSavedAt?: string;
}

/** Health snapshot for the Database panel (counts, size, quota). */
export async function getDatabaseHealth(
  state?: DatabaseState
): Promise<DatabaseHealth | null> {
  if (!isIdbAvailable()) return null;
  try {
    const db = await openEmsDatabase();
    const marker = await readConfigRecord<{ version: number; migratedAt?: string }>(
      db,
      CONFIG_SCHEMA
    );
    const scalars = await readConfigRecord<ConfigScalars>(db, CONFIG_SCALARS);
    const stores = await collectStats(db);
    db.close();

    let approxSizeMB = 0;
    if (state) {
      approxSizeMB =
        Math.round((JSON.stringify(state).length / 1048576) * 100) / 100;
    }

    let quota: DatabaseHealth["quota"];
    if (typeof navigator !== "undefined" && navigator.storage?.estimate) {
      const est = await navigator.storage.estimate();
      quota = {
        usageMB: Math.round(((est.usage ?? 0) / 1048576) * 100) / 100,
        quotaMB: Math.round(((est.quota ?? 0) / 1048576) * 100) / 100,
      };
    }

    return {
      schemaVersion: marker?.version ?? null,
      stores,
      totalRecords: stores
        .filter((s) => s.store !== "config")
        .reduce((sum, s) => sum + s.count, 0),
      approxSizeMB,
      quota,
      lastSavedAt: scalars?.lastSavedAt,
    };
  } catch (err) {
    console.warn("Database health unavailable", err);
    return null;
  }
}

/** Full reset — callers must take a backup export first. */
export async function resetDatabase(): Promise<void> {
  await enqueue(async () => {
    if (!isIdbAvailable()) {
      if (typeof window !== "undefined") window.localStorage.removeItem(FALLBACK_KEY);
      return;
    }
    const db = await openEmsDatabase();
    await clearAllEntities(db);
    await writeSchemaMarker(db, {
      version: SCHEMA_VERSION,
      createdAt: new Date().toISOString(),
    });
    db.close();
    snapshots.clear();
    nextKeys.clear();
    writtenArrays.clear();
    if (typeof window !== "undefined") window.localStorage.removeItem(FALLBACK_KEY);
  });
}
