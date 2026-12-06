// src/lib/sppu-file-utils.ts
import * as XLSX from "xlsx";
import { StudentCandidate } from "./seating-engine";
import { safeStr } from "./safe";
import { todayIST } from "./date-utils";
import {
  deduplicateCandidates,
  PaperSummaryRecord,
  ExamResultRecord,
  ExamScheduleEntry,
  DailySlotType,
  COLLEGE_PROFILE,
} from "./sample-data";

/**
 * Import reconciliation model.
 *
 * A candidate row is uniquely identified by (Seat Number, Subject) — the same
 * student legitimately appears once per paper with the same seat number.
 */
export type ImportRowStatus = "NEW" | "UPDATED" | "UNCHANGED" | "ORPHANED";

export interface ImportDiffRow {
  status: ImportRowStatus;
  seatNumber: string;
  subjectCode: string;
  studentName: string;
  /** Fields that differ, for UPDATED rows */
  changes?: string[];
  existing?: StudentCandidate;
  incoming?: StudentCandidate;
}

export interface ImportDiff {
  rows: ImportDiffRow[];
  newCount: number;
  updatedCount: number;
  unchangedCount: number;
  orphanedCount: number;
  /** Records present in the current database but absent from the uploaded file */
  orphaned: StudentCandidate[];
}

/** Identity key: seat number is SPPU's per-paper identifier. */
function importKeyOf(c: {
  seatNumber: string;
  subjectCode: string;
  prnNumber?: string;
}): string {
  const seat = (c.seatNumber || "").trim().toUpperCase();
  const subject = (c.subjectCode || "").trim().toUpperCase();
  return seat
    ? `SEAT:${seat}|SUB:${subject}`
    : `PRN:${(c.prnNumber || "").trim()}|SUB:${subject}`;
}

/**
 * Builds a row-by-row comparison between the uploaded SPPU file and the
 * candidates already stored, so the user can review the effect of an import
 * BEFORE anything is written.
 */
export function buildImportDiff(
  existing: StudentCandidate[],
  incoming: StudentCandidate[]
): ImportDiff {
  const existingByKey = new Map<string, StudentCandidate>();
  existing.forEach((c) => existingByKey.set(importKeyOf(c), c));

  const incomingKeys = new Set<string>();
  const rows: ImportDiffRow[] = [];

  incoming.forEach((inc) => {
    const key = importKeyOf(inc);
    incomingKeys.add(key);
    const prev = existingByKey.get(key);

    if (!prev) {
      rows.push({
        status: "NEW",
        seatNumber: inc.seatNumber,
        subjectCode: inc.subjectCode,
        studentName: inc.studentName,
        incoming: inc,
      });
      return;
    }

    const changes: string[] = [];
    if (safeStr(prev.studentName) !== safeStr(inc.studentName))
      changes.push(`name "${prev.studentName ?? ""}" → "${inc.studentName ?? ""}"`);
    if (safeStr(prev.prnNumber) !== safeStr(inc.prnNumber))
      changes.push(`PRN "${prev.prnNumber ?? ""}" → "${inc.prnNumber ?? ""}"`);
    if (safeStr(prev.courseCode) !== safeStr(inc.courseCode))
      changes.push(`course "${prev.courseCode ?? ""}" → "${inc.courseCode ?? ""}"`);
    if (safeStr(prev.subjectName) !== safeStr(inc.subjectName))
      changes.push(`paper name "${prev.subjectName ?? ""}" → "${inc.subjectName ?? ""}"`);

    rows.push({
      status: changes.length > 0 ? "UPDATED" : "UNCHANGED",
      seatNumber: inc.seatNumber,
      subjectCode: inc.subjectCode,
      studentName: inc.studentName,
      changes,
      existing: prev,
      incoming: inc,
    });
  });

  const orphaned = existing.filter((c) => !incomingKeys.has(importKeyOf(c)));

  return {
    rows,
    newCount: rows.filter((r) => r.status === "NEW").length,
    updatedCount: rows.filter((r) => r.status === "UPDATED").length,
    unchangedCount: rows.filter((r) => r.status === "UNCHANGED").length,
    orphanedCount: orphaned.length,
    orphaned,
  };
}

/**
 * Applies an import diff to the current candidate list.
 *
 * MERGE  — upserts new/updated rows and KEEPS everything not present in the
 *          file. Operational data recorded on existing rows (attendance,
 *          answer-book barcode, hall-ticket distribution, concessions) is
 *          always preserved; only identity fields are refreshed.
 * REPLACE — the uploaded file becomes the entire candidate list (the previous
 *          behaviour, which silently destroyed attendance & answer-book data).
 */
export function applyImportDiff(
  existing: StudentCandidate[],
  incoming: StudentCandidate[],
  mode: "MERGE" | "REPLACE"
): { students: StudentCandidate[]; applied: number; preserved: number } {
  if (mode === "REPLACE") {
    const { clean } = deduplicateCandidates(incoming);
    return { students: clean, applied: clean.length, preserved: 0 };
  }

  const diff = buildImportDiff(existing, incoming);
  const byKey = new Map<string, StudentCandidate>();
  existing.forEach((c) => byKey.set(importKeyOf(c), c));

  let applied = 0;
  incoming.forEach((inc) => {
    const key = importKeyOf(inc);
    const prev = byKey.get(key);
    if (!prev) {
      byKey.set(key, inc);
      applied += 1;
      return;
    }
    // Refresh identity fields only; keep conduction/operational state.
    byKey.set(key, {
      ...prev,
      studentName: inc.studentName,
      prnNumber: inc.prnNumber,
      courseCode: inc.courseCode,
      subjectCode: inc.subjectCode,
      subjectName: inc.subjectName,
      classCode: inc.classCode ?? prev.classCode,
    });
  });

  const { clean } = deduplicateCandidates(Array.from(byKey.values()));
  return {
    students: clean,
    applied,
    preserved: existing.length - diff.newCount,
  };
}

/**
 * Parses user-uploaded Excel/CSV files in SPPU format.
 * Expected columns (flexible case):
 * PRN, SEAT_NO, NAME, COURSE, SUB_CODE, SUB_NAME
 */
export function parseSPPUUpload(fileData: ArrayBuffer): {
  students: StudentCandidate[];
  errors: string[];
  duplicateCount: number;
} {
  const workbook = XLSX.read(fileData, { type: "array" });
  const firstSheetName = workbook.SheetNames[0];
  const worksheet = workbook.Sheets[firstSheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet);

  const students: StudentCandidate[] = [];
  const errors: string[] = [];

  rawRows.forEach((row, index) => {
    // Search for case-insensitive keys
    const getVal = (possibleKeys: string[]) => {
      for (const k of Object.keys(row)) {
        if (possibleKeys.includes(k.trim().toUpperCase())) {
          return String(row[k] || "").trim();
        }
      }
      return "";
    };

    const prn = getVal(["PRN", "PRN_NO", "REGISTRATION", "PRN NUMBER"]);
    const seatNo = getVal(["SEAT_NO", "SEAT", "SEAT NO", "ROLL_NO", "SEATNO"]);
    const name = getVal(["NAME", "STUDENT_NAME", "CANDIDATE_NAME", "FULL_NAME"]);
    const course = getVal(["COURSE", "STREAM", "CLASS"]) || "B.Sc/B.Com";
    const subCode = getVal(["SUB_CODE", "SUBJECT_CODE", "PAPER_CODE", "SUB CODE"]) || "GEN-101";
    const subName = getVal(["SUB_NAME", "SUBJECT_NAME", "PAPER_NAME"]) || subCode;

    if (!seatNo && !prn) {
      errors.push(`Row ${index + 2}: Missing Seat Number or PRN.`);
      return;
    }

    // Never fabricate a plausible-looking official identifier: a generated PRN
    // can collide with a real candidate's PRN and silently drop their record
    // during de-duplication. Placeholders are clearly marked instead.
    if (!prn) {
      errors.push(
        `Row ${index + 2}: PRN missing for seat ${seatNo} — placeholder generated, verify before SPPU portal upload.`,
      );
    }

    students.push({
      registrationId: `csv-reg-${index + 1}-${Date.now()}`,
      // SPPU rule: the PRN number IS the seat number now. Accept the legacy
      // SEAT_NO column when present but always store PRN in the seat slot so
      // every screen reads one identifier.
      seatNumber: prn || seatNo || `NO-PRN-${index + 1}`,
      prnNumber: prn || `NO-PRN-${seatNo || index + 1}`,
      studentName: name || "UNKNOWN CANDIDATE",
      courseCode: course,
      subjectCode: subCode,
      subjectName: subName,
    });
  });

  const { clean, duplicateCount } = deduplicateCandidates(students);
  if (duplicateCount > 0) {
    errors.push(`Identified and removed ${duplicateCount} duplicate student record(s) matching existing PRN or Seat Numbers.`);
  }

  return { students: clean, errors, duplicateCount };
}

/**
 * Exports SPPU Internal / Practical Marks to CSV format accepted by Pune University Portal.
 */
export function exportSPPUMarksCSV(
  marks: {
    seatNo: string;
    prnNumber: string;
    studentName: string;
    subjectCode: string;
    internalTest: number;
    practicalExam: number;
    total: number;
  }[],
  profile?: { centerCode?: string; punCode?: string }
) {
  const exportRows = marks.map((m) => ({
    "CENTER_CODE": profile?.centerCode || COLLEGE_PROFILE.centerCode,
    "COLLEGE_PUNCODE": profile?.punCode || COLLEGE_PROFILE.punCode,
    "SEAT_NO": m.seatNo,
    "PRN": m.prnNumber,
    "STUDENT_NAME": m.studentName,
    "SUBJECT_CODE": m.subjectCode,
    "INTERNAL_MARKS_15": m.internalTest,
    "PRACTICAL_MARKS_35": m.practicalExam,
    "TOTAL_MARKS_50": m.total,
    "STATUS": m.total >= 20 ? "PASS" : "FAIL",
  }));

  const worksheet = XLSX.utils.json_to_sheet(exportRows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "SPPU_Marks_Upload");
  XLSX.writeFile(workbook, "SPPU_College_Internal_Marks_Export.xlsx");
}

/**
 * Generates an empty sample SPPU CSV template for users to fill.
 */
export function downloadSPPUSampleTemplate() {
  const sampleTemplate = [
    {
      "PRN": "1202100412",
      "SEAT_NO": "12401",
      "NAME": "SHINDE ADITYA RAMESH",
      "COURSE": "TYBSc CS",
      "SUB_CODE": "CS-351",
      "SUB_NAME": "Operating Systems - I"
    },
    {
      "PRN": "1202100455",
      "SEAT_NO": "12402",
      "NAME": "JADHAV PRIYANKA SUNIL",
      "COURSE": "TYBSc CS",
      "SUB_CODE": "CS-351",
      "SUB_NAME": "Operating Systems - I"
    },
    {
      "PRN": "1202105193",
      "SEAT_NO": "24101",
      "NAME": "KALE PRATIK DATTATRAY",
      "COURSE": "TYBCom",
      "SUB_CODE": "BC-301",
      "SUB_NAME": "Business Regulatory Framework"
    },
    {
      "PRN": "1202105210",
      "SEAT_NO": "24102",
      "NAME": "THORAT ROHIT SANJAY",
      "COURSE": "TYBCom",
      "SUB_CODE": "BC-301",
      "SUB_NAME": "Business Regulatory Framework"
    }
  ];

  const ws = XLSX.utils.json_to_sheet(sampleTemplate);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "SPPU_Template");
  XLSX.writeFile(wb, "SPPU_HallTicket_Import_Template.xlsx");
}

/* =====================================================================
   Generic sheet helpers (flexible SPPU column matching)
===================================================================== */

type ExcelRow = Record<string, unknown>;

function readSheetRows(fileData: ArrayBuffer): ExcelRow[] {
  const workbook = XLSX.read(fileData, { type: "array" });
  const worksheet = workbook.Sheets[workbook.SheetNames[0]];
  return XLSX.utils.sheet_to_json<ExcelRow>(worksheet);
}

function rowGetter(row: ExcelRow) {
  return (possibleKeys: string[]): string => {
    for (const k of Object.keys(row)) {
      if (possibleKeys.includes(k.trim().toUpperCase())) {
        return String(row[k] ?? "").trim();
      }
    }
    return "";
  };
}

/**
 * Normalizes Excel date serials / dd-mm-yyyy / yyyy-mm-dd to yyyy-mm-dd.
 * Indian SPPU sheets use dd/mm/yyyy day-first format.
 */
function normalizeExcelDate(raw: string): string {
  if (!raw) return "";
  // Excel serial date (e.g. 45405)
  if (/^\d{5}(\.\d+)?$/.test(raw)) {
    const serial = parseFloat(raw);
    const ms = Date.UTC(1899, 11, 30) + Math.round(serial) * 86400000;
    return todayIST(new Date(ms));
  }
  // yyyy-mm-dd / yyyy/mm/dd
  let m = raw.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  // dd-mm-yyyy / dd/mm/yyyy (Indian format)
  m = raw.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
  if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  const parsed = Date.parse(raw);
  if (!Number.isNaN(parsed)) return todayIST(new Date(parsed));
  return "";
}

/** Maps free-form session values to SPPU DailySlotType. */
function normalizeSession(raw: string): DailySlotType {
  const u = raw.toUpperCase().trim();
  if (u.includes("AFTER")) return "AFTERNOON (14:00 - 17:00)";
  if (u.includes("MORN")) return "MORNING (10:00 - 13:00)";
  const m = u.match(/(\d{1,2})[:.](\d{2})\s*(AM|PM)?/);
  if (m) {
    let hour = parseInt(m[1], 10);
    const meridiem = m[3];
    if (meridiem === "PM" && hour < 12) hour += 12;
    if (meridiem === "AM" && hour === 12) hour = 0;
    if (hour >= 14) return "AFTERNOON (14:00 - 17:00)";
    // "2:00" without meridiem is Indian shorthand for 2:00 PM
    if (!meridiem && hour > 0 && hour < 8) return "AFTERNOON (14:00 - 17:00)";
  }
  if (u.includes("14")) return "AFTERNOON (14:00 - 17:00)";
  return "MORNING (10:00 - 13:00)";
}

/** Normalizes SPPU result values (P/F/AB/grades) to PASS | FAIL | ABSENT | raw. */
function normalizeResult(raw: string): string {
  const u = raw.toUpperCase().trim();
  if (!u) return "—";
  if (u === "F" || u.startsWith("FAIL")) return "FAIL";
  if (u === "AB" || u === "ABS" || u.startsWith("ABSENT")) return "ABSENT";
  const passPatterns = ["P", "PASS", "QUAL", "DIST", "EXC", "FIRST", "FCD", "PROMOTED"];
  if (passPatterns.some((p) => u.startsWith(p))) return "PASS";
  return u.length > 14 ? u.slice(0, 14) : u;
}

/* =====================================================================
   Workflow 2b: SPPU College Summary Statement (subject-wise counts)
===================================================================== */

/**
 * Parses the SPPU subject-wise candidate count summary.
 * Flexible columns: SUB_CODE, SUB_NAME, CANDIDATES/COUNT/TOTAL, SEAT_NUMBERS.
 */
export function parsePaperSummaryUpload(fileData: ArrayBuffer): {
  records: PaperSummaryRecord[];
  errors: string[];
} {
  const rawRows = readSheetRows(fileData);
  const records: PaperSummaryRecord[] = [];
  const errors: string[] = [];
  const seen = new Set<string>();

  rawRows.forEach((row, index) => {
    const getVal = rowGetter(row);
    const subjectCode = getVal([
      "SUB_CODE", "SUBJECT_CODE", "PAPER_CODE", "SUB CODE", "COURSE CODE",
    ]);
    const subjectName = getVal([
      "SUB_NAME", "SUBJECT_NAME", "PAPER_NAME", "SUBJECT", "PAPER",
    ]);
    const countRaw = getVal([
      "CANDIDATES", "CANDIDATE_COUNT", "CANDIDATE COUNT", "NO_OF_CANDIDATES",
      "NO. OF CANDIDATES", "SEAT_COUNT", "COUNT", "TOTAL_CANDIDATES", "TOTAL",
      "STUDENTS",
    ]);
    const seatNumbers = getVal([
      "SEAT_NUMBERS", "SEAT_NOS", "SEAT NOS", "SEATS", "SEAT LIST",
    ]);

    if (!subjectCode) {
      if (countRaw || subjectName) {
        errors.push(`Row ${index + 2}: Missing subject code.`);
      }
      return;
    }

    const count = parseInt(countRaw, 10);
    if (Number.isNaN(count) || count < 0) {
      errors.push(
        `Row ${index + 2}: Invalid candidate count "${countRaw || "(empty)"}" for ${subjectCode}.`,
      );
      return;
    }

    const codeKey = subjectCode.toUpperCase();
    if (seen.has(codeKey)) {
      errors.push(`Row ${index + 2}: Duplicate subject ${subjectCode} ignored.`);
      return;
    }
    seen.add(codeKey);

    const record: PaperSummaryRecord = {
      subjectCode,
      subjectName: subjectName || subjectCode,
      universityCount: count,
      importedAt: new Date().toISOString(),
    };
    if (seatNumbers) record.seatNumbers = seatNumbers;
    records.push(record);
  });

  if (records.length === 0) {
    errors.push("No valid subject summary rows found. Download the template to check the format.");
  }
  return { records, errors };
}

/**
 * Exports the reconciled College Summary Statement for submission to the SPPU
 * SharePoint ("College Summary Statements and Students Seating Arrangement").
 */
export function exportPaperSummaryStatement(
  rows: {
    subjectCode: string;
    subjectName: string;
    collegeCount: number;
    seatNumbers: string;
    universityCount: string;
    status: string;
  }[],
  profile?: { centerCode?: string; punCode?: string }
) {
  const exportRows = rows.map((r) => ({
    "CENTER_CODE": profile?.centerCode || COLLEGE_PROFILE.centerCode,
    "SUBJECT_CODE": r.subjectCode,
    "SUBJECT_NAME": r.subjectName,
    "CANDIDATE_COUNT": r.collegeCount,
    "SEAT_NUMBERS": r.seatNumbers,
    "SPPU_COUNT": r.universityCount,
    "STATUS": r.status,
  }));
  const ws = XLSX.utils.json_to_sheet(exportRows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "College_Summary_Statement");
  XLSX.writeFile(wb, "SPPU_College_Summary_Statement.xlsx");
}

/** Downloads an empty College Summary Statement template. */
export function downloadPaperSummaryTemplate() {
  const template = [
    {
      "SUB_CODE": "CS-351",
      "SUB_NAME": "Operating Systems - I",
      "CANDIDATES": 42,
      "SEAT_NUMBERS": "12401-12442",
    },
    {
      "SUB_CODE": "CS-352",
      "SUB_NAME": "Computer Networks",
      "CANDIDATES": 40,
      "SEAT_NUMBERS": "12401-12440",
    },
  ];
  const ws = XLSX.utils.json_to_sheet(template);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "SPPU_Summary_Template");
  XLSX.writeFile(wb, "SPPU_College_Summary_Template.xlsx");
}

/* =====================================================================
   Workflow 4b: SPPU Result sheet import
===================================================================== */

/**
 * Parses SPPU result sheets (onlineresults.unipune.ac.in / pass lists).
 * Flexible columns: PRN, SEAT_NO, NAME, RESULT/STATUS/GRADE, TOTAL/MARKS/SGPA.
 */
export function parseSPPUResultsUpload(fileData: ArrayBuffer): {
  records: ExamResultRecord[];
  errors: string[];
} {
  const rawRows = readSheetRows(fileData);
  const records: ExamResultRecord[] = [];
  const errors: string[] = [];

  rawRows.forEach((row, index) => {
    const getVal = rowGetter(row);
    const prn = getVal(["PRN", "PRN_NO", "PRN NUMBER", "REGISTRATION", "REG_NO"]);
    const seatNo = getVal([
      "SEAT_NO", "SEAT", "SEAT NO", "SEATNO", "ROLL_NO", "ROLL NO", "ROLL",
    ]);
    const name = getVal([
      "NAME", "STUDENT_NAME", "CANDIDATE_NAME", "FULL_NAME", "STUDENT",
    ]);
    const resultRaw = getVal(["RESULT", "STATUS", "OUTCOME", "GRADE", "RESULT STATUS"]);
    const totalRaw = getVal([
      "TOTAL", "TOTAL_MARKS", "TOTAL MARKS", "MARKS", "OBTAINED",
      "OBTAINED_MARKS", "SGPA", "CGPA", "GRAND_TOTAL",
    ]);

    if (!prn && !seatNo && !name) {
      if (resultRaw || totalRaw) {
        errors.push(`Row ${index + 2}: Missing PRN / Seat No / Name.`);
      }
      return;
    }

    records.push({
      prnNumber: prn,
      // PRN = seat number (SPPU rule) — seat slot bhi PRN hi rakho.
      seatNumber: prn || seatNo,
      studentName: name || "UNKNOWN CANDIDATE",
      result: normalizeResult(resultRaw),
      totalMarks: totalRaw,
    });
  });

  if (records.length === 0) {
    errors.push("No result rows found. Download the template to check the format.");
  }
  return { records, errors };
}

/** Downloads an empty SPPU result import template. */
export function downloadSPPUResultsTemplate() {
  const template = [
    {
      "PRN": "1202100412",
      "SEAT_NO": "12401",
      "NAME": "SHINDE ADITYA RAMESH",
      "TOTAL": 168,
      "RESULT": "PASS",
    },
    {
      "PRN": "1202100455",
      "SEAT_NO": "12402",
      "NAME": "JADHAV PRIYANKA SUNIL",
      "TOTAL": 121,
      "RESULT": "FAIL",
    },
  ];
  const ws = XLSX.utils.json_to_sheet(template);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "SPPU_Result_Template");
  XLSX.writeFile(wb, "SPPU_Result_Import_Template.xlsx");
}

/* =====================================================================
   Workflow 3: bulk import of SPPU course-wise timetable
===================================================================== */

/**
 * Parses course-wise SPPU timetable sheets into consolidated entries.
 * Flexible columns: DATE, SESSION/SLOT/TIME, COURSE, SUB_CODE, SUB_NAME, EXPECTED.
 */
export function parseTimetableUpload(fileData: ArrayBuffer): {
  entries: ExamScheduleEntry[];
  errors: string[];
} {
  const rawRows = readSheetRows(fileData);
  const entries: ExamScheduleEntry[] = [];
  const errors: string[] = [];

  rawRows.forEach((row, index) => {
    const getVal = rowGetter(row);
    const examDate = normalizeExcelDate(
      getVal(["DATE", "EXAM_DATE", "EXAM DATE", "PAPER_DATE", "PAPER DATE"]),
    );
    const subjectCode = getVal(["SUB_CODE", "SUBJECT_CODE", "PAPER_CODE", "SUB CODE"]);
    const subjectName = getVal(["SUB_NAME", "SUBJECT_NAME", "PAPER_NAME", "PAPER"]);
    const courseCode = getVal(["COURSE", "COURSE_CODE", "CLASS", "CLASS_CODE"]);
    const sessionRaw = getVal(["SESSION", "SLOT", "TIME", "TIME_SLOT", "TIME SLOT"]);
    const expectedRaw = getVal([
      "EXPECTED", "EXPECTED_STUDENTS", "CANDIDATES", "CANDIDATE_COUNT",
      "STUDENTS", "COUNT",
    ]);

    if (!examDate) {
      errors.push(`Row ${index + 2}: Missing or unreadable exam date.`);
      return;
    }
    if (!subjectCode) {
      errors.push(`Row ${index + 2}: Missing subject/paper code.`);
      return;
    }

    const expected = parseInt(expectedRaw, 10);
    entries.push({
      id: `tt-imp-${Date.now()}-${index + 1}`,
      examDate,
      slot: normalizeSession(sessionRaw),
      courseCode: courseCode || "B.SC.",
      subjectCode,
      subjectName: subjectName || subjectCode,
      expectedStudents: Number.isNaN(expected) ? 0 : expected,
    });
  });

  if (entries.length === 0 && errors.length === 0) {
    errors.push("No timetable rows found in the file.");
  }
  return { entries, errors };
}

/** Downloads an empty SPPU timetable import template. */
export function downloadTimetableTemplate() {
  const template = [
    {
      "DATE": "2026-10-23",
      "SESSION": "MORNING",
      "COURSE": "B.SC.",
      "SUB_CODE": "36131",
      "SUB_NAME": "PHYSICAL CHEMISTRY - II",
      "EXPECTED": 54,
    },
    {
      "DATE": "2026-10-23",
      "SESSION": "AFTERNOON",
      "COURSE": "B.SC.",
      "SUB_CODE": "36121",
      "SUB_NAME": "SOLID STATE PHYSICS",
      "EXPECTED": 40,
    },
  ];
  const ws = XLSX.utils.json_to_sheet(template);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "SPPU_Timetable_Template");
  XLSX.writeFile(wb, "SPPU_Timetable_Import_Template.xlsx");
}
