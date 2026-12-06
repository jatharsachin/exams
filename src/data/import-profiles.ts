// src/data/import-profiles.ts
/**
 * Saved import profiles (X1).
 *
 * Remembers the Excel column mapping per import source (SPPU namelist, portal
 * export, internal marks, a master's Excel import…) so the next session is one
 * click. When a new file's columns changed, the caller warns before applying:
 * added / removed columns are listed explicitly.
 */

import type { Actor, Repository } from "./repository";
import { normaliseHeader } from "./registry";

export interface ImportProfile {
  id: string;
  source: string;
  headers: string[];
  mapping: Record<string, string>;
  lastUsedAt?: string;
}

export interface HeaderDiff {
  added: string[];
  removed: string[];
  changed: boolean;
}

/** Case/space-insensitive signature of a header list. */
export function headerSignature(headers: string[]): string {
  return [...new Set(headers.map(normaliseHeader))].sort().join("|");
}

/** What changed between the saved and the current header list. */
export function diffHeaders(saved: string[], current: string[]): HeaderDiff {
  const before = new Map(saved.map((h) => [normaliseHeader(h), h]));
  const after = new Map(current.map((h) => [normaliseHeader(h), h]));
  const added = [...after.entries()]
    .filter(([key]) => !before.has(key))
    .map(([, header]) => header);
  const removed = [...before.entries()]
    .filter(([key]) => !after.has(key))
    .map(([, header]) => header);
  return { added, removed, changed: added.length > 0 || removed.length > 0 };
}

/** Builds the mapping to remember from a file's headers + registry aliases. */
export function mappingFromHeaders(
  headers: string[],
  columnMap: Record<string, string>
): Record<string, string> {
  const mapping: Record<string, string> = {};
  for (const header of headers) {
    const key = normaliseHeader(header);
    const field = columnMap[key];
    if (field) mapping[key] = field;
  }
  return mapping;
}

/** The mapping to use for a file: saved profile first, registry aliases after. */
export function resolveMapping(
  headers: string[],
  profile: ImportProfile | null,
  columnMap: Record<string, string>
): { mapping: Record<string, string>; unmatched: string[] } {
  const mapping: Record<string, string> = {};
  const unmatched: string[] = [];
  for (const header of headers) {
    const key = normaliseHeader(header);
    const field = profile?.mapping[key] ?? columnMap[key];
    if (field) mapping[key] = field;
    else unmatched.push(header);
  }
  return { mapping, unmatched };
}

export async function listImportProfiles(repo: Repository): Promise<ImportProfile[]> {
  const page = await repo.query("importProfile", {
    sort: { field: "lastUsedAt", direction: "desc" },
    limit: 500,
  });
  return page.rows.map(toProfile);
}

export async function loadImportProfile(
  repo: Repository,
  source: string
): Promise<ImportProfile | null> {
  const page = await repo.query("importProfile", {
    filters: [{ field: "source", op: "eq", value: source }],
    limit: 1,
  });
  return page.rows[0] ? toProfile(page.rows[0]) : null;
}

/** Creates or updates the profile for a source. */
export async function saveImportProfile(
  repo: Repository,
  input: {
    source: string;
    headers: string[];
    mapping: Record<string, string>;
  },
  actor?: Actor
): Promise<ImportProfile> {
  const existing = await loadImportProfile(repo, input.source);
  const now = new Date().toISOString();
  if (existing) {
    const row = await repo.update(
      "importProfile",
      existing.id,
      {
        headers: input.headers,
        mapping: input.mapping,
        lastUsedAt: now,
      },
      { actor }
    );
    return toProfile(row);
  }
  const row = await repo.put(
    "importProfile",
    {
      source: input.source,
      headers: input.headers,
      mapping: input.mapping,
      lastUsedAt: now,
    },
    { actor }
  );
  return toProfile(row);
}

function toProfile(row: Record<string, unknown>): ImportProfile {
  return {
    id: String(row.id),
    source: String(row.source),
    headers: Array.isArray(row.headers) ? (row.headers as string[]) : [],
    mapping:
      row.mapping && typeof row.mapping === "object"
        ? (row.mapping as Record<string, string>)
        : {},
    lastUsedAt: row.lastUsedAt ? String(row.lastUsedAt) : undefined,
  };
}
