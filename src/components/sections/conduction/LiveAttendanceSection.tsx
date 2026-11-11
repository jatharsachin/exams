// src/components/sections/conduction/LiveAttendanceSection.tsx
"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  XCircle,
  Printer,
  Search,
  Save,
  Check,
  Sparkles,
} from "lucide-react";
import { GeneratedBlock } from "@/lib/seating-engine";
import { DutyAssignmentRecord } from "@/lib/sample-data";
import SubTabBar from "@/components/ui/SubTabBar";
import ExamOperationsBoard from "./ExamOperationsBoard";
import { safeLower } from "@/lib/safe";

interface LiveAttendanceSectionProps {
  blocks: GeneratedBlock[];
  selectedBlockIdx: number;
  onSelectBlockIdx: (idx: number) => void;
  onPrintBlockReport: (block: GeneratedBlock) => void;
  onSaveAttendance: () => void;
  isAttendanceSaved?: boolean;
  onMarkAllPresent?: (block: GeneratedBlock) => void;
  /** Rapid PRN entry: marks one candidate PRESENT by registration id. */
  onMarkRapidPresent?: (registrationId: string) => void;
  /** Duty roster of the live session (drives the operations board). */
  duties?: DutyAssignmentRecord[];
  examDate?: string;
  slot?: string;
  /** Hall ticket distribution progress (campus level). */
  hallTicketsCollected?: number;
  hallTicketsTotal?: number;
  /** Candidates whose exam form is not inwarded yet. */
  formsPending?: number;
}

export default function LiveAttendanceSection({
  blocks,
  selectedBlockIdx,
  onSelectBlockIdx,
  onPrintBlockReport,
  onSaveAttendance,
  isAttendanceSaved = true,
  onMarkAllPresent,
  onMarkRapidPresent,
  duties = [],
  examDate = "",
  slot = "",
  hallTicketsCollected = 0,
  hallTicketsTotal = 0,
  formsPending = 0,
}: LiveAttendanceSectionProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState<"board" | "register" | "summary">(
    "board"
  );

  // Rapid PRN entry — the exam-day workhorse: type PRN, Enter, next.
  const [rapidPrn, setRapidPrn] = useState("");
  const [rapidFeedback, setRapidFeedback] = useState<{
    kind: "ok" | "err" | "dup";
    message: string;
  } | null>(null);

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
        safeLower(c.prnNumber).includes(q) ||
        safeLower(c.studentName).includes(q)
    );
  }, [activeBlock, searchQuery]);

  /** PRN type karo → is block ka candidate PRESENT, input clear, next ready. */
  const handleRapidSubmit = () => {
    const prn = rapidPrn.trim();
    if (!prn || !activeBlock) return;
    const match = activeBlock.allocations.find((a) => a.prnNumber === prn);
    if (!match) {
      setRapidFeedback({ kind: "err", message: `PRN ${prn} is not seated in Block #${activeBlock.blockNumber}` });
      return;
    }
    if (match.attendance === "PRESENT") {
      setRapidFeedback({ kind: "dup", message: `${match.studentName} already marked present` });
      setRapidPrn("");
      return;
    }
    onMarkRapidPresent?.(match.registrationId);
    setRapidFeedback({ kind: "ok", message: `${match.studentName} marked PRESENT` });
    setRapidPrn("");
  };

  return (
    <div className="space-y-4 animate-fadeIn">
      {/* Application-wide tab pattern (shared SubTabBar) */}
      <SubTabBar
        tabs={[
          {
            key: "board",
            label: "Main (Operations Board)",
            mode: "Exam-Day Control",
          },
          {
            key: "register",
            label: "Attendance Register",
            mode: "Live Conduction",
          },
          {
            key: "summary",
            label: "Records (Block Summary)",
            count: blocks.length,
            mode: "Records Ledger",
          },
        ]}
        active={activeTab}
        onChange={setActiveTab}
      />

      {activeTab === "board" && (
        <ExamOperationsBoard
          blocks={blocks}
          duties={duties}
          examDate={examDate}
          slot={slot}
          selectedBlockIdx={selectedBlockIdx}
          onSelectBlockIdx={(idx) => {
            onSelectBlockIdx(idx);
            setActiveTab("register");
          }}
          hallTicketsCollected={hallTicketsCollected}
          hallTicketsTotal={hallTicketsTotal}
          formsPending={formsPending}
        />
      )}

      {activeTab === "summary" && (
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <table className="w-full text-xs">
            <thead className="bg-slate-50">
              <tr className="border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px] tracking-wider">
                <th className="py-3 px-3">Block</th>
                <th className="py-3 px-3">Room</th>
                <th className="py-3 px-3 text-right">Candidates</th>
                <th className="py-3 px-3 text-right">Capacity</th>
                <th className="py-3 px-3">Papers in Block</th>
              </tr>
            </thead>
            <tbody>
              {blocks.map((b) => (
                <tr
                  key={b.blockNumber}
                  onClick={() => {
                    onSelectBlockIdx(blocks.indexOf(b));
                    setActiveTab("register");
                  }}
                  className="border-b border-slate-100 hover:bg-slate-50 cursor-pointer"
                >
                  <td className="py-2.5 px-3 font-black text-navy-900">
                    Block #{b.blockNumber}
                  </td>
                  <td className="py-2.5 px-3 text-slate-600">{b.roomNumber}</td>
                  <td className="py-2.5 px-3 text-right font-mono font-black text-brand-700">
                    {b.totalAllocated}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-slate-600">
                    {b.maxCapacity}
                  </td>
                  <td className="py-2.5 px-3 text-slate-500">
                    {b.subjectSummary.map((s) => s.subjectCode).join(", ")}
                  </td>
                </tr>
              ))}
              {blocks.length === 0 && (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-slate-400">
                    No exam blocks generated yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === "register" && (
        <>
      {/* 1.5 RAPID PRN ATTENDANCE ENTRY — exam-day workhorse */}
      {activeBlock && (
        <div className="p-4 rounded-xl border border-emerald-300 bg-emerald-50/40 shadow-sm">
          <div className="flex flex-col md:flex-row md:items-center gap-3">
            <div className="flex items-center gap-2 shrink-0">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-xs font-black uppercase tracking-wider text-emerald-700">
                Rapid PRN Entry
              </span>
              <span className="text-[10px] text-slate-500">Type PRN → Enter → next</span>
            </div>
            <div className="flex items-center gap-2 flex-1">
              <input
                type="text"
                value={rapidPrn}
                inputMode="numeric"
                autoFocus
                onChange={(e) => setRapidPrn(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleRapidSubmit()}
                placeholder="Enter PRN and press Enter"
                className="flex-1 max-w-xs px-3 py-2 rounded-xl bg-white border border-emerald-300 text-xs font-mono font-bold text-navy-900 outline-none focus:border-emerald-500"
              />
              <button
                onClick={handleRapidSubmit}
                disabled={!rapidPrn.trim()}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black transition disabled:opacity-40"
              >
                Mark Present
              </button>
              <div className="flex-1 min-w-0">
                {rapidFeedback && (
                  <span
                    className={`text-xs font-bold truncate ${
                      rapidFeedback.kind === "ok"
                        ? "text-emerald-700"
                        : rapidFeedback.kind === "dup"
                          ? "text-amber-700"
                          : "text-rose-700"
                    }`}
                  >
                    {rapidFeedback.kind === "ok" ? "✓ " : rapidFeedback.kind === "dup" ? "• " : "✗ "}
                    {rapidFeedback.message}
                  </span>
                )}
              </div>
            </div>
            <div className="text-right shrink-0">
              <span className="text-[10px] font-black uppercase text-slate-500">Progress</span>
              <div className="text-sm font-black font-mono text-navy-900">
                {blockStats.present}/{blockStats.total} present
              </div>
              <div className="w-28 h-1.5 rounded-full bg-slate-200 overflow-hidden mt-1">
                <div
                  className="h-full bg-emerald-500 transition-all"
                  style={{ width: `${blockStats.total ? Math.round((blockStats.present / blockStats.total) * 100) : 0}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 1. TOP HEADER & BLOCK SELECTOR */}
      <div className="p-4 rounded-xl border border-slate-200 bg-white flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-sm">
        <div className="flex items-center gap-3 flex-wrap">
          <span className="text-xs font-black uppercase tracking-wider text-emerald-700">
            Active Block:
          </span>
          <select
            value={selectedBlockIdx}
            onChange={(e) => onSelectBlockIdx(Number(e.target.value))}
            className="px-3 py-1.5 rounded-xl bg-slate-50 border border-emerald-500/40 text-navy-900 text-xs font-black outline-none cursor-pointer focus:border-brand-600"
          >
            {blocks.map((blk, idx) => (
              <option key={blk.blockNumber} value={idx}>
                Block #{blk.blockNumber} (Room {blk.roomNumber}) — {blk.totalAllocated} Candidates
              </option>
            ))}
          </select>

          {/* Quick Search */}
          <div className="relative w-48 sm:w-60">
            <Search size={13} className="absolute left-3 top-2.5 text-slate-500" />
            <input
              type="text"
              placeholder="Find PRN / Name..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-navy-900 placeholder:text-slate-500 outline-none focus:border-brand-600"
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
                  className="px-3.5 py-1.5 rounded-xl bg-emerald-50/70 hover:bg-emerald-50/90 text-emerald-700 border border-emerald-200 font-bold text-xs flex items-center gap-1.5 transition"
                  title="Mark all candidates in this block as PRESENT"
                >
                  <Sparkles size={14} className="text-emerald-700" />
                  <span>Mark All Present</span>
                </button>
              )}


              <button
                onClick={() => onPrintBlockReport(activeBlock)}
                className="px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-emerald-700 border border-slate-200 font-bold text-xs flex items-center gap-1.5 transition"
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
                ? "bg-emerald-50 text-emerald-700 border border-emerald-700 hover:bg-emerald-50"
                : "bg-emerald-500 hover:bg-emerald-400 text-black animate-pulse"
            }`}
          >
            {isAttendanceSaved ? (
              <>
                <Check size={14} className="text-emerald-700" />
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
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">Total Seated</span>
            <span className="text-lg font-black text-navy-900 font-mono">{blockStats.total}</span>
          </div>

          <div className="p-3.5 rounded-xl bg-emerald-50/40 border border-emerald-200 flex items-center justify-between">
            <span className="text-xs font-bold text-emerald-700 flex items-center gap-1.5">
              <CheckCircle2 size={15} />
              <span>Present Candidates</span>
            </span>
            <span className="text-lg font-black text-emerald-700 font-mono">
              {blockStats.present}
            </span>
          </div>

          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-between">
            <span className="text-xs font-bold text-rose-700 flex items-center gap-1.5">
              <XCircle size={15} />
              <span>Absent Candidates</span>
            </span>
            <span className="text-lg font-black text-rose-700 font-mono">{blockStats.absent}</span>
          </div>
        </div>
      )}

      {/* 3. CANDIDATE REGISTER TABLE */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-sm">
        <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 z-10 shadow-xs">
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 font-bold uppercase text-[10px] tracking-wider">
                <th className="py-3 px-3 w-16 text-center">Bench</th>
                <th className="py-3 px-3 w-32">PRN Number</th>
                <th className="py-3 px-3">Candidate Name</th>
                <th className="py-3 px-3 w-24">Subject</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredCandidates.map((row) => (
                <tr
                  key={row.registrationId}
                  className="hover:bg-slate-50 transition text-slate-700"
                >
                  <td className="py-2.5 px-3 text-center font-bold text-slate-500 font-mono">
                    {row.benchNumber}
                  </td>
                  <td className="py-2.5 px-3 font-bold text-amber-600 font-mono">
                    {row.prnNumber}
                  </td>
                  <td className="py-2.5 px-3 font-medium uppercase truncate max-w-[220px]">
                    {row.studentName}
                  </td>
                  <td className="py-2.5 px-3 font-bold text-brand-700">{row.subjectCode}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
        </>
      )}
    </div>
  );
}
