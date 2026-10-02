// src/lib/db/diff.ts
/**
 * Pure incremental-write planner for the ERP storage engine.
 *
 * The legacy database kept the ENTIRE application state in one IndexedDB
 * record, so every autosave re-serialised everything (~4.6 MB at 20,000
 * students) even when a single attendance flag changed. The engine below
 * plans the MINIMAL set of puts/deletes needed to move the store from the
 * last written snapshot to the new array:
 *
 *   - rows kept by reference            -> nothing written
 *   - rows added / replaced (by ref)    -> one `put`
 *   - rows missing from the new array   -> one `delete`
 *
 * Identity comes from a per-entity natural key (`keyOf`). Records without a
 * trustworthy natural key fall back to a content hash, so two byte-identical
 * rows collapse (they are true duplicates) but no distinct row is ever
 * silently overwritten.
 *
 * Rows are stored under a monotonically increasing INTEGER key. Natural keys
 * live only inside the in-memory snapshot, so:
 *   - reading a store back returns rows in insertion order (integer key
 *     order), and
 *   - editing a row keeps it in place (its integer key is reused).
 *
 * This module is deliberately dependency-free so it can be unit-tested
 * without IndexedDB.
 */

export interface StoredRef {
  /** Integer primary key the row is stored under (insertion order). */
  key: number;
  /** Last row object written for this natural key (reference compared). */
  row: unknown;
}

/** natural key -> position/key of the row currently in the store */
export type EntitySnapshot = Map<string, StoredRef>;

export interface PlannedPut {
  key: number;
  row: unknown;
}

export interface EntityPlan {
  puts: PlannedPut[];
  deletes: number[];
  /** Snapshot to keep in memory AFTER this plan is applied. */
  snapshot: EntitySnapshot;
  /** Next free integer key for this entity. */
  nextKey: number;
  /** True when nothing at all changed (store left untouched). */
  clean: boolean;
}

/** FNV-1a (32 bit) over a stable JSON string — small, fast, dependency-free. */
export function stableHash(value: unknown): string {
  const text =
    typeof value === "string"
      ? value
      : JSON.stringify(value) ?? String(Math.random());
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  // Seed with the length so short/long payloads with a common tail differ.
  return `h${(hash >>> 0).toString(36)}${text.length.toString(36)}`;
}

/** Content-hash key — the universal fallback when no natural key exists. */
export function hashKey(row: unknown): string {
  return `#:${stableHash(row)}`;
}

/**
 * Reads a natural key out of a row, returning "" when the value is absent so
 * the caller can fall back to the content hash.
 */
export function firstPresent(
  row: Record<string, unknown>,
  fields: string[]
): string {
  const parts: string[] = [];
  for (const field of fields) {
    const value = row[field];
    if (value !== undefined && value !== null && String(value).trim() !== "") {
      parts.push(String(value).trim());
    }
  }
  return parts.length === fields.length ? parts.join("|") : "";
}

/**
 * Plans the write that turns `prev` (what the store already holds) into
 * `rows` (what the application now holds).
 *
 * @param keyOf     natural-key extractor for the entity
 * @param fallback  used when `keyOf` is empty OR when two DIFFERENT rows in
 *                  the same array collide on the same natural key (duplicate
 *                  ids in source data) — the second row is parked under its
 *                  content hash instead of overwriting the first.
 */
export function planEntityWrite(
  prev: EntitySnapshot,
  prevNextKey: number,
  rows: readonly unknown[],
  keyOf: (row: unknown) => string,
  fallback: (row: unknown) => string = hashKey
): EntityPlan {
  const snapshot: EntitySnapshot = new Map(prev);
  const puts: PlannedPut[] = [];
  const deletes: number[] = [];
  let nextKey = prevNextKey;
  const seen = new Map<string, unknown>();

  for (const row of rows) {
    let naturalKey = keyOf(row) || fallback(row);
    const clash = seen.get(naturalKey);
    if (clash !== undefined && clash !== row) {
      // Same natural key, different content: source data has duplicate ids.
      // Park this one under its content hash instead of dropping a record.
      naturalKey = fallback(row);
      if (seen.has(naturalKey)) continue; // byte-identical duplicate
    }
    seen.set(naturalKey, row);

    const existing = snapshot.get(naturalKey);
    if (existing) {
      if (existing.row !== row) {
        // Same record, new object -> update in place (keeps its position).
        puts.push({ key: existing.key, row });
        snapshot.set(naturalKey, { key: existing.key, row });
      }
    } else {
      const key = nextKey++;
      puts.push({ key, row });
      snapshot.set(naturalKey, { key, row });
    }
  }

  for (const [naturalKey, ref] of prev) {
    if (!seen.has(naturalKey)) {
      deletes.push(ref.key);
      snapshot.delete(naturalKey);
    }
  }

  return {
    puts,
    deletes,
    snapshot,
    nextKey,
    clean: puts.length === 0 && deletes.length === 0,
  };
}

/** Builds the snapshot for a freshly READ store (key -> row). */
export function snapshotFromRows(
  entries: Array<{ key: number; row: unknown }>,
  keyOf: (row: unknown) => string,
  fallback: (row: unknown) => string = hashKey
): { snapshot: EntitySnapshot; nextKey: number } {
  const snapshot: EntitySnapshot = new Map();
  let nextKey = 0;
  for (const { key, row } of entries) {
    let naturalKey = keyOf(row) || fallback(row);
    // Duplicate natural keys in storage: keep the first, park the rest.
    if (snapshot.has(naturalKey)) naturalKey = fallback(row);
    if (snapshot.has(naturalKey)) continue;
    snapshot.set(naturalKey, { key, row });
    if (key >= nextKey) nextKey = key + 1;
  }
  return { snapshot, nextKey };
}
