// src/lib/post-exam-utils.ts
import * as XLSX from "xlsx";
import {
  ExamGrievanceRecord,
  RevaluationRecord,
  UnfairMeansCase,
  StockReceiptRecord,
  StockIssueRecord,
} from "./sample-data";

/** The college's grievance policy: resolve within 15 days of receipt. */
export const GRIEVANCE_SLA_DAYS = 15;

export interface GrievanceSla {
  daysOpen: number;
  daysLeft: number;
  overdue: boolean;
  resolvedOnTime: boolean | null;
}

function parseDay(value?: string): Date | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * SLA state of a grievance. The college website states that a received
 * grievance is resolved within 15 days, so open items surface as overdue.
 */
export function grievanceSla(
  grievance: Pick<ExamGrievanceRecord, "receivedDate" | "status" | "resolvedDate">,
  today: Date = new Date()
): GrievanceSla {
  const start = parseDay(grievance.receivedDate);
  if (!start) {
    return { daysOpen: 0, daysLeft: GRIEVANCE_SLA_DAYS, overdue: false, resolvedOnTime: null };
  }
  const msPerDay = 86_400_000;
  const end = parseDay(grievance.resolvedDate) ?? today;
  const daysOpen = Math.max(
    0,
    Math.floor((end.getTime() - start.getTime()) / msPerDay)
  );
  const isResolved =
    grievance.status === "RESOLVED" || grievance.status === "REJECTED";
  const daysLeft = GRIEVANCE_SLA_DAYS - daysOpen;
  return {
    daysOpen,
    daysLeft,
    overdue: !isResolved && daysLeft < 0,
    resolvedOnTime: isResolved ? daysLeft >= 0 : null,
  };
}

/** One candidate-paper row of the result inward register. */
export interface ResultInwardRow {
  prnNumber: string;
  studentName: string;
  courseCode: string;
  classCode?: string;
  subjectCode: string;
  received: boolean;
  result?: string;
  totalMarks?: string;
  receivedDate?: string;
}

/**
 * Result inward register derivation.
 * Savitribai Phule Pune University declares results itself — the college only records WHICH results
 * have reached it. A candidate-paper counts as received when an imported
 * result exists for its PRN.
 */
export function resultInwardRows(
  students: readonly {
    prnNumber: string;
    studentName: string;
    courseCode: string;
    classCode?: string;
    subjectCode: string;
  }[],
  examResults: readonly {
    prnNumber: string;
    result: string;
    totalMarks: string;
    receivedDate?: string;
  }[]
): ResultInwardRow[] {
  const byPrn = new Map<string, { result: string; totalMarks: string; receivedDate?: string }>();
  for (const r of examResults) {
    if (r.prnNumber && !byPrn.has(r.prnNumber)) {
      byPrn.set(r.prnNumber, {
        result: r.result,
        totalMarks: r.totalMarks,
        receivedDate: r.receivedDate,
      });
    }
  }
  return [...students]
    .sort((a, b) => a.prnNumber.localeCompare(b.prnNumber, undefined, { numeric: true }))
    .map((s) => {
      const hit = byPrn.get(s.prnNumber);
      return {
        prnNumber: s.prnNumber,
        studentName: s.studentName,
        courseCode: s.courseCode,
        classCode: s.classCode,
        subjectCode: s.subjectCode,
        received: !!hit,
        result: hit?.result,
        totalMarks: hit?.totalMarks,
        receivedDate: hit?.receivedDate,
      };
    });
}
export function pendingRevaluations(
  records: RevaluationRecord[]
): RevaluationRecord[] {
  return records.filter(
    (r) => r.status === "INWARDED" || r.status === "SENT_TO_UNIVERSITY" || r.status === "RESULT_AWAITED"
  );
}

export const GRIEVANCE_CATEGORY_LABELS: Record<
  ExamGrievanceRecord["category"],
  string
> = {
  MARKS_MISMATCH: "Marks Mismatch",
  HALL_TICKET: "Hall Ticket Issue",
  ABSENT_MARKING: "Absent Marking",
  PAPER_ISSUE: "Question Paper Issue",
  REVALUATION_INFO: "Revaluation Query",
  OTHER: "Other",
};

export const REVALUATION_STATUS_LABELS: Record<
  RevaluationRecord["status"],
  string
> = {
  INWARDED: "Inwarded at College",
  SENT_TO_UNIVERSITY: "Sent to University",
  RESULT_AWAITED: "Result Awaited",
  RETURNED: "Returned to Student",
};

export const UNFAIR_MEANS_STATUS_LABELS: Record<
  UnfairMeansCase["status"],
  string
> = {
  REPORTED: "Reported",
  INQUIRY: "Inquiry in Progress",
  FORWARDED_TO_UNIVERSITY: "Forwarded to University",
  CLOSED: "Closed",
};

export const REVALUATION_TYPE_LABELS: Record<
  RevaluationRecord["formType"],
  string
> = {
  PHOTOCOPY: "Photocopy Only",
  REVALUATION: "Revaluation Only",
  BOTH: "Photocopy + Revaluation",
};

export const UNFAIR_MEANS_NATURE_LABELS: Record<
  UnfairMeansCase["nature"],
  string
> = {
  COPYING: "Copying",
  SMUGGLING: "Smuggling of Material",
  IMPERSONATION: "Impersonation",
  OTHER: "Other",
};

function downloadWorkbook(
  rows: Record<string, unknown>[],
  sheetName: string,
  fileName: string
) {
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  XLSX.writeFile(wb, fileName);
}

export function exportGrievanceRegister(records: ExamGrievanceRecord[]) {
  downloadWorkbook(
    records.map((g) => {
      const sla = grievanceSla(g);
      return {
        PRN: g.prnNumber,
        "SEAT NO": g.seatNumber ?? "",
        "STUDENT NAME": g.studentName,
        FACULTY: g.faculty,
        YEAR: g.year,
        CATEGORY: GRIEVANCE_CATEGORY_LABELS[g.category],
        DESCRIPTION: g.description,
        "RECEIVED ON": g.receivedDate,
        STATUS: g.status,
        "ASSIGNED TO": g.assignedTo ?? "",
        "RESOLVED ON": g.resolvedDate ?? "",
        "DAYS OPEN": sla.daysOpen,
        "SLA (15 DAYS)": sla.overdue
          ? `OVERDUE by ${Math.abs(sla.daysLeft)} day(s)`
          : sla.resolvedOnTime === true
          ? "Resolved in time"
          : sla.resolvedOnTime === false
          ? "Resolved late"
          : `${sla.daysLeft} day(s) left`,
        "RESOLUTION": g.resolutionNote ?? "",
      };
    }),
    "Exam_Grievance_Register",
    "SPPU_Exam_Grievance_Register.xlsx",
  );
}

export function exportRevaluationRegister(
  records: RevaluationRecord[],
  collegeProfile?: { centerCode?: string; punCode?: string }
) {
  downloadWorkbook(
    records.map((r) => ({
      CENTER_CODE: collegeProfile?.centerCode ?? "",
      PUNCODE: collegeProfile?.punCode ?? "",
      PRN: r.prnNumber,
      "SEAT NO": r.seatNumber ?? "",
      "STUDENT NAME": r.studentName,
      "SUBJECT CODE": r.subjectCode,
      "FORM TYPE": r.formType,
      "FORM NO": r.formNumber ?? "",
      "AMOUNT PAID": r.amountPaid,
      "INWARD DATE": r.inwardDate,
      STATUS: REVALUATION_STATUS_LABELS[r.status],
      "RESULT DATE": r.resultDate ?? "",
      REMARKS: r.remarks ?? "",
    })),
    "Photocopy_Revaluation_Register",
    "SPPU_Photocopy_Revaluation_Register.xlsx",
  );
}

/** Goods-inward + exam-time handover registers (strong room audit trail). */
export function exportStockRegisters(
  receipts: StockReceiptRecord[],
  issues: StockIssueRecord[],
  collegeProfile?: { centerCode?: string; punCode?: string }
) {
  const wb = XLSX.utils.book_new();

  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      receipts.map((r) => ({
        CENTER_CODE: collegeProfile?.centerCode ?? "",
        "RECEIVED ON": r.receiptDate,
        ITEM: r.itemType,
        QUANTITY: r.quantity,
        "SERIAL FROM": r.serialFrom ?? "",
        "SERIAL TO": r.serialTo ?? "",
        "RECEIVED FROM": r.source,
        "CHALLAN NO": r.receiptNo,
        VEHICLE: r.vehicleNo ?? "",
        "RECEIVED BY": r.receivedBy,
        REMARKS: r.remarks ?? "",
      }))
    ),
    "Goods_Inward"
  );

  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      issues.map((i) => ({
        CENTER_CODE: collegeProfile?.centerCode ?? "",
        "HANDOVER DATE": i.issueDate,
        "EXAM DATE": i.examDate,
        SLOT: i.slot,
        BLOCK: i.blockNumber ?? "",
        ROOM: i.roomNumber ?? "",
        ITEM: i.itemType,
        QUANTITY: i.quantity,
        "SERIAL FROM": i.serialFrom ?? "",
        "SERIAL TO": i.serialTo ?? "",
        "HANDED TO": i.issuedToName,
        "EMPLOYEE CODE": i.issuedToCode ?? "",
        DESIGNATION: i.issuedToRole ?? "",
        "ISSUED BY": i.issuedBy,
        "RETURNED QTY": i.returnedQuantity ?? "",
        "RETURNED ON": i.returnedDate ?? "",
        REMARKS: i.remarks ?? "",
      }))
    ),
    "Exam_Handover"
  );

  XLSX.writeFile(wb, "SPPU_Stock_Inward_Handover_Registers.xlsx");
}

export function exportUnfairMeansRegister(
  records: UnfairMeansCase[],
  collegeProfile?: { centerCode?: string; punCode?: string }
) {
  downloadWorkbook(
    records.map((c) => ({
      CENTER_CODE: collegeProfile?.centerCode ?? "",
      "REFERENCE NO": c.referenceNo,
      PRN: c.prnNumber,
      "SEAT NO": c.seatNumber ?? "",
      "STUDENT NAME": c.studentName,
      "SUBJECT CODE": c.subjectCode,
      "EXAM DATE": c.examDate,
      SLOT: c.slot,
      "BLOCK NO": c.blockNumber ?? "",
      NATURE: c.nature,
      "REPORTED BY": c.reportedBy,
      "ACTION TAKEN": c.actionTaken,
      "REPORTED ON": c.reportedDate,
      STATUS: UNFAIR_MEANS_STATUS_LABELS[c.status],
      "ORDINANCE": "Savitribai Phule Pune University Ordinance 0.259",
    })),
    "Unfair_Means_Register",
    "SPPU_Unfair_Means_Register.xlsx",
  );
}