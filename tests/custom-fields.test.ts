import { describe, expect, it } from "vitest";
import {
  applyCustomValues,
  customFieldExportColumns,
  customFieldFormFields,
  customFieldImportAliases,
  customFieldTableColumns,
  validateCustomValues,
  type CustomFieldDef,
} from "@/data/custom-fields";
import { newEnvelope } from "@/data/envelope";

const defs: CustomFieldDef[] = [
  {
    id: "cf1",
    entity: "student",
    key: "bloodGroup",
    labelEn: "Blood group",
    labelMr: "रक्तगट",
    type: "dropdown",
    options: ["A+", "O+"],
    required: true,
    active: true,
    sortOrder: 1,
  },
  {
    id: "cf2",
    entity: "student",
    key: "admissionDate",
    labelEn: "Admission date",
    labelMr: "प्रवेश दिनांक",
    type: "date",
    options: [],
    required: false,
    active: true,
    sortOrder: 2,
  },
];

describe("custom fields", () => {
  it("validates required, date and dropdown values", () => {
    expect(validateCustomValues(defs, {})).toEqual([
      { key: "bloodGroup", message: "Blood group is required" },
    ]);
    expect(
      validateCustomValues(defs, { bloodGroup: "B+", admissionDate: "01/06/2026" })
    ).toEqual([
      { key: "bloodGroup", message: "Blood group must be one of: A+, O+" },
      { key: "admissionDate", message: "Admission date must be YYYY-MM-DD" },
    ]);
    expect(
      validateCustomValues(defs, { bloodGroup: "A+", admissionDate: "2026-06-01" })
    ).toEqual([]);
  });

  it("stores values under extra and refuses invalid ones", () => {
    const env = { ...newEnvelope({ actor: "Clerk" }), studentName: "A" };
    const row = applyCustomValues(env, defs, { bloodGroup: "A+" });
    expect(row.extra).toEqual({ bloodGroup: "A+" });
    expect(() => applyCustomValues(env, defs, { bloodGroup: "Z" })).toThrow(/Blood group/);
  });

  it("generates form fields, table columns, import aliases and export columns", () => {
    expect(customFieldFormFields("student", defs).map((f) => f.key)).toEqual([
      "bloodGroup",
      "admissionDate",
    ]);
    expect(customFieldTableColumns("student", defs)).toEqual([
      "bloodGroup",
      "admissionDate",
    ]);
    expect(customFieldImportAliases("student", defs).bloodGroup).toContain("रक्तगट");
    expect(customFieldExportColumns("student", defs)).toEqual([
      "bloodGroup",
      "admissionDate",
    ]);
  });
});
