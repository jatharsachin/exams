// tests/seating-warnings.test.ts
import { describe, expect, it } from "vitest";
import {
  generateSeatingArrangement,
  type ClassroomCapacity,
  type StudentCandidate,
} from "@/lib/seating-engine";

const rooms: ClassroomCapacity[] = [
  { id: "room-1", roomNumber: "101", benchCount: 20, studentsPerBench: 2 },
];

function candidate(i: number, subjectCode: string): StudentCandidate {
  return {
    registrationId: `reg-${i}`,
    seatNumber: `12021000${String(i).padStart(2, "0")}`,
    prnNumber: `12021000${String(i).padStart(2, "0")}`,
    studentName: `Candidate ${i}`,
    courseCode: "B.Sc.",
    subjectCode,
    subjectName: subjectCode,
  };
}

describe("seating anti-collusion warnings", () => {
  it("reports a bench when both seats carry the same paper", () => {
    const { warnings } = generateSeatingArrangement(
      [candidate(1, "CS-351"), candidate(2, "CS-351")],
      rooms
    );
    expect(warnings).toHaveLength(1);
    expect(warnings[0].subjectCode).toBe("CS-351");
    expect(warnings[0].seatNumbers).toHaveLength(2);
  });

  it("does not warn when two papers share a bench", () => {
    const { warnings } = generateSeatingArrangement(
      [candidate(1, "CS-351"), candidate(2, "BC-301")],
      rooms
    );
    expect(warnings).toHaveLength(0);
  });

  it("seats leftover candidates alone when the option is enabled", () => {
    const three = [
      candidate(1, "CS-351"),
      candidate(2, "CS-351"),
      candidate(3, "CS-351"),
    ];
    const paired = generateSeatingArrangement(three, rooms);
    expect(paired.warnings.length).toBeGreaterThan(0);

    const alone = generateSeatingArrangement(three, rooms, 1, {
      seatLeftoverAlone: true,
    });
    expect(alone.warnings).toHaveLength(0);
    // Every bench holds at most one candidate.
    const perBench = new Map<number, number>();
    for (const block of alone.blocks) {
      for (const alloc of block.allocations) {
        perBench.set(alloc.benchNumber, (perBench.get(alloc.benchNumber) ?? 0) + 1);
      }
    }
    expect(Math.max(...perBench.values())).toBe(1);
    // ...and nobody is lost.
    expect(alone.blocks.reduce((sum, b) => sum + b.totalAllocated, 0)).toBe(3);
  });
});
