import { describe, it, expect } from "vitest";
import {
  generateSeatingArrangement,
  StudentCandidate,
  ClassroomCapacity,
} from "@/lib/seating-engine";
import { deduplicateCandidates, COLLEGE_PROFILE } from "@/lib/sample-data";
import {
  buildImportDiff,
  applyImportDiff,
  parseTimetableUpload,
  parsePaperSummaryUpload,
  parseSPPUResultsUpload,
  parseSPPUUpload,
} from "@/lib/sppu-file-utils";
import {
  nextOrderNumber,
  cycleTag,
  deriveCyclesFromTimetable,
  buildOrderBody,
  formatCycleRange,
  buildIndividualDutyBody,
  roleTag,
} from "@/lib/exam-order-utils";
import type { ExamOrderRecord, ExamScheduleEntry } from "@/lib/sample-data";
import * as XLSX from "xlsx";

const cand = (
  seat: string,
  subject: string,
  overrides: Partial<StudentCandidate> = {}
): StudentCandidate => ({
  registrationId: `reg-${seat}-${subject}`,
  seatNumber: seat,
  prnNumber: `12021${seat}`,
  studentName: `STUDENT ${seat}`,
  courseCode: "TYBSc CS",
  subjectCode: subject,
  subjectName: subject,
  ...overrides,
});

const room = (id: string, benches: number): ClassroomCapacity => ({
  id,
  roomNumber: `Hall-${id}`,
  benchCount: benches,
  studentsPerBench: 2,
});

/** Builds an ArrayBuffer from sheet rows so parsers can be tested end-to-end. */
function sheetToBuffer(rows: Record<string, unknown>[]): ArrayBuffer {
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Sheet1");
  const out = XLSX.write(wb, { type: "array", bookType: "xlsx" });
  return out as ArrayBuffer;
}

describe("seating engine", () => {
  it("numbers blocks from the given start (default 1, never a divisor)", () => {
    const { blocks } = generateSeatingArrangement(
      [cand("1", "CS-351"), cand("2", "CS-351"), cand("3", "CS-351")],
      [room("r1", 5)],
      1
    );
    expect(blocks[0].blockNumber).toBe(1);
  });

  it("honours a non-default start block number", () => {
    const { blocks } = generateSeatingArrangement(
      [cand("1", "CS-351")],
      [room("r1", 2)],
      7
    );
    expect(blocks[0].blockNumber).toBe(7);
  });

  it("never exceeds the SPPU 30-candidate block ceiling, splitting big halls", () => {
    const students = Array.from({ length: 100 }, (_, i) =>
      cand(String(1000 + i), "CS-351")
    );
    // A 60-seat hall: must become multiple blocks of <= 30, not one block of 60.
    const { blocks } = generateSeatingArrangement(students, [room("big", 30)], 1);
    expect(blocks.length).toBe(2);
    blocks.forEach((b) => expect(b.totalAllocated).toBeLessThanOrEqual(30));
    expect(blocks[0].allocations.length + blocks[1].allocations.length).toBe(60);
  });

  it("places different papers on the two sides of a bench (anti-collusion)", () => {
    const students = [
      cand("1", "CS-351"),
      cand("2", "CS-351"),
      cand("3", "BC-301"),
      cand("4", "BC-301"),
    ];
    const { blocks } = generateSeatingArrangement(students, [room("r1", 2)], 1);
    const byBench = new Map<number, string[]>();
    blocks[0].allocations.forEach((a) => {
      byBench.set(a.benchNumber, [
        ...(byBench.get(a.benchNumber) ?? []),
        a.subjectCode,
      ]);
    });
    byBench.forEach((subjects) => {
      if (subjects.length === 2) expect(subjects[0]).not.toBe(subjects[1]);
    });
  });

  it("reports unallocated candidates instead of dropping them silently", () => {
    const students = Array.from({ length: 60 }, (_, i) =>
      cand(String(2000 + i), "CS-351")
    );
    const { blocks, unallocated } = generateSeatingArrangement(
      students,
      [room("r1", 10)], // capacity 20
      1
    );
    expect(blocks[0].totalAllocated).toBe(20);
    expect(unallocated.length).toBe(40);
  });

  it("scopes allocation to the given subject codes (exam date + slot)", () => {
    const students = [
      cand("1", "CS-351"),
      cand("2", "CS-351"),
      cand("3", "BC-301"),
      cand("4", "BC-301"),
    ];
    const { blocks } = generateSeatingArrangement(students, [room("r1", 5)], 1, {
      subjectCodes: ["cs-351"],
    });
    const codes = new Set(
      blocks[0].allocations.map((a) => a.subjectCode.toUpperCase())
    );
    expect([...codes]).toEqual(["CS-351"]);
    expect(blocks[0].totalAllocated).toBe(2);
  });

  it("carries concession + operational data into allocations", () => {
    const s = cand("1", "CS-351", {
      concessionType: "DIVYANG",
      mainAnswerBookNum: "AB-77",
    });
    const { blocks } = generateSeatingArrangement([s], [room("r1", 1)], 1);
    expect(blocks[0].allocations[0].concessionType).toBe("DIVYANG");
    expect(blocks[0].allocations[0].mainAnswerBookNum).toBe("AB-77");
  });
});

describe("candidate de-duplication", () => {
  it("keeps every paper of a multi-paper candidate", () => {
    const rows = [
      cand("12401", "CS-351"),
      cand("12401", "CS-352"),
      cand("12402", "CS-351"),
    ];
    const { clean, duplicateCount } = deduplicateCandidates(rows);
    expect(clean.length).toBe(3);
    expect(duplicateCount).toBe(0);
  });

  it("still removes a true duplicate row of the same paper", () => {
    const rows = [cand("12401", "CS-351"), cand("12401", "CS-351")];
    const { clean, duplicateCount } = deduplicateCandidates(rows);
    expect(clean.length).toBe(1);
    expect(duplicateCount).toBe(1);
  });
});

describe("import reconciliation", () => {
  const existing = [
    cand("12401", "CS-351", {
      registrationId: "keep-me",
      attendance: "ABSENT",
      mainAnswerBookNum: "AB-1",
      hallTicketDistributed: true,
    }),
  ];

  it("classifies rows as new / updated / unchanged", () => {
    const incoming = [
      cand("12401", "CS-351", { studentName: "RENAMED CANDIDATE" }),
      cand("12402", "CS-351"),
    ];
    const diff = buildImportDiff(existing, incoming);
    expect(diff.updatedCount).toBe(1);
    expect(diff.newCount).toBe(1);
    expect(diff.orphanedCount).toBe(0);
  });

  it("MERGE preserves operational data while refreshing identity fields", () => {
    const incoming = [cand("12401", "CS-351", { studentName: "NEW NAME" })];
    const { students } = applyImportDiff(existing, incoming, "MERGE");
    expect(students).toHaveLength(1);
    expect(students[0].studentName).toBe("NEW NAME");
    expect(students[0].attendance).toBe("ABSENT");
    expect(students[0].mainAnswerBookNum).toBe("AB-1");
    expect(students[0].hallTicketDistributed).toBe(true);
  });

  it("MERGE keeps candidates absent from the file (2nd paper import)", () => {
    const withTwoPapers = [
      cand("12401", "CS-351"),
      cand("12401", "CS-352"),
    ];
    const { students } = applyImportDiff(
      withTwoPapers,
      [cand("12401", "CS-351")],
      "MERGE"
    );
    expect(students).toHaveLength(2);
    expect(students.map((s) => s.subjectCode).sort()).toEqual([
      "CS-351",
      "CS-352",
    ]);
  });

  it("REPLACE makes the file authoritative", () => {
    const { students } = applyImportDiff(
      existing,
      [cand("99999", "CS-351")],
      "REPLACE"
    );
    expect(students).toHaveLength(1);
    expect(students[0].seatNumber).toBe("99999");
  });
});

describe("SPPU file parsers", () => {
  it("parses a namelist with multiple papers per candidate", () => {
    const buf = sheetToBuffer([
      { PRN: "1202100400", SEAT_NO: "12401", NAME: "A", COURSE: "TYBSc", SUB_CODE: "CS-351" },
      { PRN: "1202100400", SEAT_NO: "12401", NAME: "A", COURSE: "TYBSc", SUB_CODE: "CS-352" },
    ]);
    const { students, duplicateCount } = parseSPPUUpload(buf);
    expect(students).toHaveLength(2);
    expect(duplicateCount).toBe(0);
  });

  it("flags rows missing a PRN instead of inventing a plausible one", () => {
    const buf = sheetToBuffer([{ SEAT_NO: "12405", NAME: "B", SUB_CODE: "CS-351" }]);
    const { students, errors } = parseSPPUUpload(buf);
    expect(students[0].prnNumber).toMatch(/^NO-PRN-/);
    expect(errors.some((e) => e.includes("PRN missing"))).toBe(true);
  });

  it("parses the paper-wise summary and rejects bad counts", () => {
    const buf = sheetToBuffer([
      { SUB_CODE: "CS-351", SUB_NAME: "OS", CANDIDATES: 42, SEAT_NUMBERS: "1-42" },
      { SUB_CODE: "CS-352", CANDIDATES: "abc" },
    ]);
    const { records, errors } = parsePaperSummaryUpload(buf);
    expect(records).toHaveLength(1);
    expect(records[0].universityCount).toBe(42);
    expect(errors).toHaveLength(1);
  });

  it("normalises SPPU result statuses", () => {
    const buf = sheetToBuffer([
      { PRN: "1", SEAT_NO: "1", NAME: "A", TOTAL: 168, RESULT: "P" },
      { PRN: "2", SEAT_NO: "2", NAME: "B", TOTAL: 90, RESULT: "FAIL" },
      { PRN: "3", SEAT_NO: "3", NAME: "C", TOTAL: 0, RESULT: "AB" },
    ]);
    const { records } = parseSPPUResultsUpload(buf);
    expect(records.map((r) => r.result)).toEqual(["PASS", "FAIL", "ABSENT"]);
  });

  it("normalises timetable dates (dd/mm/yyyy + slot) and skips bad rows", () => {
    const buf = sheetToBuffer([
      { DATE: "23/10/2026", SESSION: "MORNING", COURSE: "B.SC.", SUB_CODE: "36131", EXPECTED: 54 },
      { DATE: "24-10-2026", SESSION: "2:00 pm", COURSE: "B.SC.", SUB_CODE: "36121" },
      { SESSION: "MORNING", SUB_CODE: "BAD" },
    ]);
    const { entries, errors } = parseTimetableUpload(buf);
    expect(entries).toHaveLength(2);
    expect(entries[0].examDate).toBe("2026-10-23");
    expect(entries[0].slot).toContain("MORNING");
    expect(entries[1].examDate).toBe("2026-10-24");
    expect(entries[1].slot).toContain("AFTERNOON");
    expect(errors).toHaveLength(1);
  });
});

describe("institutional profile", () => {
  it("exposes a single center code source of truth", () => {
    expect(COLLEGE_PROFILE.centerCode).toBe("0234");
    expect(COLLEGE_PROFILE.punCode).toBeTruthy();
  });
});

describe("examination cycles (10-12 day phases) & principal orders", () => {
  const entry = (date: string, subject = "CS-351"): ExamScheduleEntry => ({
    id: `tt-${date}-${subject}`,
    examDate: date,
    slot: "MORNING (10:00 - 13:00)",
    courseCode: "B.SC.",
    subjectCode: subject,
    subjectName: subject,
    expectedStudents: 40,
  });

  it("splits a three-month session into ~12 day phases", () => {
    // 40 exam days spread over ~3 months
    const dates = Array.from({ length: 40 }, (_, i) => {
      const d = new Date(Date.UTC(2026, 9, 1 + i * 2)); // every 2nd day
      return d.toISOString().slice(0, 10);
    });
    const cycles = deriveCyclesFromTimetable(
      dates.map((d) => entry(d)),
      "Winter Session (Oct/Nov 2026)",
      12
    );
    expect(cycles.length).toBeGreaterThanOrEqual(4);
    expect(cycles[0].name).toBe("Phase 1");
    expect(cycles[0].startDate).toBe("2026-10-01");
    // phases must not overlap and must stay in order
    cycles.forEach((c, i) => {
      if (i > 0) expect(c.startDate >= cycles[i - 1].endDate).toBe(true);
      expect(c.startDate <= c.endDate).toBe(true);
    });
  });

  it("returns no cycles when the timetable is empty", () => {
    expect(deriveCyclesFromTimetable([], "Winter")).toEqual([]);
  });

  it("builds a short cycle tag from the phase name", () => {
    expect(cycleTag("Phase 1")).toBe("P1");
    expect(cycleTag("Phase 12")).toBe("P12");
  });

  it("formats a cycle range as dd.mm.yyyy", () => {
    expect(
      formatCycleRange({
        id: "c",
        name: "Phase 1",
        sessionName: "s",
        startDate: "2026-10-01",
        endDate: "2026-10-12",
      })
    ).toBe("01.10.2026 – 12.10.2026");
  });

  it("numbers orders per CYCLE so every phase restarts at 001", () => {
    const base: ExamOrderRecord[] = [
      {
        id: "1",
        orderNo: "BJCA/EX/2026-2027/P1/001",
        orderType: "DUTY",
        orderDate: "2026-10-01",
        academicYear: "2026-2027",
        sessionName: "Winter",
        subject: "Duty",
        body: "",
        issuedBy: "Principal",
        status: "ISSUED",
        createdAt: "",
      },
      {
        id: "2",
        orderNo: "BJCA/EX/2026-2027/P1/002",
        orderType: "SEATING",
        orderDate: "2026-10-01",
        academicYear: "2026-2027",
        sessionName: "Winter",
        subject: "Seating",
        body: "",
        issuedBy: "Principal",
        status: "ISSUED",
        createdAt: "",
      },
    ];
    expect(nextOrderNumber(base, "2026-2027", "BJCA", "P1")).toBe(
      "BJCA/EX/2026-2027/P1/003"
    );
    // Phase 2 starts fresh at 001 — a brand new set of orders is issued
    expect(nextOrderNumber(base, "2026-2027", "BJCA", "P2")).toBe(
      "BJCA/EX/2026-2027/P2/001"
    );
    // Without a cycle it falls back to the year series
    expect(nextOrderNumber(base, "2026-2027")).toBe("BJCA/EX/2026-2027/001");
  });

  it("drafts a duty order that carries the real roster and block data", () => {
    const body = buildOrderBody("DUTY", {
      academicYear: "2026-2027",
      sessionName: "Winter Session (Oct/Nov 2026)",
      examDate: "2026-10-01",
      slot: "MORNING (10:00 - 13:00)",
      principalName: "Dr. Principal",
      collegeName: "BJ College",
      centerCode: "0234",
      duties: [
        { role: "JUNIOR SUPERVISOR", staffName: "Prof. A", blockNumber: 1 },
        { role: "CLERK", staffName: "Mr. B" },
      ],
    });
    expect(body).toContain("Winter Session (Oct/Nov 2026)");
    expect(body).toContain("Prof. A — JUNIOR SUPERVISOR (Block #1)");
    expect(body).toContain("Mr. B — CLERK");
    expect(body).toContain("0234");
    // warns the examiner when the roster is still empty
    expect(
      buildOrderBody("DUTY", {
        academicYear: "2026-2027",
        sessionName: "Winter",
        principalName: "P",
        collegeName: "C",
        centerCode: "0234",
      })
    ).toContain("allocate duties before issuing");
  });

  it("drafts a strong-room order with received and issued quantities", () => {
    const body = buildOrderBody("STRONG_ROOM", {
      academicYear: "2026-2027",
      sessionName: "Winter Session (Oct/Nov 2026)",
      principalName: "P",
      collegeName: "C",
      centerCode: "0234",
      receivedItems: [{ item: "32-Page Main Answer Book (SPPU)", quantity: 5000 }],
      issuedItems: [
        { item: "32-Page Main Answer Book (SPPU)", quantity: 180, to: "Prof. A" },
      ],
    });
    expect(body).toContain("5,000");
    expect(body).toContain("180");
    expect(body).toContain("Prof. A");
  });
});
describe("individual duty orders", () => {
  const ctx = {
    academicYear: "2026-2027",
    sessionName: "Winter Session (Oct/Nov 2026)",
    centerCode: "0234",
    collegeName: "BJ College",
  };

  it("maps duty roles to short filing tags", () => {
    expect(roleTag("JUNIOR_SUPERVISOR")).toBe("JS");
    expect(roleTag("SENIOR_SUPERVISOR_INT")).toBe("SS");
    expect(roleTag("SENIOR_SUPERVISOR_EXT")).toBe("SX");
    expect(roleTag("CLERK")).toBe("CLK");
    expect(roleTag("WATERMAN")).toBe("PW");
  });

  it("addresses ONE person and lists only his own duty particulars", () => {
    const body = buildIndividualDutyBody(
      {
        staffName: "Prof. S. V. Gadhe",
        staffCode: "FAC-028",
        role: "JUNIOR_SUPERVISOR",
        department: "Computer Science",
        examDate: "2026-10-05",
        slot: "MORNING (10:00 - 13:00)",
        blockNumber: 3,
        roomNumber: "Hall-101",
      },
      ctx
    );
    expect(body).toContain("Prof. S. V. Gadhe");
    expect(body).toContain("JUNIOR SUPERVISOR");
    expect(body).toContain("Block #3 (Room Hall-101)");
    expect(body).toContain("2026-10-05");
    expect(body).toContain("FAC-028");
    expect(body).toContain("RECEIVED AND SIGNED");
    // must not contain anybody else's name
    expect(body).not.toContain("Prof. B. K. Shinde");
  });

  it("mentions deputation when the person is external", () => {
    const body = buildIndividualDutyBody(
      {
        staffName: "Dr. V. M. Shirole",
        role: "SENIOR_SUPERVISOR_EXT",
        isExternal: true,
        externalCollege: "ACS College, Narayangaon",
        examDate: "2026-10-05",
        slot: "AFTERNOON (14:00 - 17:00)",
      },
      ctx
    );
    expect(body).toContain("ACS College, Narayangaon");
    expect(body).toContain("deputation");
    expect(body).toContain("Centre-wide");
  });

  it("numbers each person's order separately inside the same phase", () => {
    const first = nextOrderNumber([], "2026-2027", "BJCA", "P1-JS");
    const second = nextOrderNumber(
      [{ orderNo: first } as ExamOrderRecord],
      "2026-2027",
      "BJCA",
      "P1-JS"
    );
    const clerk = nextOrderNumber(
      [{ orderNo: first } as ExamOrderRecord],
      "2026-2027",
      "BJCA",
      "P1-CLK"
    );
    expect(first).toBe("BJCA/EX/2026-2027/P1-JS/001");
    expect(second).toBe("BJCA/EX/2026-2027/P1-JS/002");
    // a different designation keeps its own series
    expect(clerk).toBe("BJCA/EX/2026-2027/P1-CLK/001");
  });
});