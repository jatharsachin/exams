// src/lib/exam-order-utils.ts
import {
  ExamOrderRecord,
  ExamOrderType,
  ExamCycle,
  ExamScheduleEntry,
} from "./sample-data";
import { fromLocalIso } from "./date-utils";

export const EXAM_ORDER_TYPES: {
  key: ExamOrderType;
  label: string;
  shortTitle: string;
  purpose: string;
}[] = [
  {
    key: "DUTY",
    label: "Examination Duty Order",
    shortTitle: "Duty Order",
    purpose: "Appoints supervisors, clerks and support staff on exam duty",
  },
  {
    key: "SEATING",
    label: "Seating Arrangement & Hall Allotment Order",
    shortTitle: "Seating Order",
    purpose: "Approves the block-wise seating plan and candidate hall allotment",
  },
  {
    key: "STRONG_ROOM",
    label: "Strong Room & Stationery Order",
    shortTitle: "Strong Room Order",
    purpose: "Custody of answer sheets, barcodes and hollow-craft stickers",
  },
  {
    key: "RESULT",
    label: "Result Processing & Declaration Order",
    shortTitle: "Result Order",
    purpose: "Authorises tabulation, internal marks upload and result declaration",
  },
  {
    key: "UNFAIR_MEANS",
    label: "Unfair Means / Copy Case Order",
    shortTitle: "Copy Case Order",
    purpose: "Records a copy case and refers it to the University (Ordinance 0.259)",
  },
  {
    key: "REVALUATION",
    label: "Photocopy & Revaluation Inward Order",
    shortTitle: "Revaluation Order",
    purpose: "Inwards student photocopy / revaluation applications received",
  },
];

export function orderTypeLabel(type: ExamOrderType): string {
  return EXAM_ORDER_TYPES.find((t) => t.key === type)?.label ?? type;
}

/**
 * Sequential, duplicate-safe order number scoped to a CYCLE.
 * Format: `<prefix>/EX/<academic-year>/<cycle-tag>/<NNN>`
 *   e.g. BJCA/EX/2026-27/P1/004 -> 4th order of Phase 1
 * Fresh numbering restarts for every 10-12 day cycle, because a new set of
 * orders is issued at the start of each cycle.
 */
export function nextOrderNumber(
  existing: ExamOrderRecord[],
  academicYear: string,
  prefix = "BJCA",
  cycle?: string
): string {
  const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const suffix = cycle ? `/${esc(cycle)}` : "";
  const pattern = new RegExp(
    `^${esc(prefix)}/EX/${esc(academicYear)}${suffix}/(\\d+)$`
  );
  let max = 0;
  existing.forEach((o) => {
    const m = o.orderNo.match(pattern);
    if (m) max = Math.max(max, parseInt(m[1], 10));
  });
  const next = String(max + 1).padStart(3, "0");
  return `${prefix}/EX/${academicYear}${suffix}/${next}`;
}

/** "Phase 1" -> "P1" (the tag used inside the order number). */
export function cycleTag(cycleName: string): string {
  const digits = cycleName.match(/\d+/);
  return `P${digits ? digits[0] : "1"}`;
}

/** Short filing code per duty role, e.g. JUNIOR_SUPERVISOR -> JS. */
export function roleTag(role: string): string {
  const r = role.toUpperCase();
  if (r.includes("JUNIOR")) return "JS";
  if (r.includes("SENIOR") && r.includes("EXT")) return "SX";
  if (r.includes("SENIOR")) return "SS";
  if (r.includes("RELIEVER")) return "RL";
  if (r.includes("CEO")) return "CEO";
  if (r.includes("INCHARGE") || r.includes("PRINCIPAL")) return "CC";
  if (r.includes("CLERK")) return "CLK";
  if (r.includes("POON") || r.includes("WATERMAN") || r.includes("ATTENDANT"))
    return "PW";
  if (r.includes("SWEEPER")) return "SW";
  return "EX";
}

export interface IndividualDuty {
  staffName: string;
  staffCode?: string;
  role: string;
  department?: string;
  isExternal?: boolean;
  externalCollege?: string;
  examDate: string;
  slot: string;
  blockNumber?: number;
  roomNumber?: string;
}

/**
 * Order text for ONE person. Duty orders are issued individually — each
 * supervisor / clerk / peon receives his own signed order, so the text
 * addresses a single officer and lists only his own duty particulars.
 */
export function buildIndividualDutyBody(
  duty: IndividualDuty,
  ctx: { academicYear: string; sessionName: string; centerCode: string; collegeName: string }
): string {
  const where = duty.blockNumber
    ? `Block #${duty.blockNumber}${duty.roomNumber ? ` (Room ${duty.roomNumber})` : ""}`
    : duty.roomNumber
    ? `Room ${duty.roomNumber}`
    : "Examination Centre (Centre-wide duty)";

  const external = duty.isExternal
    ? `\nYou have been appointed as an external examiner/deputy from ${duty.externalCollege ?? "another college"} on deputation for this examination.`
    : "";

  return [
    `You are hereby appointed on examination duty for ${ctx.sessionName} of Academic Year ${ctx.academicYear} as **${duty.role.replace(/_/g, " ")}** at Examination Centre ${ctx.centerCode}, ${ctx.collegeName}.${external}`,
    "",
    `DUTY PARTICULARS`,
    `   Date of duty : ${duty.examDate}`,
    `   Session      : ${duty.slot}`,
    `   Place        : ${where}`,
    duty.department ? `   Department   : ${duty.department}` : "",
    duty.staffCode ? `   Employee code: ${duty.staffCode}` : "",
    "",
    `DUTIES AND RESPONSIBILITIES`,
    "   1. Report to the examination centre at least 30 minutes before the commencement of the session and sign the attendance register.",
    "   2. Verify the identity of each candidate against the hall ticket and the admit card before admitting the candidate to the hall.",
    "   3. Maintain discipline inside the examination hall and ensure that no unfair means are practised.",
    "   4. Do not leave the examination hall during the examination except under unavoidable circumstances, and in no case without prior permission of the Chief Conductor.",
    "   5. Hand over the answer books issued to the candidates and submit the Junior Supervisor's Report (Form 1) along with the answer-book balance immediately after the session.",
    "",
    "This order is issued individually to you. Any refusal or negligence on your part will attract disciplinary action as per the University ordinances.",
    "",
    "RECEIVED AND SIGNED:",
    "   ______________________________",
    `   ${duty.staffName}  (${duty.role.replace(/_/g, " ")})`,
    "   Date: ____________________",
  ]
    .filter(Boolean)
    .join("\n");
}

const DAY_MS = 86_400_000;
/**
 * Builds examination cycles from the published timetable: consecutive exam days
 * are grouped into windows of `cycleDays` (default 12) — exactly how a
 * three-month winter/summer session is split into 10-12 day phases.
 */
export function deriveCyclesFromTimetable(
  timetable: ExamScheduleEntry[],
  sessionName: string,
  cycleDays = 12
): ExamCycle[] {
  const dates = Array.from(new Set(timetable.map((t) => t.examDate)))
    .filter(Boolean)
    .sort();
  if (dates.length === 0) return [];

  const cycles: ExamCycle[] = [];
  let index = 1;
  let windowStart = dates[0];

  dates.forEach((date, i) => {
    // Calendar-day difference (local time) — a UTC shift would move the phase
    // boundary to the wrong day.
    const dayInWindow = Math.round(
      (fromLocalIso(date).getTime() - fromLocalIso(windowStart).getTime()) /
        DAY_MS
    );
    const isLast = i === dates.length - 1;
    if (dayInWindow >= cycleDays || isLast) {
      cycles.push({
        id: `cycle-${index}`,
        name: `Phase ${index}`,
        sessionName,
        startDate: windowStart,
        endDate: date,
      });
      index += 1;
      if (!isLast) windowStart = date;
    }
  });

  return cycles;
}

export function cycleContainsDate(cycle: ExamCycle, date: string): boolean {
  return date >= cycle.startDate && date <= cycle.endDate;
}

export function formatCycleRange(cycle: ExamCycle): string {
  const fmt = (d: string) => {
    const parts = d.split("-");
    return parts.length === 3 ? `${parts[2]}.${parts[1]}.${parts[0]}` : d;
  };
  return `${fmt(cycle.startDate)} – ${fmt(cycle.endDate)}`;
}

export interface OrderDraftContext {
  academicYear: string;
  sessionName: string;
  examDate?: string;
  slot?: string;
  principalName: string;
  collegeName: string;
  centerCode: string;
  /** Block summary used by duty / seating orders */
  blocks?: { blockNumber: number; roomNumber: string; candidates: number; papers: string[] }[];
  duties?: { role: string; staffName: string; blockNumber?: number }[];
  /** Answer-sheet / barcode inward totals used by the strong-room order */
  receivedItems?: { item: string; quantity: number }[];
  issuedItems?: { item: string; quantity: number; to: string }[];
  grievanceCount?: number;
}

/**
 * Drafts the order text from the current exam data so the principal receives
 * an order that already carries the real numbers (blocks, staff, quantities).
 * The examiner can edit the text before signing.
 */
export function buildOrderBody(
  type: ExamOrderType,
  ctx: OrderDraftContext
): string {
  const when = ctx.examDate ? ` on ${ctx.examDate}${ctx.slot ? " (" + ctx.slot + ")" : ""}` : "";
  const blocks = ctx.blocks ?? [];
  const duties = ctx.duties ?? [];

  switch (type) {
    case "DUTY": {
      const lines = duties.length
        ? duties
            .map(
              (d) =>
                `   ${String(d.blockNumber ?? "-").padStart(4, " ")}. ${d.staffName} — ${d.role}${d.blockNumber ? ` (Block #${d.blockNumber})` : ""}`
            )
            .join("\n")
        : "   (Duty roster is empty — allocate duties before issuing this order.)";
      return [
        `All the staff members listed below are hereby appointed on examination duty for ${ctx.sessionName} of Academic Year ${ctx.academicYear}${when} at Examination Centre ${ctx.centerCode}, ${ctx.collegeName}.`,
        "",
        "They are required to report at least 30 minutes before the commencement of the examination, to verify the candidates' identity and hall tickets, to maintain discipline in the examination hall, and to submit the Junior Supervisor's Report (Form 1) along with the answer book balance immediately after each session.",
        "",
        "DUTY ROSTER:",
        lines,
        "",
        "Non-compliance of these orders will be treated as a serious breach of duty, and the defaulters will be held responsible as per University rules.",
      ].join("\n");
    }

    case "SEATING": {
      const lines = blocks.length
        ? blocks
            .map(
              (b) =>
                `   Block #${b.blockNumber} — Room ${b.roomNumber} — ${b.candidates} candidates (${b.papers.join(", ") || "all papers"})`
            )
            .join("\n")
        : "   (No exam blocks generated — run the seating allocation first.)";
      return [
        `The seating arrangement prepared for ${ctx.sessionName} of Academic Year ${ctx.academicYear}${when} is hereby approved and is to be strictly followed.`,
        "",
        "Candidates must be seated strictly as per the block / bench plan given below. A maximum of 30 candidates per block and 2 candidates per bench (one on the left and one on the right of each bench) is to be maintained, and candidates appearing for different papers must not be placed on the same bench.",
        "",
        "BLOCK-WISE SEATING PLAN:",
        lines,
        "",
        "Invigilators must verify the seat number printed on the hall ticket against the block chart before admitting the candidate to the hall. Any change in the seating plan requires prior approval of the Chief Conductor.",
      ].join("\n");
    }

    case "STRONG_ROOM": {
      const received = (ctx.receivedItems ?? [])
        .map((r) => `   Received: ${r.quantity.toLocaleString()} nos — ${r.item}`)
        .join("\n");
      const issued = (ctx.issuedItems ?? [])
        .map((i) => `   Issued: ${i.quantity.toLocaleString()} nos — ${i.item} — to ${i.to}`)
        .join("\n");
      return [
        `The examination stationery received from Savitribai Phule Pune University for ${ctx.sessionName} of Academic Year ${ctx.academicYear}${when} is hereby placed under the custody of the Strong Room, and the stock is to be maintained strictly on the basis of the register maintained by the examination section.`,
        "",
        received || "   (No inward entry recorded yet — record the goods received from the University.)",
        "",
        "ISSUE REGISTER:",
        issued || "   (No handover recorded yet — record who carried how many sheets to which block.)",
        "",
        "Answer sheets and security barcodes are to be issued only against a signed issue register, and every unused item is to be returned and counted on the same day after the examination. Shortage or damage is to be reported to the Chief Conductor on the day itself.",
      ].join("\n");
    }

    case "RESULT": {
      return [
        `The processing and declaration of results for ${ctx.sessionName} of Academic Year ${ctx.academicYear}${when} is hereby authorised.`,
        "",
        "The examination section shall complete the entry of internal / practical marks in the prescribed Savitribai Phule Pune University format, upload the same to the University marks portal, verify the upload against the hard copy, and declare the result only after the tabulation has been checked by the Chief Conductor.",
        "",
        "Any discrepancy between the uploaded marks and the departmental record must be reported to this office in writing on the day of detection. Grievances received regarding marks (if any) shall be resolved within fifteen days of receipt, as required by the College Grievance Policy.",
      ].join("\n");
    }

    case "UNFAIR_MEANS": {
      return [
        `A case of unfair means / copying during ${ctx.sessionName} of Academic Year ${ctx.academicYear}${when} has been recorded and is hereby ordered to be investigated by the Unfair Means Committee of this college.`,
        "",
        "The candidate shall be given an opportunity to explain, and the statement of the candidate, the statements of the invigilators and the seized material shall be placed before the Committee. The findings shall be reported to the Chief Conductor, and the case shall be referred to Savitribai Phule Pune University as per Ordinance 0.259.",
        "",
        "Until the University issues its decision, the candidate shall not be awarded credit for the paper concerned.",
      ].join("\n");
    }

    case "REVALUATION": {
      return [
        `The applications for photocopy / revaluation received from the students of ${ctx.sessionName} of Academic Year ${ctx.academicYear} are hereby verified and forwarded to Savitribai Phule Pune University.`,
        "",
        "The applications received within the University-prescribed period shall be inwarded in the college register, the fees collected shall be accounted for, and the balance of the applications already forwarded shall be reconciled on the date of this order. Students shall be informed of the last date and the mode of payment.",
      ].join("\n");
    }

    default:
      return "";
  }
}

/** Orders waiting for the principal's signature. */
export function pendingOrders(orders: ExamOrderRecord[]): ExamOrderRecord[] {
  return orders.filter((o) => o.status !== "ISSUED");
}