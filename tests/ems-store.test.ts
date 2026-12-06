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

describe("ems store - attendance + seating slice", () => {
  it("updates seating selection and save flags", () => {
    useEmsStore.getState().setSelectedBlockIdx(3);
    useEmsStore.getState().setSeatLeftoverAlone(true);
    useEmsStore.getState().setIsLayoutSaved(false);
    useEmsStore.getState().setIsAttendanceSaved(false);
    const state = useEmsStore.getState();
    expect(state.selectedBlockIdx).toBe(3);
    expect(state.seatLeftoverAlone).toBe(true);
    expect(state.isLayoutSaved).toBe(false);
    expect(state.isAttendanceSaved).toBe(false);
  });
});

describe("ems store - duties + remuneration slice", () => {
  it("stores duty rows and rate rows with the same shape", () => {
    const duty = { id: "d1", staffId: "s1", staffName: "Demo", role: "Junior Supervisor" } as never;
    const rate = { role: "Junior Supervisor", sessionRate: 150 } as never;
    useEmsStore.getState().setDutyAssignments([duty]);
    useEmsStore.getState().setRemunerationRates([rate]);
    useEmsStore.getState().setIsRosterSaved(false);
    const state = useEmsStore.getState();
    expect(state.dutyAssignments).toEqual([duty]);
    expect(state.remunerationRates).toEqual([rate]);
    expect(state.isRosterSaved).toBe(false);
  });
});

describe("ems store - marks + results slice", () => {
  it("stores marks and results rows through value and updater setters", () => {
    const mark = {
      seatNo: "1",
      prnNumber: "1",
      studentName: "Demo Candidate",
      batch: "B1",
      subjectCode: "CS-351",
      internalTest: 10,
      practicalExam: 32,
      total: 42,
      isLocked: false,
    };
    const result = { prnNumber: "1", seatNumber: "1", studentName: "Demo", result: "PASS" } as never;
    useEmsStore.getState().setPracticalMarks([mark]);
    useEmsStore.getState().setPracticalMarks((prev) => [...prev, { ...mark, total: 40 }]);
    useEmsStore.getState().setExamResults([result]);
    useEmsStore.getState().setIsMarksSaved(false);
    const state = useEmsStore.getState();
    expect(state.practicalMarks).toHaveLength(2);
    expect(state.examResults).toEqual([result]);
    expect(state.isMarksSaved).toBe(false);
  });
});

describe("ems store - registers slice", () => {
  it("stores stationery, service and audit collections", () => {
    const item = { id: "inv-1", itemType: "32P", description: "Main book", openingStock: 10, issuedToday: 1, used: 1, spoiled: 0, balanceStock: 9 };
    const log = { id: "aud-1", timestamp: "2026-12-06T00:00:00.000Z", user: "Demo", role: "Administrator", action: "CREATE", entity: "students", summary: "x" };
    useEmsStore.getState().setInventory([item]);
    useEmsStore.getState().setGrievances([{ id: "g1" } as never]);
    useEmsStore.getState().setRevaluations([{ id: "r1" } as never]);
    useEmsStore.getState().setUnfairMeansCases([{ id: "u1" } as never]);
    useEmsStore.getState().setAuditLogs([log as never]);
    useEmsStore.getState().setIsInventorySaved(false);
    const state = useEmsStore.getState();
    expect(state.inventory).toEqual([item]);
    expect(state.grievances).toHaveLength(1);
    expect(state.revaluations).toHaveLength(1);
    expect(state.unfairMeansCases).toHaveLength(1);
    expect(state.auditLogs).toHaveLength(1);
    expect(state.isInventorySaved).toBe(false);
  });
});

describe("ems store - global audit", () => {
  it("records who/when plus before/after snapshots", () => {
    useEmsStore.setState({ auditLogs: [] });
    useEmsStore.getState().appendAudit({
      action: "UPDATE",
      entity: "students",
      summary: "Attendance changed",
      entityId: "reg-1",
      user: "Demo Clerk",
      role: "Exam Clerk",
      before: { attendance: "NOT_MARKED" },
      after: { attendance: "PRESENT" },
    });
    const [entry] = useEmsStore.getState().auditLogs;
    expect(entry.action).toBe("UPDATE");
    expect(entry.user).toBe("Demo Clerk");
    expect(entry.before).toEqual({ attendance: "NOT_MARKED" });
    expect(entry.after).toEqual({ attendance: "PRESENT" });
  });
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
