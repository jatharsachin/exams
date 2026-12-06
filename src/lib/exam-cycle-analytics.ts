// src/lib/exam-cycle-analytics.ts
/**
 * Exam cycle (phase) analytics.
 *
 * Every phase of the session is measured the same way: papers scheduled,
 * candidates, blocks and seats required, attendance marked, absentees,
 * hall tickets collected, exam forms pending, duty coverage and the orders
 * issued for that phase. This is the MIS sheet the exam cell presents to
 * the Principal at the end of each phase.
 */

import type {
  ExamCycle,
  ExamOrderRecord,
  DutyAssignmentRecord,
  StockIssueRecord,
} from "./sample-data";
import { GeneratedBlock, StudentCandidate } from "./seating-engine";
import { safeNum, safeStr } from "./safe";
import { dateRangeLocal, toLocalIso } from "./date-utils";

export interface PhaseAnalytics {
  cycle: ExamCycle;
  days: number;
  examDates: string[];
  /** Papers (timetable entries) in the phase. */
  papers: number;
  distinctPapers: number;
  /** Candidate-paper rows scheduled in the phase. */
  candidateRows: number;
  /** Candidates (unique PRNs) in the phase. */
  candidates: number;
  /** Blocks required (SPPU max 30 per block). */
  blocksRequired: number;
  /** Seats required. */
  seatsRequired: number;
  /** Attendance marked for the phase dates. */
  presentCount: number;
  absentCount: number;
  notMarkedCount: number;
  attendancePct: number;
  /** Hall tickets distributed for these candidates. */
  hallTicketsCollected: number;
  hallTicketsPct: number;
  /** Exam forms still not inwarded. */
  formsPending: number;
  /** Duty assignments for the phase dates. */
  dutiesAssigned: number;
  /** Blocks that have a supervisor. */
  blocksCovered: number;
  dutyCoveragePct: number;
  /** Answer books handed out for the phase. */
  stationeryIssued: number;
  /** Orders issued for this phase (by cycle id or date range). */
  ordersIssued: number;
  status: "UPCOMING" | "ONGOING" | "COMPLETED";
  alerts: string[];
}

export interface CycleAnalytics {
  phases: PhaseAnalytics[];
  totals: {
    cycles: number;
    papers: number;
    candidates: number;
    blocks: number;
    seats: number;
    present: number;
    absent: number;
    notMarked: number;
    attendancePct: number;
    hallTicketsPct: number;
    formsPending: number;
    dutiesAssigned: number;
    ordersIssued: number;
  };
}

/** Every date a cycle covers (inclusive) — local calendar days. */
export function datesOfCycle(cycle: ExamCycle): string[] {
  return dateRangeLocal(cycle.startDate, cycle.endDate);
}

/** Computes the per-phase analytics. */
export function computeCycleAnalytics(input: {
  cycles: readonly ExamCycle[];
  timetable: readonly { examDate: string; subjectCode: string; courseCode: string }[];
  students: readonly StudentCandidate[];
  blocks: readonly GeneratedBlock[];
  duties: readonly DutyAssignmentRecord[];
  orders: readonly ExamOrderRecord[];
  issues: readonly StockIssueRecord[];
  today?: Date;
}): CycleAnalytics {
  const today = input.today ?? new Date();
  const todayIso = toLocalIso(today);

  const phases: PhaseAnalytics[] = input.cycles.map((cycle) => {
    const dates = datesOfCycle(cycle);
    const dateSet = new Set(dates);
    const papers = input.timetable.filter((t) => dateSet.has(t.examDate));
    const distinctPapers = new Set(papers.map((p) => p.subjectCode)).size;

    const candidateRows = input.students.filter((s) =>
      papers.some((p) => p.subjectCode === s.subjectCode)
    );
    const candidatePrns = new Set(candidateRows.map((s) => safeStr(s.prnNumber)));
    const candidates = candidatePrns.size;

    const seatsRequired = candidateRows.length;
    const blocksRequired = Math.ceil(seatsRequired / 30);

    const presentCount = input.students.filter(
      (s) => s.attendance === "PRESENT"
    ).length;
    const absentCount = input.students.filter((s) => s.attendance === "ABSENT").length;
    const notMarkedCount = input.students.filter(
      (s) => s.attendance === "NOT_MARKED" || !s.attendance
    ).length;

    const hallTicketsCollected = input.students.filter((s) => s.hallTicketDistributed)
      .length;
    const formsPending = input.students.filter((s) => s.formStatus === "PENDING").length;

    const phaseDuties = input.duties.filter((d) => dateSet.has(d.examDate));
    const dutiesAssigned = phaseDuties.length;
    const blocksCovered = new Set(
      phaseDuties
        .filter((d) => d.assignedBlockNumber !== undefined)
        .map((d) => d.assignedBlockNumber as number)
    ).size;

    const stationeryIssued = input.issues
      .filter((i) => dateSet.has(i.examDate))
      .reduce((s, i) => s + safeNum(i.quantity), 0);

    const ordersIssued = input.orders.filter((o) => {
      if (o.cycleId && o.cycleId === cycle.id) return true;
      return dateSet.has(o.orderDate);
    }).length;

    const status: PhaseAnalytics["status"] =
      cycle.endDate < todayIso
        ? "COMPLETED"
        : cycle.startDate > todayIso
          ? "UPCOMING"
          : "ONGOING";

    const alerts: string[] = [];
    if (formsPending > 0)
      alerts.push(`${formsPending} exam form(s) not inwarded`);
    if (dutyCoveragePct(blocksRequired, blocksCovered) < 100)
      alerts.push("duty not covered for every block");
    if (absentCount > 0) alerts.push(`${absentCount} absent candidate(s)`);
    if (notMarkedCount > 0)
      alerts.push(`${notMarkedCount} candidate(s) attendance not marked`);
    if (status === "COMPLETED" && ordersIssued === 0)
      alerts.push("no principal's order issued for this phase");

    return {
      cycle,
      days: dates.length,
      examDates: Array.from(dateSet).sort(),
      papers: papers.length,
      distinctPapers,
      candidateRows: candidateRows.length,
      candidates,
      blocksRequired,
      seatsRequired,
      presentCount,
      absentCount,
      notMarkedCount,
      attendancePct: attendancePct(
        candidateRows.length,
        presentCount
      ),
      hallTicketsCollected,
      hallTicketsPct:
        candidates > 0
          ? Math.round((hallTicketsCollected / candidates) * 100)
          : 0,
      formsPending,
      dutiesAssigned,
      blocksCovered,
      dutyCoveragePct: dutyCoveragePct(blocksRequired, blocksCovered),
      stationeryIssued,
      ordersIssued,
      status,
      alerts,
    };
  });

  const totals = phases.reduce(
    (acc, p) => ({
      cycles: acc.cycles + 1,
      papers: acc.papers + p.papers,
      candidates: Math.max(acc.candidates, p.candidates),
      blocks: acc.blocks + p.blocksRequired,
      seats: acc.seats + p.seatsRequired,
      present: acc.present + p.presentCount,
      absent: acc.absent + p.absentCount,
      notMarked: acc.notMarked + p.notMarkedCount,
      attendancePct: 0,
      hallTicketsPct: 0,
      formsPending: acc.formsPending + p.formsPending,
      dutiesAssigned: acc.dutiesAssigned + p.dutiesAssigned,
      ordersIssued: acc.ordersIssued + p.ordersIssued,
    }),
    {
      cycles: 0,
      papers: 0,
      candidates: 0,
      blocks: 0,
      seats: 0,
      present: 0,
      absent: 0,
      notMarked: 0,
      attendancePct: 0,
      hallTicketsPct: 0,
      formsPending: 0,
      dutiesAssigned: 0,
      ordersIssued: 0,
    }
  );
  const totalCandidates = totals.present + totals.absent + totals.notMarked;
  totals.attendancePct = attendancePct(totalCandidates, totals.present);
  totals.hallTicketsPct = totals.candidates
    ? Math.round((totals.candidates ? (totals.present + totals.absent) / totals.candidates : 0) * 100)
    : 0;

  return { phases, totals };
}

function attendancePct(base: number, present: number): number {
  if (!base) return 0;
  return Math.round((present / base) * 100);
}

function dutyCoveragePct(blocksRequired: number, blocksCovered: number): number {
  if (!blocksRequired) return 100;
  return Math.min(100, Math.round((blocksCovered / blocksRequired) * 100));
}
