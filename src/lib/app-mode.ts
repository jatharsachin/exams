// src/lib/app-mode.ts
/**
 * Installation mode: DEMO (fictional sample data) or LIVE (real exam use).
 *
 * The mode is an installation flag stored OUTSIDE the database, so switching
 * it never rewrites a stored record. Existing databases keep their data:
 *   - a non-empty database continues in its stored mode (or LIVE when the
 *     install predates the mode flag),
 *   - only a truly empty database with no stored mode shows the chooser.
 *
 * Demo records are tracked by natural key in a manifest so "Switch to live
 * mode" removes exactly the records the demo seed created and nothing else.
 */

import { ENTITIES } from "./db/schema";

export type EmsMode = "demo" | "live";

export const EMS_MODE_KEY = "ems_mode";
export const DEMO_MANIFEST_KEY = "ems_demo_manifest";

/** Minimal Storage surface (localStorage in the app, a fake in tests). */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function readStoredMode(storage: StorageLike): EmsMode | null {
  try {
    const raw = storage.getItem(EMS_MODE_KEY);
    return raw === "demo" || raw === "live" ? raw : null;
  } catch {
    return null;
  }
}

export function writeStoredMode(storage: StorageLike, mode: EmsMode): void {
  try {
    storage.setItem(EMS_MODE_KEY, mode);
  } catch {
    /* storage unavailable — the session still works, mode just won't persist */
  }
}

export function clearStoredMode(storage: StorageLike): void {
  try {
    storage.removeItem(EMS_MODE_KEY);
  } catch {
    /* ignore */
  }
}

/**
 * Decides which mode a boot belongs to.
 *
 * `hasExistingData` wins over the stored flag: a database that already holds
 * records is never sent through the chooser. When no mode was ever stored for
 * such a database (legacy install), it silently becomes LIVE and nothing in
 * the database is touched.
 */
export function decideBootMode(
  hasExistingData: boolean,
  storedMode: EmsMode | null
): "choose" | EmsMode {
  if (hasExistingData) return storedMode ?? "live";
  return storedMode ?? "choose";
}

/** True when any persisted entity collection holds at least one record. */
export function hasStoredRecords(state: unknown): boolean {
  if (!state || typeof state !== "object") return false;
  const record = state as Record<string, unknown>;
  return ENTITIES.some((def) => {
    const value = record[def.field];
    return Array.isArray(value) && value.length > 0;
  });
}

// ---------------------------------------------------------------------------
// Demo manifest
// ---------------------------------------------------------------------------

/** collection field -> natural keys of the rows created by the demo seed */
export type DemoManifest = Record<string, string[]>;

/** Stable natural key for a stored row (never a seat number alone). */
export function naturalKey(row: unknown): string | null {
  if (!row || typeof row !== "object") return null;
  const r = row as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === "string" && v.length > 0 ? v : null);

  const id = str(r.id);
  if (id) return id;
  const registrationId = str(r.registrationId);
  if (registrationId) return registrationId;
  const employeeCode = str(r.employeeCode);
  if (employeeCode) return employeeCode;

  // Paper-wise rows: PRN (or the marks ledger's seatNo, which equals the PRN)
  // plus the subject is unique.
  const candidateNo = str(r.prnNumber) ?? str(r.seatNo);
  if (candidateNo) return `${candidateNo}|${String(r.subjectCode ?? "")}`;

  const orderNo = str(r.orderNo);
  if (orderNo) return orderNo;
  const referenceNo = str(r.referenceNo);
  if (referenceNo) return referenceNo;
  return null;
}

/** Builds the manifest of rows the demo seed is about to create. */
export function buildDemoManifest(
  seed: Record<string, unknown[]>
): DemoManifest {
  const manifest: DemoManifest = {};
  for (const [field, rows] of Object.entries(seed)) {
    if (!Array.isArray(rows)) continue;
    const keys = rows.map(naturalKey).filter((k): k is string => !!k);
    if (keys.length > 0) manifest[field] = keys;
  }
  return manifest;
}

export function readDemoManifest(storage: StorageLike): DemoManifest | null {
  try {
    const raw = storage.getItem(DEMO_MANIFEST_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DemoManifest;
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

export function writeDemoManifest(
  storage: StorageLike,
  manifest: DemoManifest
): void {
  try {
    storage.setItem(DEMO_MANIFEST_KEY, JSON.stringify(manifest));
  } catch {
    /* ignore */
  }
}

export function clearDemoManifest(storage: StorageLike): void {
  try {
    storage.removeItem(DEMO_MANIFEST_KEY);
  } catch {
    /* ignore */
  }
}

/**
 * Removes only the rows listed in the demo manifest. User-added rows stay.
 * Unknown manifest entries (already deleted rows) are ignored.
 */
export function stripDemoRecords<T>(
  rows: T[],
  demoKeys: string[] | undefined
): { kept: T[]; removed: number } {
  if (!demoKeys || demoKeys.length === 0) return { kept: rows, removed: 0 };
  const doomed = new Set(demoKeys);
  const kept = rows.filter((row) => {
    const key = naturalKey(row);
    return !(key && doomed.has(key));
  });
  return { kept, removed: rows.length - kept.length };
}
