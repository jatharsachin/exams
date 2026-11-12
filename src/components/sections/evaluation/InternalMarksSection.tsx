// src/components/sections/evaluation/InternalMarksSection.tsx
"use client";

import React, { useState, useMemo } from "react";
import {
  Award,
  Plus,
  Edit2,
  Trash2,
  Lock,
  Unlock,
  FileSpreadsheet,
  Save,
  Check,
  Search,
} from "lucide-react";
import { PracticalMarkRecord } from "@/lib/sample-data";
import { SortIndicator } from "@/lib/table-sort";
import { safeLower } from "@/lib/safe";
import {
  ScreenHeader,
  Toolbar,
  Field,
  KpiStrip,
  btn,
} from "@/components/ui/ScreenKit";

interface InternalMarksSectionProps {
  marks: PracticalMarkRecord[];
  onMarkChange: (
    seatNo: string,
    subjectCode: string,
    field: "internalTest" | "practicalExam",
    val: number
  ) => void;
  onToggleLock: (seatNo: string, subjectCode: string) => void;
  onOpenAddMark: () => void;
  onOpenEditMark: (mark: PracticalMarkRecord) => void;
  onRequestDeleteMark: (mark: PracticalMarkRecord) => void;
  onExportSPPU: () => void;
  onSaveMarks: () => void;
  isMarksSaved?: boolean;
}

export default function InternalMarksSection({
  marks,
  onMarkChange,
  onToggleLock,
  onOpenAddMark,
  onOpenEditMark,
  onRequestDeleteMark,
  onExportSPPU,
  onSaveMarks,
  isMarksSaved = true,
}: InternalMarksSectionProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("ALL");
  const [batchFilter, setBatchFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [selectedRecordKey, setSelectedRecordKey] = useState<string | null>(null);

  // Marks are per (Seat Number, Subject): one candidate sits several papers but
  // keeps the same seat number, so a seat-only key would edit/lock/delete every
  // paper of that candidate at once.
  const recordKeyOf = (seatNo: string, subjectCode: string) =>
    `${seatNo.trim().toUpperCase()}|${subjectCode.trim().toUpperCase()}`;

  // Sorting
  const [sortKey, setSortKey] = useState<string>("seatNo");
  const [sortDir, setSortDir] = useState<"asc" | "desc" | null>("asc");

  // Dynamic dropdown options
  const uniqueSubjects = useMemo(() => {
    return Array.from(new Set(marks.map((m) => m.subjectCode)));
  }, [marks]);

  const uniqueBatches = useMemo(() => {
    return Array.from(new Set(marks.map((m) => m.batch)));
  }, [marks]);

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

  const filteredMarks = useMemo(() => {
    return marks.filter((m) => {
      const q = searchQuery.toLowerCase();
      const matchSearch =
        safeLower(m.seatNo).includes(q) ||
        safeLower(m.prnNumber).includes(q) ||
        safeLower(m.studentName).includes(q) ||
        safeLower(m.subjectCode).includes(q);

      const matchSubject = subjectFilter === "ALL" || m.subjectCode === subjectFilter;
      const matchBatch = batchFilter === "ALL" || m.batch === batchFilter;
      const matchStatus =
        statusFilter === "ALL" ||
        (statusFilter === "LOCKED" && m.isLocked) ||
        (statusFilter === "EDITABLE" && !m.isLocked);

      return matchSearch && matchSubject && matchBatch && matchStatus;
    });
  }, [marks, searchQuery, subjectFilter, batchFilter, statusFilter]);

  const sortedMarks = useMemo(() => {
    if (!sortKey || !sortDir) return filteredMarks;
    return [...filteredMarks].sort((a, b) => {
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
  }, [filteredMarks, sortKey, sortDir]);

  // 20,000-row guard: render marks in pages, never the whole table.
  const [rowLimit, setRowLimit] = useState(200);
  const visible = sortedMarks.slice(0, rowLimit);

  const selectedRecord = useMemo(() => {
    if (!selectedRecordKey) return null;
    return (
      marks.find(
        (m) => recordKeyOf(m.seatNo, m.subjectCode) === selectedRecordKey,
      ) || null
    );
  }, [marks, selectedRecordKey]);

  return (
    <div className="space-y-2.5 animate-fadeIn">
      <ScreenHeader
        icon={<Award className="h-5 w-5" />}
        title="Continuous Internal & Practical Marks Entry"
        badge="Lock for SPPU"
        badgeTone="amber"
        subtitle="Interactive mark entry with auto-sum, lock status and database sync."
      />

      {/* 1. CONTROL BAR — filters on the left, commands on the right */}
      <Toolbar
        className="print:hidden"
        filters={
          <>
            <Field icon={<Search size={13} />}>
              <input
                type="text"
                placeholder="Search PRN / Name..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-40 bg-transparent outline-none text-xs text-navy-900 placeholder-slate-400"
              />
            </Field>
            <Field label="Subject">
              <select
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value)}
                className="bg-transparent outline-none text-xs font-bold text-slate-700 cursor-pointer"
              >
                <option value="ALL">All ({uniqueSubjects.length})</option>
                {uniqueSubjects.map((sub) => (
                  <option key={sub} value={sub}>
                    {sub}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Batch">
              <select
                value={batchFilter}
                onChange={(e) => setBatchFilter(e.target.value)}
                className="bg-transparent outline-none text-xs font-bold text-slate-700 cursor-pointer"
              >
                <option value="ALL">All ({uniqueBatches.length})</option>
                {uniqueBatches.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Status">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="bg-transparent outline-none text-xs font-bold text-slate-700 cursor-pointer"
              >
                <option value="ALL">All Lock Statuses</option>
                <option value="EDITABLE">Editable Only (Draft)</option>
                <option value="LOCKED">Locked for SPPU Upload</option>
              </select>
            </Field>
          </>
        }
        actions={
          <>
            <button type="button" onClick={onOpenAddMark} className={btn.primary}>
              <Plus size={14} />
              <span>Add Student Marks</span>
            </button>
            <button type="button" onClick={onExportSPPU} className={btn.secondary}>
              <FileSpreadsheet size={14} />
              <span>Export SPPU (.xlsx)</span>
            </button>
            <button
              type="button"
              onClick={onSaveMarks}
              className={`${btn.success} ${isMarksSaved ? "opacity-70" : "animate-pulse"}`}
            >
              {isMarksSaved ? <Check size={14} /> : <Save size={14} />}
              <span>{isMarksSaved ? "Marks Saved" : "Save to Database"}</span>
            </button>
          </>
        }
      />

      <KpiStrip
        className="print:hidden"
        items={[
          { label: "Candidates", value: marks.length, tone: "slate" },
          { label: "Shown", value: sortedMarks.length, tone: "brand" },
          { label: "Subjects", value: uniqueSubjects.length, tone: "emerald" },
          {
            label: "Locked",
            value: marks.filter((m) => m.isLocked).length,
            tone: "amber",
          },
        ]}
      />

      {/* 3. CENTRALIZED COMMON ACTION BAR */}
      {selectedRecord && (
        <div className="p-3 px-4 rounded-xl bg-amber-50 border border-amber-300 flex flex-wrap items-center justify-between gap-3 text-xs shadow-lg animate-fadeIn">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-amber-400 animate-pulse" />
            <span className="font-bold text-amber-200">Selected Candidate:</span>
            <span className="font-mono bg-amber-50 px-2 py-0.5 rounded text-navy-900 font-black">
              PRN {selectedRecord.prnNumber} — {selectedRecord.studentName} ({selectedRecord.batch})
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() =>
                onToggleLock(selectedRecord.seatNo, selectedRecord.subjectCode)
              }
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 shadow transition ${
                selectedRecord.isLocked
                  ? "bg-brand-700 hover:bg-brand-800 text-navy-900"
                  : "bg-brand-700 hover:bg-amber-400 text-navy-900"
              }`}
            >
              {selectedRecord.isLocked ? (
                <>
                  <Unlock size={13} /> Unlock for Editing
                </>
              ) : (
                <>
                  <Lock size={13} /> Lock for Portal Upload
                </>
              )}
            </button>

            <button
              onClick={() => onOpenEditMark(selectedRecord)}
              className="px-3 py-1.5 rounded-lg bg-brand-700 hover:bg-brand-800 text-navy-900 font-bold text-xs flex items-center gap-1 shadow transition"
            >
              <Edit2 size={13} /> Edit Details
            </button>

            <button
              onClick={() => onRequestDeleteMark(selectedRecord)}
              className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-navy-900 font-bold text-xs flex items-center gap-1 shadow transition"
            >
              <Trash2 size={13} /> Delete
            </button>

            <button
              onClick={() => setSelectedRecordKey(null)}
              className="px-2 py-1 rounded-lg text-slate-500 hover:text-navy-900"
              title="Deselect"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* 4. MARKS TABLE WITH COLUMN HEADER SORTING */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-sm">
        <div className="overflow-x-auto max-h-[650px] overflow-y-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="sticky top-0 z-10 shadow-xs">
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
                  onClick={() => toggleSort("batch")}
                  className="py-3 px-3 w-24 cursor-pointer hover:text-navy-900 transition"
                >
                  <div className="flex items-center">
                    <span>Batch</span>
                    <SortIndicator active={sortKey === "batch"} direction={sortDir} />
                  </div>
                </th>
                <th
                  onClick={() => toggleSort("subjectCode")}
                  className="py-3 px-3 w-28 cursor-pointer hover:text-navy-900 transition"
                >
                  <div className="flex items-center">
                    <span>Subject</span>
                    <SortIndicator active={sortKey === "subjectCode"} direction={sortDir} />
                  </div>
                </th>
                <th
                  onClick={() => toggleSort("internalTest")}
                  className="py-3 px-3 w-28 text-center cursor-pointer hover:text-navy-900 transition"
                >
                  <div className="flex items-center justify-center">
                    <span>In-Sem (15)</span>
                    <SortIndicator active={sortKey === "internalTest"} direction={sortDir} />
                  </div>
                </th>
                <th
                  onClick={() => toggleSort("practicalExam")}
                  className="py-3 px-3 w-28 text-center cursor-pointer hover:text-navy-900 transition"
                >
                  <div className="flex items-center justify-center">
                    <span>Practical (35)</span>
                    <SortIndicator active={sortKey === "practicalExam"} direction={sortDir} />
                  </div>
                </th>
                <th
                  onClick={() => toggleSort("total")}
                  className="py-3 px-3 w-20 text-center cursor-pointer hover:text-navy-900 transition"
                >
                  <div className="flex items-center justify-center">
                    <span>Total (50)</span>
                    <SortIndicator active={sortKey === "total"} direction={sortDir} />
                  </div>
                </th>
                <th
                  onClick={() => toggleSort("isLocked")}
                  className="py-3 px-3 w-28 text-center cursor-pointer hover:text-navy-900 transition"
                >
                  <div className="flex items-center justify-center">
                    <span>Lock Status</span>
                    <SortIndicator active={sortKey === "isLocked"} direction={sortDir} />
                  </div>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {visible.map((row) => {
                const rowKey = recordKeyOf(row.seatNo, row.subjectCode);
                const isSelected = selectedRecordKey === rowKey;

                return (
                  <tr
                    key={rowKey}
                    onClick={() => setSelectedRecordKey(isSelected ? null : rowKey)}
                    className={`cursor-pointer transition ${
                      isSelected
                        ? "bg-amber-50 text-navy-900 font-medium"
                        : "hover:bg-slate-50 text-slate-700"
                    }`}
                  >
                    <td className="py-2.5 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => setSelectedRecordKey(isSelected ? null : rowKey)}
                        className="rounded border-slate-200 bg-slate-50 text-accent-600 cursor-pointer"
                      />
                    </td>
                    <td className="py-2.5 px-3 font-mono font-bold text-amber-600">
                      {row.prnNumber}
                    </td>
                    <td className="py-2.5 px-3 font-medium uppercase truncate max-w-[200px]">
                      {row.studentName}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                        {row.batch}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono font-bold text-brand-700">
                      {row.subjectCode}
                    </td>
                    <td className="py-2.5 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="number"
                        min="0"
                        max="15"
                        disabled={row.isLocked}
                        value={row.internalTest}
                        onChange={(e) =>
                          onMarkChange(row.seatNo, row.subjectCode, "internalTest", Number(e.target.value))
                        }
                        className={`w-16 px-2 py-1 rounded-lg border text-center font-bold text-xs outline-none ${
                          row.isLocked
                            ? "opacity-50 cursor-not-allowed bg-transparent border-transparent text-slate-500"
                            : "bg-slate-50 border-slate-200 text-navy-900 focus:border-amber-400"
                        }`}
                      />
                    </td>
                    <td className="py-2.5 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="number"
                        min="0"
                        max="35"
                        disabled={row.isLocked}
                        value={row.practicalExam}
                        onChange={(e) =>
                          onMarkChange(
                          row.seatNo,
                          row.subjectCode,
                          "practicalExam",
                          Number(e.target.value)
                        )
                        }
                        className={`w-16 px-2 py-1 rounded-lg border text-center font-bold text-xs outline-none ${
                          row.isLocked
                            ? "opacity-50 cursor-not-allowed bg-transparent border-transparent text-slate-500"
                            : "bg-slate-50 border-slate-200 text-navy-900 focus:border-amber-400"
                        }`}
                      />
                    </td>
                    <td className="py-2.5 px-3 text-center font-black text-sm text-emerald-700 font-mono">
                      {row.total}
                    </td>
                    <td className="py-2.5 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => onToggleLock(row.seatNo, row.subjectCode)}
                        className={`px-2 py-0.5 rounded text-[10px] font-bold flex items-center justify-center gap-1 mx-auto transition ${
                          row.isLocked
                            ? "bg-rose-50 text-rose-700 border border-rose-200"
                            : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                        }`}
                      >
                        {row.isLocked ? (
                          <>
                            <Lock size={10} />
                            <span>LOCKED</span>
                          </>
                        ) : (
                          <>
                            <Unlock size={10} />
                            <span>EDITABLE</span>
                          </>
                        )}
                      </button>
                    </td>
                  </tr>
                );
              })}
                {visible.length < sortedMarks.length && (
                  <tr>
                    <td colSpan={8} className="px-4 py-3 text-center">
                      <button
                        type="button"
                        onClick={() => setRowLimit((l) => l + 500)}
                        className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-navy-900 transition"
                      >
                        Showing {visible.length} of {sortedMarks.length} mark records — Load next 500
                      </button>
                    </td>
                  </tr>
                )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
