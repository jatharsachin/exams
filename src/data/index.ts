// src/data/index.ts
/**
 * Application repository singleton.
 *
 * Browser: Dexie / IndexedDB. SSR or a browser that blocks IndexedDB:
 * in-memory driver so rendering never crashes (nothing is persisted there).
 *
 * The database name comes from `database-name.ts`: training mode opens the
 * separate practice database, otherwise the restore pointer or the default.
 */

import { RepositoryCore, type Repository } from "./repository";
import { DexieDriver, isIndexedDbAvailable } from "./dexie-driver";
import { MemoryDriver } from "./memory-driver";
import { registryCatalog } from "./registry";
import { activeDatabaseName } from "./database-name";

let instance: Repository | null = null;

export {
  ACTIVE_DB_KEY,
  DEFAULT_DB_NAME,
  DEMO_DB_NAME,
  activeDatabaseName,
  browserStorage,
  deleteBrowserDatabase,
  enterTrainingMode,
  exitTrainingMode,
  isTrainingMode,
  setActiveDatabaseName,
  setTrainingMode,
} from "./database-name";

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
