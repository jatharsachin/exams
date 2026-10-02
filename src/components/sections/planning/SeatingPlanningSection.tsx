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
} from "lucide-react";
import { GeneratedBlock, StudentCandidate } from "@/lib/seating-engine";
import { SortIndicator } from "@/lib/table-sort";

interface SeatingPlanningSectionProps {
  blocks: GeneratedBlock[];
  /**
   * Candidates that could NOT be seated because total room capacity ran out.
   * The seating engine returns these; without this banner they would silently
   * vanish from every block, Form 1 and notice board.
   */
  unallocated?: StudentCandidate[];
  selectedBlockIdx: number;
  onSelectBlockIdx: (idx: number) => void;
  onOpenAddCandidate: () => void;
  onOpenEditCandidate: (student: StudentCandidate) => void;
  onRequestDeleteCandidate: (student: StudentCandidate) => void;
  onPrintBlock: (block: GeneratedBlock) => void;
  onOpenCentralNotice: () => void;
  onToggleAttendance: (regId: string) => void;
  onUpdateAnswerBookNumber: (regId: string, bookNo: string) => void;
  onSaveSeatingLayout: () => void;
  isLayoutSaved?: boolean;
}

export default function SeatingPlanningSection({
  blocks,
  unallocated = [],
  selectedBlockIdx,
  onSelectBlockIdx,
  onOpenAddCandidate,
  onOpenEditCandidate,
  onRequestDeleteCandidate,
  onPrintBlock,
  onOpenCentralNotice,
  onToggleAttendance,
  onUpdateAnswerBookNumber,
  onSaveSeatingLayout,
  isLayoutSaved = true,
}: SeatingPlanningSectionProps) {
  const [tableSearch, setTableSearch] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("ALL");
  const [attendanceFilter, setAttendanceFilter] = useState("ALL");
  const [positionFilter, setPositionFilter] = useState("ALL");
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
        a.seatNumber.toLowerCase().includes(q) ||
        a.prnNumber.toLowerCase().includes(q) ||
        a.studentName.toLowerCase().includes(q) ||
        a.subjectCode.toLowerCase().includes(q) ||
        String(a.benchNumber).includes(q);

      const matchesSubject = subjectFilter === "ALL" || a.subjectCode === subjectFilter;
      const matchesAttendance = attendanceFilter === "ALL" || a.attendance === attendanceFilter;
      const matchesPos =
        positionFilter === "ALL" ||
        (positionFilter === "LEFT" && a.positionOnBench === 1) ||
        (positionFilter === "RIGHT" && a.positionOnBench === 2);

      return matchesSearch && matchesSubject && matchesAttendance && matchesPos;
    });
  }, [activeBlock, tableSearch, subjectFilter, attendanceFilter, positionFilter]);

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
    <div className="space-y-4 animate-fadeIn">
      {/* 0. CRITICAL: Capacity Shortfall — these candidates have NO seat */}
      {unallocated.length > 0 && (
        <div className="p-4 rounded-2xl border border-rose-500/50 bg-rose-950/40 shadow-xl animate-fadeIn">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-xl bg-rose-500/20 text-rose-400 shrink-0">
              <AlertTriangle size={22} />
            </div>
            <div className="flex-1 space-y-2">
              <h3 className="text-sm font-black text-rose-300 uppercase tracking-wider">
                Seating Capacity Shortfall — {unallocated.length} candidate(s) not
                allocated
              </h3>
              <p className="text-xs text-rose-200/80">
                Total room capacity (benches × students per bench) is less than the
                number of registered candidates. These candidates do{" "}
                <strong>not</strong> appear in any block, Junior Supervisor Report
                (Form 1), notice board chart or CAP bundle until more rooms are
                added — they would be missing from the exam record entirely.
              </p>
              <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                {unallocated.map((s) => (
                  <span
                    key={s.registrationId}
                    className="px-2 py-0.5 rounded bg-rose-900/70 border border-rose-700 text-[10px] font-mono font-bold text-rose-200"
                  >
                    {s.seatNumber} · {s.subjectCode} · {s.studentName}
                  </span>
                ))}
              </div>
              <p className="text-[11px] font-bold text-rose-300">
                Action: add classrooms / bench counts in Master Settings → Rooms
                (Classroom Capacity), then re-open this page.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 1. TOP CONTROLS & ACTIONS TOOLBAR */}
      <div className="p-4 rounded-2xl border border-slate-800 bg-[#0d121c] flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 shadow-xl">
        {/* Left: Block Selection */}
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="text-xs font-black uppercase tracking-wider text-cyan-400">
              Exam Block:
            </span>
            <select
              value={selectedBlockIdx}
              onChange={(e) => {
                onSelectBlockIdx(Number(e.target.value));
                setSelectedRegId(null);
                setSubjectFilter("ALL");
              }}
              className="px-3 py-1.5 rounded-xl bg-[#111827] border border-cyan-500/40 text-white text-xs font-black outline-none cursor-pointer focus:border-cyan-400"
            >
              {blocks.map((blk, idx) => (
                <option key={blk.blockNumber} value={idx}>
                  Block #{blk.blockNumber} (Room {blk.roomNumber} - {blk.totalAllocated} Candidates)
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Right: Actions Bar with Prominent Save Button */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={onOpenAddCandidate}
            className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-md transition"
          >
            <Plus size={14} />
            <span>Add Candidate</span>
          </button>

          {activeBlock && (
            <button
              onClick={() => onPrintBlock(activeBlock)}
              className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-md transition"
            >
              <Printer size={14} />
              <span>Print Block #{activeBlock.blockNumber}</span>
            </button>
          )}

          <button
            onClick={onOpenCentralNotice}
            className="px-3 py-1.5 rounded-xl bg-[#1e293b] hover:bg-slate-700 text-amber-300 font-bold text-xs border border-slate-700 flex items-center gap-1.5 transition"
          >
            <FileText size={14} />
            <span>Notice Board</span>
          </button>

          {/* HIGH VISIBILITY SAVE SEATING LAYOUT BUTTON */}
          <button
            onClick={onSaveSeatingLayout}
            className={`px-4 py-1.5 rounded-xl font-black text-xs flex items-center gap-1.5 shadow-lg transition ${
              isLayoutSaved
                ? "bg-emerald-950 text-emerald-300 border border-emerald-700 hover:bg-emerald-900"
                : "bg-emerald-500 hover:bg-emerald-400 text-black animate-pulse"
            }`}
          >
            {isLayoutSaved ? (
              <>
                <Check size={14} className="text-emerald-400" />
                <span>Layout Saved</span>
              </>
            ) : (
              <>
                <Save size={14} />
                <span>Save Seating</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* 2. FILTER & DROPDOWN TOOLBAR */}
      <div className="p-3 px-4 rounded-xl border border-slate-800 bg-[#111827] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          {/* Quick Search */}
          <div className="relative w-48 sm:w-56">
            <Search size={13} className="absolute left-3 top-2.5 text-gray-400" />
            <input
              type="text"
              placeholder="Search seat, PRN, name..."
              value={tableSearch}
              onChange={(e) => setTableSearch(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-[#0b0f17] border border-slate-700 text-xs text-white placeholder:text-gray-500 outline-none focus:border-cyan-400"
            />
          </div>

          {/* Interleaved Subject Dropdown Filter */}
          {activeBlock && activeBlock.subjectSummary.length > 0 && (
            <select
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl bg-[#0b0f17] border border-slate-700 text-xs font-bold text-slate-200 outline-none cursor-pointer focus:border-cyan-400"
            >
              <option value="ALL">All Subjects in Block ({activeBlock.subjectSummary.length})</option>
              {activeBlock.subjectSummary.map((sub) => (
                <option key={sub.subjectCode} value={sub.subjectCode}>
                  {sub.subjectCode} ({sub.count} Candidates)
                </option>
              ))}
            </select>
          )}

          {/* Attendance Status Filter */}
          <select
            value={attendanceFilter}
            onChange={(e) => setAttendanceFilter(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-[#0b0f17] border border-slate-700 text-xs font-bold text-slate-200 outline-none cursor-pointer focus:border-cyan-400"
          >
            <option value="ALL">All Attendance Status</option>
            <option value="PRESENT">Present Only</option>
            <option value="ABSENT">Absent Only</option>
            <option value="UNFAIR_MEANS">Unfair Means Only</option>
          </select>

          {/* Position Filter (Left vs Right) */}
          <select
            value={positionFilter}
            onChange={(e) => setPositionFilter(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-[#0b0f17] border border-slate-700 text-xs font-bold text-slate-200 outline-none cursor-pointer focus:border-cyan-400"
          >
            <option value="ALL">All Positions (L & R)</option>
            <option value="LEFT">Left Seats (Position 1)</option>
            <option value="RIGHT">Right Seats (Position 2)</option>
          </select>
        </div>

        {activeBlock && (
          <div className="text-xs text-gray-400 font-mono">
            Showing <strong className="text-cyan-400">{sortedAllocations.length}</strong> of {activeBlock.allocations.length} seated
          </div>
        )}
      </div>

      {/* 3. CENTRALIZED COMMON ACTION BAR */}
      {selectedSeat && (
        <div className="p-3 px-4 rounded-xl bg-cyan-950/60 border border-cyan-500/50 flex flex-wrap items-center justify-between gap-3 text-xs shadow-lg animate-fadeIn">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-cyan-400 animate-pulse" />
            <span className="font-bold text-cyan-200">Selected Candidate:</span>
            <span className="font-mono bg-cyan-900/80 px-2 py-0.5 rounded text-white font-black">
              Bench {selectedSeat.benchNumber} ({selectedSeat.positionOnBench === 1 ? "Left" : "Right"}) — Seat {selectedSeat.seatNumber} ({selectedSeat.studentName})
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => onToggleAttendance(selectedSeat.registrationId)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 shadow transition ${
                selectedSeat.attendance === "PRESENT"
                  ? "bg-rose-600 hover:bg-rose-500 text-white"
                  : "bg-emerald-600 hover:bg-emerald-500 text-white"
              }`}
            >
              {selectedSeat.attendance === "PRESENT" ? "Mark Absent" : "Mark Present"}
            </button>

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
              className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs flex items-center gap-1 shadow transition"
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
              className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex items-center gap-1 shadow transition"
            >
              <Trash2 size={13} /> Remove Candidate
            </button>

            <button
              onClick={() => setSelectedRegId(null)}
              className="px-2 py-1 rounded-lg text-gray-400 hover:text-white"
              title="Deselect"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* 4. SEATING ALLOCATIONS TABLE WITH COLUMN HEADER SORTING */}
      <div className="rounded-2xl border border-slate-800 bg-[#0d121c] overflow-hidden shadow-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-[#111827] text-gray-400 font-bold uppercase text-[10px] tracking-wider select-none">
                <th className="py-3 px-3 w-10 text-center">#</th>
                <th
                  onClick={() => toggleSort("benchNumber")}
                  className="py-3 px-3 w-20 text-center cursor-pointer hover:text-white transition"
                >
                  <div className="flex items-center justify-center">
                    <span>Bench</span>
                    <SortIndicator active={sortKey === "benchNumber"} direction={sortDir} />
                  </div>
                </th>
                <th
                  onClick={() => toggleSort("positionOnBench")}
                  className="py-3 px-2 w-14 text-center cursor-pointer hover:text-white transition"
                >
                  <div className="flex items-center justify-center">
                    <span>Pos</span>
                    <SortIndicator active={sortKey === "positionOnBench"} direction={sortDir} />
                  </div>
                </th>
                <th
                  onClick={() => toggleSort("seatNumber")}
                  className="py-3 px-3 w-28 cursor-pointer hover:text-white transition"
                >
                  <div className="flex items-center">
                    <span>Seat No</span>
                    <SortIndicator active={sortKey === "seatNumber"} direction={sortDir} />
                  </div>
                </th>
                <th
                  onClick={() => toggleSort("prnNumber")}
                  className="py-3 px-3 w-32 cursor-pointer hover:text-white transition"
                >
                  <div className="flex items-center">
                    <span>PRN Number</span>
                    <SortIndicator active={sortKey === "prnNumber"} direction={sortDir} />
                  </div>
                </th>
                <th
                  onClick={() => toggleSort("studentName")}
                  className="py-3 px-3 cursor-pointer hover:text-white transition"
                >
                  <div className="flex items-center">
                    <span>Candidate Name</span>
                    <SortIndicator active={sortKey === "studentName"} direction={sortDir} />
                  </div>
                </th>
                <th
                  onClick={() => toggleSort("courseCode")}
                  className="py-3 px-3 w-24 cursor-pointer hover:text-white transition"
                >
                  <div className="flex items-center">
                    <span>Course</span>
                    <SortIndicator active={sortKey === "courseCode"} direction={sortDir} />
                  </div>
                </th>
                <th
                  onClick={() => toggleSort("subjectCode")}
                  className="py-3 px-3 w-24 cursor-pointer hover:text-white transition"
                >
                  <div className="flex items-center">
                    <span>Subject</span>
                    <SortIndicator active={sortKey === "subjectCode"} direction={sortDir} />
                  </div>
                </th>
                <th
                  onClick={() => toggleSort("attendance")}
                  className="py-3 px-3 w-24 text-center cursor-pointer hover:text-white transition"
                >
                  <div className="flex items-center justify-center">
                    <span>Attendance</span>
                    <SortIndicator active={sortKey === "attendance"} direction={sortDir} />
                  </div>
                </th>
                <th className="py-3 px-3 w-40">32P Answer Book #</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {sortedAllocations.map((row) => {
                const isSelected = selectedRegId === row.registrationId;

                return (
                  <tr
                    key={row.registrationId}
                    onClick={() => setSelectedRegId(isSelected ? null : row.registrationId)}
                    className={`cursor-pointer transition ${
                      isSelected
                        ? "bg-cyan-950/40 text-white font-medium"
                        : "hover:bg-[#161f30] text-slate-200"
                    }`}
                  >
                    <td className="py-2.5 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => setSelectedRegId(isSelected ? null : row.registrationId)}
                        className="rounded border-slate-700 bg-slate-900 text-cyan-500 cursor-pointer"
                      />
                    </td>
                    <td className="py-2.5 px-3 text-center font-bold text-gray-400 font-mono">
                      {row.benchNumber}
                    </td>
                    <td className="py-2.5 px-2 text-center">
                      <span
                        className={`px-1.5 py-0.5 rounded font-black text-[9px] ${
                          row.positionOnBench === 1
                            ? "bg-cyan-950 text-cyan-300 border border-cyan-800"
                            : "bg-amber-950 text-amber-300 border border-amber-800"
                        }`}
                      >
                        {row.positionOnBench === 1 ? "L" : "R"}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-bold text-amber-400 font-mono">
                      {row.seatNumber}
                    </td>
                    <td className="py-2.5 px-3 text-gray-400 font-mono">{row.prnNumber}</td>
                    <td className="py-2.5 px-3 font-medium uppercase truncate max-w-[200px]">
                      {row.studentName}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-950 text-blue-300 border border-blue-800">
                        {row.courseCode}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-bold text-purple-400">
                      {row.subjectCode}
                    </td>
                    <td className="py-2.5 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => onToggleAttendance(row.registrationId)}
                        className={`px-2 py-0.5 rounded font-bold text-[10px] transition ${
                          row.attendance === "PRESENT"
                            ? "bg-emerald-950 text-emerald-300 border border-emerald-800 hover:bg-emerald-900"
                            : "bg-rose-950 text-rose-300 border border-rose-800 hover:bg-rose-900"
                        }`}
                      >
                        {row.attendance}
                      </button>
                    </td>
                    <td className="py-2.5 px-3" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="text"
                        value={row.mainAnswerBookNum || ""}
                        placeholder="Scan Barcode / Enter #"
                        onChange={(e) => onUpdateAnswerBookNumber(row.registrationId, e.target.value)}
                        className="w-full px-2 py-1 rounded bg-[#111827] border border-slate-700 text-white text-[11px] font-mono outline-none focus:border-cyan-400"
                      />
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
