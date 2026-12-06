// src/data/index.ts
/**
 * Application repository singleton.
 *
 * Browser: Dexie / IndexedDB. SSR or a browser that blocks IndexedDB:
 * in-memory driver so rendering never crashes (nothing is persisted there).
 */

import { RepositoryCore, type Repository } from "./repository";
import { DexieDriver, isIndexedDbAvailable, NEW_DB_NAME } from "./dexie-driver";
import { MemoryDriver } from "./memory-driver";
import { registryCatalog } from "./registry";

let instance: Repository | null = null;

/**
 * The database the app should open. A restore into a verified NEW database
 * swaps by pointing here; the old database is never deleted automatically.
 */
export const ACTIVE_DB_KEY = "sppu_ems_active_db";

export function activeDatabaseName(): string {
  if (typeof window === "undefined") return NEW_DB_NAME;
  try {
    return window.localStorage.getItem(ACTIVE_DB_KEY) || NEW_DB_NAME;
  } catch {
    return NEW_DB_NAME;
  }
}

export function setActiveDatabaseName(name: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(ACTIVE_DB_KEY, name);
  } catch {
    /* storage blocked */
  }
}

export function getRepository(): Repository {
  if (!instance) {
    const catalog = registryCatalog();
    if (typeof window !== "undefined" && isIndexedDbAvailable()) {
      instance = new RepositoryCore({
        catalog,
        driver: new DexieDriver(activeDatabaseName(), catalog),
      });
    } else {
      instance = new RepositoryCore({ catalog, driver: new MemoryDriver() });
    }
  }
  return instance;
}

/** Test hook: replace the singleton (memory driver, spies, …). */
export function setRepository(repository: Repository | null): void {
  instance = repository;
}

export { NEW_DB_NAME };
