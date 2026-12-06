// src/components/sections/conduction/ExamOperationsBoard.tsx
"use client";

/**
 * Exam-Day Operations Board.
 *
 * The single screen the exam clerk lives on during an exam: every block of
 * the live session at a glance — how many are seated, how many have been
 * marked present, who is on duty, and what is still outstanding (hall
 * tickets not collected, exam forms pending, candidates not marked).
 *
 * Clicking a block opens that block's attendance register.
 */

import React, { useMemo } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  DoorOpen,
  MapPin,
  Users,
} from "lucide-react";
import { GeneratedBlock } from "@/lib/seating-engine";
import { DutyAssignmentRecord } from "@/lib/sample-data";
import { safeStr } from "@/lib/safe";

interface Props {
  blocks: GeneratedBlock[];
  duties: DutyAssignmentRecord[];
  examDate: string;
  slot: string;
  selectedBlockIdx: number;
  onSelectBlockIdx: (idx: number) => void;
  hallTicketsCollected: number;
  hallTicketsTotal: number;
  formsPending: number;
}

export default function ExamOperationsBoard({
  blocks,
  duties,
  examDate,
  slot,
  selectedBlockIdx,
  onSelectBlockIdx,
  hallTicketsCollected,
  hallTicketsTotal,
  formsPending,
}: Props) {
  const rows = useMemo(
    () =>
      blocks.map((b, idx) => {
        const present = b.allocations.filter((a) => a.attendance === "PRESENT").length;
        const absent = b.allocations.filter((a) => a.attendance === "ABSENT").length;
        const unmarked = b.allocations.filter(
          (a) => a.attendance !== "PRESENT" && a.attendance !== "ABSENT" && a.attendance !== "UNFAIR_MEANS"
        ).length;
        const blockDuties = duties.filter(
          (d) =>
            d.assignedBlockNumber === b.blockNumber &&
            d.examDate === examDate &&
            d.slot === slot
        );
        return {
          idx,
          block: b,
          present,
          absent,
          unmarked,
          supervisors: blockDuties.map((d) => ({
            name: safeStr(d.staffName),
            role: safeStr(d.role),
            status: safeStr(d.attendanceStatus),
          })),
        };
      }),
    [blocks, duties, examDate, slot]
  );

  const totals = useMemo(
    () =>
      rows.reduce(
        (acc, r) => ({
          seated: acc.seated + r.block.allocations.length,
          present: acc.present + r.present,
          absent: acc.absent + r.absent,
          unmarked: acc.unmarked + r.unmarked,
        }),
        { seated: 0, present: 0, absent: 0, unmarked: 0 }
      ),
    [rows]
  );

  const presentPct = totals.seated
    ? Math.round((totals.present / totals.seated) * 100)
    : 0;
  const htPct = hallTicketsTotal
    ? Math.round((hallTicketsCollected / hallTicketsTotal) * 100)
    : 0;

  const kpis = [
    {
      label: "Blocks Live",
      value: `${blocks.length}`,
      hint: `${totals.seated} candidates seated`,
      icon: DoorOpen,
      tone: "text-brand-700 bg-brand-50 border-brand-200",
    },
    {
      label: "Present Marked",
      value: `${totals.present}`,
      hint: `${presentPct}% of seated`,
      icon: CheckCircle2,
      tone: "text-emerald-700 bg-emerald-50 border-emerald-200",
    },
    {
      label: "Not Marked Yet",
      value: `${totals.unmarked}`,
      hint: totals.unmarked > 0 ? "registers incomplete" : "all blocks marked",
      icon: Clock,
      tone:
        totals.unmarked > 0
          ? "text-amber-700 bg-amber-50 border-amber-200"
          : "text-slate-500 bg-slate-50 border-slate-200",
    },
    {
      label: "Hall Tickets Collected",
      value: `${hallTicketsCollected}/${hallTicketsTotal}`,
      hint: `${htPct}% issued`,
      icon: Users,
      tone:
        htPct >= 90
          ? "text-emerald-700 bg-emerald-50 border-emerald-200"
          : "text-amber-700 bg-amber-50 border-amber-200",
    },
    {
      label: "Exam Forms Pending",
      value: `${formsPending}`,
      hint: formsPending > 0 ? "not inwarded yet" : "all forms in",
      icon: AlertTriangle,
      tone:
        formsPending > 0
          ? "text-rose-700 bg-rose-50 border-rose-200"
          : "text-slate-500 bg-slate-50 border-slate-200",
    },
  ];

  return (
    <div className="space-y-4 animate-fadeIn">
      {/* KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {kpis.map((k) => (
          <div
            key={k.label}
            className={`p-3.5 rounded-xl border shadow-xs ${k.tone}`}
          >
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

      {/* Block grid */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-3">
          <h3 className="text-sm font-bold text-navy-900 flex items-center gap-2">
            <MapPin size={15} className="text-brand-700" />
            Live Block Status — {examDate} · {slot}
          </h3>
          <span className="text-[11px] text-slate-500">
            Click a block to open its attendance register
          </span>
        </div>

        {rows.length === 0 ? (
          <div className="p-10 text-center text-slate-400 text-xs">
            No blocks generated for this session yet. Run the Seating
            Arrangement for {examDate} ({slot}) first.
          </div>
        ) : (
          <div className="p-3 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
            {rows.map((r) => {
              const isActive = r.idx === selectedBlockIdx;
              const complete = r.unmarked === 0;
              return (
                <button
                  key={r.block.blockNumber}
                  onClick={() => onSelectBlockIdx(r.idx)}
                  className={`text-left p-3.5 rounded-xl border transition ${
                    isActive
                      ? "border-brand-500 bg-brand-50 ring-2 ring-brand-200"
                      : "border-slate-200 bg-white hover:border-brand-400 hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div>
                      <span className="text-sm font-black text-navy-900">
                        Block #{r.block.blockNumber}
                      </span>
                      <span className="block text-[11px] text-slate-500">
                        Room {r.block.roomNumber} · {r.block.totalAllocated} candidates
                      </span>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded border text-[10px] font-black ${
                        complete
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : r.present > 0
                            ? "bg-amber-50 text-amber-700 border-amber-200"
                            : "bg-slate-50 text-slate-500 border-slate-200"
                      }`}
                    >
                      {complete ? "COMPLETE" : r.present > 0 ? "IN PROGRESS" : "NOT STARTED"}
                    </span>
                  </div>

                  <div className="h-1.5 rounded-full bg-slate-200 overflow-hidden mb-2">
                    <div
                      className="h-full bg-emerald-500 transition-all"
                      style={{
                        width: `${
                          r.block.allocations.length
                            ? Math.round((r.present / r.block.allocations.length) * 100)
                            : 0
                        }%`,
                      }}
                    />
                  </div>

                  <div className="flex items-center gap-3 text-[11px] font-bold">
                    <span className="text-emerald-700">P {r.present}</span>
                    <span className="text-rose-700">A {r.absent}</span>
                    <span className="text-amber-700">— {r.unmarked}</span>
                    <span className="text-slate-500">
                      Papers:{" "}
                      {r.block.subjectSummary.map((s) => s.subjectCode).join(", ")}
                    </span>
                  </div>

                  <div className="mt-2 pt-2 border-t border-slate-100 text-[11px] text-slate-600">
                    {r.supervisors.length === 0 ? (
                      <span className="text-rose-600 font-bold">
                        No supervisor on duty
                      </span>
                    ) : (
                      r.supervisors.map((d, i) => (
                        <span key={`${d.name}-${i}`} className="block truncate">
                          <span className="font-bold text-navy-900">{d.name}</span>
                          <span className="text-slate-400"> — {d.role}</span>
                          {d.status && d.status !== "REPORTED" && (
                            <span className="ml-1 text-amber-700 font-bold">
                              ({d.status})
                            </span>
                          )}
                        </span>
                      ))
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
