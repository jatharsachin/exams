// src/components/sections/planning/SeatingPlanningSection.tsx
"use client";

import React, { useState, useMemo } from "react";
import {
  Plus,
  Edit2,
  Trash2,
  Printer,
  Search,
  Save,
  Check,
  FileText,
  AlertTriangle,
  Armchair,
} from "lucide-react";
import { GeneratedBlock, StudentCandidate, SeatingWarning } from "@/lib/seating-engine";
import { SortIndicator } from "@/lib/table-sort";
import { safeLower } from "@/lib/safe";
import {
  ScreenHeader,
  Toolbar,
  Field,
  KpiStrip,
  btn,
} from "@/components/ui/ScreenKit";

interface SeatingPlanningSectionProps {
  blocks: GeneratedBlock[];
  /**
   * Candidates that could NOT be seated because total room capacity ran out.
   * The seating engine returns these; without this banner they would silently
   * vanish from every block, Form 1 and notice board.
   */
  unallocated?: StudentCandidate[];
  /** Benches that ended up with the same paper on both seats. */
  warnings?: SeatingWarning[];
  /** Leave the right seat empty instead of pairing the same paper. */
  seatLeftoverAlone?: boolean;
  onToggleSeatLeftoverAlone?: (value: boolean) => void;
  /** Human-readable scope of this allocation, e.g. "23-10-2026 · MORNING · 3 papers" */
  scopeLabel?: string;
  scopedCandidateCount?: number;
  totalCandidateCount?: number;
  selectedBlockIdx: number;
  onSelectBlockIdx: (idx: number) => void;
  onOpenAddCandidate: () => void;
  onOpenEditCandidate: (student: StudentCandidate) => void;
  onRequestDeleteCandidate: (student: StudentCandidate) => void;
  onPrintBlock: (block: GeneratedBlock) => void;
  onOpenCentralNotice: () => void;
  onSaveSeatingLayout: () => void;
  isLayoutSaved?: boolean;
}

export default function SeatingPlanningSection({
  blocks,
  unallocated = [],
  warnings = [],
  seatLeftoverAlone = false,
  onToggleSeatLeftoverAlone,
  scopeLabel,
  scopedCandidateCount,
  totalCandidateCount,
  selectedBlockIdx,
  onSelectBlockIdx,
  onOpenAddCandidate,
  onOpenEditCandidate,
  onRequestDeleteCandidate,
  onPrintBlock,
  onOpenCentralNotice,
  onSaveSeatingLayout,
  isLayoutSaved = true,
}: SeatingPlanningSectionProps) {
  const [tableSearch, setTableSearch] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("ALL");
  const [selectedRegId, setSelectedRegId] = useState<string | null>(null);

  // Sorting
  const [sortKey, setSortKey] = useState<string>("benchNumber");
  const [sortDir, setSortDir] = useState<"asc" | "desc" | null>("asc");

  const activeBlock = blocks[selectedBlockIdx] || null;

  const toggleSort = (key: string) => {
    if (sortKey !== key) {
      setSortKey(key);
      setSortDir("asc");
    } else if (sortDir === "asc") {
      setSortDir("desc");
    } else {
      setSortKey("");
      setSortDir(null);
    }
  };

  // Filter allocations in active block
  const filteredAllocations = useMemo(() => {
    if (!activeBlock) return [];
    return activeBlock.allocations.filter((a) => {
      const q = tableSearch.toLowerCase();
      const matchesSearch =
        !tableSearch.trim() ||
        safeLower(a.seatNumber).includes(q) ||
        safeLower(a.prnNumber).includes(q) ||
        safeLower(a.studentName).includes(q) ||
        safeLower(a.subjectCode).includes(q);

      const matchesSubject = subjectFilter === "ALL" || a.subjectCode === subjectFilter;

      return matchesSearch && matchesSubject;
    });
  }, [activeBlock, tableSearch, subjectFilter]);

  // Sorted allocations
  const sortedAllocations = useMemo(() => {
    if (!sortKey || !sortDir) return filteredAllocations;
    return [...filteredAllocations].sort((a, b) => {
      const valA = (a as unknown as Record<string, unknown>)[sortKey];
      const valB = (b as unknown as Record<string, unknown>)[sortKey];
      if (valA === valB) return 0;
      if (valA === undefined || valA === null) return 1;
      if (valB === undefined || valB === null) return -1;
      let cmp = 0;
      if (typeof valA === "number" && typeof valB === "number") {
        cmp = valA - valB;
      } else {
        cmp = String(valA).localeCompare(String(valB), undefined, { numeric: true });
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
  }, [filteredAllocations, sortKey, sortDir]);

  const selectedSeat = useMemo(() => {
    if (!activeBlock) return null;
    return activeBlock.allocations.find((a) => a.registrationId === selectedRegId) || null;
  }, [activeBlock, selectedRegId]);

  return (
    <div className="space-y-2.5 animate-fadeIn">
      <ScreenHeader
        icon={<Armchair className="h-5 w-5" />}
        title="Seating Arrangement"
        badge="PRN Based"
        subtitle="Allocate candidates to exam blocks and rooms, then print Form 1, the notice board chart and CAP slips."
      />

      {/* Session scope: seating follows the selected exam date + slot */}
      {scopeLabel && (
        <div className="px-4 py-2.5 rounded-xl border border-brand-300 bg-brand-50/30 text-xs flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="font-black uppercase tracking-wider text-brand-700">
            Session Scope
          </span>
          <span className="font-mono text-brand-700">{scopeLabel}</span>
          {scopedCandidateCount !== undefined && totalCandidateCount !== undefined && (
            <span className="text-brand-700">
              Seating{""}
              <strong className="text-navy-900">
                {scopedCandidateCount.toLocaleString()}
              </strong>{""}
              of {totalCandidateCount.toLocaleString()} registered candidates
              {scopedCandidateCount !== totalCandidateCount &&
                " — papers of other exam dates are excluded from these blocks."}
            </span>
          )}
        </div>
      )}

      {/* WARNING: the selected date has no paper — every paper would be seated together */}
      {scopeLabel && /no timetable entry/i.test(scopeLabel) && (
        <div className="p-3.5 rounded-xl border border-amber-300 bg-amber-50 text-amber-900 shadow-xs flex flex-wrap items-center gap-3">
          <AlertTriangle size={18} className="text-amber-600 shrink-0" />
          <p className="text-xs font-semibold flex-1 min-w-[240px]">
            The selected date has <strong>no paper in the timetable</strong>, so
            the blocks below contain candidates of <strong>every date</strong> of
            the session. Pick an exam date from the timetable before printing
            Form 1, the notice board chart or the CAP slips.
          </p>
        </div>
      )}

      {/* 0. CRITICAL: Capacity Shortfall — these candidates have NO seat */}
      {unallocated.length > 0 && (
        <div className="p-4 rounded-xl border border-rose-300 bg-rose-50 shadow-sm animate-fadeIn">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-xl bg-rose-500/20 text-rose-700 shrink-0">
              <AlertTriangle size={22} />
            </div>
            <div className="flex-1 space-y-2">
              <h3 className="text-sm font-black text-rose-700 uppercase tracking-wider">
                Seating Capacity Shortfall — {unallocated.length} candidate(s) not
                allocated
              </h3>
              <p className="text-xs text-rose-200/80">
                Total room capacity (benches × students per bench) is less than the
                number of registered candidates. These candidates do{""}
                <strong>not</strong> appear in any block, Junior Supervisor Report
                (Form 1), notice board chart or CAP bundle until more rooms are
                added — they would be missing from the exam record entirely.
              </p>
              <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                {unallocated.map((s) => (
                  <span
                    key={s.registrationId}
                    className="px-2 py-0.5 rounded bg-rose-50 border border-rose-700 text-[10px] font-mono font-bold text-rose-200"
                  >
                    {s.prnNumber} · {s.subjectCode} · {s.studentName}
                  </span>
                ))}
              </div>
              <p className="text-[11px] font-bold text-rose-700">
                Action: add classrooms / bench counts in Master Settings → Rooms
                (Classroom Capacity), then re-open this page.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Same-paper bench warnings from the seating engine */}
      {warnings.length > 0 && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 space-y-2 print:hidden">
          <div className="flex items-center gap-2 text-xs font-black text-amber-900">
            <AlertTriangle size={14} />
            {warnings.length} bench(es) have the SAME paper on both seats
          </div>
          <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
            {warnings.slice(0, 80).map((w, i) => (
              <span
                key={`${w.blockNumber}-${w.benchNumber}-${i}`}
                className="px-2 py-0.5 rounded bg-white border border-amber-300 text-[10px] font-mono font-bold text-amber-800"
              >
                Block #{w.blockNumber} · Bench {w.benchNumber} · {w.subjectCode} (
                {w.seatNumbers.join(", ")})
              </span>
            ))}
          </div>
          <p className="text-[11px] text-amber-800">
            Enable &quot;Seat leftovers alone&quot; to leave the second seat empty when only
            the same paper remains.
          </p>
        </div>
      )}

      {/* 1. CONTROL BAR — block + filters on the left, commands on the right */}
      <Toolbar
        className="print:hidden"
        filters={
          <>
            <Field label="Exam Block">
              <select
                value={selectedBlockIdx}
                onChange={(e) => {
                  onSelectBlockIdx(Number(e.target.value));
                  setSelectedRegId(null);
                  setSubjectFilter("ALL");
                }}
                className="bg-transparent outline-none text-xs font-black text-navy-900 cursor-pointer"
              >
                {blocks.map((blk, idx) => (
                  <option key={blk.blockNumber} value={idx}>
                    Block #{blk.blockNumber} (Room {blk.roomNumber} - {blk.totalAllocated})
                  </option>
                ))}
              </select>
            </Field>
            <Field icon={<Search size={13} />}>
              <input
                type="text"
                placeholder="Search PRN, name..."
                value={tableSearch}
                onChange={(e) => setTableSearch(e.target.value)}
                className="w-40 bg-transparent outline-none text-xs text-navy-900 placeholder-slate-400"
              />
            </Field>
            {activeBlock && activeBlock.subjectSummary.length > 0 && (
              <Field label="Subject">
                <select
                  value={subjectFilter}
                  onChange={(e) => setSubjectFilter(e.target.value)}
                  className="bg-transparent outline-none text-xs font-bold text-slate-700 cursor-pointer"
                >
                  <option value="ALL">All in Block ({activeBlock.subjectSummary.length})</option>
                  {activeBlock.subjectSummary.map((sub) => (
                    <option key={sub.subjectCode} value={sub.subjectCode}>
                      {sub.subjectCode} ({sub.count})
                    </option>
                  ))}
                </select>
              </Field>
            )}
          </>
        }
        actions={
          <>
            <button type="button" onClick={onOpenAddCandidate} className={btn.primary}>
              <Plus size={14} />
              <span>Add Candidate</span>
            </button>
            {activeBlock && (
              <button
                type="button"
                onClick={() => onPrintBlock(activeBlock)}
                className={btn.secondary}
              >
                <Printer size={14} />
                <span>Print Block #{activeBlock.blockNumber}</span>
              </button>
            )}
            <label className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-[11px] font-bold text-slate-600 cursor-pointer hover:bg-slate-50">
              <input
                type="checkbox"
                checked={seatLeftoverAlone}
                onChange={(e) => onToggleSeatLeftoverAlone?.(e.target.checked)}
                className="accent-brand-700"
              />
              Seat leftovers alone
            </label>
            <button type="button" onClick={onOpenCentralNotice} className={btn.ghost}>
              <FileText size={14} />
              <span>Notice Board</span>
            </button>
            <button
              type="button"
              onClick={onSaveSeatingLayout}
              className={`${btn.success} ${isLayoutSaved ? "opacity-70" : "animate-pulse"}`}
            >
              {isLayoutSaved ? <Check size={14} /> : <Save size={14} />}
              <span>{isLayoutSaved ? "Layout Saved" : "Save Seating"}</span>
            </button>
          </>
        }
      />

      {activeBlock && (
        <KpiStrip
          className="print:hidden"
          items={[
            { label: "Seated", value: activeBlock.totalAllocated, tone: "brand" },
            { label: "Shown", value: sortedAllocations.length, tone: "slate" },
            {
              label: "Subjects in Block",
              value: activeBlock.subjectSummary.length,
              tone: "emerald",
            },
            {
              label: "Unallocated",
              value: unallocated.length,
              tone: unallocated.length > 0 ? "rose" : "slate",
            },
          ]}
        />
      )}


      {/* 3. CENTRALIZED COMMON ACTION BAR */}
      {selectedSeat && (
        <div className="p-3 px-4 rounded-xl bg-brand-50/60 border border-brand-2000/50 flex flex-wrap items-center justify-between gap-3 text-xs shadow-lg animate-fadeIn">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-brand-700 animate-pulse" />
            <span className="font-bold text-brand-700">Selected Candidate:</span>
            <span className="font-mono bg-brand-50 px-2 py-0.5 rounded text-navy-900 font-black">
              Bench {selectedSeat.benchNumber} ({selectedSeat.positionOnBench === 1 ? "Left" : "Right"}) — PRN {selectedSeat.prnNumber} ({selectedSeat.studentName})
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() =>
                onOpenEditCandidate({
                  seatNumber: selectedSeat.seatNumber,
                  prnNumber: selectedSeat.prnNumber,
                  studentName: selectedSeat.studentName,
                  courseCode: selectedSeat.courseCode,
                  classCode: selectedSeat.classCode,
                  subjectCode: selectedSeat.subjectCode,
                  subjectName: selectedSeat.subjectName || selectedSeat.subjectCode,
                  registrationId: selectedSeat.registrationId,
                })
              }
              className="px-3 py-1.5 rounded-lg bg-brand-700 hover:bg-brand-800 text-navy-900 font-bold text-xs flex items-center gap-1 shadow transition"
            >
              <Edit2 size={13} /> Edit Candidate
            </button>

            <button
              onClick={() =>
                onRequestDeleteCandidate({
                  seatNumber: selectedSeat.seatNumber,
                  prnNumber: selectedSeat.prnNumber,
                  studentName: selectedSeat.studentName,
                  courseCode: selectedSeat.courseCode,
                  classCode: selectedSeat.classCode,
                  subjectCode: selectedSeat.subjectCode,
                  subjectName: selectedSeat.subjectName || selectedSeat.subjectCode,
                  registrationId: selectedSeat.registrationId,
                })
              }
              className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-navy-900 font-bold text-xs flex items-center gap-1 shadow transition"
            >
              <Trash2 size={13} /> Remove Candidate
            </button>

            <button
              onClick={() => setSelectedRegId(null)}
              className="px-2 py-1 rounded-lg text-slate-500 hover:text-navy-900"
              title="Deselect"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* 4. SEATING ALLOCATIONS TABLE WITH COLUMN HEADER SORTING */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 font-bold uppercase text-[10px] tracking-wider select-none">
                <th className="py-3 px-3 w-10 text-center">#</th>
                <th
                  onClick={() => toggleSort("prnNumber")}
                  className="py-3 px-3 w-36 cursor-pointer hover:text-navy-900 transition"
                >
                  <div className="flex items-center">
                    <span>PRN Number</span>
                    <SortIndicator active={sortKey === "prnNumber"} direction={sortDir} />
                  </div>
                </th>
                <th
                  onClick={() => toggleSort("studentName")}
                  className="py-3 px-3 cursor-pointer hover:text-navy-900 transition"
                >
                  <div className="flex items-center">
                    <span>Candidate Name</span>
                    <SortIndicator active={sortKey === "studentName"} direction={sortDir} />
                  </div>
                </th>
                <th
                  onClick={() => toggleSort("courseCode")}
                  className="py-3 px-3 w-24 cursor-pointer hover:text-navy-900 transition"
                >
                  <div className="flex items-center">
                    <span>Course</span>
                    <SortIndicator active={sortKey === "courseCode"} direction={sortDir} />
                  </div>
                </th>
                <th
                  onClick={() => toggleSort("subjectCode")}
                  className="py-3 px-3 w-24 cursor-pointer hover:text-navy-900 transition"
                >
                  <div className="flex items-center">
                    <span>Subject</span>
                    <SortIndicator active={sortKey === "subjectCode"} direction={sortDir} />
                  </div>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {sortedAllocations.map((row) => {
                const isSelected = selectedRegId === row.registrationId;

                return (
                  <tr
                    key={row.registrationId}
                    onClick={() => setSelectedRegId(isSelected ? null : row.registrationId)}
                    className={`cursor-pointer transition ${
                      isSelected
                        ? "bg-brand-50/40 text-navy-900 font-medium"
                        : "hover:bg-slate-50 text-slate-700"
                    }`}
                  >
                    <td className="py-2.5 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => setSelectedRegId(isSelected ? null : row.registrationId)}
                        className="rounded border-slate-200 bg-slate-50 text-brand-700 cursor-pointer"
                      />
                    </td>
                    <td className="py-2.5 px-3 font-bold text-amber-600 font-mono">{row.prnNumber}</td>
                    <td className="py-2.5 px-3 font-medium uppercase truncate max-w-[200px]">
                      {row.studentName}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-50 text-brand-700 border border-brand-200">
                        {row.courseCode}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-bold text-brand-700">
                      {row.subjectCode}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
