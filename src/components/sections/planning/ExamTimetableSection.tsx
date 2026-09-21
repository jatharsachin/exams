// src/components/sections/planning/ExamTimetableSection.tsx
"use client";

import React, { useState, useMemo } from "react";
import {
  Calendar,
  Clock,
  Plus,
  Edit2,
  Trash2,
  CheckCircle2,
  Search,
  Filter,
  Play,
  Layers,
  Users,
  Printer,
  Sparkles,
  Award,
  BookOpen,
  ArrowUpDown,
  Check,
} from "lucide-react";
import {
  DailySlotType,
  ExamScheduleEntry,
  MasterCourse,
  MasterClass,
  MasterSubject,
} from "@/lib/sample-data";
import { SortIndicator } from "@/lib/table-sort";
import UnifiedCrudModal, { FormFieldDef } from "@/components/UnifiedCrudModal";

interface ExamTimetableSectionProps {
  timetable: ExamScheduleEntry[];
  onUpdateTimetable: (entries: ExamScheduleEntry[]) => void;
  activeExamDate: string;
  activeSlot: DailySlotType;
  onSetActiveExamSession: (date: string, slot: DailySlotType) => void;
  courses: MasterCourse[];
  classes: MasterClass[];
  subjects: MasterSubject[];
  academicYear: string;
  sessionName: string;
}

export default function ExamTimetableSection({
  timetable,
  onUpdateTimetable,
  activeExamDate,
  activeSlot,
  onSetActiveExamSession,
  courses,
  classes,
  subjects,
  academicYear,
  sessionName,
}: ExamTimetableSectionProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [filterSlot, setFilterSlot] = useState<string>("ALL");
  const [filterCourse, setFilterCourse] = useState<string>("ALL");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Sorting
  const [sortKey, setSortKey] = useState<string>("examDate");
  const [sortDir, setSortDir] = useState<"asc" | "desc" | null>("asc");

  // Add / Edit Modal
  const [modalState, setModalState] = useState<{
    isOpen: boolean;
    mode: "add" | "edit" | "delete";
    entry: ExamScheduleEntry | null;
  }>({
    isOpen: false,
    mode: "add",
    entry: null,
  });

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

  // Filtered timetable
  const filteredList = useMemo(() => {
    return timetable.filter((t) => {
      const matchesSearch =
        t.subjectName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.subjectCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (t.qpdCode && t.qpdCode.toLowerCase().includes(searchQuery.toLowerCase())) ||
        t.courseCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.examDate.includes(searchQuery);

      const matchesSlot = filterSlot === "ALL" || t.slot.startsWith(filterSlot);
      const matchesCourse = filterCourse === "ALL" || t.courseCode === filterCourse;

      return matchesSearch && matchesSlot && matchesCourse;
    });
  }, [timetable, searchQuery, filterSlot, filterCourse]);

  // Sorted list
  const sortedList = useMemo(() => {
    if (!sortKey || !sortDir) return filteredList;
    return [...filteredList].sort((a: any, b: any) => {
      const valA = a[sortKey];
      const valB = b[sortKey];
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
  }, [filteredList, sortKey, sortDir]);

  // Grouped by Date and Slot
  const sessionGroups = useMemo(() => {
    const map = new Map<string, ExamScheduleEntry[]>();
    timetable.forEach((entry) => {
      const groupKey = `${entry.examDate}___${entry.slot}`;
      const list = map.get(groupKey) || [];
      list.push(entry);
      map.set(groupKey, list);
    });

    const groups: {
      date: string;
      slot: DailySlotType;
      entries: ExamScheduleEntry[];
      totalStudents: number;
      courses: string[];
    }[] = [];

    map.forEach((entries, key) => {
      const [date, slot] = key.split("___");
      const totalStudents = entries.reduce((acc, e) => acc + (e.actualEnrolled || e.expectedStudents), 0);
      const uniqueCourses = Array.from(new Set(entries.map((e) => e.courseCode)));
      groups.push({
        date,
        slot: slot as DailySlotType,
        entries,
        totalStudents,
        courses: uniqueCourses,
      });
    });

    return groups.sort((a, b) => a.date.localeCompare(b.date));
  }, [timetable]);

  // Selected item reference
  const selectedEntry = useMemo(() => {
    return timetable.find((t) => t.id === selectedId) || null;
  }, [timetable, selectedId]);

  // Form definition with dropdowns
  const formFields: FormFieldDef[] = [
    {
      key: "examDate",
      label: "Examination Date (YYYY-MM-DD)",
      type: "text",
      required: true,
      placeholder: "e.g. 2026-10-15",
      defaultValue: activeExamDate,
    },
    {
      key: "slot",
      label: "Session Slot",
      type: "select",
      required: true,
      options: [
        { value: "MORNING (10:00 - 13:00)", label: "Morning Session (10:00 - 13:00)" },
        { value: "AFTERNOON (14:00 - 17:00)", label: "Afternoon Session (14:00 - 17:00)" },
      ],
      defaultValue: activeSlot,
    },
    {
      key: "courseCode",
      label: "Academic Course / Programme",
      type: "select",
      required: true,
      options: courses.map((c) => ({ value: c.shortName, label: `${c.shortName} - ${c.name}` })),
      defaultValue: courses[0]?.shortName || "TYBSc CS",
    },
    {
      key: "classCode",
      label: "Class & Division",
      type: "select",
      required: false,
      options: [
        { value: "", label: "-- General / All Divisions --" },
        ...classes.map((cl) => ({ value: cl.code, label: `${cl.code} (${cl.name})` })),
      ],
      defaultValue: classes[0]?.code || "",
    },
    {
      key: "subjectCode",
      label: "Examination Subject / Paper",
      type: "select",
      required: true,
      options: subjects.map((s) => ({
        value: s.subjectCode,
        label: `${s.subjectCode} - ${s.name} (${s.componentType})`,
      })),
      defaultValue: subjects[0]?.subjectCode || "CS-351",
      onChange: (val) => {
        const sub = subjects.find((s) => s.subjectCode === val);
        if (sub) {
          return { subjectName: sub.name };
        }
      },
    },
    {
      key: "subjectName",
      label: "Subject Paper Full Name",
      type: "text",
      required: true,
      placeholder: "e.g. Operating Systems - I",
    },
    {
      key: "qpdCode",
      label: "University Question Paper Delivery (QPD) Code",
      type: "text",
      required: false,
      placeholder: "e.g. Q-8901",
    },
    {
      key: "expectedStudents",
      label: "Expected Candidate Count",
      type: "number",
      required: true,
      defaultValue: 25,
    },
  ];

  const handleSaveModal = (data: Record<string, any>) => {
    if (modalState.mode === "add") {
      const newEntry: ExamScheduleEntry = {
        id: `tt-${Date.now()}`,
        examDate: data.examDate.trim(),
        slot: data.slot,
        courseCode: data.courseCode,
        classCode: data.classCode || undefined,
        subjectCode: data.subjectCode,
        subjectName: data.subjectName || data.subjectCode,
        qpdCode: data.qpdCode ? data.qpdCode.trim() : undefined,
        expectedStudents: Number(data.expectedStudents) || 25,
        actualEnrolled: Number(data.expectedStudents) || 25,
        academicYear,
        sessionName,
      };
      onUpdateTimetable([...timetable, newEntry]);
    } else if (modalState.mode === "edit" && modalState.entry) {
      onUpdateTimetable(
        timetable.map((t) =>
          t.id === modalState.entry?.id
            ? {
                ...t,
                examDate: data.examDate.trim(),
                slot: data.slot,
                courseCode: data.courseCode,
                classCode: data.classCode || undefined,
                subjectCode: data.subjectCode,
                subjectName: data.subjectName,
                qpdCode: data.qpdCode ? data.qpdCode.trim() : undefined,
                expectedStudents: Number(data.expectedStudents) || t.expectedStudents,
                actualEnrolled: Number(data.expectedStudents) || t.actualEnrolled,
              }
            : t
        )
      );
    }
    setModalState({ isOpen: false, mode: "add", entry: null });
  };

  const handleDeleteSelected = () => {
    if (!selectedId) return;
    onUpdateTimetable(timetable.filter((t) => t.id !== selectedId));
    setSelectedId(null);
  };

  return (
    <div className="space-y-4 animate-fadeIn">
      {/* 1. TOP HEADER & KPI METRICS */}
      <div className="p-4 rounded-2xl border border-slate-800 bg-[#0d121c] space-y-4 shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div>
            <h2 className="text-base font-black text-white flex items-center gap-2">
              <Calendar size={18} className="text-cyan-400" />
              <span>SPPU Consolidated Multi-Course Examination Timetable</span>
            </h2>
            <p className="text-xs text-gray-400">
              Combines University course-wise timetables into daily Morning & Afternoon sessions for center coordination
            </p>
          </div>

          <button
            onClick={() => setModalState({ isOpen: true, mode: "add", entry: null })}
            className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-lg shadow-cyan-900/30 transition hover:scale-[1.02] shrink-0"
          >
            <Plus size={14} /> Add Exam Paper to Schedule
          </button>
        </div>

        {/* Quick KPI Stat Tiles */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3 rounded-xl bg-[#111827] border border-slate-800">
            <span className="text-[10px] uppercase font-bold text-gray-400">Scheduled Sessions</span>
            <div className="text-lg font-black text-cyan-400 font-mono">{sessionGroups.length}</div>
          </div>
          <div className="p-3 rounded-xl bg-[#111827] border border-slate-800">
            <span className="text-[10px] uppercase font-bold text-gray-400">Total Paper Slots</span>
            <div className="text-lg font-black text-white font-mono">{timetable.length}</div>
          </div>
          <div className="p-3 rounded-xl bg-[#111827] border border-slate-800">
            <span className="text-[10px] uppercase font-bold text-gray-400">Morning Papers</span>
            <div className="text-lg font-black text-amber-400 font-mono">
              {timetable.filter((t) => t.slot.startsWith("MORNING")).length}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[#111827] border border-slate-800">
            <span className="text-[10px] uppercase font-bold text-gray-400">Afternoon Papers</span>
            <div className="text-lg font-black text-indigo-400 font-mono">
              {timetable.filter((t) => t.slot.startsWith("AFTERNOON")).length}
            </div>
          </div>
        </div>

        {/* Filter Controls & Search */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-2 flex-wrap">
            {/* Search Input */}
            <div className="relative w-56 sm:w-64">
              <Search size={13} className="absolute left-3 top-2.5 text-gray-400" />
              <input
                type="text"
                placeholder="Search subject, QPD, course..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-[#111827] border border-slate-700 text-xs text-white placeholder:text-gray-500 outline-none focus:border-cyan-400"
              />
            </div>

            {/* Session Slot Dropdown */}
            <select
              value={filterSlot}
              onChange={(e) => setFilterSlot(e.target.value)}
              className="px-3 py-1.5 rounded-xl bg-[#111827] border border-slate-700 text-xs font-bold text-slate-200 outline-none cursor-pointer focus:border-cyan-400"
            >
              <option value="ALL">All Slots (Morning & Afternoon)</option>
              <option value="MORNING">Morning Only (10:00 - 13:00)</option>
              <option value="AFTERNOON">Afternoon Only (14:00 - 17:00)</option>
            </select>

            {/* Course Dropdown */}
            <select
              value={filterCourse}
              onChange={(e) => setFilterCourse(e.target.value)}
              className="px-3 py-1.5 rounded-xl bg-[#111827] border border-slate-700 text-xs font-bold text-slate-200 outline-none cursor-pointer focus:border-cyan-400"
            >
              <option value="ALL">All Programmes</option>
              {courses.map((c) => (
                <option key={c.code} value={c.shortName}>
                  {c.shortName}
                </option>
              ))}
            </select>
          </div>

          <div className="text-xs text-gray-400 font-mono">
            Showing <strong className="text-cyan-400">{sortedList.length}</strong> of {timetable.length} papers
          </div>
        </div>
      </div>

      {/* 2. CENTRALIZED COMMON ACTIONS TOOLBAR */}
      {selectedEntry && (
        <div className="p-3 px-4 rounded-xl bg-cyan-950/60 border border-cyan-500/50 flex flex-wrap items-center justify-between gap-3 text-xs shadow-lg animate-fadeIn">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-cyan-400 animate-pulse" />
            <span className="font-bold text-cyan-200">Selected Paper:</span>
            <span className="font-mono bg-cyan-900/80 px-2 py-0.5 rounded text-white font-black">
              {selectedEntry.subjectCode} — {selectedEntry.subjectName} ({selectedEntry.examDate})
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => onSetActiveExamSession(selectedEntry.examDate, selectedEntry.slot)}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs flex items-center gap-1 shadow transition"
              title="Set this paper date & slot as current terminal session"
            >
              <Play size={13} /> Activate Session
            </button>
            <button
              onClick={() => setModalState({ isOpen: true, mode: "edit", entry: selectedEntry })}
              className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs flex items-center gap-1 shadow transition"
            >
              <Edit2 size={13} /> Edit
            </button>
            <button
              onClick={handleDeleteSelected}
              className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex items-center gap-1 shadow transition"
            >
              <Trash2 size={13} /> Delete
            </button>
            <button
              onClick={() => setSelectedId(null)}
              className="px-2 py-1 rounded-lg text-gray-400 hover:text-white"
              title="Clear Selection"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* 3. MULTI-COURSE DAILY SESSION MATRIX */}
      <div className="space-y-3">
        <h3 className="text-xs font-black uppercase tracking-wider text-gray-400 flex items-center gap-2">
          <Layers size={14} className="text-cyan-400" />
          <span>Session-Wise Daily Conduction Overview</span>
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {sessionGroups.map((grp) => {
            const isActive = grp.date === activeExamDate && grp.slot === activeSlot;
            const isMorning = grp.slot.startsWith("MORNING");

            return (
              <div
                key={`${grp.date}-${grp.slot}`}
                className={`p-4 rounded-2xl border transition shadow-lg ${
                  isActive
                    ? "bg-cyan-950/30 border-cyan-500/60 shadow-cyan-900/20 ring-1 ring-cyan-500/40"
                    : "bg-[#0d121c] border-slate-800 hover:border-slate-700"
                }`}
              >
                <div className="flex items-center justify-between border-b border-slate-800 pb-2.5 mb-2.5">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-black text-sm text-white">{grp.date}</span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-black ${
                        isMorning
                          ? "bg-amber-950 text-amber-300 border border-amber-800"
                          : "bg-indigo-950 text-indigo-300 border border-indigo-800"
                      }`}
                    >
                      {isMorning ? "🌅 MORNING (10-13)" : "🌇 AFTERNOON (14-17)"}
                    </span>
                  </div>

                  <button
                    onClick={() => onSetActiveExamSession(grp.date, grp.slot)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-black flex items-center gap-1 transition ${
                      isActive
                        ? "bg-emerald-600 text-white"
                        : "bg-slate-800 text-gray-300 hover:bg-slate-700"
                    }`}
                  >
                    {isActive ? (
                      <>
                        <CheckCircle2 size={12} /> Active Now
                      </>
                    ) : (
                      <>
                        <Play size={11} /> Load Session
                      </>
                    )}
                  </button>
                </div>

                {/* Simultaneous Papers Running in this Session */}
                <div className="space-y-1.5 text-xs">
                  {grp.entries.map((entry) => (
                    <div
                      key={entry.id}
                      onClick={() => setSelectedId(selectedId === entry.id ? null : entry.id)}
                      className={`p-2 rounded-xl border flex items-center justify-between cursor-pointer transition ${
                        selectedId === entry.id
                          ? "bg-cyan-900/30 border-cyan-400 text-white"
                          : "bg-[#111827] border-slate-800/80 hover:bg-[#161f30] text-slate-300"
                      }`}
                    >
                      <div className="truncate pr-2">
                        <div className="font-bold text-white flex items-center gap-1.5">
                          <span className="font-mono text-cyan-400 font-black">{entry.subjectCode}</span>
                          <span className="truncate">{entry.subjectName}</span>
                        </div>
                        <div className="text-[10px] text-gray-400 flex items-center gap-2 mt-0.5">
                          <span className="px-1.5 rounded bg-slate-800 font-bold text-gray-300">
                            {entry.courseCode}
                          </span>
                          {entry.qpdCode && (
                            <span className="font-mono text-purple-300">QPD: {entry.qpdCode}</span>
                          )}
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <span className="text-xs font-mono font-black text-amber-400">
                          {entry.expectedStudents}
                        </span>
                        <span className="text-[10px] text-gray-500 block">students</span>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Footer Load Projection */}
                <div className="mt-3 pt-2 border-t border-slate-800 flex items-center justify-between text-[11px] text-gray-400">
                  <span>
                    Total: <strong className="text-white font-mono">{grp.totalStudents} Candidates</strong>
                  </span>
                  <span>
                    Est. Blocks:{" "}
                    <strong className="text-cyan-400 font-mono">
                      {Math.ceil(grp.totalStudents / 25)} Blocks
                    </strong>
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 4. MASTER SCHEDULE TABLE WITH COLUMN HEADER SORTING */}
      <div className="rounded-2xl border border-slate-800 bg-[#0d121c] overflow-hidden shadow-2xl">
        <div className="p-3 px-4 border-b border-slate-800 bg-[#111827] flex items-center justify-between">
          <span className="text-xs font-bold text-white uppercase tracking-wider">
            All Examination Papers ({sortedList.length})
          </span>
          <span className="text-[11px] text-gray-400">
            Click table headers to sort • Click row to select
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-800 bg-[#0b0f17] text-gray-400 font-bold uppercase text-[10px] tracking-wider select-none">
                <th className="py-3 px-3 w-10 text-center">#</th>
                <th
                  onClick={() => toggleSort("examDate")}
                  className="py-3 px-3 w-28 cursor-pointer hover:text-white transition"
                >
                  <div className="flex items-center">
                    <span>Date</span>
                    <SortIndicator active={sortKey === "examDate"} direction={sortDir} />
                  </div>
                </th>
                <th
                  onClick={() => toggleSort("slot")}
                  className="py-3 px-3 w-36 cursor-pointer hover:text-white transition"
                >
                  <div className="flex items-center">
                    <span>Session Slot</span>
                    <SortIndicator active={sortKey === "slot"} direction={sortDir} />
                  </div>
                </th>
                <th
                  onClick={() => toggleSort("courseCode")}
                  className="py-3 px-3 w-28 cursor-pointer hover:text-white transition"
                >
                  <div className="flex items-center">
                    <span>Course</span>
                    <SortIndicator active={sortKey === "courseCode"} direction={sortDir} />
                  </div>
                </th>
                <th
                  onClick={() => toggleSort("subjectCode")}
                  className="py-3 px-3 w-28 cursor-pointer hover:text-white transition"
                >
                  <div className="flex items-center">
                    <span>Paper Code</span>
                    <SortIndicator active={sortKey === "subjectCode"} direction={sortDir} />
                  </div>
                </th>
                <th
                  onClick={() => toggleSort("subjectName")}
                  className="py-3 px-3 cursor-pointer hover:text-white transition"
                >
                  <div className="flex items-center">
                    <span>Subject / Paper Name</span>
                    <SortIndicator active={sortKey === "subjectName"} direction={sortDir} />
                  </div>
                </th>
                <th
                  onClick={() => toggleSort("qpdCode")}
                  className="py-3 px-3 w-24 cursor-pointer hover:text-white transition"
                >
                  <div className="flex items-center">
                    <span>QPD Code</span>
                    <SortIndicator active={sortKey === "qpdCode"} direction={sortDir} />
                  </div>
                </th>
                <th
                  onClick={() => toggleSort("expectedStudents")}
                  className="py-3 px-3 w-24 text-right cursor-pointer hover:text-white transition"
                >
                  <div className="flex items-center justify-end">
                    <span>Candidates</span>
                    <SortIndicator active={sortKey === "expectedStudents"} direction={sortDir} />
                  </div>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {sortedList.map((entry) => {
                const isSelected = selectedId === entry.id;
                const isMorning = entry.slot.startsWith("MORNING");

                return (
                  <tr
                    key={entry.id}
                    onClick={() => setSelectedId(isSelected ? null : entry.id)}
                    className={`cursor-pointer transition ${
                      isSelected
                        ? "bg-cyan-950/40 text-white font-medium"
                        : "hover:bg-[#161f30] text-slate-300"
                    }`}
                  >
                    <td className="py-2.5 px-3 text-center">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => {}}
                        className="rounded border-slate-700 bg-slate-900 text-cyan-500 cursor-pointer"
                      />
                    </td>
                    <td className="py-2.5 px-3 font-mono font-bold text-cyan-400">
                      {entry.examDate}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          isMorning
                            ? "bg-amber-950 text-amber-300 border border-amber-800"
                            : "bg-indigo-950 text-indigo-300 border border-indigo-800"
                        }`}
                      >
                        {isMorning ? "🌅 MORNING" : "🌇 AFTERNOON"}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-800 text-slate-300 border border-slate-700">
                        {entry.courseCode}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono font-bold text-purple-400">
                      {entry.subjectCode}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-white">{entry.subjectName}</td>
                    <td className="py-2.5 px-3 font-mono text-gray-400">{entry.qpdCode || "—"}</td>
                    <td className="py-2.5 px-3 text-right font-mono font-black text-amber-400">
                      {entry.expectedStudents}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* CRUD Modal with Dropdowns */}
      <UnifiedCrudModal
        isOpen={modalState.isOpen}
        mode={modalState.mode}
        title={`${modalState.mode === "add" ? "Schedule" : "Edit"} University Exam Paper`}
        fields={formFields}
        initialData={modalState.entry || {}}
        onSave={handleSaveModal}
        onClose={() => setModalState({ isOpen: false, mode: "add", entry: null })}
      />
    </div>
  );
}
