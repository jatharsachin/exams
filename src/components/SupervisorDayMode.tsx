// src/components/SupervisorDayMode.tsx
"use client";

/**
 * Supervisor exam-day mode: one block, full screen, large touch targets.
 * PRESENT / ABSENT / UFM per candidate, PRN search and live counters.
 * It writes through the same student records as the attendance register.
 */

import React, { useMemo, useState } from "react";
import {
  X,
  Search,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  MinusCircle,
} from "lucide-react";
import {
  AttendanceStatus,
  GeneratedBlock,
} from "@/lib/seating-engine";

interface Props {
  block: GeneratedBlock | null;
  onClose: () => void;
  onSetAttendance: (registrationId: string, status: AttendanceStatus) => void;
}

const STATUS_META: Record<
  AttendanceStatus,
  { label: string; icon: React.ReactNode; active: string; idle: string }
> = {
  PRESENT: {
    label: "PRESENT",
    icon: <CheckCircle2 size={15} />,
    active: "bg-emerald-600 text-white border-emerald-700",
    idle: "bg-white text-emerald-700 border-emerald-300 hover:bg-emerald-50",
  },
  ABSENT: {
    label: "ABSENT",
    icon: <XCircle size={15} />,
    active: "bg-rose-600 text-white border-rose-700",
    idle: "bg-white text-rose-700 border-rose-300 hover:bg-rose-50",
  },
  UNFAIR_MEANS: {
    label: "UFM",
    icon: <AlertTriangle size={15} />,
    active: "bg-amber-500 text-amber-950 border-amber-600",
    idle: "bg-white text-amber-700 border-amber-300 hover:bg-amber-50",
  },
  NOT_MARKED: {
    label: "NOT MARKED",
    icon: <MinusCircle size={15} />,
    active: "bg-slate-600 text-white border-slate-700",
    idle: "bg-white text-slate-500 border-slate-300 hover:bg-slate-50",
  },
};

export default function SupervisorDayMode({
  block,
  onClose,
  onSetAttendance,
}: Props) {
  const [query, setQuery] = useState("");

  const counters = useMemo(() => {
    const base = { PRESENT: 0, ABSENT: 0, UNFAIR_MEANS: 0, NOT_MARKED: 0 };
    for (const a of block?.allocations ?? []) {
      const status: AttendanceStatus = a.attendance ?? "NOT_MARKED";
      base[status] += 1;
    }
    return base;
  }, [block]);

  const rows = useMemo(() => {
    const list = block?.allocations ?? [];
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (a) =>
        a.prnNumber.toLowerCase().includes(q) ||
        a.studentName.toLowerCase().includes(q)
    );
  }, [block, query]);

  if (!block) return null;

  return (
    <div className="fixed inset-0 z-[80] bg-slate-100 overflow-y-auto print:hidden">
      <div className="sticky top-0 z-10 bg-white border-b border-slate-200 px-3 sm:px-5 py-2.5 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm font-black text-navy-900 truncate">
            Exam-Day Mode · Block #{block.blockNumber} · Room {block.roomNumber}
          </h2>
          <p className="text-[10px] font-semibold text-slate-500">
            {block.totalAllocated} candidates · {block.subjectSummary.map((s) => s.subjectCode).join(", ")}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100"
          aria-label="Exit exam-day mode"
        >
          <X size={18} />
        </button>
      </div>

      <div className="p-3 sm:p-5 space-y-3 max-w-6xl mx-auto">
        {/* Live counters */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {(
            [
              ["PRESENT", counters.PRESENT, "border-emerald-200 bg-emerald-50 text-emerald-800"],
              ["ABSENT", counters.ABSENT, "border-rose-200 bg-rose-50 text-rose-800"],
              ["UFM", counters.UNFAIR_MEANS, "border-amber-200 bg-amber-50 text-amber-800"],
              ["NOT MARKED", counters.NOT_MARKED, "border-slate-200 bg-white text-slate-600"],
            ] as const
          ).map(([label, value, classes]) => (
            <div key={label} className={`rounded-xl border px-3 py-2 ${classes}`}>
              <div className="text-[9px] font-black uppercase tracking-wider opacity-70">
                {label}
              </div>
              <div className="text-xl font-black font-mono leading-tight">{value}</div>
            </div>
          ))}
        </div>

        {/* PRN search */}
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white border border-slate-200">
          <Search size={15} className="text-slate-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search PRN or candidate name…"
            className="flex-1 bg-transparent outline-none text-sm text-navy-900 placeholder-slate-400"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="text-[10px] font-bold text-slate-400 hover:text-slate-600"
            >
              CLEAR
            </button>
          )}
        </div>

        {/* Candidate cards with big touch buttons */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {rows.map((row) => {
            const status: AttendanceStatus = row.attendance ?? "NOT_MARKED";
            return (
              <div
                key={row.registrationId}
                className={`rounded-xl border bg-white p-3 space-y-2 ${
                  status === "PRESENT"
                    ? "border-emerald-300"
                    : status === "ABSENT"
                      ? "border-rose-300"
                      : status === "UNFAIR_MEANS"
                        ? "border-amber-300"
                        : "border-slate-200"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-mono font-black text-sm text-navy-900">
                      {row.prnNumber}
                    </div>
                    <div className="text-[11px] font-semibold text-slate-600 uppercase truncate">
                      {row.studentName}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {row.subjectCode} · Bench {row.benchNumber}/{row.positionOnBench === 1 ? "L" : "R"}
                    </div>
                  </div>
                  <span
                    className={`shrink-0 px-2 py-0.5 rounded-md text-[9px] font-black uppercase border ${
                      status === "NOT_MARKED"
                        ? "bg-slate-50 text-slate-500 border-slate-200"
                        : "bg-slate-50 text-navy-900 border-slate-200"
                    }`}
                  >
                    {STATUS_META[status].label}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(["PRESENT", "ABSENT", "UNFAIR_MEANS"] as const).map((s) => {
                    const meta = STATUS_META[s];
                    const isActive = status === s;
                    return (
                      <button
                        key={s}
                        type="button"
                        onClick={() => onSetAttendance(row.registrationId, s)}
                        className={`flex items-center justify-center gap-1.5 py-2.5 rounded-lg border text-[11px] font-black transition ${
                          isActive ? meta.active : meta.idle
                        }`}
                      >
                        {meta.icon}
                        {meta.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
          {rows.length === 0 && (
            <div className="col-span-full p-8 text-center text-xs font-bold text-slate-400">
              No candidate matches “{query}”.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
