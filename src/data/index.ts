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

export function getRepository(): Repository {
  if (!instance) {
    const catalog = registryCatalog();
    if (typeof window !== "undefined" && isIndexedDbAvailable()) {
      instance = new RepositoryCore({
        catalog,
        driver: new DexieDriver(NEW_DB_NAME, catalog),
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
