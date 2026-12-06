// src/data/master-pack.ts
/**
 * Master Pack import / export helpers (D5-G).
 *
 * A Master Pack is the full JSON of every master (envelopes included) so it
 * can move between computers. Import always shows a diff first:
 * new / changed / unchanged / invalid, and applies only after confirmation.
 * Excel rows are mapped through the registry's column aliases and coerced to
 * the declared field types before the same diff runs.
 */

import { canonicalJson } from "./migration";
import type { EntityMeta, EntityRow } from "./repository";
import {
  importColumnMap,
  normaliseHeader,
  type FieldMeta,
  type RegisteredEntity,
} from "./registry";
import type { CustomFieldDef } from "./custom-fields";

export const MASTER_PACK_FORMAT = "sppu-ems-master-pack";
export const MASTER_PACK_VERSION = 1;

export interface MasterPack {
  format: typeof MASTER_PACK_FORMAT;
  version: number;
  exportedAt: string;
  source: string;
  entities: Record<string, EntityRow[]>;
}

export function buildMasterPack(
  entities: Record<string, EntityRow[]>,
  source = "SPPU EMS"
): MasterPack {
  return {
    format: MASTER_PACK_FORMAT,
    version: MASTER_PACK_VERSION,
    exportedAt: new Date().toISOString(),
    source,
    entities,
  };
}

export type PackValidation =
  | { ok: true; pack: MasterPack }
  | { ok: false; errors: string[] };

export function validateMasterPack(raw: unknown): PackValidation {
  const errors: string[] = [];
  const value = raw as Partial<MasterPack> | null;
  if (!value || typeof value !== "object") return { ok: false, errors: ["Not a JSON object"] };
  if (value.format !== MASTER_PACK_FORMAT) errors.push(`Unknown format: ${String(value.format)}`);
  if (typeof value.version !== "number" || value.version > MASTER_PACK_VERSION) {
    errors.push(`Unsupported version: ${String(value.version)}`);
  }
  if (!value.entities || typeof value.entities !== "object") {
    errors.push("Missing entities object");
  } else {
    for (const [name, rows] of Object.entries(value.entities)) {
      if (!Array.isArray(rows)) errors.push(`${name}: expected an array`);
    }
  }
  if (errors.length) return { ok: false, errors };
  return { ok: true, pack: value as MasterPack };
}

// ---------------------------------------------------------------------------
// Diff
// ---------------------------------------------------------------------------

export type DiffStatus = "new" | "changed" | "unchanged" | "invalid";

export interface DiffRow {
  key: string;
  id?: string;
  status: DiffStatus;
  errors?: string[];
  before?: unknown;
  after: Record<string, unknown>;
}

export interface EntityDiff {
  entity: string;
  rows: DiffRow[];
  counts: Record<DiffStatus, number>;
}

function envelopeFree(row: Record<string, unknown>, keepId: boolean): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) {
    if (
      key === "createdAt" ||
      key === "createdBy" ||
      key === "updatedAt" ||
      key === "updatedBy" ||
      key === "rev" ||
      key === "deletedAt" ||
      key === "sessionId" ||
      key === "extra"
    ) {
      continue;
    }
    if (key === "id" && !keepId) continue;
    out[key] = value;
  }
  return out;
}

function identityOf(
  row: Record<string, unknown>,
  identityFields: string[]
): string {
  if (identityFields.length) {
    const parts = identityFields.map((f) => row[f]);
    if (parts.every((p) => p !== undefined && p !== null && String(p).trim() !== "")) {
      return `k:${parts.map(String).join("|")}`;
    }
  }
  if (row.id) return `id:${String(row.id)}`;
  return "";
}

export interface DiffOptions {
  identityFields?: string[];
}

/**
 * Compares incoming rows against the stored ones. Matching is by envelope id
 * first, then by the entity's unique-key fields.
 */
export function diffMasterPack(
  existing: EntityRow[],
  incoming: Array<Record<string, unknown>>,
  meta: EntityMeta,
  options: DiffOptions = {}
): EntityDiff {
  const identityFields =
    options.identityFields ?? meta.uniqueKeys?.[0] ?? [];
  const byIdentity = new Map<string, EntityRow>();
  const byId = new Map<string, EntityRow>();
  for (const row of existing) {
    byId.set(row.id, row);
    const key = identityOf(row, identityFields);
    if (key) byIdentity.set(key, row);
  }

  const counts: Record<DiffStatus, number> = {
    new: 0,
    changed: 0,
    unchanged: 0,
    invalid: 0,
  };
  const rows: DiffRow[] = [];

  for (const incomingRow of incoming) {
    const key = identityOf(incomingRow, identityFields);
    const match =
      (incomingRow.id ? byId.get(String(incomingRow.id)) : undefined) ??
      (key ? byIdentity.get(key) : undefined);

    const parsedIncoming = meta.schema.safeParse({
      ...envelopeFree(incomingRow, true),
      id: incomingRow.id ?? match?.id ?? "PENDING_ID",
    });
    if (!parsedIncoming.success) {
      counts.invalid++;
      rows.push({
        key: key || String(incomingRow.id ?? "?"),
        id: incomingRow.id ? String(incomingRow.id) : undefined,
        status: "invalid",
        errors: parsedIncoming.error.issues.map(
          (issue) => `${issue.path.join(".") || "row"}: ${issue.message}`
        ),
        after: incomingRow,
      });
      continue;
    }

    if (!match) {
      counts.new++;
      rows.push({
        key: key || String(incomingRow.id ?? "?"),
        id: incomingRow.id ? String(incomingRow.id) : undefined,
        status: "new",
        after: incomingRow,
      });
      continue;
    }

    const parsedExisting = meta.schema.safeParse({
      ...envelopeFree(match, true),
      id: match.id,
    });
    const existingCanonical = parsedExisting.success
      ? canonicalJson(envelopeFree(parsedExisting.data as Record<string, unknown>, false))
      : canonicalJson(envelopeFree(match, false));
    const incomingCanonical = canonicalJson(
      envelopeFree(parsedIncoming.data as Record<string, unknown>, false)
    );

    if (existingCanonical === incomingCanonical) {
      counts.unchanged++;
      rows.push({
        key: key || match.id,
        id: match.id,
        status: "unchanged",
        after: incomingRow,
      });
    } else {
      counts.changed++;
      rows.push({
        key: key || match.id,
        id: match.id,
        status: "changed",
        before: match,
        after: incomingRow,
      });
    }
  }

  return { entity: meta.name, rows, counts };
}

// ---------------------------------------------------------------------------
// Excel -> payloads
// ---------------------------------------------------------------------------

const EXCEL_EPOCH = Date.UTC(1899, 11, 30);

/** Converts a spreadsheet cell to the field's declared storage type. */
export function coerceCell(field: FieldMeta | undefined, value: unknown): unknown {
  if (value === undefined || value === null || value === "") return undefined;
  if (!field) return value;

  switch (field.type) {
    case "number":
    case "money": {
      const n = typeof value === "number" ? value : Number(String(value).replace(/[₹,\s]/g, ""));
      return Number.isFinite(n) ? n : value;
    }
    case "boolean":
      if (typeof value === "boolean") return value;
      return ["true", "1", "yes", "y", "हो"].includes(String(value).trim().toLowerCase());
    case "date": {
      if (typeof value === "number") {
        return new Date(EXCEL_EPOCH + value * 86_400_000).toISOString().slice(0, 10);
      }
      const text = String(value).trim();
      const dmy = text.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
      if (dmy) return `${dmy[3]}-${dmy[2].padStart(2, "0")}-${dmy[1].padStart(2, "0")}`;
      if (/^\d{4}-\d{2}-\d{2}/.test(text)) return text.slice(0, 10);
      return text;
    }
    case "multiselect":
      if (Array.isArray(value)) return value;
      return String(value)
        .split(/[,;]/)
        .map((v) => v.trim())
        .filter(Boolean);
    case "json":
      if (typeof value === "object") return value;
      try {
        return JSON.parse(String(value));
      } catch {
        return value;
      }
    default:
      return typeof value === "string" ? value.trim() : value;
  }
}

export interface ExcelMappingResult {
  payloads: Array<Record<string, unknown>>;
  unknownHeaders: string[];
}

/** Maps spreadsheet headers (aliases) to registry field keys. */
export function excelRowsToPayloads(
  rows: Array<Record<string, unknown>>,
  entity: RegisteredEntity,
  extraFields: CustomFieldDef[] = []
): ExcelMappingResult {
  const map = importColumnMap(entity.name);
  for (const custom of extraFields) {
    if (custom.entity !== entity.name) continue;
    for (const alias of [custom.key, custom.labelEn, custom.labelMr]) {
      if (alias) map[normaliseHeader(alias)] = custom.key;
    }
  }
  const fieldByKey = new Map<string, FieldMeta>(entity.fields.map((f) => [f.key, f]));
  for (const custom of extraFields) {
    fieldByKey.set(custom.key, {
      key: custom.key,
      label: { en: custom.labelEn, mr: custom.labelMr },
      type: custom.type === "dropdown" ? "select" : custom.type,
      options: custom.options,
      custom: true,
    });
  }

  const headers = new Set<string>();
  for (const row of rows) for (const header of Object.keys(row)) headers.add(header);
  const unknownHeaders = [...headers].filter((h) => !map[normaliseHeader(h)]);

  const payloads = rows.map((row) => {
    const payload: Record<string, unknown> = {};
    for (const [header, value] of Object.entries(row)) {
      const key = map[normaliseHeader(header)];
      if (!key) continue;
      const coerced = coerceCell(fieldByKey.get(key), value);
      if (coerced !== undefined) payload[key] = coerced;
    }
    return payload;
  });

  return { payloads, unknownHeaders };
}
