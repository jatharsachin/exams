// src/data/integrity.ts
/**
 * Integrity checker (D8).
 *
 * Read-only: it detects orphan references, duplicate PRN, missing masters,
 * revision gaps and broken envelopes, then produces a safe report.
 * It NEVER fixes or deletes user data.
 */

import { REGISTRY } from "./registry";
import type { EntityRow, QueryPage, Repository } from "./repository";

export type IntegrityKind =
  | "DUPLICATE_PRN"
  | "ORPHAN_REFERENCE"
  | "MISSING_MASTER"
  | "REV_GAP"
  | "INVALID_ENVELOPE";

export type IntegritySeverity = "error" | "warning" | "info";

export interface IntegrityIssue {
  kind: IntegrityKind;
  severity: IntegritySeverity;
  entity: string;
  count: number;
  message: string;
  examples: string[];
}

export interface IntegrityReport {
  generatedAt: string;
  entitiesChecked: number;
  rowsChecked: number;
  issues: IntegrityIssue[];
  errorCount: number;
  warningCount: number;
  ok: boolean;
}

/** Masters the exam cell must have before a session can run. */
const REQUIRED_MASTERS = ["institution", "programme", "pattern", "examSession", "rateCard"];

const MAX_EXAMPLES = 5;

export async function runIntegrityCheck(
  repo: Repository,
  options: { entities?: string[] } = {}
): Promise<IntegrityReport> {
  const issues: IntegrityIssue[] = [];
  const entities = options.entities ?? Object.keys(repo.catalog);
  let rowsChecked = 0;

  // --- envelope + duplicate PRN ------------------------------------------
  for (const entity of entities) {
    if (!REGISTRY[entity]) continue;
    let cursor: string | null = null;
    let invalid = 0;
    const invalidExamples: string[] = [];
    const prnCounts = new Map<string, number>();
    do {
      const page: QueryPage<EntityRow> = await repo.query(entity, { limit: 5000, cursor });
      for (const row of page.rows) {
        rowsChecked++;
        const broken =
          !row.id ||
          !row.createdAt ||
          !row.updatedAt ||
          !Number.isInteger(row.rev) ||
          row.rev < 1;
        if (broken) {
          invalid++;
          if (invalidExamples.length < MAX_EXAMPLES) invalidExamples.push(row.id || "(no id)");
        }
        if (entity === "student" && row.prnNumber) {
          const prn = String(row.prnNumber);
          prnCounts.set(prn, (prnCounts.get(prn) ?? 0) + 1);
        }
      }
      cursor = page.nextCursor;
    } while (cursor);

    if (invalid > 0) {
      issues.push({
        kind: "INVALID_ENVELOPE",
        severity: "error",
        entity,
        count: invalid,
        message: `${entity}: ${invalid} row(s) missing id/timestamps/rev`,
        examples: invalidExamples,
      });
    }
    const duplicates = [...prnCounts.entries()].filter(([, n]) => n > 1);
    if (duplicates.length > 0) {
      issues.push({
        kind: "DUPLICATE_PRN",
        severity: "error",
        entity,
        count: duplicates.reduce((sum, [, n]) => sum + n - 1, 0),
        message: `student: ${duplicates.length} PRN(s) appear more than once`,
        examples: duplicates.slice(0, MAX_EXAMPLES).map(([prn, n]) => `${prn} ×${n}`),
      });
    }
  }

  // --- orphan references --------------------------------------------------
  const referenceCache = new Map<string, Set<string>>();
  const referenceValues = async (entity: string, field: string): Promise<Set<string>> => {
    const key = `${entity}:${field}`;
    const cached = referenceCache.get(key);
    if (cached) return cached;
    const values = new Set<string>();
    let cursor: string | null = null;
    do {
      const page: QueryPage<EntityRow> = await repo.query(entity, { limit: 5000, cursor });
      for (const row of page.rows) {
        const value = row[field];
        if (Array.isArray(value)) value.forEach((v) => values.add(String(v)));
        else if (value !== undefined && value !== null && String(value) !== "") {
          values.add(String(value));
        }
      }
      cursor = page.nextCursor;
    } while (cursor);
    referenceCache.set(key, values);
    return values;
  };

  for (const [entity, meta] of Object.entries(REGISTRY)) {
    if (!entities.includes(entity)) continue;
    for (const relation of meta.relations ?? []) {
      const targetValues = await referenceValues(
        relation.target,
        relation.references ?? "id"
      );
      let count = 0;
      const examples: string[] = [];
      let cursor: string | null = null;
      do {
        const page: QueryPage<EntityRow> = await repo.query(entity, { limit: 5000, cursor });
        for (const row of page.rows) {
          const raw = row[relation.field];
          const values = Array.isArray(raw) ? raw : [raw];
          for (const value of values) {
            if (value === undefined || value === null || String(value) === "") continue;
            if (!targetValues.has(String(value))) {
              count++;
              if (examples.length < MAX_EXAMPLES) {
                examples.push(
                  `${String(row[REGISTRY[entity]?.labelField ?? "id"] ?? row.id)} → ${String(value)}`
                );
              }
            }
          }
        }
        cursor = page.nextCursor;
      } while (cursor);

      if (count > 0) {
        issues.push({
          kind: "ORPHAN_REFERENCE",
          severity: "error",
          entity: `${entity}.${relation.field}`,
          count,
          message: `${entity}.${relation.field} points to missing ${relation.target}`,
          examples,
        });
      }
    }
  }

  // --- missing masters ----------------------------------------------------
  for (const entity of REQUIRED_MASTERS) {
    const count = await repo.count(entity);
    if (count === 0) {
      issues.push({
        kind: "MISSING_MASTER",
        severity: "warning",
        entity,
        count: 1,
        message: `No ${REGISTRY[entity]?.label.en ?? entity} master exists yet`,
        examples: [],
      });
    }
  }

  // --- revision gaps ------------------------------------------------------
  const latestAuditedRev = new Map<string, number>();
  let auditCursor: string | null = null;
  do {
    const page: QueryPage<EntityRow> = await repo.query("auditLog", {
      limit: 5000,
      cursor: auditCursor,
    });
    for (const row of page.rows) {
      if (!row.entityId) continue;
      const rev =
        row.after && typeof row.after === "object"
          ? Number((row.after as EntityRow).rev ?? 0)
          : 0;
      const key = `${String(row.entity)}:${String(row.entityId)}`;
      latestAuditedRev.set(key, Math.max(latestAuditedRev.get(key) ?? 0, rev));
    }
    auditCursor = page.nextCursor;
  } while (auditCursor);

  if (latestAuditedRev.size > 0) {
    for (const entity of entities) {
      if (!REGISTRY[entity]) continue;
      let cursor: string | null = null;
      let gaps = 0;
      const examples: string[] = [];
      do {
        const page: QueryPage<EntityRow> = await repo.query(entity, { limit: 5000, cursor });
        for (const row of page.rows) {
          if (row.rev <= 1) continue;
          const audited = latestAuditedRev.get(`${entity}:${row.id}`) ?? 0;
          if (row.rev > audited + 1) {
            gaps++;
            if (examples.length < MAX_EXAMPLES) {
              examples.push(`${row.id} rev ${row.rev} (audit max ${audited})`);
            }
          }
        }
        cursor = page.nextCursor;
      } while (cursor);
      if (gaps > 0) {
        issues.push({
          kind: "REV_GAP",
          severity: "info",
          entity,
          count: gaps,
          message: `${entity}: ${gaps} row(s) have revisions missing from the audit trail (trimmed log or imported rows)`,
          examples,
        });
      }
    }
  }

  const errorCount = issues
    .filter((i) => i.severity === "error")
    .reduce((sum, i) => sum + i.count, 0);
  const warningCount = issues
    .filter((i) => i.severity === "warning")
    .reduce((sum, i) => sum + i.count, 0);

  return {
    generatedAt: new Date().toISOString(),
    entitiesChecked: entities.length,
    rowsChecked,
    issues,
    errorCount,
    warningCount,
    ok: errorCount === 0,
  };
}

/** Copyable plain-text report for support. */
export function integrityReportText(report: IntegrityReport): string {
  const lines: string[] = [];
  lines.push(`SPPU EMS integrity report — ${report.generatedAt}`);
  lines.push(
    `Checked ${report.rowsChecked.toLocaleString("en-IN")} rows in ${report.entitiesChecked} entities · ${report.errorCount} error(s) · ${report.warningCount} warning(s)`
  );
  if (report.issues.length === 0) lines.push("No issues found.");
  for (const issue of report.issues) {
    lines.push(
      `[${issue.severity.toUpperCase()}] ${issue.kind} · ${issue.entity} · ${issue.count} · ${issue.message}`
    );
    if (issue.examples.length) lines.push(`    e.g. ${issue.examples.join(", ")}`);
  }
  lines.push("This report is read-only. No data was changed.");
  return lines.join("\n");
}
