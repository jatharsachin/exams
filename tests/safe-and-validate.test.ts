// tests/safe-and-validate.test.ts
/**
 * Regression tests for the crash-proofing layer:
 * a malformed backup / row must degrade gracefully, never white-screen.
 */
import { describe, it, expect } from "vitest";
import { safeStr, safeUpper, safeLower, safeNum, safeArr } from "@/lib/safe";
import { sanitizeDatabaseState, isValidBackupShape } from "@/lib/db/validate";
import { deduplicateCandidates } from "@/lib/sample-data";
import { buildImportDiff } from "@/lib/sppu-file-utils";

describe("safe helpers", () => {
  it("never throws on missing values", () => {
    expect(safeStr(undefined)).toBe("");
    expect(safeStr(null)).toBe("");
    expect(safeStr("  x  ")).toBe("x");
    expect(safeStr(42)).toBe("42");
    expect(safeUpper(undefined)).toBe("");
    expect(safeLower(null)).toBe("");
    expect(safeNum(undefined)).toBe(0);
    expect(safeNum("abc", 5)).toBe(5);
    expect(safeNum("7")).toBe(7);
    expect(safeArr("nope")).toEqual([]);
    expect(safeArr([1, 2])).toEqual([1, 2]);
  });
});

describe("sanitizeDatabaseState", () => {
  it("coerces every collection to an array", () => {
    const state = sanitizeDatabaseState({
      students: [{ prnNumber: "1" }],
      rooms: {},
      courses: "nope",
      staff: null,
    });
    expect(Array.isArray(state.students)).toBe(true);
    expect(state.rooms).toEqual([]);
    expect(state.courses).toEqual([]);
    expect(state.staff).toEqual([]);
  });

  it("keeps valid scalars and replaces invalid ones", () => {
    const state = sanitizeDatabaseState({
      academicYear: "2026-2027",
      examSession: "SUMMER_MAR_APR",
      slot: "MORNING (10:00 - 13:00)",
      examDate: "2026-11-20",
    });
    expect(state.academicYear).toBe("2026-2027");
    expect(state.examSession).toBe("SUMMER_MAR_APR");

    const broken = sanitizeDatabaseState({ academicYear: 42, examSession: "X", slot: {} });
    expect(broken.academicYear).toBe("2026-2027");
    expect(broken.examSession).toBe("WINTER_OCT_NOV");
    expect(broken.slot).toBe("MORNING (10:00 - 13:00)");
  });

  it("survives a completely empty object", () => {
    const state = sanitizeDatabaseState({});
    expect(state.students).toEqual([]);
    expect(state.examDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(state.lastSavedAt.length).toBeGreaterThan(0);
  });

  it("detects a usable backup shape", () => {
    expect(isValidBackupShape({ students: [] })).toBe(true);
    expect(isValidBackupShape({ students: {} })).toBe(false);
    expect(isValidBackupShape(null)).toBe(false);
  });
});

describe("malformed rows do not crash the engine", () => {
  it("deduplicates candidates with missing fields", () => {
    const rows = [
      { registrationId: "a", seatNumber: "12021", prnNumber: "12021", subjectCode: "CS-351" },
      { registrationId: "b" } as never,
      { registrationId: "c", seatNumber: "", prnNumber: "", subjectCode: "" } as never,
    ];
    const { clean } = deduplicateCandidates(rows as never);
    expect(clean.length).toBeGreaterThanOrEqual(1);
  });

  it("builds an import diff with missing fields", () => {
    const existing = [
      { registrationId: "a", seatNumber: "12021", prnNumber: "12021", subjectCode: "CS-351", studentName: "A", courseCode: "B.Sc" },
      { registrationId: "b" } as never,
    ];
    const incoming = [
      { registrationId: "a", seatNumber: "12021", prnNumber: "12021", subjectCode: "CS-351", studentName: "B", courseCode: "B.Sc" },
    ];
    const diff = buildImportDiff(existing as never, incoming as never);
    expect(diff.updatedCount).toBe(1);
  });
});
