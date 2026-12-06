// src/components/sections/conduction/LiveAttendanceSection.tsx
"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  Printer,
  Search,
  Save,
  Check,
  Sparkles,
  Maximize2,
} from "lucide-react";
import { AttendanceStatus, GeneratedBlock } from "@/lib/seating-engine";
import { DutyAssignmentRecord } from "@/lib/sample-data";
import ExamOperationsBoard from "./ExamOperationsBoard";
import SupervisorDayMode from "@/components/SupervisorDayMode";
import { safeLower } from "@/lib/safe";
import {
  ScreenHeader,
  ScreenTabs,
  Toolbar,
  Field,
  KpiStrip,
  btn,
} from "@/components/ui/ScreenKit";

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
  /** Exam-day mode: sets one candidate's attendance status. */
  onSetAttendance?: (registrationId: string, status: AttendanceStatus) => void;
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
  onSetAttendance,
  duties = [],
  examDate = "",
  slot = "",
  hallTicketsCollected = 0,
  hallTicketsTotal = 0,
  formsPending = 0,
}: LiveAttendanceSectionProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [dayMode, setDayMode] = useState(false);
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

  // Calculate live block attendance stats (all four states, no silent default)
  const blockStats = React.useMemo(() => {
    if (!activeBlock)
      return { present: 0, absent: 0, notMarked: 0, unfair: 0, total: 0 };
    let present = 0;
    let absent = 0;
    let notMarked = 0;
    let unfair = 0;
    activeBlock.allocations.forEach((alloc) => {
      switch (alloc.attendance) {
        case "PRESENT":
          present++;
          break;
        case "ABSENT":
          absent++;
          break;
        case "UNFAIR_MEANS":
          unfair++;
          break;
        default:
          notMarked++;
      }
    });
    return {
      present,
      absent,
      notMarked,
      unfair,
      total: activeBlock.allocations.length,
    };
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
    <div className="space-y-2.5 animate-fadeIn">
      {/* 1. SCREEN HEADER */}
      <ScreenHeader
        icon={<CheckCircle2 className="h-5 w-5" />}
        title="Live Block Attendance"
        badge="Exam Day"
        badgeTone="emerald"
        subtitle="Mark the candidates present, then save the block register. The saved register feeds the Jr. Supervisor report and the day-wise attendance register."
      />

      {/* Application-wide tab pattern (shared ScreenTabs) */}
      <ScreenTabs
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
        onChange={(k) => setActiveTab(k as typeof activeTab)}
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
      {/* 2. CONTROL BAR — block selector + search on the left, actions on the right */}
      <Toolbar
        className="print:hidden"
        filters={
          <>
            <Field label="Active Block">
              <select
                value={selectedBlockIdx}
                onChange={(e) => onSelectBlockIdx(Number(e.target.value))}
                className="bg-transparent outline-none text-xs font-black text-navy-900 cursor-pointer"
              >
                {blocks.map((blk, idx) => (
                  <option key={blk.blockNumber} value={idx}>
                    Block #{blk.blockNumber} (Room {blk.roomNumber}) — {blk.totalAllocated}
                  </option>
                ))}
              </select>
            </Field>
            <Field icon={<Search size={13} />}>
              <input
                type="text"
                placeholder="Find PRN / Name..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-44 bg-transparent outline-none text-xs text-navy-900 placeholder-slate-400"
              />
            </Field>
          </>
        }
        actions={
          <>
            {activeBlock && onMarkAllPresent && (
              <button
                type="button"
                onClick={() => onMarkAllPresent(activeBlock)}
                className={btn.accent}
                title="Mark all candidates in this block as PRESENT"
              >
                <Sparkles size={14} />
                <span>Mark All Present</span>
              </button>
            )}
            {activeBlock && (
              <button
                type="button"
                onClick={() => setDayMode(true)}
                className={btn.accent}
                title="Full-screen exam-day mode with large touch buttons"
              >
                <Maximize2 size={14} />
                <span>Exam-Day Mode</span>
              </button>
            )}
            {activeBlock && (
              <button
                type="button"
                onClick={() => onPrintBlockReport(activeBlock)}
                className={btn.secondary}
              >
                <Printer size={14} />
                <span>Jr. Supervisor Report</span>
              </button>
            )}
            <button
              type="button"
              onClick={onSaveAttendance}
              className={`${btn.primary} ${isAttendanceSaved ? "opacity-70" : "animate-pulse"}`}
            >
              {isAttendanceSaved ? <Check size={14} /> : <Save size={14} />}
              <span>{isAttendanceSaved ? "Attendance Saved" : "Save Attendance"}</span>
            </button>
          </>
        }
      />

      {/* 3. STATS SUMMARY PILLS */}
      {activeBlock && (
        <KpiStrip
          className="print:hidden"
          items={[
            { label: "Total Seated", value: blockStats.total, tone: "slate" },
            { label: "Present Candidates", value: blockStats.present, tone: "emerald" },
            { label: "Absent Candidates", value: blockStats.absent, tone: "rose" },
            { label: "Not Marked", value: blockStats.notMarked, tone: "slate" },
            { label: "Unfair Means", value: blockStats.unfair, tone: "amber" },
          ]}
        />
      )}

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

      {dayMode && (
        <SupervisorDayMode
          block={activeBlock}
          onClose={() => setDayMode(false)}
          onSetAttendance={onSetAttendance ?? (() => undefined)}
        />
      )}
    </div>
  );
}
