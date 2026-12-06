// tests/audit-trail.test.ts
/**
 * Audit trail helpers — who changed what, when.
 */
import { describe, it, expect } from "vitest";
import {
  createAuditRecord,
  trimAuditLog,
  classifyCollectionChange,
  entityLabel,
  formatAuditTime,
  AUDIT_LOG_CAP,
} from "@/lib/audit-utils";
import { AUDIT_USER, AuditRecord } from "@/lib/sample-data";

const mk = (i: number, over: Partial<AuditRecord> = {}): AuditRecord => ({
  id: `aud-${i}`,
  timestamp: `2026-11-09T10:0${i % 10}:00.000Z`,
  user: "Smt. Asha Bhosale",
  role: "Exam Clerk",
  action: "CREATE",
  entity: "students",
  summary: `Entry ${i}`,
  ...over,
});

describe("audit record creation", () => {
  it("stamps user, role, action, entity and a parseable timestamp", () => {
    const rec = createAuditRecord({
      action: "CREATE",
      entity: "students",
      entityId: "reg-1",
      summary: "Candidate Shinde Aditya (PRN 1202100450)",
    });
    expect(rec.user).toBe(AUDIT_USER);
    expect(rec.role).toBe("Exam Clerk");
    expect(rec.action).toBe("CREATE");
    expect(rec.entity).toBe("students");
    expect(rec.entityId).toBe("reg-1");
    expect(Number.isNaN(Date.parse(rec.timestamp))).toBe(false);
    expect(rec.id).toMatch(/^aud-/);
  });

  it("produces unique ids for rapid consecutive entries", () => {
    const a = createAuditRecord({ action: "UPDATE", entity: "grievances", summary: "x" });
    const b = createAuditRecord({ action: "UPDATE", entity: "grievances", summary: "x" });
    expect(a.id).not.toBe(b.id);
  });

  it("honours an explicit user and timestamp", () => {
    const rec = createAuditRecord({
      action: "DELETE",
      entity: "staff",
      summary: "removed",
      user: "Principal",
      timestamp: "2026-11-01T09:00:00.000Z",
    });
    expect(rec.user).toBe("Principal");
    expect(rec.timestamp).toBe("2026-11-01T09:00:00.000Z");
  });
});

describe("log trimming", () => {
  it("keeps everything under the cap", () => {
    const rows = Array.from({ length: 10 }, (_, i) => mk(i));
    expect(trimAuditLog(rows)).toHaveLength(10);
  });

  it("drops the oldest entries, keeping the newest first", () => {
    const rows = Array.from({ length: AUDIT_LOG_CAP + 500 }, (_, i) => mk(i));
    const trimmed = trimAuditLog(rows);
    expect(trimmed).toHaveLength(AUDIT_LOG_CAP);
    expect(trimmed[0].id).toBe("aud-0"); // newest (first in array) kept
    expect(trimmed[trimmed.length - 1].id).toBe(`aud-${AUDIT_LOG_CAP - 1}`);
  });
});

describe("collection change classification", () => {
  it("classifies count changes for whole-array registers", () => {
    expect(classifyCollectionChange(5, 8)).toBe("CREATE");
    expect(classifyCollectionChange(8, 3)).toBe("DELETE");
    expect(classifyCollectionChange(5, 5)).toBe("UPDATE");
  });
});

describe("audit labels and time formatting", () => {
  it("labels every register in the system", () => {
    expect(entityLabel("students")).toBe("Student Candidates");
    expect(entityLabel("auditLogs")).toBe("Audit Trail");
    expect(entityLabel("backup")).toBe("Database Backup");
    expect(entityLabel("unknown-thing")).toBe("unknown-thing");
  });

  it("formats ISO timestamps for display", () => {
    expect(formatAuditTime("2026-11-09T14:32:00.000Z")).toMatch(/09 Nov 2026/);
    expect(formatAuditTime("not-a-date")).toBe("not-a-date");
  });
});
