// src/components/PrintableExamCycleSummary.tsx
"use client";

import React from "react";
import { Printer, X } from "lucide-react";
import ReportLetterhead from "./ReportLetterhead";
import { CollegeProfile } from "@/lib/sample-data";
import { PhaseAnalytics } from "@/lib/exam-cycle-analytics";

interface Props {
  phase: PhaseAnalytics;
  collegeProfile: CollegeProfile;
  academicYear: string;
  sessionName: string;
  onClose?: () => void;
  isInline?: boolean;
}

/** A4 phase summary sheet for the Principal / NAAC record. */
export default function PrintableExamCycleSummary({
  phase,
  collegeProfile,
  academicYear,
  sessionName,
  onClose,
  isInline = false,
}: Props) {
  const rows: Array<[string, string]> = [
    ["Phase", phase.cycle.name],
    ["Period", `${phase.cycle.startDate} to ${phase.cycle.endDate} (${phase.days} days)`],
    ["Exam dates", phase.examDates.join(", ") || "—"],
    ["Papers scheduled", `${phase.papers} (${phase.distinctPapers} distinct)`],
    ["Candidate-paper rows", `${phase.candidateRows}`],
    ["Candidates", `${phase.candidates}`],
    ["Blocks required", `${phase.blocksRequired} (max 30 per block)`],
    ["Seats required", `${phase.seatsRequired}`],
    ["Attendance marked", `${phase.attendancePct}% (${phase.presentCount} present, ${phase.absentCount} absent, ${phase.notMarkedCount} not marked)`],
    ["Hall tickets collected", `${phase.hallTicketsCollected} (${phase.hallTicketsPct}%)`],
    ["Exam forms pending", `${phase.formsPending}`],
    ["Duty assignments", `${phase.dutiesAssigned} (blocks covered ${phase.blocksCovered}/${phase.blocksRequired})`],
    ["Stationery issued", `${phase.stationeryIssued} item(s)`],
    ["Principal's orders issued", `${phase.ordersIssued}`],
    ["Status", phase.status],
  ];

  return (
    <div className="print-sheet mx-auto">
      {!isInline && (
        <div className="print:hidden mb-3 flex items-center justify-between gap-3 p-3 rounded-xl bg-white border border-slate-200 shadow-sm">
          <div>
            <h3 className="text-sm font-bold text-navy-900">
              Exam Phase Summary — {phase.cycle.name}
            </h3>
            <p className="text-[11px] text-slate-500">
              Phase MIS sheet for the Principal&apos;s record
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => window.print()}
              className="px-3.5 py-1.5 rounded-xl bg-brand-700 hover:bg-brand-800 text-white text-xs font-black flex items-center gap-1.5"
            >
              <Printer size={14} /> Print
            </button>
            {onClose && (
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600"
              >
                <X size={15} />
              </button>
            )}
          </div>
        </div>
      )}

      <article className="bg-white text-black p-8 border border-slate-300 print:border-none print:p-0">
        <ReportLetterhead collegeProfile={collegeProfile} />

        <h2 className="text-center text-sm font-black tracking-widest uppercase border-2 border-black py-2 mb-1">
          Examination Phase Summary
        </h2>
        <p className="text-center text-[11px] mb-4">
          {sessionName} · Academic Year {academicYear}
        </p>

        <table className="w-full border-collapse border border-black text-[11px] mb-4">
          <tbody>
            {rows.map(([label, value], i) => (
              <tr key={label}>
                <td
                  className={`border border-black p-1.5 font-bold w-1/2 ${
                    i % 2 === 0 ? "bg-slate-100" : ""
                  }`}
                >
                  {label}
                </td>
                <td className="border border-black p-1.5 font-mono">{value}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {phase.alerts.length > 0 && (
          <div className="border border-black p-2 mb-4 text-[11px]">
            <p className="font-black uppercase mb-1">Points requiring attention</p>
            <ul className="list-disc ml-5">
              {phase.alerts.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          </div>
        )}

        <p className="text-[10px] leading-relaxed mb-6">
          Certified that the above figures are compiled from the live
          examination records of the college — timetable, seating, attendance,
          duty roster, strong-room register and the principal&apos;s orders issued
          for this phase.
        </p>

        <div className="flex items-end justify-between gap-6 text-xs font-bold">
          <div className="text-center">
            <div className="h-12"></div>
            <div className="border-t border-black pt-1">Exam Clerk</div>
          </div>
          <div className="text-center">
            <div className="h-12"></div>
            <div className="border-t border-black pt-1">Chief Conductor / CEO</div>
          </div>
          <div className="text-center">
            <div className="h-12"></div>
            <div className="border-t border-black pt-1">Principal</div>
          </div>
        </div>
      </article>
    </div>
  );
}
