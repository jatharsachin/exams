// tests/storage-engine.test.ts
/**
 * ERP storage engine tests — the incremental write planner that lets the
 * database hold 10,000–20,000 candidates without rewriting the whole blob on
 * every autosave, plus schema coverage guarantees.
 */
import { describe, it, expect } from "vitest";
import {
  planEntityWrite,
  snapshotFromRows,
  stableHash,
  hashKey,
  EntitySnapshot,
} from "@/lib/db/diff";
import { DatabaseState, ENTITIES, ENTITY_STORES, EntityField } from "@/lib/db/schema";

/** Minimal in-memory stand-in for an IndexedDB object store. */
class MemoryStore {
  rows = new Map<number, unknown>();
  put(key: number, row: unknown) {
    this.rows.set(key, row);
  }
  delete(key: number) {
    this.rows.delete(key);
  }
  apply(plan: ReturnType<typeof planEntityWrite>) {
    for (const put of plan.puts) this.put(put.key, put.row);
    for (const key of plan.deletes) this.delete(key);
  }
  /** Integer keys return in ascending order = insertion order. */
  read(): unknown[] {
    return [...this.rows.entries()].sort((a, b) => a[0] - b[0]).map(([, row]) => row);
  }
}

const studentKey = (row: unknown) => {
  const r = row as Record<string, unknown>;
  const parts = ["registrationId", "seatNumber", "prnNumber", "subjectCode"].map(
    (f) => String(r[f] ?? "").trim()
  );
  return parts.every((p) => p !== "") ? parts.join("|") : "";
};

const mkStudent = (i: number) => ({
  registrationId: `reg-${i}`,
  seatNumber: String(10001 + i),
  prnNumber: `12021${String(i).padStart(5, "0")}`,
  studentName: `STUDENT ${i}`,
  courseCode: "TYBSc CS",
  subjectCode: "CS-351",
  subjectName: "Operating Systems - I",
});

describe("incremental write planner", () => {
  it("plans sequential integer keys for a first write", () => {
    const rows = [mkStudent(0), mkStudent(1), mkStudent(2)];
    const plan = planEntityWrite(new Map(), 0, rows, studentKey);
    expect(plan.puts.map((p) => p.key)).toEqual([0, 1, 2]);
    expect(plan.deletes).toEqual([]);
    expect(plan.clean).toBe(false);
    expect(plan.nextKey).toBe(3);
  });

  it("writes NOTHING when the same row objects come back", () => {
    const rows = [mkStudent(0), mkStudent(1)];
    const first = planEntityWrite(new Map(), 0, rows, studentKey);
    const second = planEntityWrite(first.snapshot, first.nextKey, rows, studentKey);
    expect(second.clean).toBe(true);
    expect(second.puts).toHaveLength(0);
    expect(second.deletes).toHaveLength(0);
  });

  it("writes ONE row when ONE row changes — the whole point at 20k records", () => {
    const rows = Array.from({ length: 20000 }, (_, i) => mkStudent(i));
    const first = planEntityWrite(new Map(), 0, rows, studentKey);
    expect(first.puts).toHaveLength(20000);

    // attendance toggle on a single candidate (immutable update, as React does)
    const edited = rows.map((r, i) =>
      i === 742 ? { ...r, attendance: "ABSENT" as const } : r
    );
    // Warm up the JIT before timing: the first call includes compilation and,
    // on a loaded CI machine, can exceed the budget without the steady-state
    // planner being slow (measured steady state: ~15-20 ms for 20k rows).
    planEntityWrite(first.snapshot, first.nextKey, edited, studentKey);

    const start = performance.now();
    const second = planEntityWrite(first.snapshot, first.nextKey, edited, studentKey);
    const elapsed = performance.now() - start;

    expect(second.puts).toHaveLength(1);
    expect(second.puts[0].row).toBe(edited[742]);
    expect(second.deletes).toHaveLength(0);
    // the edited row keeps its position (same integer key)
    expect(second.puts[0].key).toBe(first.snapshot.get(studentKey(rows[742]))!.key);
    expect(elapsed).toBeLessThan(100);
  });

  it("deletes only the removed rows", () => {
    const rows = [mkStudent(0), mkStudent(1), mkStudent(2)];
    const first = planEntityWrite(new Map(), 0, rows, studentKey);
    const removed = [rows[0], rows[2]];
    const second = planEntityWrite(first.snapshot, first.nextKey, removed, studentKey);
    expect(second.deletes).toEqual([1]); // student 1's key
    expect(second.puts).toHaveLength(0);
    expect(second.snapshot.size).toBe(2);
  });

  it("appends new rows after the highest existing key (order preserved)", () => {
    const rows = [mkStudent(0), mkStudent(1)];
    const first = planEntityWrite(new Map(), 0, rows, studentKey);
    const next = mkStudent(99);
    const second = planEntityWrite(first.snapshot, first.nextKey, [rows[0], rows[1], next], studentKey);
    expect(second.puts).toHaveLength(1);
    expect(second.puts[0].key).toBe(2);
  });

  it("never drops a row when two source rows share the same natural key", () => {
    const a = { id: "dup", value: "first" };
    const b = { id: "dup", value: "second" };
    const plan = planEntityWrite(new Map(), 0, [a, b], (row) => String((row as { id: string }).id));
    expect(plan.puts).toHaveLength(2);
    const keys = plan.puts.map((p) => p.key);
    expect(new Set(keys).size).toBe(2);
    // the second one is parked under its content hash, not overwritten
    expect([...plan.snapshot.keys()][1]).toMatch(/^#:/);
  });

  it("content-hashes rows that have no natural key", () => {
    const rows = [{ subjectCode: "CS-351", count: 10 }, { subjectCode: "CS-351", count: 12 }];
    const plan = planEntityWrite(new Map(), 0, rows, () => "");
    expect(plan.puts).toHaveLength(2);
    expect([...plan.snapshot.keys()].every((k) => k.startsWith("#:"))).toBe(true);
    // identical content collapses to one row (true duplicate)
    const dup = planEntityWrite(new Map(), 0, [rows[0], { ...rows[0] }], () => "");
    expect(dup.puts).toHaveLength(1);
  });

  it("plans the correct diff after an import that replaces everything", () => {
    const old = Array.from({ length: 500 }, (_, i) => mkStudent(i));
    const first = planEntityWrite(new Map(), 0, old, studentKey);
    const imported = Array.from({ length: 800 }, (_, i) => mkStudent(i + 10000));
    const second = planEntityWrite(first.snapshot, first.nextKey, imported, studentKey);
    expect(second.puts).toHaveLength(800);
    expect(second.deletes).toHaveLength(500);
    expect(second.snapshot.size).toBe(800);
  });
});

describe("snapshot rebuild (loading the store back)", () => {
  it("restores keys, order and nextKey from stored entries", () => {
    const rows = [mkStudent(0), mkStudent(1), mkStudent(2)];
    const plan = planEntityWrite(new Map(), 0, rows, studentKey);
    const store = new MemoryStore();
    store.apply(plan);

    const entries = [...store.rows.entries()].map(([key, row]) => ({ key, row }));
    const { snapshot, nextKey } = snapshotFromRows(entries, studentKey);

    expect(snapshot.size).toBe(3);
    expect(nextKey).toBe(3);
    // editing after a reload still keeps the row in place
    const edited = rows.map((r, i) => (i === 1 ? { ...r, studentName: "RENAMED" } : r));
    const next = planEntityWrite(snapshot, nextKey, edited, studentKey);
    expect(next.puts).toHaveLength(1);
    expect(next.puts[0].key).toBe(1);
    store.apply(next);
    expect((store.read()[1] as { studentName: string }).studentName).toBe("RENAMED");
  });

  it("parks duplicate natural keys found in storage under their hash", () => {
    const entries = [
      { key: 0, row: { id: "x", v: 1 } },
      { key: 1, row: { id: "x", v: 2 } },
    ];
    const { snapshot } = snapshotFromRows(entries, (r) => String((r as { id: string }).id));
    expect(snapshot.size).toBe(2);
    expect(snapshot.get("x")!.key).toBe(0);
  });
});

describe("stableHash", () => {
  it("is deterministic for the same payload", () => {
    expect(stableHash({ a: 1, b: "x" })).toBe(stableHash({ a: 1, b: "x" }));
  });
  it("differs for different payloads", () => {
    expect(stableHash({ a: 1 })).not.toBe(stableHash({ a: 2 }));
    expect(hashKey({ a: 1 })).not.toBe(hashKey({ a: 2 }));
  });
});

describe("schema coverage", () => {
  it("has exactly one store per DatabaseState collection, all unique", () => {
    expect(new Set(ENTITY_STORES).size).toBe(ENTITIES.length);
    expect(ENTITIES.length).toBe(22);
  });

  it("covers every optional array field a caller can persist", () => {
    const optionalCollections: Array<keyof DatabaseState> = [
      "grievances",
      "revaluations",
      "unfairMeansCases",
      "examCycles",
      "examOrders",
      "stockReceipts",
      "stockIssues",
      "paperSummary",
      "examResults",
      "dutyAssignments",
      "remunerationRates",
      "examTimetable",
      "departments",
      "classes",
    ];
    const covered = new Set(ENTITIES.map((e) => e.field as string));
    for (const field of optionalCollections) {
      expect(covered.has(field), `${field} must have its own store`).toBe(true);
    }
  });

  it("keys are store-name unique and indexes are non-empty", () => {
    const seen = new Set<string>();
    for (const entity of ENTITIES) {
      expect(seen.has(entity.store)).toBe(false);
      seen.add(entity.store);
      expect(entity.store).toBe(entity.field);
      expect(entity.indexes.length).toBeGreaterThan(0);
      for (const index of entity.indexes) {
        expect(/^[A-Za-z][A-Za-z0-9_]*$/.test(index), `bad index name ${index}`).toBe(true);
      }
    }
  });

  it("entity field list matches the DatabaseState collections", () => {
    const fields = ENTITIES.map((e) => e.field) as EntityField[];
    expect(fields).toContain("students");
    expect(fields).toContain("examCycles");
    expect(new Set(fields).size).toBe(fields.length);
  });

  it("produces a non-empty key for a realistic row of every entity", () => {
    const samples: Record<string, unknown> = {
      students: mkStudent(1),
      rooms: { id: "r1", roomNumber: "101", benchCount: 12, studentsPerBench: 2 },
      courses: { id: "c1", code: "TYBSC", name: "B.Sc" },
      subjects: { id: "s1", courseCode: "TYBSC", subjectCode: "CS-351", name: "OS" },
      departments: { id: "d1", code: "CS", name: "Computer" },
      classes: { id: "cl1", code: "TYBSC-A", name: "TY B.Sc A" },
      staff: { id: "st1", employeeCode: "FAC-01", fullName: "Dr. X" },
      inventory: { id: "inv1", itemType: "ANSWER_SHEET", description: "obj" },
      practicalMarks: { seatNo: "10001", subjectCode: "CS-351", total: 40 },
      remunerationRates: { id: "rm1", roleCode: "CEO", sessionRate: 500 },
      dutyAssignments: { id: "dy1", examDate: "2026-11-20", role: "CEO", staffId: "st1" },
      examTimetable: { id: "tt1", examDate: "2026-11-20", subjectCode: "CS-351" },
      paperSummary: { subjectCode: "CS-351", universityCount: 60 },
      examResults: { prnNumber: "1202100001", seatNumber: "10001", result: "PASS" },
      grievances: { id: "grv-1", prnNumber: "1202100001", category: "OTHER" },
      examOrders: { id: "ord-1", orderNo: "BJCA/EX/2026-2027/P1/001" },
      examCycles: { id: "cy1", name: "Phase 1", startDate: "2026-11-20" },
      stockReceipts: { id: "sr1", receiptNo: "R-1", receiptDate: "2026-11-01" },
      stockIssues: { id: "si1", issueDate: "2026-11-20", itemType: "BARCODE" },
      revaluations: { id: "rv1", prnNumber: "1202100001" },
      unfairMeansCases: { id: "um1", prnNumber: "1202100001" },
    };
    for (const entity of ENTITIES) {
      const key = entity.keyOf(samples[entity.field]);
      expect(key.length, `${entity.field} produced an empty key`).toBeGreaterThan(0);
    }
  });
});

describe("in-memory lifecycle (load -> edit -> save)", () => {
  it("keeps a 10,000-row store stable across three saves", () => {
    const store = new MemoryStore();
    let snapshot: EntitySnapshot = new Map();
    let nextKey = 0;

    // 1) import 10,000 candidates
    const rows = Array.from({ length: 10000 }, (_, i) => mkStudent(i));
    const p1 = planEntityWrite(snapshot, nextKey, rows, studentKey);
    store.apply(p1);
    ({ snapshot, nextKey } = p1);
    expect(store.rows.size).toBe(10000);

    // 2) mark one absent — exactly one write
    const p2 = planEntityWrite(
      snapshot,
      nextKey,
      rows.map((r, i) => (i === 5000 ? { ...r, attendance: "ABSENT" as const } : r)),
      studentKey
    );
    store.apply(p2);
    expect(p2.puts).toHaveLength(1);
    ({ snapshot, nextKey } = p2);
    expect(store.rows.size).toBe(10000);

    // 3) delete 100 candidates + edit one
    const remaining = rows.filter((_, i) => i >= 100);
    const remainingEdited = remaining.map((r, i) =>
      i === 4900 ? { ...r, attendance: "PRESENT" as const } : r
    );
    const p3 = planEntityWrite(snapshot, nextKey, remainingEdited, studentKey);
    store.apply(p3);
    expect(p3.deletes).toHaveLength(100);
    expect(p3.puts).toHaveLength(1);
    ({ snapshot, nextKey } = p3);
    expect(store.rows.size).toBe(9900);

    // 4) nothing changed at all -> clean plan
    const p4 = planEntityWrite(snapshot, nextKey, remainingEdited, studentKey);
    expect(p4.clean).toBe(true);
  });
});
