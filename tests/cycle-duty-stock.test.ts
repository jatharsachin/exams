// tests/cycle-duty-stock.test.ts
/**
 * Exam cycle analytics, duty suggestion and stock reconciliation.
 */
import { describe, it, expect } from "vitest";
import { computeCycleAnalytics, datesOfCycle } from "@/lib/exam-cycle-analytics";
import { suggestDutyAllocation } from "@/lib/duty-suggestion";
import { reconcileStock } from "@/lib/stock-reconciliation";
import { ExamCycle, MasterStaff } from "@/lib/sample-data";
import { GeneratedBlock, StudentCandidate } from "@/lib/seating-engine";

const cycle: ExamCycle = {
  id: "c1",
  name: "Phase 1",
  sessionName: "Winter Session (Oct/Nov 2026)",
  startDate: "2026-10-01",
  endDate: "2026-10-12",
};

const students: StudentCandidate[] = Array.from({ length: 40 }, (_, i) => ({
  registrationId: `r${i}`,
  seatNumber: `120210${i}`,
  prnNumber: `120210${i}`,
  studentName: `S ${i}`,
  courseCode: "TYBSc CS",
  subjectCode: "CS-351",
  subjectName: "OS",
  attendance: i < 36 ? "PRESENT" : "ABSENT",
  hallTicketDistributed: i < 30,
  formStatus: i < 38 ? "RECEIVED" : "PENDING",
}));

const block = (n: number, c: number): GeneratedBlock => ({
  blockNumber: n,
  roomNumber: `Hall-${n}`,
  maxCapacity: 30,
  totalAllocated: c,
  allocations: students.slice(0, c).map((s, i) => ({
    registrationId: s.registrationId,
    seatNumber: s.seatNumber,
    prnNumber: s.prnNumber,
    studentName: s.studentName,
    courseCode: s.courseCode,
    classCode: s.classCode,
    subjectCode: s.subjectCode,
    subjectName: s.subjectName ?? "OS",
    benchNumber: i + 1,
    positionOnBench: ((i % 2) + 1) as 1 | 2,
    attendance: s.attendance ?? "PRESENT",
  })),
  subjectSummary: [{ subjectCode: "CS-351", count: c }],
} as unknown as GeneratedBlock);

describe("exam cycle analytics", () => {
  it("lists every date of a cycle", () => {
    expect(datesOfCycle(cycle)).toHaveLength(12);
    expect(datesOfCycle(cycle)[0]).toBe("2026-10-01");
  });

  it("summarises a phase: papers, candidates, attendance, hall tickets", () => {
    const { phases } = computeCycleAnalytics({
      cycles: [cycle],
      timetable: [{ examDate: "2026-10-05", subjectCode: "CS-351", courseCode: "TYBSc CS" }],
      students,
      blocks: [block(1, 30), block(2, 10)],
      duties: [
        {
          id: "d1",
          examDate: "2026-10-05",
          slot: "MORNING (10:00 - 13:00)",
          role: "JUNIOR_SUPERVISOR",
          staffId: "s1",
          staffName: "Prof. A",
          employeeCode: "FAC-1",
          department: "Physics",
          assignedBlockNumber: 1,
          attendanceStatus: "REPORTED",
        },
      ],
      orders: [],
      issues: [],
      today: new Date("2026-10-06T00:00:00Z"),
    });
    const p = phases[0];
    expect(p.papers).toBe(1);
    expect(p.candidates).toBe(40);
    expect(p.blocksRequired).toBe(2);
    expect(p.attendancePct).toBe(90);
    expect(p.hallTicketsPct).toBe(75);
    expect(p.formsPending).toBe(2);
    expect(p.blocksCovered).toBe(1);
    expect(p.dutyCoveragePct).toBe(50);
    expect(p.status).toBe("ONGOING");
    expect(p.alerts.length).toBeGreaterThan(0);
  });
});

describe("duty allocation suggestion", () => {
  const staff: MasterStaff[] = [
    { id: "s1", employeeCode: "FAC-1", fullName: "Prof. A", designation: "Assistant Professor", department: "Physics", phone: "", dutyCount: 0, isAvailable: true, category: "TEACHING" },
    { id: "s2", employeeCode: "FAC-2", fullName: "Prof. B", designation: "Associate Professor", department: "Chemistry", phone: "", dutyCount: 0, isAvailable: true, category: "TEACHING" },
    { id: "s3", employeeCode: "EXT-1", fullName: "Dr. External", designation: "External Senior Supervisor", department: "SPPU", phone: "", dutyCount: 0, isAvailable: true, category: "TEACHING", isExternal: true },
  ];

  it("covers every block and keeps the load fair", () => {
    const plan = suggestDutyAllocation(
      [block(1, 30), block(2, 30), block(3, 30)],
      staff
    );
    expect(plan.suggestions).toHaveLength(3);
    expect(plan.shortfall).toBe(false);
    const loads = plan.suggestions.map((s) => s.staffId);
    expect(new Set(loads).size).toBe(2); // 2 internal faculty for 3 blocks
    expect(plan.excluded.some((e) => e.reason.includes("External"))).toBe(true);
    expect(plan.reliever).toBeTruthy();
  });

  it("reports a shortfall when there is no staff", () => {
    const plan = suggestDutyAllocation([block(1, 30)], []);
    expect(plan.shortfall).toBe(true);
    expect(plan.suggestions).toHaveLength(0);
    expect(plan.message).toMatch(/No internal teaching faculty/);
  });
});

describe("strong room reconciliation", () => {
  it("detects the physical balance and flags a variance", () => {
    const rec = reconcileStock(
      [
        {
          id: "i1",
          itemType: "32-Page Main Answer Book",
          description: "SPPU",
          openingStock: 100,
          issuedToday: 0,
          used: 0,
          spoiled: 0,
          balanceStock: 70, // ledger says 70, but 100 - 30 issued = 70 -> balanced
        },
      ],
      [
        {
          id: "r1",
          receiptDate: "2026-10-01",
          itemType: "32-Page Main Answer Book",
          quantity: 100,
          source: "SPPU Godown",
          receiptNo: "CH-1",
          receivedBy: "Clerk",
        },
      ],
      [
        {
          id: "i1",
          issueDate: "2026-10-05",
          examDate: "2026-10-05",
          slot: "MORNING",
          itemType: "32-Page Main Answer Book",
          quantity: 30,
          issuedToName: "Prof. A",
          issuedBy: "Clerk",
          returnedQuantity: 5,
        },
      ],
      40,
      2
    );
    const line = rec.lines[0];
    expect(line.received).toBe(100);
    expect(line.issued).toBe(30);
    expect(line.returned).toBe(5);
    expect(line.expectedBalance).toBe(75);
    expect(line.ledgerBalance).toBe(70);
    expect(line.variance).toBe(5);
    expect(line.status).toBe("SURPLUS");
    expect(rec.discrepancies).toBe(1);
  });

  it("flags a shortage against the live exam requirement", () => {
    const rec = reconcileStock([], [], [], 40, 2);
    expect(rec.shortages).toBe(0); // no stock master -> no lines
    const withMaster = reconcileStock(
      [
        {
          id: "i1",
          itemType: "32-Page Main Answer Book",
          description: "",
          openingStock: 10,
          issuedToday: 0,
          used: 0,
          spoiled: 0,
          balanceStock: 10,
        },
      ],
      [],
      [],
      40,
      2
    );
    expect(withMaster.lines[0].shortage).toBe(40);
    expect(withMaster.shortages).toBe(1);
  });
});
