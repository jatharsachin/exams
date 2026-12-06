// src/lib/table-prefs.ts
/**
 * Per-entity table preferences: hidden columns and saved filter presets.
 *
 * Pure helpers (unit-tested) plus read/write through an injected StorageLike,
 * so components never touch localStorage themselves.
 */

import type { StorageLike } from "./app-mode";

export const TABLE_PREFS_PREFIX = "sppu_ems_table_prefs:";

export interface SavedFilter {
  name: string;
  search: string;
}

export interface TablePrefs {
  hiddenColumns: string[];
  savedFilters: SavedFilter[];
  /** Extended view settings (DataTable v2); absent on old saved values. */
  columnOrder?: string[];
  density?: "compact" | "comfortable";
  sort?: { field: string; direction: "asc" | "desc" } | null;
}

export const EMPTY_TABLE_PREFS: TablePrefs = { hiddenColumns: [], savedFilters: [] };

export function tablePrefsKey(entity: string): string {
  return `${TABLE_PREFS_PREFIX}${entity}`;
}

/** Tolerant parse: a corrupted / older value never breaks a screen. */
export function parseTablePrefs(raw: string | null): TablePrefs {
  if (!raw) return EMPTY_TABLE_PREFS;
  try {
    const parsed = JSON.parse(raw) as Partial<TablePrefs>;
    const prefs: TablePrefs = {
      hiddenColumns: Array.isArray(parsed.hiddenColumns)
        ? parsed.hiddenColumns.filter((k): k is string => typeof k === "string")
        : [],
      savedFilters: Array.isArray(parsed.savedFilters)
        ? parsed.savedFilters.filter(
            (f): f is SavedFilter =>
              !!f && typeof f.name === "string" && typeof f.search === "string"
          )
        : [],
    };
    if (Array.isArray(parsed.columnOrder)) {
      prefs.columnOrder = parsed.columnOrder.filter((k): k is string => typeof k === "string");
    }
    if (parsed.density === "compact" || parsed.density === "comfortable") {
      prefs.density = parsed.density;
    }
    if (
      parsed.sort &&
      typeof parsed.sort.field === "string" &&
      (parsed.sort.direction === "asc" || parsed.sort.direction === "desc")
    ) {
      prefs.sort = { field: parsed.sort.field, direction: parsed.sort.direction };
    }
    return prefs;
  } catch {
    return EMPTY_TABLE_PREFS;
  }
}

export function serializeTablePrefs(prefs: TablePrefs): string {
  return JSON.stringify(prefs);
}

export function loadTablePrefs(storage: StorageLike, entity: string): TablePrefs {
  try {
    return parseTablePrefs(storage.getItem(tablePrefsKey(entity)));
  } catch {
    return EMPTY_TABLE_PREFS;
  }
}

export function saveTablePrefs(
  storage: StorageLike,
  entity: string,
  prefs: TablePrefs
): void {
  try {
    storage.setItem(tablePrefsKey(entity), serializeTablePrefs(prefs));
  } catch {
    /* storage full / blocked: the table still works, only prefs are lost */
  }
}

export function toggleColumn(prefs: TablePrefs, key: string): TablePrefs {
  const hidden = new Set(prefs.hiddenColumns);
  if (hidden.has(key)) hidden.delete(key);
  else hidden.add(key);
  return { ...prefs, hiddenColumns: [...hidden] };
}

export function visibleColumns<T extends { key: string }>(
  columns: T[],
  prefs: TablePrefs
): T[] {
  const hidden = new Set(prefs.hiddenColumns);
  return columns.filter((column) => !hidden.has(column.key));
}

/** Adds (or replaces) a named filter preset; blank names / searches are ignored. */
export function addSavedFilter(
  prefs: TablePrefs,
  name: string,
  search: string
): TablePrefs {
  const trimmedName = name.trim();
  const trimmedSearch = search.trim();
  if (!trimmedName || !trimmedSearch) return prefs;
  return {
    ...prefs,
    savedFilters: [
      ...prefs.savedFilters.filter((f) => f.name !== trimmedName),
      { name: trimmedName, search: trimmedSearch },
    ],
  };
}

export function removeSavedFilter(prefs: TablePrefs, name: string): TablePrefs {
  return { ...prefs, savedFilters: prefs.savedFilters.filter((f) => f.name !== name) };
}

/** Applies a saved column order; unknown/new columns keep their place at the end. */
export function orderedColumns<T extends { key: string }>(
  columns: T[],
  prefs: TablePrefs
): T[] {
  const order = prefs.columnOrder ?? [];
  if (order.length === 0) return columns;
  const rank = new Map(order.map((key, index) => [key, index]));
  return [...columns].sort((a, b) => {
    const ra = rank.get(a.key) ?? Number.MAX_SAFE_INTEGER;
    const rb = rank.get(b.key) ?? Number.MAX_SAFE_INTEGER;
    return ra - rb;
  });
}

/** Moves one column left (-1) or right (+1) in the saved order. */
export function moveColumn(
  prefs: TablePrefs,
  key: string,
  delta: -1 | 1,
  allKeys: string[]
): TablePrefs {
  const current = prefs.columnOrder?.length
    ? prefs.columnOrder.filter((k) => allKeys.includes(k))
    : [...allKeys];
  for (const k of allKeys) if (!current.includes(k)) current.push(k);
  const index = current.indexOf(key);
  const target = index + delta;
  if (index < 0 || target < 0 || target >= current.length) return prefs;
  [current[index], current[target]] = [current[target], current[index]];
  return { ...prefs, columnOrder: current };
}
