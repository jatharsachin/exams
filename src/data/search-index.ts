// src/data/search-index.ts
/**
 * Global search index (D7).
 *
 * Only three fields per record are kept in memory: id, PRN and name (plus an
 * optional paper/staff code). Everything else stays in IndexedDB. The index is
 * a sorted token array searched by binary prefix range, so a query never
 * scans the whole collection and stays well under 100 ms at 50k records.
 */

import type { Repository, EntityRow, QueryPage } from "./repository";

export interface SearchEntry {
  id: string;
  entity: string;
  prn?: string;
  name?: string;
  code?: string;
  subtitle?: string;
}

export interface SearchHit extends SearchEntry {
  matched: string;
}

export interface SearchIndex {
  readonly size: number;
  search(term: string, limit?: number): SearchHit[];
}

const normalise = (value: unknown): string =>
  String(value ?? "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\s+/g, " ")
    .trim();

interface Token {
  token: string;
  entry: SearchEntry;
}

export function buildSearchIndex(entries: SearchEntry[]): SearchIndex {
  const tokens: Token[] = [];
  for (const entry of entries) {
    for (const value of [entry.prn, entry.name, entry.code]) {
      const token = normalise(value);
      if (token) tokens.push({ token, entry });
    }
  }
  tokens.sort(
    (a, b) =>
      a.token.localeCompare(b.token) ||
      a.entry.entity.localeCompare(b.entry.entity) ||
      a.entry.id.localeCompare(b.entry.id)
  );

  const lowerBound = (query: string): number => {
    let lo = 0;
    let hi = tokens.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (tokens[mid].token < query) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  };

  return {
    size: entries.length,
    search(term, limit = 20) {
      const query = normalise(term);
      if (!query) return [];
      const hits: SearchHit[] = [];
      const seen = new Set<string>();
      for (let i = lowerBound(query); i < tokens.length; i++) {
        const { token, entry } = tokens[i];
        if (!token.startsWith(query)) break;
        const key = `${entry.entity}:${entry.id}`;
        if (seen.has(key)) continue;
        seen.add(key);
        hits.push({ ...entry, matched: token });
        if (hits.length >= limit) break;
      }
      return hits;
    },
  };
}

/** Entities that feed the global search, with the fields to index. */
const SEARCH_SOURCES: Array<{
  entity: string;
  prn?: string;
  name: string;
  code?: string;
}> = [
  { entity: "student", prn: "prnNumber", name: "studentName" },
  { entity: "staff", name: "fullName", code: "employeeCode" },
  { entity: "subject", name: "title", code: "code" },
];

/**
 * Loads the (id, PRN, name) tuples from the repository, discarding every other
 * field immediately. Never loads a whole collection into React state.
 */
export async function loadSearchEntries(repo: Repository): Promise<SearchEntry[]> {
  const entries: SearchEntry[] = [];
  for (const source of SEARCH_SOURCES) {
    let cursor: string | null = null;
    do {
      const page: QueryPage<EntityRow> = await repo.query(source.entity, { limit: 5000, cursor });
      for (const row of page.rows) {
        entries.push({
          id: row.id,
          entity: source.entity,
          prn: source.prn ? String(row[source.prn] ?? "") : undefined,
          name: String(row[source.name] ?? ""),
          code: source.code ? String(row[source.code] ?? "") : undefined,
        });
      }
      cursor = page.nextCursor;
    } while (cursor);
  }
  return entries;
}
