// tests/duty-suggestion.test.ts
/**
 * Duty proposal: fair share across blocks and the no-own-subject rule.
 */

import { describe, expect, it } from "vitest";
import { suggestDutyAllocation } from "@/lib/duty-suggestion";
import type { MasterStaff } from "@/lib/sample-data";
import type { BenchSeat, GeneratedBlock } from "@/lib/seating-engine";

function staff(id: string, subjectCodes?: string[]): MasterStaff {
  return {
    id,
    employeeCode: `EMP-${id}`,
    fullName: `Person ${id}`,
    designation: "Assistant Professor",
    department: "Commerce",
    phone: "",
    dutyCount: 0,
    isAvailable: true,
    category: "TEACHING",
    subjectCodes,
  };
}

function seat(subjectCode: string): BenchSeat {
  return {
    benchNumber: 1,
    positionOnBench: 1,
    registrationId: `reg-${subjectCode}`,
    seatNumber: "1",
    prnNumber: "1202100001",
    studentName: "Candidate",
    courseCode: "BCOM",
    subjectCode,
    subjectName: subjectCode,
    attendance: "NOT_MARKED",
  };
}

function block(blockNumber: number, subjects: string[]): GeneratedBlock {
  const allocations = subjects.map(seat);
  return {
    blockNumber,
    classroomId: `room-${blockNumber}`,
    roomNumber: `Hall-${blockNumber}`,
    totalAllocated: allocations.length,
    maxCapacity: 30,
    allocations,
    subjectSummary: subjects.map((subjectCode) => ({ subjectCode, count: 1 })),
  };
}

describe("duty suggestion", () => {
  it("spreads blocks fairly instead of overloading one person", () => {
    const plan = suggestDutyAllocation(
      [block(1, ["A"]), block(2, ["B"]), block(3, ["C"]), block(4, ["D"])],
      [staff("1"), staff("2")]
    );
    const counts = plan.suggestions.map((s) => s.staffId);
    expect(counts.filter((id) => id === "1")).toHaveLength(2);
    expect(counts.filter((id) => id === "2")).toHaveLength(2);
    expect(plan.shortfall).toBe(false);
  });

  it("never assigns a supervisor to a block containing their own subject", () => {
    const plan = suggestDutyAllocation(
      [block(1, ["CS-351"])],
      [staff("teaches", ["CS-351"]), staff("free", ["COM-101"])]
    );
    expect(plan.suggestions[0].staffId).toBe("free");
    expect(plan.ownSubjectConflicts).toEqual([]);
    expect(plan.suggestions[0].reason).toMatch(/not their own subject/);
  });

  it("matches subject codes case-insensitively", () => {
    const plan = suggestDutyAllocation(
      [block(1, ["cs-351"])],
      [staff("teaches", ["CS-351"]), staff("free")]
    );
    expect(plan.suggestions[0].staffId).toBe("free");
  });

  it("flags a block when everybody teaches one of its papers", () => {
    const plan = suggestDutyAllocation(
      [block(1, ["CS-351"])],
      [staff("a", ["CS-351"]), staff("b", ["CS-351"])]
    );
    expect(plan.ownSubjectConflicts).toEqual([1]);
    expect(plan.suggestions).toHaveLength(1);
    expect(plan.message).toMatch(/review manually/);
  });

  it("excludes external, administrative and non-teaching staff", () => {
    const plan = suggestDutyAllocation(
      [block(1, ["A"])],
      [
        { ...staff("ext"), isExternal: true },
        { ...staff("admin"), category: "ADMINISTRATIVE" },
        { ...staff("peon"), category: "NON_TEACHING" },
        staff("teacher"),
      ]
    );
    expect(plan.eligibleStaff.map((s) => s.id)).toEqual(["teacher"]);
    expect(plan.excluded).toHaveLength(3);
  });
});
