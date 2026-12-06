// tests/attendance.test.ts
import { describe, expect, it } from "vitest";
import {
  generateSeatingArrangement,
  type ClassroomCapacity,
  type StudentCandidate,
} from "@/lib/seating-engine";

const rooms: ClassroomCapacity[] = [
  { id: "room-1", roomNumber: "101", benchCount: 10, studentsPerBench: 2 },
];

function candidate(
  registrationId: string,
  attendance?: StudentCandidate["attendance"]
): StudentCandidate {
  return {
    registrationId,
    seatNumber: `12021000${registrationId}`,
    prnNumber: `12021000${registrationId}`,
    studentName: `Candidate ${registrationId}`,
    courseCode: "B.Sc.",
    subjectCode: "CS-351",
    subjectName: "Operating Systems",
    attendance,
  };
}

describe("attendance defaults", () => {
  it("new/unset rows become NOT_MARKED, never PRESENT", () => {
    const input = [candidate("01")];
    const { blocks } = generateSeatingArrangement(input, rooms);
    const seats = blocks.flatMap((b) => b.allocations);
    expect(seats).toHaveLength(1);
    expect(seats[0].attendance).toBe("NOT_MARKED");
    // Generation must not write the default back into the candidate record.
    expect(input[0].attendance).toBeUndefined();
  });

  it("existing PRESENT / ABSENT / UNFAIR_MEANS values are copied untouched", () => {
    const input = [
      candidate("01", "PRESENT"),
      candidate("02", "ABSENT"),
      candidate("03", "UNFAIR_MEANS"),
      candidate("04", "NOT_MARKED"),
    ];
    const { blocks } = generateSeatingArrangement(input, rooms);
    const byReg = new Map(
      blocks.flatMap((b) => b.allocations).map((a) => [a.registrationId, a.attendance])
    );
    expect(byReg.get("01")).toBe("PRESENT");
    expect(byReg.get("02")).toBe("ABSENT");
    expect(byReg.get("03")).toBe("UNFAIR_MEANS");
    expect(byReg.get("04")).toBe("NOT_MARKED");
  });
});
