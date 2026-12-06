import { describe, expect, it } from "vitest";
import { MemoryDriver } from "@/data/memory-driver";
import { RepositoryCore } from "@/data/repository";
import { registryCatalog, CustomFieldSchema } from "@/data/registry";
import {
  auditExport,
  auditPrint,
  canExport,
  canViewFullContact,
  isForbiddenCustomFieldKey,
  maskEmail,
  maskMobile,
  normaliseRole,
} from "@/lib/privacy";
import { validateCustomValues } from "@/data/custom-fields";

describe("privacy masking", () => {
  it("masks mobile and email", () => {
    expect(maskMobile("9876543210")).toBe("98••••••10");
    expect(maskMobile("")).toBe("");
    expect(maskMobile("123")).toBe("•••");
    expect(maskEmail("aditya.patil@example.com")).toBe("ad••••••••••@example.com");
    expect(maskEmail("no-at-sign")).toBe("•••");
  });

  it("only lets Principal / CEO / Administrator see full contact details", () => {
    expect(canViewFullContact("CEO")).toBe(true);
    expect(canViewFullContact("Principal")).toBe(true);
    expect(canViewFullContact("ADMIN")).toBe(true);
    expect(canViewFullContact("Exam Clerk")).toBe(false);
    expect(canViewFullContact("EXAM_CLERK")).toBe(false);
    expect(canViewFullContact(undefined)).toBe(false);
  });

  it("normalises raw roles and display labels", () => {
    expect(normaliseRole("CEO")).toBe("CEO");
    expect(normaliseRole("Exam Clerk")).toBe("EXAM_CLERK");
    expect(normaliseRole("nonsense")).toBeUndefined();
  });
});

describe("role-based exports", () => {
  it("gates sensitive exports by role", () => {
    expect(canExport("CEO", "backup")).toBe(true);
    expect(canExport("Exam Clerk", "backup")).toBe(false);
    expect(canExport("Exam Clerk", "marks")).toBe(true);
    expect(canExport("Accounts Officer", "remuneration")).toBe(true);
    expect(canExport("Accounts Officer", "marks")).toBe(false);
    expect(canExport("Junior Supervisor", "attendance")).toBe(true);
    expect(canExport(undefined, "backup")).toBe(false);
  });

  it("audits exports and prints", async () => {
    const repo = new RepositoryCore({
      catalog: registryCatalog(),
      driver: new MemoryDriver(),
    });
    const actor = { name: "Clerk", role: "Exam Clerk" };
    await auditExport(repo, actor, {
      kind: "masterPack",
      entity: "student",
      format: "excel",
      count: 12,
    });
    await auditPrint(repo, actor, { document: "Form 1", detail: "block 3" });
    const audit = await repo.query("auditLog", {
      filters: [{ field: "action", op: "eq", value: "EXPORT" }],
    });
    expect(audit.total).toBe(2);
    expect(audit.rows.map((r) => r.summary)).toEqual(
      expect.arrayContaining([
        "Exported 12 row(s) as excel (masterPack)",
        "Printed Form 1 · block 3",
      ])
    );
  });
});

describe("Aadhaar is never stored", () => {
  it("rejects forbidden custom-field keys", () => {
    expect(isForbiddenCustomFieldKey("Aadhaar No")).toBe(true);
    expect(isForbiddenCustomFieldKey("aadhar_number")).toBe(true);
    expect(isForbiddenCustomFieldKey("bloodGroup")).toBe(false);

    const parsed = CustomFieldSchema.safeParse({
      entity: "student",
      key: "aadhaar",
      labelEn: "Aadhaar",
      type: "text",
    });
    expect(parsed.success).toBe(false);

    const errors = validateCustomValues(
      [
        {
          id: "cf",
          entity: "student",
          key: "aadhaar",
          labelEn: "Aadhaar",
          labelMr: "",
          type: "text",
          options: [],
          required: false,
          active: true,
          sortOrder: 0,
        },
      ],
      { aadhaar: "1234 5678 9012" }
    );
    expect(errors[0].message).toMatch(/Aadhaar/);
  });
});
