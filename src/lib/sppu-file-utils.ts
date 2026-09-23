// src/lib/sppu-file-utils.ts
import * as XLSX from "xlsx";
import { StudentCandidate } from "./seating-engine";
import { deduplicateCandidates } from "./sample-data";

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

    students.push({
      registrationId: `csv-reg-${index + 1}-${Date.now()}`,
      seatNumber: seatNo || `TMP-${index + 1}`,
      prnNumber: prn || `12021${String(index).padStart(5, "0")}`,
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
  }[]
) {
  const exportRows = marks.map((m) => ({
    "CENTER_CODE": "0234",
    "COLLEGE_PUNCODE": "CAAP014250",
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
