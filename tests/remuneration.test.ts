// tests/remuneration.test.ts
/**
 * Remuneration uses the rate version in force on the exam date: a newer
 * circular must not rewrite older bills, and an expired version stops
 * applying. No personal names drive the role resolution.
 */

import { describe, expect, it } from "vitest";
import {
  computeRemunerationSummary,
  computeStaffBills,
  resolveEffectiveRate,
  type DatedRate,
} from "@/lib/remuneration";
import type { MasterStaff } from "@/lib/sample-data";

const staff: MasterStaff = {
  id: "st-1",
  employeeCode: "EMP-1",
  fullName: "Test Person",
  designation: "Assistant Professor",
  department: "Commerce",
  phone: "",
  dutyCount: 1,
  isAvailable: true,
  category: "TEACHING",
};

function rate(amount: number, effectiveFrom?: string, effectiveTo?: string): DatedRate {
  return {
    id: `rate-${amount}-${effectiveFrom ?? "legacy"}`,
    roleCode: "JUNIOR_SUPERVISOR",
    roleTitle: "Junior Supervisor",
    category: "TEACHING",
    sessionRate: amount,
    dailyAllowanceDA: 0,
    travelAllowanceTA: 0,
    circularReference: `CIRC-${amount}`,
    dutyBasis: "PER_SESSION",
    effectiveFrom,
    effectiveTo,
  };
}

describe("effective-dated remuneration rates", () => {
  const versions = [rate(100, "2024-06-01"), rate(200, "2026-06-01"), rate(150, "2025-06-01", "2026-05-31")];

  it("picks the version in force on the exam date", () => {
    expect(resolveEffectiveRate(versions, "JUNIOR_SUPERVISOR", "2024-07-01")?.sessionRate).toBe(100);
    expect(resolveEffectiveRate(versions, "JUNIOR_SUPERVISOR", "2025-07-01")?.sessionRate).toBe(150);
    expect(resolveEffectiveRate(versions, "JUNIOR_SUPERVISOR", "2026-07-01")?.sessionRate).toBe(200);
  });

  it("does not apply a version before it starts or after it expires", () => {
    expect(resolveEffectiveRate(versions, "JUNIOR_SUPERVISOR", "2024-01-01")?.sessionRate).toBeUndefined();
    expect(
      resolveEffectiveRate([rate(150, "2025-06-01", "2026-05-31")], "JUNIOR_SUPERVISOR", "2026-06-01")
    ).toBeUndefined();
  });

  it("falls back to an undated legacy rate", () => {
    expect(resolveEffectiveRate([rate(90)], "JUNIOR_SUPERVISOR", "2026-06-01")?.sessionRate).toBe(90);
  });

  it("computes the bill with the version effective on the date", () => {
    const oldBill = computeStaffBills([staff], [], versions, "2025-07-01");
    const newBill = computeStaffBills([staff], [], versions, "2026-07-01");
    expect(oldBill[0].remunerationAmount).toBe(150);
    expect(newBill[0].remunerationAmount).toBe(200);
    // same source versions, only the date differs
    expect(oldBill[0].roleCode).toBe(newBill[0].roleCode);
  });

  it("summarises duties and payable amounts", () => {
    const summary = computeRemunerationSummary([staff], [], versions, "2026-07-01");
    expect(summary.totals.staff).toBe(1);
    expect(summary.totals.duties).toBe(1);
    expect(summary.totals.remuneration).toBe(200);
    expect(summary.byRole[0].roleCode).toBe("JUNIOR_SUPERVISOR");
  });
});
