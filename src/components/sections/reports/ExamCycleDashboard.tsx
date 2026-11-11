// src/components/sections/reports/ExamCycleDashboard.tsx
"use client";

/**
 * Exam Cycle Dashboard — phase-wise MIS view of the session.
 *
 * Every phase (10–12 day cycle) on one screen: papers, candidates, blocks,
 * attendance, hall tickets, forms, duty coverage, stationery and orders —
 * with the alerts that need attention and an A4 summary sheet for the
 * Principal.
 */

import React, { useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  CalendarRange,
  CheckCircle2,
  FileText,
  Printer,
} from "lucide-react";
import {
  CollegeProfile,
  DutyAssignmentRecord,
  ExamCycle,
  ExamOrderRecord,
  StockIssueRecord,
} from "@/lib/sample-data";
import { GeneratedBlock, StudentCandidate } from "@/lib/seating-engine";
import { computeCycleAnalytics } from "@/lib/exam-cycle-analytics";
import { deriveCyclesFromTimetable } from "@/lib/exam-order-utils";
import PrintableExamCycleSummary from "@/components/PrintableExamCycleSummary";

interface Props {
  cycles: ExamCycle[];
  onUpdateCycles?: (cycles: ExamCycle[]) => void;
  timetable: {
    examDate: string;
    subjectCode: string;
    courseCode: string;
  }[];
  students: StudentCandidate[];
  blocks: GeneratedBlock[];
  duties: DutyAssignmentRecord[];
  orders: ExamOrderRecord[];
  issues: StockIssueRecord[];
  collegeProfile: CollegeProfile;
  academicYear: string;
  sessionName: string;
}

const STATUS_STYLE: Record<string, string> = {
  UPCOMING: "bg-slate-50 text-slate-600 border-slate-200",
  ONGOING: "bg-amber-50 text-amber-700 border-amber-200",
  COMPLETED: "bg-emerald-50 text-emerald-700 border-emerald-200",
};

export default function ExamCycleDashboard({
  cycles,
  onUpdateCycles,
  timetable,
  students,
  blocks,
  duties,
  orders,
  issues,
  collegeProfile,
  academicYear,
  sessionName,
}: Props) {
  const [printCycleId, setPrintCycleId] = useState<string | null>(null);

  const analytics = useMemo(
    () =>
      computeCycleAnalytics({ cycles, timetable, students, blocks, duties, orders, issues }),
    [cycles, timetable, students, blocks, duties, orders, issues]
  );

  const printedPhase = analytics.phases.find((p) => p.cycle.id === printCycleId) ?? null;

  const kpis = [
    {
      label: "Exam Phases",
      value: `${analytics.totals.cycles}`,
      hint: `${analytics.totals.papers} paper entries`,
      icon: CalendarRange,
      tone: "text-brand-700 bg-brand-50 border-brand-200",
    },
    {
      label: "Candidates",
      value: `${analytics.totals.candidates}`,
      hint: `${analytics.totals.seats} seats · ${analytics.totals.blocks} blocks`,
      icon: Activity,
      tone: "text-emerald-700 bg-emerald-50 border-emerald-200",
    },
    {
      label: "Attendance",
      value: `${analytics.totals.attendancePct}%`,
      hint: `${analytics.totals.present} present · ${analytics.totals.absent} absent`,
      icon: CheckCircle2,
      tone: "text-amber-700 bg-amber-50 border-amber-200",
    },
    {
      label: "Forms Pending",
      value: `${analytics.totals.formsPending}`,
      hint:
        analytics.totals.formsPending > 0 ? "exam forms not inwarded" : "all forms in",
      icon: AlertTriangle,
      tone:
        analytics.totals.formsPending > 0
          ? "text-rose-700 bg-rose-50 border-rose-200"
          : "text-slate-600 bg-slate-50 border-slate-200",
    },
    {
      label: "Orders Issued",
      value: `${analytics.totals.ordersIssued}`,
      hint: `${analytics.totals.dutiesAssigned} duties assigned`,
      icon: FileText,
      tone: "text-violet-700 bg-violet-50 border-violet-200",
    },
  ];

  return (
    <div className="space-y-4 animate-fadeIn">
      <div className="p-5 rounded-xl border border-slate-200 bg-white space-y-4 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-brand-50 text-brand-700">
              <CalendarRange size={22} />
            </div>
            <div>
              <h2 className="text-base font-black text-navy-900">
                Exam Cycle Dashboard
              </h2>
              <p className="text-xs text-slate-500 max-w-2xl">
                Phase-wise MIS view of {sessionName} (AY {academicYear}) — papers,
                candidates, attendance, duty, stationery and orders per phase.
              </p>
            </div>
          </div>
          {onUpdateCycles && (
            <button
              onClick={() => {
                const derived = deriveCyclesFromTimetable(
                  timetable as never[],
                  sessionName,
                  12
                );
                if (derived.length === 0) return;
                onUpdateCycles(
                  cycles.length > 0
                    ? [
                        ...cycles,
                        ...derived.map((c, i) => ({
                          ...c,
                          id: `${c.id}-${cycles.length + i + 1}`,
                          name: `Phase ${cycles.length + i + 1}`,
                        })),
                      ]
                    : derived
                );
              }}
              disabled={timetable.length === 0}
              className="px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-black flex items-center gap-1.5 transition disabled:opacity-40 shrink-0"
              title="Create 10-12 day phases from the timetable dates (a helper — every date stays editable afterwards)"
            >
              <CalendarRange size={14} />
              Derive Phases from Timetable
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          {kpis.map((k) => (
            <div key={k.label} className={`p-3 rounded-xl border shadow-xs ${k.tone}`}>
              <div className="flex items-center gap-1.5 mb-1">
                <k.icon size={13} />
                <span className="text-[10px] uppercase font-bold tracking-wider opacity-80">
                  {k.label}
                </span>
              </div>
              <div className="text-xl font-black font-mono">{k.value}</div>
              <div className="text-[10px] opacity-70 mt-0.5">{k.hint}</div>
            </div>
          ))}
        </div>
      </div>

      {analytics.phases.length === 0 ? (
        <div className="p-10 text-center text-slate-400 text-xs rounded-xl border border-slate-200 bg-white">
          No exam phase defined yet. Create phases in{" "}
          <strong>Principal&apos;s Orders</strong> (each phase is a 10–12 day
          cycle of the session).
        </div>
      ) : (
        <div className="space-y-3">
          {analytics.phases.map((p) => (
            <div
              key={p.cycle.id}
              className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden"
            >
              <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-black text-navy-900">
                      {p.cycle.name}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded border text-[10px] font-black ${
                        STATUS_STYLE[p.status]
                      }`}
                    >
                      {p.status}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 font-mono">
                    {p.cycle.startDate} → {p.cycle.endDate} · {p.days} day(s) ·{" "}
                    {p.examDates.length} exam date(s)
                  </p>
                </div>
                <button
                  onClick={() => setPrintCycleId(p.cycle.id)}
                  className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold border border-slate-200 flex items-center gap-1.5 transition"
                >
                  <Printer size={13} />
                  Phase Summary (A4)
                </button>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-8 gap-px bg-slate-100">
                {[
                  { label: "Papers", value: `${p.papers}`, sub: `${p.distinctPapers} distinct` },
                  { label: "Candidates", value: `${p.candidates}`, sub: `${p.candidateRows} rows` },
                  { label: "Blocks Req.", value: `${p.blocksRequired}`, sub: `${p.seatsRequired} seats` },
                  {
                    label: "Attendance",
                    value: `${p.attendancePct}%`,
                    sub: `${p.presentCount}P / ${p.absentCount}A`,
                  },
                  {
                    label: "Hall Tickets",
                    value: `${p.hallTicketsPct}%`,
                    sub: `${p.hallTicketsCollected} collected`,
                  },
                  {
                    label: "Duty Cover",
                    value: `${p.dutyCoveragePct}%`,
                    sub: `${p.blocksCovered}/${p.blocksRequired} blocks`,
                  },
                  {
                    label: "Stationery",
                    value: `${p.stationeryIssued}`,
                    sub: "issued (items)",
                  },
                  {
                    label: "Orders",
                    value: `${p.ordersIssued}`,
                    sub: "issued in phase",
                  },
                ].map((m) => (
                  <div key={m.label} className="bg-white px-3 py-2.5">
                    <p className="text-[9px] uppercase font-bold text-slate-400 tracking-wider">
                      {m.label}
                    </p>
                    <p className="text-sm font-black text-navy-900 font-mono">{m.value}</p>
                    <p className="text-[10px] text-slate-400">{m.sub}</p>
                  </div>
                ))}
              </div>

              {p.alerts.length > 0 && (
                <div className="px-4 py-2.5 border-t border-slate-100 bg-amber-50/40 flex flex-wrap items-center gap-2">
                  {p.alerts.map((a) => (
                    <span
                      key={a}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-bold bg-white border-amber-200 text-amber-800"
                    >
                      <AlertTriangle size={11} />
                      {a}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {printedPhase && (
        <div className="fixed inset-0 z-[60] bg-black/50 backdrop-blur-sm flex items-start justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-4xl bg-white rounded-xl shadow-2xl my-6">
            <PrintableExamCycleSummary
              phase={printedPhase}
              collegeProfile={collegeProfile}
              academicYear={academicYear}
              sessionName={sessionName}
              isInline={true}
              onClose={() => setPrintCycleId(null)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
