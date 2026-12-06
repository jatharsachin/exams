// src/lib/audit-utils.ts
/**
 * Audit trail helpers — who changed what, when.
 *
 * Every mutation in the app appends an AuditRecord (see sample-data). The
 * log is capped so a busy exam season can never grow the database without
 * bound; the cap keeps the newest entries.
 */

import { AUDIT_ROLE, AUDIT_USER, AuditRecord } from "./sample-data";

/** Maximum audit entries kept (oldest are dropped first). */
export const AUDIT_LOG_CAP = 3000;

export type AuditAction = AuditRecord["action"];

export const AUDIT_ACTION_LABELS: Record<AuditAction, string> = {
  CREATE: "Created",
  UPDATE: "Updated",
  DELETE: "Deleted",
  IMPORT: "Imported",
  EXPORT: "Exported",
  RESTORE: "Restored",
};

/** Friendly labels for the entity (collection) of a change. */
export const AUDIT_ENTITY_LABELS: Record<string, string> = {
  students: "Student Candidates",
  rooms: "Classrooms",
  courses: "Courses",
  subjects: "Subjects",
  departments: "Departments",
  classes: "Classes",
  staff: "Staff",
  inventory: "Inventory",
  practicalMarks: "Marks",
  remunerationRates: "Remuneration Rates",
  dutyAssignments: "Duty Roster",
  examTimetable: "Timetable",
  paperSummary: "Paper Summary",
  examResults: "Results",
  grievances: "Grievances",
  examOrders: "Exam Orders",
  examCycles: "Exam Cycles",
  stockReceipts: "Stock Receipts",
  stockIssues: "Stock Issues",
  revaluations: "Photocopy / Revaluation",
  unfairMeansCases: "Unfair Means",
  auditLogs: "Audit Trail",
  backup: "Database Backup",
  config: "Configuration",
};

export function entityLabel(entity: string): string {
  return AUDIT_ENTITY_LABELS[entity] ?? entity;
}

let seq = 0;

/** Builds one audit entry stamped with the current time. */
export function createAuditRecord(input: {
  action: AuditAction;
  entity: string;
  entityId?: string;
  summary: string;
  user?: string;
  role?: string;
  timestamp?: string;
  /** Snapshot of the record before/after the change (global audit log). */
  before?: unknown;
  after?: unknown;
}): AuditRecord {
  seq += 1;
  return {
    id: `aud-${Date.now()}-${seq}-${Math.floor(Math.random() * 999)}`,
    timestamp: input.timestamp ?? new Date().toISOString(),
    user: input.user ?? AUDIT_USER,
    role: input.role ?? AUDIT_ROLE,
    action: input.action,
    entity: input.entity,
    entityId: input.entityId,
    summary: input.summary,
    before: input.before,
    after: input.after,
  };
}

/** Keeps only the newest `cap` entries (newest first). */
export function trimAuditLog(records: AuditRecord[], cap = AUDIT_LOG_CAP): AuditRecord[] {
  if (records.length <= cap) return records;
  return records.slice(0, cap);
}

/**
 * Classifies a whole-collection update for sections that replace the array:
 * more rows than before = CREATE, fewer = DELETE, same count = UPDATE.
 * Returns null when nothing changed (e.g. a re-render with the same array).
 */
export function classifyCollectionChange(
  prevCount: number,
  nextCount: number
): AuditAction | null {
  if (nextCount > prevCount) return "CREATE";
  if (nextCount < prevCount) return "DELETE";
  return prevCount === nextCount ? "UPDATE" : null;
}

/** "2026-11-09T14:32:00.000Z" -> "09 Nov 2026, 02:32 PM" */
export function formatAuditTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
