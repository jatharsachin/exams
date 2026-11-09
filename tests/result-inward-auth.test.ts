// tests/result-inward-auth.test.ts
/**
 * Result inward derivation + user roles/PIN tests.
 */
import { describe, it, expect } from "vitest";
import { resultInwardRows } from "@/lib/post-exam-utils";
import { hashPin, can, defaultUsers, Session } from "@/lib/auth";

const students = [
  { prnNumber: "1202100450", studentName: "SHINDE ADITYA", courseCode: "TYBSc CS", subjectCode: "CS-351" },
  { prnNumber: "1202100451", studentName: "JADHAV PRIYA", courseCode: "TYBSc CS", subjectCode: "CS-351" },
];

describe("result inward derivation", () => {
  it("marks a candidate-paper received when its PRN has an imported result", () => {
    const rows = resultInwardRows(students, [
      { prnNumber: "1202100450", result: "PASS", totalMarks: "168", receivedDate: "2026-12-01" },
    ]);
    expect(rows).toHaveLength(2);
    expect(rows[0].received).toBe(true);
    expect(rows[0].result).toBe("PASS");
    expect(rows[0].receivedDate).toBe("2026-12-01");
    expect(rows[1].received).toBe(false); // pending — no result yet
  });

  it("stays pending when nothing is imported", () => {
    const rows = resultInwardRows(students, []);
    expect(rows.every((r) => !r.received)).toBe(true);
  });

  it("sorts by PRN for a stable register order", () => {
    const rows = resultInwardRows([...students].reverse(), []);
    expect(rows.map((r) => r.prnNumber)).toEqual(["1202100450", "1202100451"]);
  });
});

const asSession = (role: Session["role"]): Session => ({
  userId: "u",
  username: "x",
  name: "X",
  role,
  at: "2026-11-09T00:00:00.000Z",
});

describe("PIN hashing", () => {
  it("is deterministic and salt-sensitive", () => {
    expect(hashPin("1234", "salt-u-admin")).toBe(hashPin("1234", "salt-u-admin"));
    expect(hashPin("1234", "salt-u-admin")).not.toBe(hashPin("1234", "salt-u-clerk"));
    expect(hashPin("1234", "salt-u-admin")).not.toBe(hashPin("9999", "salt-u-admin"));
  });

  it("default users verify against their documented PINs", () => {
    const users = defaultUsers();
    const admin = users.find((u) => u.username === "admin")!;
    expect(hashPin("1234", admin.salt)).toBe(admin.pinHash);
    expect(hashPin("wrong", admin.salt)).not.toBe(admin.pinHash);
  });
});

describe("role permissions", () => {
  it("supervisor can take attendance but cannot manage masters or backups", () => {
    const sup = asSession("SUPERVISOR");
    expect(can(sup, "attendance")).toBe(true);
    expect(can(sup, "masters")).toBe(false);
    expect(can(sup, "backup")).toBe(false);
    expect(can(sup, "financials")).toBe(false);
    expect(can(sup, "audit-clear")).toBe(false);
  });

  it("clerk can manage everything except clearing the audit trail", () => {
    const clerk = asSession("CLERK");
    expect(can(clerk, "masters")).toBe(true);
    expect(can(clerk, "backup")).toBe(true);
    expect(can(clerk, "delete")).toBe(true);
    expect(can(clerk, "audit-clear")).toBe(false);
  });

  it("admin has every permission", () => {
    const admin = asSession("ADMIN");
    expect(can(admin, "masters")).toBe(true);
    expect(can(admin, "backup")).toBe(true);
    expect(can(admin, "audit-clear")).toBe(true);
    expect(can(admin, "orders")).toBe(true);
  });

  it("locked (null) session has no permissions", () => {
    expect(can(null, "attendance")).toBe(false);
    expect(can(null, "masters")).toBe(false);
  });
});
