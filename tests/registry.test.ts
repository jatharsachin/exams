import { describe, expect, it } from "vitest";
import {
  LEGACY_COLLECTIONS,
  MASTER_GROUPS,
  REGISTRY,
  fieldsFor,
  importColumnMap,
  normaliseHeader,
  registryCatalog,
} from "@/data/registry";

describe("entity registry", () => {
  it("declares every entity exactly once with a label and schema", () => {
    for (const [key, entity] of Object.entries(REGISTRY)) {
      expect(entity.name).toBe(key);
      expect(entity.label.en.length).toBeGreaterThan(0);
      expect(entity.label.mr.length).toBeGreaterThan(0);
      expect(entity.schema).toBeTruthy();
    }
  });

  it("registers every legacy collection from the old database", () => {
    for (const legacy of LEGACY_COLLECTIONS) {
      expect(REGISTRY[legacy.entity]?.legacy).toBe(true);
      expect(REGISTRY[legacy.entity]?.indexes).toEqual(legacy.indexes);
    }
  });

  it("builds a driver catalog containing indexes and unique keys", () => {
    const catalog = registryCatalog();
    expect(catalog.student.indexes).toContain("prnNumber");
    expect(catalog.student.uniqueKeys).toEqual([["prnNumber"]]);
    expect(catalog.student.sessionScoped).toBeUndefined();
    expect(catalog.examSession.sessionScoped).toBe(true);
    expect(catalog.student.schema).toBeTruthy();
  });

  it("groups master entities for the Master Data Hub", () => {
    expect(MASTER_GROUPS.academic.map((e) => e.name)).toContain("subject");
    expect(MASTER_GROUPS.people.map((e) => e.name)).toEqual(
      expect.arrayContaining(["student", "staff", "room"])
    );
    expect(MASTER_GROUPS.rules.map((e) => e.name)).toContain("rateCard");
  });

  it("resolves import column aliases case/spacing-insensitively", () => {
    const map = importColumnMap("student");
    expect(map[normaliseHeader("PRN No")]).toBe("prnNumber");
    expect(map[normaliseHeader("Student Name")]).toBe("studentName");
    expect(map[normaliseHeader("Seat No")]).toBe("seatNumber");
  });

  it("appends active custom fields to the generated field list", () => {
    const custom = {
      id: "cf1",
      entity: "student",
      key: "bloodGroup",
      labelEn: "Blood group",
      labelMr: "रक्तगट",
      type: "dropdown",
      options: ["A+", "O+"],
      required: false,
      active: true,
      sortOrder: 1,
    };
    const fields = fieldsFor("student", [custom]);
    const generated = fields.find((f) => f.key === "bloodGroup");
    expect(generated?.custom).toBe(true);
    expect(generated?.options).toEqual(["A+", "O+"]);
    expect(generated?.label.mr).toBe("रक्तगट");
  });
});
