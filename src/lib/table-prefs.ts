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
    return {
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
