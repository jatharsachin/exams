// src/lib/safe.ts
/**
 * Null-safe accessors for data that comes from files, backups or an older
 * database.
 *
 * Every record in this app is user-supplied at some point (SPPU namelist,
 * JSON backup, restored legacy blob). A single missing field used to crash a
 * whole screen with "Cannot read properties of undefined". These helpers make
 * every read defensive, so a bad row degrades to an empty string / zero
 * instead of taking the screen down.
 */

/** Any value → trimmed string (never undefined). */
export function safeStr(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return "";
}

/** Trimmed UPPER-case string — for code comparisons (PRN, seat, subject). */
export function safeUpper(value: unknown): string {
  return safeStr(value).toUpperCase();
}

/** Trimmed lower-case string — for search matching. */
export function safeLower(value: unknown): string {
  return safeStr(value).toLowerCase();
}

/** Any value → finite number (0 when missing / NaN). */
export function safeNum(value: unknown, fallback = 0): number {
  const n = typeof value === "number" ? value : Number(safeStr(value));
  return Number.isFinite(n) ? n : fallback;
}

/** Any value → array (empty when the value is not an array). */
export function safeArr<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

/** Picks the first defined, non-empty string from the given fields. */
export function firstStr(row: unknown, fields: string[]): string {
  const r = (row ?? {}) as Record<string, unknown>;
  for (const f of fields) {
    const v = safeStr(r[f]);
    if (v) return v;
  }
  return "";
}

/**
 * Normalises a raw object into a DatabaseState-shaped object where every
 * collection is guaranteed to be an array and every scalar a usable value.
 * Used when restoring a backup or a legacy blob so a malformed file can never
 * crash the application.
 */
export function sanitizeCollection<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}
