// src/data/fuzzy-match.ts
/**
 * Fuzzy name / PRN matching for reconciliation (X2).
 *
 * Used when the inward register, the SPPU namelist and the summary statement
 * do not agree exactly. Matching is deterministic and one-to-one:
 *
 *   1. exact PRN,
 *   2. unique PRN suffix (a truncated/leading-zero variant),
 *   3. exact normalised name,
 *   4. fuzzy name (edit distance + token overlap) above a threshold.
 *
 * Anything that could match more than one record is returned as AMBIGUOUS for
 * the review screen instead of being guessed.
 */

export interface MatchRow {
  id: string;
  prn?: string;
  name: string;
  source?: string;
  extra?: Record<string, unknown>;
}

export type MatchMethod = "prn-exact" | "prn-suffix" | "name-exact" | "name-fuzzy";

export interface MatchPair {
  left: MatchRow;
  right: MatchRow;
  score: number;
  method: MatchMethod;
}

export interface AmbiguousMatch {
  left: MatchRow;
  candidates: Array<{ right: MatchRow; score: number; method: MatchMethod }>;
}

export interface ReconcileResult {
  matched: MatchPair[];
  unmatchedLeft: MatchRow[];
  unmatchedRight: MatchRow[];
  ambiguous: AmbiguousMatch[];
}

export interface ReconcileOptions {
  /** Minimum fuzzy score to consider a match (default 0.82). */
  threshold?: number;
  /** Allow matching a PRN that is a suffix/prefix of the other (default true). */
  prnSuffix?: boolean;
  /** Cap fuzzy candidates per row to bound the worst case (default 500). */
  maxCandidates?: number;
}

const HONORIFICS = new Set(["mr", "mrs", "ms", "miss", "dr", "prof", "shri", "smt", "ku"]);

/** Uppercase, punctuation removed, honorifics dropped, spaces collapsed. */
export function normaliseName(value: unknown): string {
  return String(value ?? "")
    .toUpperCase()
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter((token) => token && !HONORIFICS.has(token.toLowerCase()))
    .join(" ")
    .trim();
}

/** Digits only, for PRN comparison. */
export function normalisePrn(value: unknown): string {
  return String(value ?? "").replace(/\D/g, "");
}

/** Levenshtein distance with an optional early-exit bound. */
export function levenshtein(a: string, b: string, max = Number.POSITIVE_INFINITY): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > max) return max + 1;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      const value = Math.min(
        previous[j] + 1,
        current[j - 1] + 1,
        previous[j - 1] + cost
      );
      current.push(value);
      if (value < rowMin) rowMin = value;
    }
    if (rowMin > max) return max + 1;
    previous = current;
  }
  return previous[b.length];
}

/** 0..1 name similarity that tolerates token order (surname first vs last). */
export function nameSimilarity(a: unknown, b: unknown): number {
  const left = normaliseName(a);
  const right = normaliseName(b);
  if (!left || !right) return 0;
  if (left === right) return 1;

  const leftSorted = left.split(" ").sort().join(" ");
  const rightSorted = right.split(" ").sort().join(" ");
  const distance = levenshtein(leftSorted, rightSorted);
  const editScore = 1 - distance / Math.max(leftSorted.length, rightSorted.length, 1);

  const leftTokens = new Set(left.split(" "));
  const rightTokens = new Set(right.split(" "));
  let common = 0;
  for (const token of leftTokens) if (rightTokens.has(token)) common++;
  const overlap = common / Math.max(leftTokens.size, rightTokens.size, 1);

  return Math.max(editScore, overlap * 0.95);
}

interface Candidate {
  right: MatchRow;
  score: number;
  method: MatchMethod;
}

function bestCandidate(
  left: MatchRow,
  candidates: MatchRow[],
  threshold: number
): { best?: Candidate; tie?: Candidate[] } {
  const scored: Candidate[] = [];
  for (const right of candidates) {
    const score = nameSimilarity(left.name, right.name);
    if (score >= threshold) scored.push({ right, score, method: "name-fuzzy" });
  }
  if (!scored.length) return {};
  scored.sort((a, b) => b.score - a.score || a.right.id.localeCompare(b.right.id));
  const top = scored[0];
  const ties = scored.filter((c) => top.score - c.score < 0.02);
  if (ties.length > 1) return { best: top, tie: ties };
  return { best: top };
}

/** Buckets rows by first/last name token so fuzzy matching is not O(n²). */
function bucketIndex(rows: MatchRow[]): Map<string, MatchRow[]> {
  const index = new Map<string, MatchRow[]>();
  for (const row of rows) {
    const tokens = normaliseName(row.name).split(" ").filter(Boolean);
    const keys = new Set([tokens[0], tokens[tokens.length - 1]].filter(Boolean));
    if (keys.size === 0) keys.add("");
    for (const key of keys) {
      const list = index.get(key) ?? [];
      list.push(row);
      index.set(key, list);
    }
  }
  return index;
}

function candidatePool(left: MatchRow, index: Map<string, MatchRow[]>): MatchRow[] {
  const tokens = normaliseName(left.name).split(" ").filter(Boolean);
  const keys = new Set([tokens[0], tokens[tokens.length - 1]].filter(Boolean));
  const pool = new Map<string, MatchRow>();
  for (const key of keys) for (const row of index.get(key) ?? []) pool.set(row.id, row);
  return [...pool.values()];
}

/** Runs the whole one-to-one reconciliation. */
export function reconcile(
  leftRows: MatchRow[],
  rightRows: MatchRow[],
  options: ReconcileOptions = {}
): ReconcileResult {
  const threshold = options.threshold ?? 0.82;
  const allowSuffix = options.prnSuffix ?? true;
  const maxCandidates = options.maxCandidates ?? 500;

  const available = new Map(rightRows.map((row) => [row.id, row]));
  const byPrn = new Map<string, MatchRow[]>();
  for (const row of rightRows) {
    const prn = normalisePrn(row.prn);
    if (!prn) continue;
    byPrn.set(prn, [...(byPrn.get(prn) ?? []), row]);
  }
  const byName = new Map<string, MatchRow[]>();
  for (const row of rightRows) {
    const name = normaliseName(row.name);
    if (!name) continue;
    byName.set(name, [...(byName.get(name) ?? []), row]);
  }
  const nameIndex = bucketIndex(rightRows);

  const matched: MatchPair[] = [];
  const unmatchedLeft: MatchRow[] = [];
  const ambiguous: AmbiguousMatch[] = [];

  const sortedLeft = [...leftRows].sort((a, b) => a.id.localeCompare(b.id));

  for (const left of sortedLeft) {
    const prn = normalisePrn(left.prn);

    // 1. exact PRN
    if (prn) {
      const hits = (byPrn.get(prn) ?? []).filter((row) => available.has(row.id));
      if (hits.length === 1) {
        matched.push({ left, right: hits[0], score: 1, method: "prn-exact" });
        available.delete(hits[0].id);
        continue;
      }
      if (hits.length > 1) {
        ambiguous.push({
          left,
          candidates: hits.map((right) => ({ right, score: 1, method: "prn-exact" })),
        });
        continue;
      }

      // 2. unique PRN suffix (truncated / leading-zero variants)
      if (allowSuffix && prn.length >= 6) {
        const suffixHits = rightRows.filter((row) => {
          if (!available.has(row.id)) return false;
          const other = normalisePrn(row.prn);
          return (
            other.length >= 6 &&
            (other.endsWith(prn) || prn.endsWith(other))
          );
        });
        if (suffixHits.length === 1) {
          matched.push({ left, right: suffixHits[0], score: 0.9, method: "prn-suffix" });
          available.delete(suffixHits[0].id);
          continue;
        }
        if (suffixHits.length > 1) {
          ambiguous.push({
            left,
            candidates: suffixHits.map((right) => ({ right, score: 0.9, method: "prn-suffix" as const })),
          });
          continue;
        }
      }
    }

    // 3. exact normalised name
    const exactHits = (byName.get(normaliseName(left.name)) ?? []).filter((row) =>
      available.has(row.id)
    );
    if (exactHits.length === 1) {
      matched.push({ left, right: exactHits[0], score: 0.95, method: "name-exact" });
      available.delete(exactHits[0].id);
      continue;
    }
    if (exactHits.length > 1) {
      ambiguous.push({
        left,
        candidates: exactHits.map((right) => ({ right, score: 0.95, method: "name-exact" as const })),
      });
      continue;
    }

    // 4. fuzzy name over a bounded candidate pool
    const pool = candidatePool(left, nameIndex)
      .filter((row) => available.has(row.id))
      .slice(0, maxCandidates);
    const { best, tie } = bestCandidate(left, pool, threshold);
    if (best && tie) {
      ambiguous.push({
        left,
        candidates: tie.map((c) => ({ right: c.right, score: c.score, method: c.method })),
      });
      continue;
    }
    if (best) {
      matched.push({ left, right: best.right, score: best.score, method: best.method });
      available.delete(best.right.id);
      continue;
    }

    unmatchedLeft.push(left);
  }

  return {
    matched,
    unmatchedLeft,
    unmatchedRight: [...available.values()],
    ambiguous,
  };
}
