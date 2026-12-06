import { describe, expect, it } from "vitest";
import {
  buildMasterPack,
  coerceCell,
  diffMasterPack,
  excelRowsToPayloads,
  validateMasterPack,
} from "@/data/master-pack";
import { registryCatalog, REGISTRY } from "@/data/registry";
import type { EntityRow } from "@/data/repository";

const studentMeta = registryCatalog().student;
const studentEntity = REGISTRY.student;

const envelope = (id: string, rev = 1) => ({
  id,
  createdAt: "2026-01-01T00:00:00.000Z",
  createdBy: "Clerk",
  updatedAt: "2026-01-01T00:00:00.000Z",
  updatedBy: "Clerk",
  rev,
});

const existing: EntityRow[] = [
  {
    ...envelope("01A"),
    prnNumber: "1202100001",
    studentName: "Patil Aditya",
    status: "ACTIVE",
  },
  {
    ...envelope("01B"),
    prnNumber: "1202100002",
    studentName: "Shinde Meera",
    status: "ACTIVE",
  },
];

describe("master pack JSON", () => {
  it("round-trips a pack and rejects unknown formats", () => {
    const pack = buildMasterPack({ student: existing });
    expect(validateMasterPack(JSON.parse(JSON.stringify(pack))).ok).toBe(true);
    expect(validateMasterPack({ format: "x", version: 1, entities: {} })).toEqual({
      ok: false,
      errors: ["Unknown format: x"],
    });
    expect(validateMasterPack(null).ok).toBe(false);
  });

  it("diffs by unique key: new / changed / unchanged / invalid", () => {
    const incoming = [
      { ...envelope("01A", 2), prnNumber: "1202100001", studentName: "Patil Aditya" },
      { ...envelope("01B", 2), prnNumber: "1202100002", studentName: "Shinde M." },
      { prnNumber: "1202100003", studentName: "New Student" },
      { prnNumber: "12", studentName: "Bad PRN" },
    ];
    const diff = diffMasterPack(existing, incoming, studentMeta);
    expect(diff.counts).toEqual({ new: 1, changed: 1, unchanged: 1, invalid: 1 });
    expect(diff.rows.find((r) => r.status === "changed")?.id).toBe("01B");
    expect(diff.rows.find((r) => r.status === "invalid")?.errors?.[0]).toMatch(/prnNumber/);
  });

  it("treats rows that only differ in envelope fields as unchanged", () => {
    const incoming = [
      {
        ...envelope("01A", 9),
        updatedAt: "2026-12-01T00:00:00.000Z",
        prnNumber: "1202100001",
        studentName: "Patil Aditya",
      },
    ];
    const diff = diffMasterPack(existing.slice(0, 1), incoming, studentMeta);
    expect(diff.counts.unchanged).toBe(1);
  });
});

describe("excel mapping", () => {
  it("maps aliased headers and reports unknown ones", () => {
    const rows = [
      { "PRN No": "1202100001", "Student Name": "Patil A", "Seat No": "1001", Foo: "x" },
    ];
    const { payloads, unknownHeaders } = excelRowsToPayloads(rows, studentEntity);
    expect(payloads[0]).toMatchObject({
      prnNumber: "1202100001",
      studentName: "Patil A",
      seatNumber: "1001",
    });
    expect(unknownHeaders).toEqual(["Foo"]);
  });

  it("coerces spreadsheet values to storage types", () => {
    expect(coerceCell({ key: "n", label: { en: "n", mr: "n" }, type: "number" }, "₹1,250.50")).toBe(1250.5);
    expect(coerceCell({ key: "d", label: { en: "d", mr: "d" }, type: "date" }, "01/06/2026")).toBe("2026-06-01");
    expect(coerceCell({ key: "d", label: { en: "d", mr: "d" }, type: "date" }, 46204)).toBe("2026-07-01");
    expect(coerceCell({ key: "b", label: { en: "b", mr: "b" }, type: "boolean" }, "Yes")).toBe(true);
    expect(
      coerceCell({ key: "m", label: { en: "m", mr: "m" }, type: "multiselect" }, "A, B; C")
    ).toEqual(["A", "B", "C"]);
    expect(coerceCell(undefined, "raw")).toBe("raw");
  });
});
