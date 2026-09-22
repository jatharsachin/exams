// src/components/sections/conduction/LiveAttendanceSection.tsx
"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Printer,
  Search,
  Save,
  Check,
  Package,
  Layers,
  Sparkles,
} from "lucide-react";
import { GeneratedBlock } from "@/lib/seating-engine";

interface LiveAttendanceSectionProps {
  blocks: GeneratedBlock[];
  selectedBlockIdx: number;
  onSelectBlockIdx: (idx: number) => void;
  onToggleAttendance: (regId: string) => void;
  onUpdateAnswerBookNumber: (regId: string, bookNo: string) => void;
  onPrintBlockReport: (block: GeneratedBlock) => void;
  onSaveAttendance: () => void;
  isAttendanceSaved?: boolean;
  onMarkAllPresent?: (block: GeneratedBlock) => void;
}

export default function LiveAttendanceSection({
  blocks,
  selectedBlockIdx,
  onSelectBlockIdx,
  onToggleAttendance,
  onUpdateAnswerBookNumber,
  onPrintBlockReport,
  onSaveAttendance,
  isAttendanceSaved = true,
  onMarkAllPresent,
}: LiveAttendanceSectionProps) {
  const [searchQuery, setSearchQuery] = useState("");

  const activeBlock = blocks[selectedBlockIdx] || null;

  // Calculate live block attendance stats
  const blockStats = React.useMemo(() => {
    if (!activeBlock) return { present: 0, absent: 0, total: 0 };
    let p = 0;
    let a = 0;
    activeBlock.allocations.forEach((alloc) => {
      if (alloc.attendance === "PRESENT") p++;
      else a++;
    });
    return { present: p, absent: a, total: activeBlock.allocations.length };
  }, [activeBlock]);

  const filteredCandidates = React.useMemo(() => {
    if (!activeBlock) return [];
    if (!searchQuery.trim()) return activeBlock.allocations;
    const q = searchQuery.toLowerCase();
    return activeBlock.allocations.filter(
      (c) =>
        c.seatNumber.toLowerCase().includes(q) ||
        c.prnNumber.toLowerCase().includes(q) ||
        c.studentName.toLowerCase().includes(q)
    );
  }, [activeBlock, searchQuery]);

  return (
    <div className="space-y-4 animate-fadeIn">
      {/* 1. TOP HEADER & BLOCK SELECTOR */}
      <div className="p-4 rounded-2xl border border-slate-800 bg-[#0d121c] flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-xl">
        <div className="flex items-center gap-3 flex-wrap">
          <span className="text-xs font-black uppercase tracking-wider text-emerald-400">
            Active Block:
          </span>
          <select
            value={selectedBlockIdx}
            onChange={(e) => onSelectBlockIdx(Number(e.target.value))}
            className="px-3 py-1.5 rounded-xl bg-[#111827] border border-emerald-500/40 text-white text-xs font-black outline-none cursor-pointer focus:border-emerald-400"
          >
            {blocks.map((blk, idx) => (
              <option key={blk.blockNumber} value={idx}>
                Block #{blk.blockNumber} (Room {blk.roomNumber}) — {blk.totalAllocated} Candidates
              </option>
            ))}
          </select>

          {/* Quick Search */}
          <div className="relative w-48 sm:w-60">
            <Search size={13} className="absolute left-3 top-2.5 text-gray-400" />
            <input
              type="text"
              placeholder="Find Seat / PRN / Name..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-[#111827] border border-slate-700 text-xs text-white placeholder:text-gray-500 outline-none focus:border-emerald-400"
            />
          </div>
        </div>

        {/* Actions & Prominent Save Button */}
        <div className="flex items-center gap-2 flex-wrap">
          {activeBlock && (
            <>
              {onMarkAllPresent && (
                <button
                  onClick={() => onMarkAllPresent(activeBlock)}
                  className="px-3.5 py-1.5 rounded-xl bg-emerald-950/70 hover:bg-emerald-900/90 text-emerald-300 border border-emerald-700/60 font-bold text-xs flex items-center gap-1.5 transition"
                  title="Mark all candidates in this block as PRESENT"
                >
                  <Sparkles size={14} className="text-emerald-400" />
                  <span>Mark All Present</span>
                </button>
              )}

              <button
                onClick={() => onPrintBlockReport(activeBlock)}
                className="px-3.5 py-1.5 rounded-xl bg-[#1e293b] hover:bg-slate-700 text-emerald-300 border border-slate-700 font-bold text-xs flex items-center gap-1.5 transition"
              >
                <Printer size={14} />
                <span>Jr. Supervisor Report</span>
              </button>
            </>
          )}

          <button
            onClick={onSaveAttendance}
            className={`px-4 py-1.5 rounded-xl font-black text-xs flex items-center gap-1.5 shadow-lg transition ${
              isAttendanceSaved
                ? "bg-emerald-950 text-emerald-300 border border-emerald-700 hover:bg-emerald-900"
                : "bg-emerald-500 hover:bg-emerald-400 text-black animate-pulse"
            }`}
          >
            {isAttendanceSaved ? (
              <>
                <Check size={14} className="text-emerald-400" />
                <span>Attendance Saved</span>
              </>
            ) : (
              <>
                <Save size={14} />
                <span>Save Attendance</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* 2. STATS SUMMARY PILLS */}
      {activeBlock && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-3.5 rounded-xl bg-[#111827] border border-slate-800 flex items-center justify-between">
            <span className="text-xs font-bold text-gray-400">Total Seated</span>
            <span className="text-lg font-black text-white font-mono">{blockStats.total}</span>
          </div>

          <div className="p-3.5 rounded-xl bg-emerald-950/40 border border-emerald-500/30 flex items-center justify-between">
            <span className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
              <CheckCircle2 size={15} />
              <span>Present Candidates</span>
            </span>
            <span className="text-lg font-black text-emerald-400 font-mono">
              {blockStats.present}
            </span>
          </div>

          <div className="p-3.5 rounded-xl bg-rose-950/40 border border-rose-500/30 flex items-center justify-between">
            <span className="text-xs font-bold text-rose-300 flex items-center gap-1.5">
              <XCircle size={15} />
              <span>Absent Candidates</span>
            </span>
            <span className="text-lg font-black text-rose-400 font-mono">{blockStats.absent}</span>
          </div>
        </div>
      )}

      {/* 3. CANDIDATE ATTENDANCE & BARCODE TRACKER TABLE */}
      <div className="rounded-2xl border border-slate-800 bg-[#0d121c] overflow-hidden shadow-2xl">
        <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 z-10 shadow-xs">
              <tr className="border-b border-slate-800 bg-[#111827] text-gray-400 font-bold uppercase text-[10px] tracking-wider">
                <th className="py-3 px-3 w-16 text-center">Bench</th>
                <th className="py-3 px-3 w-28">Seat No</th>
                <th className="py-3 px-3 w-32">PRN Number</th>
                <th className="py-3 px-3">Candidate Name</th>
                <th className="py-3 px-3 w-24">Subject</th>
                <th className="py-3 px-3 w-32 text-center">Attendance Status</th>
                <th className="py-3 px-3 w-48">32P Answer Book Barcode #</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {filteredCandidates.map((row) => (
                <tr
                  key={row.registrationId}
                  className="hover:bg-[#161f30] transition text-slate-200"
                >
                  <td className="py-2.5 px-3 text-center font-bold text-gray-400 font-mono">
                    {row.benchNumber}
                  </td>
                  <td className="py-2.5 px-3 font-bold text-amber-400 font-mono">
                    {row.seatNumber}
                  </td>
                  <td className="py-2.5 px-3 text-gray-400 font-mono">{row.prnNumber}</td>
                  <td className="py-2.5 px-3 font-medium uppercase truncate max-w-[220px]">
                    {row.studentName}
                  </td>
                  <td className="py-2.5 px-3 font-bold text-purple-400">{row.subjectCode}</td>
                  <td className="py-2.5 px-3 text-center">
                    <button
                      onClick={() => onToggleAttendance(row.registrationId)}
                      className={`px-3 py-1 rounded-lg font-black text-[11px] transition shadow-xs ${
                        row.attendance === "PRESENT"
                          ? "bg-emerald-600 hover:bg-emerald-500 text-white"
                          : "bg-rose-600 hover:bg-rose-500 text-white"
                      }`}
                    >
                      {row.attendance === "PRESENT" ? "✓ PRESENT" : "✗ ABSENT"}
                    </button>
                  </td>
                  <td className="py-2.5 px-3">
                    <input
                      type="text"
                      value={row.mainAnswerBookNum || ""}
                      placeholder="Scan Barcode / Enter 32P #"
                      onChange={(e) => onUpdateAnswerBookNumber(row.registrationId, e.target.value)}
                      className="w-full px-2.5 py-1 rounded-lg bg-[#111827] border border-slate-700 text-white text-xs font-mono outline-none focus:border-emerald-400"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
