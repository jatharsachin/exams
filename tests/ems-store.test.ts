// tests/ems-store.test.ts
import { beforeEach, describe, expect, it } from "vitest";
import { useEmsStore } from "@/lib/store/ems-store";
import type { StudentCandidate } from "@/lib/seating-engine";

const candidate = (registrationId: string): StudentCandidate => ({
  registrationId,
  seatNumber: registrationId,
  prnNumber: registrationId,
  studentName: `Candidate ${registrationId}`,
  courseCode: "B.Sc.",
  subjectCode: "CS-351",
  subjectName: "Operating Systems",
});

describe("ems store - students slice", () => {
  beforeEach(() => useEmsStore.setState({ students: [] }));

  it("accepts a plain value", () => {
    useEmsStore.getState().setStudents([candidate("a")]);
    expect(useEmsStore.getState().students.map((s) => s.registrationId)).toEqual(["a"]);
  });

  it("accepts a React-style updater", () => {
    useEmsStore.getState().setStudents([candidate("a")]);
    useEmsStore.getState().setStudents((prev) => [...prev, candidate("b")]);
    expect(useEmsStore.getState().students.map((s) => s.registrationId)).toEqual([
      "a",
      "b",
    ]);
  });

  it("keeps the stored record shape unchanged", () => {
    const row = candidate("a");
    useEmsStore.getState().setStudents([row]);
    expect(useEmsStore.getState().students[0]).toEqual(row);
  });
});
