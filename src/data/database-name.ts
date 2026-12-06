// src/data/database-name.ts
/**
 * Which database this tab should open (X5).
 *
 *   training mode ON  -> the separate practice database
 *   otherwise         -> the pointer set by a verified restore, or the default
 *
 * Training mode never deletes or rewrites the live database: it only changes
 * the name the app opens and temporarily switches the demo/live flag to demo.
 */

import { EMS_MODE_KEY, type EmsMode } from "@/lib/app-mode";

export const DEFAULT_DB_NAME = "SPPU_EMS_V2";
export const DEMO_DB_NAME = "SPPU_EMS_V2_DEMO";
export const ACTIVE_DB_KEY = "sppu_ems_active_db";
export const TRAINING_KEY = "sppu_ems_training";
export const TRAINING_PREV_MODE_KEY = "sppu_ems_training_prev_mode";

export interface NameStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function storageOrDefault(storage?: NameStorage): NameStorage | null {
  if (storage) return storage;
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/**
 * The browser storage used for installation flags (mode, demo manifest,
 * training, restore pointer). App modules receive it from here instead of
 * touching `window.localStorage` themselves.
 */
export function browserStorage(): NameStorage | null {
  return storageOrDefault();
}

/**
 * Deletes a browser database by name. Lives in the data layer so no UI
 * component talks to IndexedDB directly.
 */
export function deleteBrowserDatabase(name: string): Promise<void> {
  if (typeof indexedDB === "undefined") return Promise.resolve();
  return new Promise((resolve) => {
    const request = indexedDB.deleteDatabase(name);
    request.onsuccess = () => resolve();
    request.onerror = () => resolve();
    request.onblocked = () => resolve();
  });
}

/** Enters or leaves training mode on the browser storage, then reloads. */
export function setTrainingMode(on: boolean): void {
  const storage = storageOrDefault();
  if (!storage) return;
  if (on) enterTrainingMode(storage);
  else exitTrainingMode(storage);
}

/** Pure resolution used by the app and the tests. */
export function resolveActiveDatabase(options: {
  training?: boolean;
  pointer?: string | null;
  defaultName?: string;
}): string {
  if (options.training) return DEMO_DB_NAME;
  return options.pointer || options.defaultName || DEFAULT_DB_NAME;
}

export function isTrainingMode(storage?: NameStorage): boolean {
  return storageOrDefault(storage)?.getItem(TRAINING_KEY) === "1";
}

/** Database the app should open right now (browser only). */
export function activeDatabaseName(): string {
  const storage = storageOrDefault();
  if (!storage) return DEFAULT_DB_NAME;
  let pointer: string | null = null;
  try {
    pointer = storage.getItem(ACTIVE_DB_KEY);
  } catch {
    pointer = null;
  }
  return resolveActiveDatabase({
    training: storage.getItem(TRAINING_KEY) === "1",
    pointer,
  });
}

/** Points the app at another database (used after a verified restore). */
export function setActiveDatabaseName(name: string): void {
  const storage = storageOrDefault();
  if (!storage) return;
  try {
    storage.setItem(ACTIVE_DB_KEY, name);
  } catch {
    /* storage blocked */
  }
}

/**
 * Switches to the practice database. The previous demo/live mode is saved so
 * exiting training restores exactly the old state.
 */
export function enterTrainingMode(storage: NameStorage): void {
  if (storage.getItem(TRAINING_KEY) === "1") return;
  const previous = storage.getItem(EMS_MODE_KEY) as EmsMode | null;
  if (previous) storage.setItem(TRAINING_PREV_MODE_KEY, previous);
  storage.setItem(TRAINING_KEY, "1");
  storage.setItem(EMS_MODE_KEY, "demo");
}

export function exitTrainingMode(storage: NameStorage): void {
  storage.removeItem(TRAINING_KEY);
  const previous = storage.getItem(TRAINING_PREV_MODE_KEY);
  if (previous) storage.setItem(EMS_MODE_KEY, previous);
  else storage.removeItem(EMS_MODE_KEY);
  storage.removeItem(TRAINING_PREV_MODE_KEY);
}
