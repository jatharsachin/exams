// src/data/merge-changes.ts
/**
 * Multi-PC sync without a server (D10).
 *
 * Two clerks can enter marks on two PCs. Each exports the changes since a
 * timestamp; the other merges them using rev + updatedAt + id:
 *
 *   - new records are added,
 *   - newer-rev updates are applied,
 *   - anything ambiguous is a CONFLICT for the review screen,
 *   - deletions are NEVER propagated and local rows are never deleted.
 */

import { stableHash } from "@/lib/db/diff";
import { canonicalJson } from "./migration";
import { isEnvelopeKey } from "./envelope";
import type { Actor, EntityRow, Repository } from "./repository";

export const CHANGE_PACK_FORMAT = "sppu-ems-changes";
export const CHANGE_PACK_VERSION = 1;

export interface ChangePack {
  format: typeof CHANGE_PACK_FORMAT;
  version: number;
  exportedAt: string;
  since: string;
  source: string;
  tables: Record<string, EntityRow[]>;
  totalRows: number;
  checksum: string;
}

export function changePackChecksum(tables: Record<string, EntityRow[]>): string {
  const lines = Object.keys(tables)
    .sort()
    .flatMap((entity) =>
      [...tables[entity]]
        .sort((a, b) => a.id.localeCompare(b.id))
        .map((row) => `${entity}:${row.id}:${row.rev}:${canonicalJson(row)}`)
    );
  return stableHash(lines.join("\n"));
}

export function buildChangePack(
  tables: Record<string, EntityRow[]>,
  options: { since: string; source?: string; exportedAt?: string }
): ChangePack {
  const clean: Record<string, EntityRow[]> = {};
  for (const [entity, rows] of Object.entries(tables)) if (rows.length) clean[entity] = rows;
  return {
    format: CHANGE_PACK_FORMAT,
    version: CHANGE_PACK_VERSION,
    exportedAt: options.exportedAt ?? new Date().toISOString(),
    since: options.since,
    source: options.source ?? "SPPU EMS",
    tables: clean,
    totalRows: Object.values(clean).reduce((sum, rows) => sum + rows.length, 0),
    checksum: changePackChecksum(clean),
  };
}

export type ChangePackValidation =
  | { ok: true; pack: ChangePack }
  | { ok: false; errors: string[] };

export function validateChangePack(raw: unknown): ChangePackValidation {
  const pack = raw as Partial<ChangePack> | null;
  const errors: string[] = [];
  if (!pack || typeof pack !== "object") return { ok: false, errors: ["Not a JSON object"] };
  if (pack.format !== CHANGE_PACK_FORMAT) errors.push(`Unknown format: ${String(pack.format)}`);
  if (typeof pack.version !== "number" || pack.version > CHANGE_PACK_VERSION) {
    errors.push(`Unsupported version: ${String(pack.version)}`);
  }
  if (!pack.tables || typeof pack.tables !== "object") errors.push("tables missing");
  else {
    for (const [entity, rows] of Object.entries(pack.tables)) {
      if (!Array.isArray(rows)) errors.push(`${entity}: not an array`);
      else if (rows.some((row) => !row.id || typeof row.rev !== "number")) {
        errors.push(`${entity}: a row is missing id/rev`);
      }
    }
    if (pack.checksum && changePackChecksum(pack.tables as Record<string, EntityRow[]>) !== pack.checksum) {
      errors.push("Checksum mismatch — the file was edited or corrupted");
    }
  }
  if (errors.length) return { ok: false, errors };
  return { ok: true, pack: pack as ChangePack };
}

// ---------------------------------------------------------------------------
// Merge planning
// ---------------------------------------------------------------------------

export type MergeDecision =
  | "add"
  | "update"
  | "identical"
  | "conflict"
  | "local-newer"
  | "ignored-delete";

export interface MergeRow {
  key: string;
  entity: string;
  id: string;
  decision: MergeDecision;
  local?: EntityRow;
  incoming: EntityRow;
  reason: string;
  /** Operator resolution for a conflict (undefined = unresolved). */
  resolution?: "local" | "incoming";
}

export interface MergePlan {
  rows: MergeRow[];
  counts: Record<MergeDecision, number>;
  conflicts: MergeRow[];
}

const EMPTY_COUNTS = (): Record<MergeDecision, number> => ({
  add: 0,
  update: 0,
  identical: 0,
  conflict: 0,
  "local-newer": 0,
  "ignored-delete": 0,
});

function domainOf(row: EntityRow): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) {
    if (!isEnvelopeKey(key)) out[key] = value;
    else if (key === "extra") out[key] = value;
  }
  return out;
}

/** Classifies one incoming row against the local copy. */
export function classifyMergeRow(
  entity: string,
  incoming: EntityRow,
  local: EntityRow | null
): MergeRow {
  const row = (decision: MergeDecision, reason: string, extra?: Partial<MergeRow>): MergeRow => ({
    key: `${entity}:${incoming.id}`,
    entity,
    id: incoming.id,
    decision,
    local: local ?? undefined,
    incoming,
    reason,
    ...extra,
  });

  if (incoming.deletedAt) {
    return row("ignored-delete", "Deletions are never merged");
  }
  if (!local) return row("add", "New record on the other PC");
  if (local.deletedAt) {
    return row("ignored-delete", "Locally deleted record is not resurrected");
  }

  const sameContent =
    canonicalJson(domainOf(local)) === canonicalJson(domainOf(incoming));
  if (sameContent) return row("identical", "Same content");

  if (incoming.rev > local.rev) {
    if (incoming.updatedAt >= local.updatedAt) {
      return row("update", `Incoming rev ${incoming.rev} > local rev ${local.rev}`);
    }
    return row(
      "conflict",
      `Incoming rev ${incoming.rev} > local ${local.rev}, but its timestamp is older (clock skew or concurrent edit)`
    );
  }
  if (incoming.rev === local.rev) {
    return row("conflict", `Both PCs edited rev ${local.rev} differently`);
  }
  return row("local-newer", `Local rev ${local.rev} > incoming rev ${incoming.rev}`);
}

export function planMerge(
  pack: ChangePack,
  localRows: Record<string, EntityRow | null>
): MergePlan {
  const rows: MergeRow[] = [];
  const counts = EMPTY_COUNTS();
  for (const [entity, incomingRows] of Object.entries(pack.tables)) {
    for (const incoming of incomingRows) {
      const merged = classifyMergeRow(entity, incoming, localRows[`${entity}:${incoming.id}`] ?? null);
      counts[merged.decision]++;
      rows.push(merged);
    }
  }
  return { rows, counts, conflicts: rows.filter((r) => r.decision === "conflict") };
}

/** Reads the local copies of every incoming row (including soft-deleted). */
export async function planMergeFromRepository(
  repo: Repository,
  pack: ChangePack
): Promise<MergePlan> {
  const localRows: Record<string, EntityRow | null> = {};
  for (const [entity, rows] of Object.entries(pack.tables)) {
    for (const incoming of rows) {
      localRows[`${entity}:${incoming.id}`] = await repo.get(entity, incoming.id, {
        includeDeleted: true,
      });
    }
  }
  return planMerge(pack, localRows);
}

// ---------------------------------------------------------------------------
// Applying
// ---------------------------------------------------------------------------

export interface MergeApplyOptions {
  actor?: Actor;
  /** Row keys the operator approved. Defaults to add + update only. */
  approvedKeys?: string[];
  /** Explicit conflict resolutions by row key. */
  resolutions?: Record<string, "local" | "incoming">;
}

export interface MergeApplyResult {
  applied: number;
  skippedIdentical: number;
  unresolvedConflicts: number;
  errors: Array<{ key: string; message: string }>;
}

export async function applyMergePlan(
  repo: Repository,
  plan: MergePlan,
  options: MergeApplyOptions = {}
): Promise<MergeApplyResult> {
  const { actor, approvedKeys, resolutions = {} } = options;
  const result: MergeApplyResult = {
    applied: 0,
    skippedIdentical: 0,
    unresolvedConflicts: 0,
    errors: [],
  };

  for (const row of plan.rows) {
    const resolution = resolutions[row.key] ?? row.resolution;
    const effective: MergeDecision =
      row.decision === "conflict" && resolution === "incoming" ? "update" : row.decision;

    if (row.decision === "conflict" && resolution !== "incoming") {
      if (resolution === "local") continue;
      result.unresolvedConflicts++;
      continue;
    }
    if (row.decision === "identical") {
      result.skippedIdentical++;
      continue;
    }
    if (approvedKeys && !approvedKeys.includes(row.key) && row.decision !== "conflict") {
      continue;
    }

    try {
      if (effective === "add") {
        await repo.importRows(row.entity, [row.incoming], { audit: true, actor });
        result.applied++;
      } else if (effective === "update") {
        const payload: Record<string, unknown> = {};
        for (const [key, value] of Object.entries(row.incoming)) {
          if (!isEnvelopeKey(key) || key === "extra") payload[key] = value;
        }
        await repo.put(row.entity, { ...payload, id: row.id }, {
          actor,
          expectedRev: row.local?.rev,
          allowDeleted: true,
          audit: {
            action: "MERGE",
            summary: `Merged changes from another PC for ${row.entity} ${row.id}`,
          },
        });
        result.applied++;
      }
    } catch (error) {
      result.errors.push({
        key: row.key,
        message: error instanceof Error ? error.message : String(error),
      });
    }
  }
  return result;
}
