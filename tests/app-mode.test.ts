// tests/app-mode.test.ts
import { describe, expect, it } from "vitest";
import {
  buildDemoManifest,
  decideBootMode,
  hasStoredRecords,
  readDemoManifest,
  readStoredMode,
  stripDemoRecords,
  writeDemoManifest,
  writeStoredMode,
  type StorageLike,
} from "@/lib/app-mode";
import type { DatabaseState } from "@/lib/db/schema";

function fakeStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => void map.set(key, value),
    removeItem: (key) => void map.delete(key),
  };
}

/** Existing database with real exam records. */
const existingDb = {
  academicYear: "2026-2027",
  students: [
    {
      registrationId: "reg-1",
      seatNumber: "1202100001",
      prnNumber: "1202100001",
      studentName: "Existing Candidate",
      courseCode: "B.Sc.",
      subjectCode: "CS-351",
      subjectName: "Operating Systems",
      attendance: "PRESENT",
    },
  ],
  practicalMarks: [
    {
      seatNo: "1202100001",
      prnNumber: "1202100001",
      studentName: "Existing Candidate",
      batch: "B1",
      subjectCode: "CS-351",
      internalTest: 12,
      practicalExam: 30,
      total: 42,
      isLocked: true,
    },
  ],
} as unknown as DatabaseState;

describe("demo vs live boot mode", () => {
  it("never asks the chooser for an existing non-empty database and does not alter it", () => {
    const before = structuredClone(existingDb);
    expect(hasStoredRecords(existingDb)).toBe(true);
    // No stored mode (legacy install) -> silently LIVE.
    expect(decideBootMode(true, null)).toBe("live");
    // The database itself is untouched by the decision.
    expect(existingDb).toEqual(before);
  });

  it("keeps an explicitly stored mode for an existing database", () => {
    expect(decideBootMode(true, "demo")).toBe("demo");
    expect(decideBootMode(true, "live")).toBe("live");
  });

  it("shows the chooser only for an empty database with no stored mode", () => {
    expect(hasStoredRecords({ students: [], rooms: [] })).toBe(false);
    expect(decideBootMode(false, null)).toBe("choose");
  });

  it("reuses a stored mode on an empty database", () => {
    expect(decideBootMode(false, "demo")).toBe("demo");
    expect(decideBootMode(false, "live")).toBe("live");
  });

  it("persists ems_mode", () => {
    const storage = fakeStorage();
    expect(readStoredMode(storage)).toBeNull();
    writeStoredMode(storage, "demo");
    expect(readStoredMode(storage)).toBe("demo");
  });
});

describe("demo manifest", () => {
  it("tracks seeded rows and strips only those keys", () => {
    const seeded = [
      { registrationId: "demo-1", prnNumber: "111", subjectCode: "CS-351" },
      { registrationId: "demo-2", prnNumber: "222", subjectCode: "BC-301" },
    ];
    const manifest = buildDemoManifest({ students: seeded });
    const storage = fakeStorage();
    writeDemoManifest(storage, manifest);
    expect(readDemoManifest(storage)).toEqual(manifest);

    const afterUserWork = [
      ...seeded,
      { registrationId: "real-1", prnNumber: "999", subjectCode: "CS-351" },
    ];
    const result = stripDemoRecords(afterUserWork, manifest.students);
    expect(result.removed).toBe(2);
    expect(result.kept.map((r) => r.registrationId)).toEqual(["real-1"]);
  });

  it("removes nothing when there is no manifest", () => {
    const rows = [{ registrationId: "a" }, { registrationId: "b" }];
    const result = stripDemoRecords(rows, undefined);
    expect(result.removed).toBe(0);
    expect(result.kept).toBe(rows);
  });
});
