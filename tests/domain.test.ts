// tests/domain.test.ts
import { describe, expect, it } from "vitest";
import {
  AcademicYearSchema,
  DocumentSchema,
  HeadOfPassingSchema,
  HolidaySchema,
  ProgrammeSchema,
  RateVersionSchema,
  RoomSchema,
  StaffSchema,
  StudentSchema,
  SubjectSchema,
  ExamSessionSchema,
  amountInWordsINR,
  formatDateIN,
  formatINR,
  holidaysBetween,
  isHoliday,
  parseDateIN,
  rateVersionEffectiveOn,
  roomCapacity,
} from "@/domain";

describe("domain schemas", () => {
  it("validates an academic year label", () => {
    expect(
      AcademicYearSchema.safeParse({
        id: "ay-1",
        label: "2026-2027",
        startDate: "2026-06-01",
        endDate: "2027-05-31",
      }).success
    ).toBe(true);
    expect(
      AcademicYearSchema.safeParse({
        id: "ay-2",
        label: "2026-2028",
        startDate: "2026-06-01",
        endDate: "2028-05-31",
      }).success
    ).toBe(false);
  });

  it("models an odd/even exam session with the stage default", () => {
    const odd = ExamSessionSchema.parse({
      id: "es-1",
      academicYear: "2026-2027",
      term: "ODD",
      label: "Oct/Nov 2026",
      startDate: "2026-10-01",
      endDate: "2026-11-30",
    });
    expect(odd.stage).toBe("PLANNING");
    expect(
      ExamSessionSchema.safeParse({
        id: "es-2",
        academicYear: "2026-2027",
        term: "EVEN",
        label: "Mar/Apr 2027",
        startDate: "2027-04-30",
        endDate: "2027-03-01",
      }).success
    ).toBe(false);
  });

  it("accepts programmes, subjects and every NEP course type", () => {
    expect(
      ProgrammeSchema.safeParse({
        id: "p-1",
        code: "BSC",
        name: "Bachelor of Science",
        level: "UG",
        degree: "B.Sc.",
        durationYears: 3,
      }).success
    ).toBe(true);

    for (const courseType of ["MAJOR", "MINOR", "OE", "VSC", "SEC", "AEC", "VEC", "IKS", "CC", "FP", "OJT", "CEP", "RP", "OTHER"]) {
      expect(
        SubjectSchema.safeParse({
          id: `s-${courseType}`,
          code: `CS-${courseType}`,
          title: "Demo Subject",
          programmeCodes: ["BSC"],
          semester: 3,
          credits: 4,
          courseType,
          patternCode: "NEP_2024",
        }).success
      ).toBe(true);
    }
    expect(
      SubjectSchema.safeParse({
        id: "s-bad",
        code: "CS-999",
        title: "Bad",
        programmeCodes: ["BSC"],
        semester: 3,
        courseType: "NOT_A_TYPE",
        patternCode: "NEP_2024",
      }).success
    ).toBe(false);
  });

  it("rejects passing minimum above maximum marks", () => {
    const head = {
      id: "h-1",
      subjectCode: "CS-351",
      component: "EXTERNAL_UE",
      maxMarks: 70,
      minPassing: 28,
      effectiveFrom: "2026-06-01",
    };
    expect(HeadOfPassingSchema.safeParse(head).success).toBe(true);
    expect(HeadOfPassingSchema.safeParse({ ...head, minPassing: 71 }).success).toBe(false);
  });
});

describe("people and facilities", () => {
  it("uses PRN as the student key and keeps seat number optional", () => {
    const base = { prnNumber: "1202100450", studentName: "Demo Candidate" };
    expect(StudentSchema.safeParse(base).success).toBe(true);
    expect(
      StudentSchema.safeParse({ ...base, seatNumber: "1202100450" }).success
    ).toBe(true);
    expect(
      StudentSchema.safeParse({ ...base, prnNumber: "ABC-123" }).success
    ).toBe(false);
    expect(
      StudentSchema.safeParse({ seatNumber: "1202100450", studentName: "No PRN" }).success
    ).toBe(false);
  });

  it("validates staff banking identifiers", () => {
    const staff = {
      id: "st-1",
      employeeCode: "FAC-001",
      fullName: "Demo Faculty",
      designation: "Assistant Professor",
      category: "TEACHING" as const,
    };
    expect(StaffSchema.safeParse(staff).success).toBe(true);
    expect(StaffSchema.safeParse({ ...staff, pan: "BADPAN" }).success).toBe(false);
    expect(StaffSchema.safeParse({ ...staff, ifsc: "BAD" }).success).toBe(false);
  });

  it("computes room capacity from benches × per bench", () => {
    const room = RoomSchema.parse({
      id: "r-1",
      roomNumber: "101",
      benchCount: 20,
      studentsPerBench: 2,
      cctv: true,
    });
    expect(roomCapacity(room)).toBe(40);
  });

  it("keeps versioned rates effective-dated", () => {
    const v1 = RateVersionSchema.parse({
      id: "rv-1",
      versionLabel: "SPPU old",
      effectiveFrom: "2019-06-01",
      effectiveTo: "2025-12-31",
      items: [{ dutyType: "JUNIOR_SUPERVISOR", unit: "SESSION", amount: 150 }],
    });
    const v2 = RateVersionSchema.parse({
      id: "rv-2",
      versionLabel: "SPPU new",
      effectiveFrom: "2026-01-01",
      items: [{ dutyType: "JUNIOR_SUPERVISOR", unit: "SESSION", amount: 200 }],
    });
    const versions = [v1, v2];
    expect(rateVersionEffectiveOn(versions, "2024-10-10")?.id).toBe("rv-1");
    expect(rateVersionEffectiveOn(versions, "2026-10-10")?.id).toBe("rv-2");
    expect(
      RateVersionSchema.safeParse({
        ...v2,
        effectiveFrom: "2026-06-01",
        effectiveTo: "2026-05-01",
      }).success
    ).toBe(false);
  });

  it("indexes document metadata", () => {
    expect(
      DocumentSchema.safeParse({
        id: "doc-1",
        kind: "CIRCULAR",
        title: "SPPU circular",
        uploadedAt: "2026-12-06T05:30:00.000Z",
        tags: ["exam"],
      }).success
    ).toBe(true);
  });

  it("tracks holidays by IST calendar date", () => {
    const holidays = [
      HolidaySchema.parse({ id: "h1", date: "2026-10-02", name: "Gandhi Jayanti", type: "PUBLIC" }),
      HolidaySchema.parse({ id: "h2", date: "2026-10-20", name: "College day", type: "COLLEGE" }),
    ];
    expect(isHoliday(holidays, "2026-10-02")).toBe(true);
    expect(isHoliday(holidays, "2026-10-03")).toBe(false);
    expect(holidaysBetween(holidays, "2026-10-01", "2026-10-05").map((h) => h.id)).toEqual(["h1"]);
  });
});

describe("Indian formats", () => {
  it("formats and parses DD/MM/YYYY", () => {
    expect(formatDateIN("2026-12-06")).toBe("06/12/2026");
    expect(parseDateIN("06/12/2026")).toBe("2026-12-06");
    expect(parseDateIN("31/02/2026")).toBeNull();
    expect(formatDateIN(new Date("2026-12-05T19:00:00Z"))).toBe("06/12/2026");
  });

  it("groups rupees in the Indian system", () => {
    expect(formatINR(1234567)).toBe("₹12,34,567");
    expect(formatINR(1234567.5)).toBe("₹12,34,567.5");
    expect(formatINR(0)).toBe("₹0");
  });

  it("writes amounts in words with lakhs/crores and paise", () => {
    expect(amountInWordsINR(0)).toBe("Rupees Zero Only");
    expect(amountInWordsINR(1234567)).toBe(
      "Rupees Twelve Lakh Thirty Four Thousand Five Hundred Sixty Seven Only"
    );
    expect(amountInWordsINR(10000000)).toBe("Rupees One Crore Only");
    expect(amountInWordsINR(100.5)).toBe("Rupees One Hundred and Fifty Paise Only");
  });
});
