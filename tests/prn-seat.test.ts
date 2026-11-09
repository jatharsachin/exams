// tests/prn-seat.test.ts
/**
 * PRN IS the seat number — PRN-primary lookup tests.
 */
import { describe, it, expect } from "vitest";
import {
  resolveStudent,
  resolveStudentByPrn,
  resolveStudentBySeat,
  prnToSeat,
  seatToPrn,
  isSeatForPrn,
  identityFromMaster,
} from "@/lib/data-service";
import { StudentCandidate } from "@/lib/seating-engine";

const students: StudentCandidate[] = [
  {
    registrationId: "r1", seatNumber: "12401", prnNumber: "1202100450",
    studentName: "SHINDE ADITYA", courseCode: "TYBSc CS", subjectCode: "CS-351", subjectName: "OS",
  },
  {
    registrationId: "r2", seatNumber: "12402", prnNumber: "1202100451",
    studentName: "JADHAV PRIYA", courseCode: "TYBSc CS", subjectCode: "CS-351", subjectName: "OS",
  },
];

describe("PRN-primary identity lookup", () => {
  it("resolves by PRN and returns the seat number", () => {
    expect(resolveStudentByPrn(students, "1202100450")?.seatNumber).toBe("12401");
    expect(prnToSeat(students, "1202100450")).toBe("12401");
  });

  it("resolves by seat and returns the PRN", () => {
    expect(resolveStudentBySeat(students, "12402")?.prnNumber).toBe("1202100451");
    expect(seatToPrn(students, "12402")).toBe("1202100451");
  });

  it("PRN match wins over a seat match on the same query", () => {
    // Tricky case: one candidate's PRN equals another's seat in source data —
    // PRN must win because it is the permanent identity.
    const tricky: StudentCandidate[] = [
      { registrationId: "a", seatNumber: "99999", prnNumber: "12401", studentName: "PRN-OWNER", courseCode: "C", subjectCode: "S", subjectName: "S" },
      { registrationId: "b", seatNumber: "12401", prnNumber: "1202155555", studentName: "SEAT-OWNER", courseCode: "C", subjectCode: "S", subjectName: "S" },
    ];
    expect(resolveStudent(tricky, "12401")?.studentName).toBe("PRN-OWNER");
    expect(resolveStudentByPrn(tricky, "12401")?.studentName).toBe("PRN-OWNER");
  });

  it("identityFromMaster fills seat from PRN", () => {
    const id = identityFromMaster(students, "1202100450", { exact: true });
    expect(id?.seatNumber).toBe("12401");
    expect(id?.studentName).toBe("SHINDE ADITYA");
  });

  it("unknown numbers return null and keep typed values", () => {
    expect(resolveStudentByPrn(students, "0000000000")).toBeNull();
    expect(prnToSeat(students, "0000000000")).toBeNull();
    expect(seatToPrn(students, "99999")).toBeNull();
  });

  it("exact mode never fills on partial typing", () => {
    expect(resolveStudent(students, "120210045", true)).toBeNull();
  });

  it("partial lookup matches PRN suffix before seat suffix", () => {
    expect(resolveStudent(students, "00450")?.studentName).toBe("SHINDE ADITYA");
  });

  it("detects a seat that does not belong to the PRN", () => {
    expect(isSeatForPrn(students, "1202100450", "12401")).toBe(true);
    expect(isSeatForPrn(students, "1202100450", "12402")).toBe(false);
    expect(isSeatForPrn(students, "0000000000", "12401")).toBe(true); // unknown PRN — no contradiction
  });

  it("SPPU namelist import normalises seat to PRN (PRN hi seat hai)", async () => {
    const { parseSPPUUpload } = await import("@/lib/sppu-file-utils");
    const { default: XLSX } = await import("xlsx");
    const ws = XLSX.utils.json_to_sheet([
      { PRN: "1202100450", SEAT_NO: "12401", NAME: "SHINDE ADITYA", COURSE: "TYBSc", SUB_CODE: "CS-351" },
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Sheet1");
    const buf = XLSX.write(wb, { type: "array", bookType: "xlsx" });
    const { students } = parseSPPUUpload(buf as ArrayBuffer);
    expect(students[0].prnNumber).toBe("1202100450");
    expect(students[0].seatNumber).toBe("1202100450");
  });
});
