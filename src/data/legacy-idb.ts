// src/data/legacy-idb.ts
/**
 * Read-only adapter over the OLD IndexedDB database (D4).
 *
 * The old database is opened with NO version argument, so the browser never
 * upgrades it. If it does not exist, the open request fires `upgradeneeded`
 * and we abort the transaction immediately: no database is created, renamed
 * or modified.
 */

import { sanitizeDatabaseState } from "@/lib/db/validate";
import {
  runMigration,
  type MigrationProgress,
  type MigrationReport,
  type MigrationSource,
  type SourceRow,
} from "./migration";
import type { Repository } from "./repository";

export const LEGACY_DB_NAME = "SPPU_EMS_DATABASE";
export const LEGACY_CONFIG_STORE = "config";
export const LEGACY_BLOB_STORE = "ems_state";
export const LEGACY_BLOB_KEY = "current_state";

/** Opens the old database read-only; rejects when it does not exist. */
export function openLegacyReadOnly(name = LEGACY_DB_NAME): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB is not available"));
      return;
    }
    const request = indexedDB.open(name);
    let created = false;
    request.onupgradeneeded = () => {
      created = true;
      try {
        request.transaction?.abort();
      } catch {
        /* already aborting */
      }
    };
    request.onerror = () =>
      reject(request.error ?? new Error(`Old database "${name}" not found`));
    request.onblocked = () =>
      reject(new Error(`Old database "${name}" is blocked by another tab`));
    request.onsuccess = () => {
      const db = request.result;
      if (created) {
        db.close();
        reject(new Error(`Old database "${name}" not found`));
        return;
      }
      resolve(db);
    };
  });
}

/** True when the old database exists (never creates it). */
export async function legacyDatabaseExists(name = LEGACY_DB_NAME): Promise<boolean> {
  try {
    const db = await openLegacyReadOnly(name);
    db.close();
    return true;
  } catch {
    return false;
  }
}

function requestValue<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export class LegacyIdbSource implements MigrationSource {
  readonly name: string;

  constructor(private readonly db: IDBDatabase, name = LEGACY_DB_NAME) {
    this.name = name;
  }

  async stores(): Promise<string[]> {
    return [...this.db.objectStoreNames].filter(
      (store) => store !== LEGACY_CONFIG_STORE && store !== LEGACY_BLOB_STORE
    );
  }

  async count(store: string): Promise<number> {
    if (!this.db.objectStoreNames.contains(store)) return 0;
    const tx = this.db.transaction(store, "readonly");
    return requestValue(tx.objectStore(store).count());
  }

  async readChunk(store: string, offset: number, limit: number): Promise<SourceRow[]> {
    if (!this.db.objectStoreNames.contains(store)) return [];
    const tx = this.db.transaction(store, "readonly");
    const objectStore = tx.objectStore(store);
    return new Promise((resolve, reject) => {
      const rows: SourceRow[] = [];
      const request = objectStore.openCursor();
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const cursor = request.result;
        if (!cursor) {
          resolve(rows);
          return;
        }
        if (offset > 0) {
          offset--;
          cursor.advance(offset + 1);
          return;
        }
        rows.push({ key: String(cursor.primaryKey), row: cursor.value });
        if (rows.length >= limit) {
          resolve(rows);
          return;
        }
        cursor.continue();
      };
    });
  }

  async readConfig(key: string): Promise<unknown | undefined> {
    if (!this.db.objectStoreNames.contains(LEGACY_CONFIG_STORE)) return undefined;
    const tx = this.db.transaction(LEGACY_CONFIG_STORE, "readonly");
    const value = await requestValue(tx.objectStore(LEGACY_CONFIG_STORE).get(key));
    return value ?? undefined;
  }

  async readLegacyBlob(): Promise<Record<string, unknown> | null> {
    if (!this.db.objectStoreNames.contains(LEGACY_BLOB_STORE)) return null;
    const tx = this.db.transaction(LEGACY_BLOB_STORE, "readonly");
    const value = await requestValue(
      tx.objectStore(LEGACY_BLOB_STORE).get(LEGACY_BLOB_KEY)
    );
    if (!value) return null;
    return sanitizeDatabaseState(value) as unknown as Record<string, unknown>;
  }

  close(): void {
    this.db.close();
  }
}

export interface LegacyMigrationOptions {
  repo: Repository;
  onProgress?: (progress: MigrationProgress) => void;
  actor?: string;
  chunkSize?: number;
  writeReport?: boolean;
}

/**
 * Opens the old database read-only and migrates it into the repository.
 * Resolves `{ report: null }` when there is no old database.
 */
export async function migrateLegacyDatabase(
  options: LegacyMigrationOptions
): Promise<MigrationReport | null> {
  if (!(await legacyDatabaseExists())) return null;
  const db = await openLegacyReadOnly();
  const source = new LegacyIdbSource(db);
  try {
    return await runMigration({
      source,
      repo: options.repo,
      chunkSize: options.chunkSize,
      onProgress: options.onProgress,
      actor: options.actor,
      writeReport: options.writeReport,
    });
  } finally {
    source.close();
  }
}

/**
 * Manual "Delete old data" action. Only call after a verified migration and
 * at least one successful exam cycle, with a typed confirmation in the UI.
 */
export function deleteLegacyDatabase(name = LEGACY_DB_NAME): Promise<void> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB is not available"));
      return;
    }
    const request = indexedDB.deleteDatabase(name);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
    request.onblocked = () =>
      reject(new Error("Close every other tab using the old database first"));
  });
}
