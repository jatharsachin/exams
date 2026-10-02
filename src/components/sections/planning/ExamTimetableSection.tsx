// src/components/sections/planning/ExamTimetableSection.tsx
"use client";

import React, { useState, useMemo, useRef } from "react";
import {
  Calendar,
  Plus,
  Edit2,
  Trash2,
  CheckCircle2,
  Search,
  Play,
  Printer,
  Sparkles,
  Check,
  Download,
  Grid3X3,
  BookmarkCheck,
  Upload,
  FileSpreadsheet,
} from "lucide-react";
import {
  DailySlotType,
  ExamScheduleEntry,
  MasterCourse,
  MasterClass,
  MasterSubject,
} from "@/lib/sample-data";
import { StudentCandidate } from "@/lib/seating-engine";
import {
  checkExamScheduleDependency,
  DependencyCheckResult,
} from "@/lib/dependency-checker";
import {
  parseTimetableUpload,
  downloadTimetableTemplate,
} from "@/lib/sppu-file-utils";
import DependencyBlockedModal from "@/components/DependencyBlockedModal";

interface ExamTimetableSectionProps {
  timetable: ExamScheduleEntry[];
  onUpdateTimetable: (entries: ExamScheduleEntry[]) => void;
  activeExamDate: string;
  activeSlot: DailySlotType;
  onSetActiveExamSession: (date: string, slot: DailySlotType) => void;
  courses: MasterCourse[];
  classes: MasterClass[];
  subjects: MasterSubject[];
  students?: StudentCandidate[];
  academicYear: string;
  sessionName: string;
  isDarkMode?: boolean;
}

// Days of week helper
function getDayOfWeek(dateStr: string): string {
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return "EXAM DAY";
    const days = [
      "SUNDAY",
      "MONDAY",
      "TUESDAY",
      "WEDNESDAY",
      "THURSDAY",
      "FRIDAY",
      "SATURDAY",
    ];
    return days[d.getDay()];
  } catch {
    return "EXAM DAY";
  }
}

// Format date into DD.MM.YYYY
function formatDateDisplay(dateStr: string): string {
  if (!dateStr) return "";
  const parts = dateStr.split("-");
  if (parts.length === 3) {
    return `${parts[2]}.${parts[1]}.${parts[0]}`;
  }
  return dateStr;
}

export default function ExamTimetableSection({
  timetable,
  onUpdateTimetable,
  activeExamDate,
  activeSlot,
  onSetActiveExamSession,
  courses,
  subjects,
  students = [],
  academicYear,
  sessionName,
}: ExamTimetableSectionProps) {
  // 2-Tab Navigation: "main" (Schedule Paper Entry & Combiner Form) | "records" (Consolidated Matrix)
  const [subTab, setSubTab] = useState<"main" | "records">("records");

  // Filter in Records view
  const [sessionFilter, setSessionFilter] = useState<"ALL" | "MORNING" | "AFTERNOON">("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [blockDivisor, setBlockDivisor] = useState<number>(30); // 30 students per block
  const [collegeHeader] = useState({
    university: "Savitribai Phule Pune University, Pune",
    college: "Hon.Balasaheb Jadhav Arts, Commerce & Science College Ale",
    taluka: "Tal- Junnar, Dist- Pune 412411",
    examHeading: "UNIVERSITY EXAM MARCH / APRIL 2024 TIME TABLE",
  });

  // Referential Integrity Dependency Modal
  const [blockedResult, setBlockedResult] = useState<DependencyCheckResult | null>(null);

  // Form State for "Main" Tab
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formState, setFormState] = useState({
    examDate: activeExamDate || "2024-04-23",
    slot: activeSlot || ("MORNING (10:00 - 13:00)" as DailySlotType),
    timeRange: "10.00am to 12.00pm",
    courseCode: "B.SC.",
    pattern: "2019",
    sem: "VI",
    subjectCode: "36131",
    subjectName: "CH-601 PHYSICAL CHEMISTRY -II",
    expectedStudents: 54,
    qpdCode: "",
  });

  // Form Success / Feedback Alert
  const [formFeedback, setFormFeedback] = useState<string | null>(null);
  const importFileRef = useRef<HTMLInputElement>(null);
  const [importFeedback, setImportFeedback] = useState<string | null>(null);

  // Bulk import of SPPU course-wise timetable sheets (Excel/CSV)
  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buffer = await file.arrayBuffer();
      const { entries, errors } = parseTimetableUpload(buffer);
      if (entries.length > 0) {
        const existingKeys = new Set(
          timetable.map(
            (t) =>
              `${t.examDate}|${t.slot}|${t.subjectCode.trim().toUpperCase()}|${t.courseCode.trim().toUpperCase()}`,
          ),
        );
        // Course is part of the key: the same paper code can legitimately run
        // for two different courses in the same session.
        const fresh = entries.filter(
          (en) =>
            !existingKeys.has(
              `${en.examDate}|${en.slot}|${en.subjectCode.trim().toUpperCase()}|${en.courseCode.trim().toUpperCase()}`,
            ),
        );
        const duplicates = entries.length - fresh.length;
        if (fresh.length > 0) {
          onUpdateTimetable([...timetable, ...fresh]);
        }
        setImportFeedback(
          `Imported ${fresh.length} paper(s)` +
            (duplicates > 0 ? `, skipped ${duplicates} duplicate(s)` : "") +
            (errors.length
              ? ` — ${errors.length} warning(s): ${errors[0]}`
              : ""),
        );
      } else {
        setImportFeedback(errors[0] || "No rows found in the file.");
      }
    } catch {
      setImportFeedback("Could not read file. Please upload .xlsx or .csv.");
    }
    e.target.value = "";
  };

  // Quick Time presets
  const timePresets = [
    { label: "Morning 2h (10-12)", value: "10.00am to 12.00pm", slot: "MORNING (10:00 - 13:00)" },
    { label: "Morning 2.5h (10-12:30)", value: "10.00am to 12.30pm", slot: "MORNING (10:00 - 13:00)" },
    { label: "Morning 3h (10-01:00)", value: "10.00am to 01.00pm", slot: "MORNING (10:00 - 13:00)" },
    { label: "Afternoon 2h (2-4)", value: "02.00pm to 04.00pm", slot: "AFTERNOON (14:00 - 17:00)" },
    { label: "Afternoon 2.5h (2-4:30)", value: "02.00pm to 04.30pm", slot: "AFTERNOON (14:00 - 17:00)" },
    { label: "Afternoon 3h (2-5)", value: "02.00pm to 05.00pm", slot: "AFTERNOON (14:00 - 17:00)" },
  ];

  // When subject changes, auto-suggest name, course, and semester
  const handleSubjectChange = (code: string) => {
    const foundSub = subjects.find((s) => s.subjectCode === code);
    if (foundSub) {
      setFormState((prev) => ({
        ...prev,
        subjectCode: code,
        subjectName: foundSub.name,
        courseCode: foundSub.courseCode || prev.courseCode,
        sem: foundSub.semester || prev.sem,
        pattern: foundSub.pattern || prev.pattern,
      }));
    } else {
      setFormState((prev) => ({ ...prev, subjectCode: code }));
    }
  };

  // Reset Form
  const handleResetForm = () => {
    setEditingId(null);
    setFormFeedback(null);
    setFormState({
      examDate: activeExamDate || "2024-04-23",
      slot: activeSlot || "MORNING (10:00 - 13:00)",
      timeRange: "10.00am to 12.00pm",
      courseCode: "B.SC.",
      pattern: "2019",
      sem: "VI",
      subjectCode: "",
      subjectName: "",
      expectedStudents: 30,
      qpdCode: "",
    });
  };

  // Load entry into form for editing
  const handleEditEntry = (entry: ExamScheduleEntry) => {
    setEditingId(entry.id);
    setFormState({
      examDate: entry.examDate,
      slot: entry.slot,
      timeRange: entry.timeRange || (entry.slot.includes("MORNING") ? "10.00am to 12.00pm" : "02.00pm to 04.00pm"),
      courseCode: entry.courseCode,
      pattern: entry.pattern || "2019",
      sem: entry.sem || "VI",
      subjectCode: entry.subjectCode,
      subjectName: entry.subjectName,
      expectedStudents: entry.actualEnrolled || entry.expectedStudents,
      qpdCode: entry.qpdCode || "",
    });
    setSubTab("main");
    setFormFeedback(`Loaded "${entry.subjectName}" for editing.`);
  };

  // Save entry (Add or Update)
  const handleSaveEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.examDate || !formState.subjectName || !formState.courseCode) {
      alert("Please fill in Date, Course, and Subject Name.");
      return;
    }

    const dayName = getDayOfWeek(formState.examDate);

    if (editingId) {
      // Check referential integrity before updating if subject or date changed
      const oldEntry = timetable.find((t) => t.id === editingId);
      if (
        oldEntry &&
        (oldEntry.subjectCode !== formState.subjectCode ||
          oldEntry.examDate !== formState.examDate ||
          oldEntry.slot !== formState.slot)
      ) {
        const depResult = checkExamScheduleDependency(oldEntry, { students }, "edit");
        if (depResult.isBlocked) {
          setBlockedResult(depResult);
          return;
        }
      }

      const updated = timetable.map((t) =>
        t.id === editingId
          ? {
              ...t,
              examDate: formState.examDate,
              dayOfWeek: dayName,
              slot: formState.slot,
              timeRange: formState.timeRange,
              courseCode: formState.courseCode,
              pattern: formState.pattern,
              sem: formState.sem,
              subjectCode: formState.subjectCode,
              subjectName: formState.subjectName,
              expectedStudents: Number(formState.expectedStudents) || 30,
              actualEnrolled: Number(formState.expectedStudents) || 30,
              qpdCode: formState.qpdCode ? formState.qpdCode.trim() : undefined,
            }
          : t
      );
      onUpdateTimetable(updated);
      setFormFeedback(`Exam paper "${formState.subjectName}" updated successfully!`);
    } else {
      // Add new
      const newEntry: ExamScheduleEntry = {
        id: `tt-${Date.now()}`,
        examDate: formState.examDate,
        dayOfWeek: dayName,
        slot: formState.slot,
        timeRange: formState.timeRange,
        courseCode: formState.courseCode,
        pattern: formState.pattern,
        sem: formState.sem,
        subjectCode: formState.subjectCode || `SUB-${Math.floor(1000 + Math.random() * 9000)}`,
        subjectName: formState.subjectName,
        expectedStudents: Number(formState.expectedStudents) || 30,
        actualEnrolled: Number(formState.expectedStudents) || 30,
        qpdCode: formState.qpdCode ? formState.qpdCode.trim() : undefined,
        academicYear,
        sessionName,
      };
      onUpdateTimetable([...timetable, newEntry]);
      setFormFeedback(`New paper "${newEntry.subjectName}" added to the combined timetable!`);
    }

    // Auto-advance or keep state
    setTimeout(() => setFormFeedback(null), 4000);
  };

  // Delete entry with referential integrity verification
  const handleDeleteEntry = (entry: ExamScheduleEntry) => {
    const depResult = checkExamScheduleDependency(entry, { students }, "delete");
    if (depResult.isBlocked) {
      setBlockedResult(depResult);
      return;
    }

    if (confirm(`Are you sure you want to delete "${entry.subjectName}" (${entry.courseCode}) from the timetable?`)) {
      onUpdateTimetable(timetable.filter((t) => t.id !== entry.id));
      if (editingId === entry.id) {
        handleResetForm();
      }
    }
  };

  // Auto-Generate Consolidated Timetable Matrix directly from Master Subjects & Enrolled Students
  const handleAutoGenerateFromMasters = () => {
    if (!subjects || subjects.length === 0) {
      alert("No subjects found in Master Subjects. Please populate subjects first.");
      return;
    }

    const theorySubjects = subjects.filter(
      (s) => s.componentType === "THEORY" || !s.componentType || s.subjectType?.includes("Theory")
    );

    if (theorySubjects.length === 0) {
      alert("No theory subjects found in Master Subjects.");
      return;
    }

    const baseDate = activeExamDate || "2024-04-23";
    const startDate = new Date(baseDate);

    const subjectsPerCourse: Record<string, MasterSubject[]> = {};
    theorySubjects.forEach((sub) => {
      const c = sub.courseCode || "General";
      if (!subjectsPerCourse[c]) subjectsPerCourse[c] = [];
      subjectsPerCourse[c].push(sub);
    });

    const courseCodes = Object.keys(subjectsPerCourse);
    const maxPapers = Math.max(...Object.values(subjectsPerCourse).map((arr) => arr.length), 1);
    const generated: ExamScheduleEntry[] = [];

    for (let pIdx = 0; pIdx < maxPapers; pIdx++) {
      const curDate = new Date(startDate);
      curDate.setDate(curDate.getDate() + pIdx * 2);
      if (curDate.getDay() === 0) {
        curDate.setDate(curDate.getDate() + 1);
      }
      const dateStr = curDate.toISOString().split("T")[0];
      const dayName = getDayOfWeek(dateStr);

      courseCodes.forEach((course, cIdx) => {
        const sub = subjectsPerCourse[course]?.[pIdx];
        if (!sub) return;

        const isMorning = cIdx % 2 === 0 || course.includes("COMP") || course.includes("B.COM");
        const slotName: DailySlotType = isMorning ? "MORNING (10:00 - 13:00)" : "AFTERNOON (14:00 - 17:00)";
        const timeRangeStr = isMorning ? "10.00am to 12.00pm" : "02.00pm to 04.00pm";

        const enrolledCount = students
          ? students.filter(
              (st) =>
                st.subjectCode === sub.subjectCode ||
                st.subjectName?.toLowerCase() === sub.name?.toLowerCase() ||
                st.courseCode === sub.courseCode
            ).length
          : 0;

        const finalCount = enrolledCount > 0 ? enrolledCount : (sub.credit ? Math.round(sub.credit * 15) : 30);

        generated.push({
          id: `tt-auto-${sub.subjectCode}-${dateStr}-${cIdx}`,
          examDate: dateStr,
          dayOfWeek: dayName,
          slot: slotName,
          timeRange: timeRangeStr,
          courseCode: sub.courseCode || course,
          pattern: sub.pattern || "2019",
          sem: sub.semester || "VI",
          subjectCode: sub.subjectCode,
          subjectName: sub.name,
          expectedStudents: finalCount,
          actualEnrolled: finalCount,
          qpdCode: `Q-${sub.subjectCode}`,
          academicYear: "2026-2027",
          sessionName: "Summer Session (Mar/Apr 2026)",
        });
      });
    }

    onUpdateTimetable(generated);
    setSubTab("records");
    setFormFeedback(`⚡ Successfully auto-generated consolidated timetable with ${generated.length} papers across ${maxPapers} dates from Master Subjects!`);
  };

  // Filtered entries for Records view
  const filteredEntries = useMemo(() => {
    return timetable.filter((entry) => {
      // Session filter
      if (sessionFilter === "MORNING" && !entry.slot.includes("MORNING")) return false;
      if (sessionFilter === "AFTERNOON" && !entry.slot.includes("AFTERNOON")) return false;

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matches =
          entry.subjectName.toLowerCase().includes(q) ||
          entry.subjectCode.toLowerCase().includes(q) ||
          entry.courseCode.toLowerCase().includes(q) ||
          entry.examDate.includes(q) ||
          (entry.timeRange && entry.timeRange.toLowerCase().includes(q)) ||
          (entry.pattern && entry.pattern.toLowerCase().includes(q));
        if (!matches) return false;
      }

      return true;
    });
  }, [timetable, sessionFilter, searchQuery]);

  // Group entries by Date, then calculate rowspans and total students / total blocks
  const dateGroups = useMemo(() => {
    // Group by Date
    const map = new Map<string, ExamScheduleEntry[]>();
    filteredEntries.forEach((e) => {
      const list = map.get(e.examDate) || [];
      list.push(e);
      map.set(e.examDate, list);
    });

    // Sort dates ascending
    const sortedDates = Array.from(map.keys()).sort();

    return sortedDates.map((date) => {
      const entries = map.get(date) || [];

      // Sort entries by slot (MORNING first), then timeRange, then courseCode
      entries.sort((a, b) => {
        if (a.slot !== b.slot) {
          return a.slot.includes("MORNING") ? -1 : 1;
        }
        const trA = a.timeRange || "";
        const trB = b.timeRange || "";
        if (trA !== trB) return trA.localeCompare(trB);
        return a.courseCode.localeCompare(b.courseCode);
      });

      const dayName = entries[0]?.dayOfWeek || getDayOfWeek(date);
      const formattedDate = formatDateDisplay(date);
      const totalStudents = entries.reduce(
        (sum, e) => sum + (e.actualEnrolled || e.expectedStudents || 0),
        0
      );
      const totalBlocks = Math.ceil(totalStudents / (blockDivisor || 30));

      // Calculate timeRange sub-groups for rowSpan
      const timeGroups: {
        timeRange: string;
        items: ExamScheduleEntry[];
      }[] = [];

      entries.forEach((item) => {
        const tr = item.timeRange || (item.slot.includes("MORNING") ? "10.00am to 12.00pm" : "02.00pm to 04.00pm");
        const lastGroup = timeGroups[timeGroups.length - 1];
        if (lastGroup && lastGroup.timeRange === tr) {
          lastGroup.items.push(item);
        } else {
          timeGroups.push({ timeRange: tr, items: [item] });
        }
      });

      return {
        date,
        dayName,
        formattedDate,
        dateLabel: `${dayName}\n${formattedDate}`,
        entries,
        totalStudents,
        totalBlocks,
        timeGroups,
        rowCount: entries.length,
      };
    });
  }, [filteredEntries, blockDivisor]);

  // Overall statistics
  const stats = useMemo(() => {
    const totalDays = dateGroups.length;
    const totalPapers = filteredEntries.length;
    const peakStudents = dateGroups.reduce((max, g) => Math.max(max, g.totalStudents), 0);
    const maxBlocks = dateGroups.reduce((max, g) => Math.max(max, g.totalBlocks), 0);
    return { totalDays, totalPapers, peakStudents, maxBlocks };
  }, [dateGroups, filteredEntries]);

  // CSV Export matching the exact university format
  const handleExportCSV = () => {
    const headers = [
      "DATE",
      "TIME",
      "COURSE",
      "PATTERN",
      "SEM",
      "PAPER CODE",
      "SUBJECT",
      "TOTAL STUDENTS",
      "TOTAL",
      "TOTAL BLOCK",
    ];

    const rows: string[][] = [];
    dateGroups.forEach((group) => {
      group.entries.forEach((entry, idx) => {
        rows.push([
          idx === 0 ? `"${group.dayName} ${group.formattedDate}"` : `""`,
          `"${entry.timeRange || (entry.slot.includes("MORNING") ? "10.00am to 12.00pm" : "02.00pm to 04.00pm")}"`,
          `"${entry.courseCode}"`,
          `"${entry.pattern || "2019"}"`,
          `"${entry.sem || "VI"}"`,
          `"${entry.subjectCode}"`,
          `"${entry.subjectName.replace(/"/g, '""')}"`,
          String(entry.actualEnrolled || entry.expectedStudents),
          idx === 0 ? String(group.totalStudents) : `""`,
          idx === 0 ? String(group.totalBlocks) : `""`,
        ]);
      });
    });

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [
        `"${collegeHeader.university}"`,
        `"${collegeHeader.college}"`,
        `"${collegeHeader.taluka}"`,
        `"${collegeHeader.examHeading} (${sessionFilter === "ALL" ? "All Sessions" : sessionFilter + " Session"})"`,
        "",
        headers.join(","),
        ...rows.map((r) => r.join(",")),
      ].join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute(
      "download",
      `SPPU_Combined_Timetable_${sessionFilter.toLowerCase()}_${Date.now()}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Trigger Print
  const handlePrintTimetable = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* 1. Header with Title and 2-Tab Navigation */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-slate-700/60">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-blue-600/20 text-blue-400 border border-blue-500/30">
              <Calendar className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
                <span>University Consolidated Timetable</span>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 font-semibold">
                  Multi-Course Combiner
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                Combine individual university course timetables into unified Date, Morning & Afternoon session blocks with automated student totals.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={handleAutoGenerateFromMasters}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white text-xs font-black shadow-lg shadow-amber-950/40 transition transform active:scale-95"
            title="Auto-builds complete multi-course university exam timetable from Master Subjects & Enrolled Students"
          >
            <Sparkles size={14} />
            <span>Auto-Generate from Masters</span>
          </button>

          {/* 2-Tab [ Main (Schedule Entry Form) | Records (University Combined Table) ] */}
          <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-900/90 border border-slate-700/80 shadow-inner">
            <button
              onClick={() => setSubTab("main")}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition ${
                subTab === "main"
                  ? "bg-blue-600 text-white shadow-md"
                  : "text-slate-400 hover:text-white hover:bg-slate-800/60"
              }`}
            >
              <Plus size={14} />
              <span>Main (Schedule Paper)</span>
              {editingId && (
                <span className="h-2 w-2 rounded-full bg-amber-400 animate-ping" />
              )}
            </button>

            <button
              onClick={() => setSubTab("records")}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition ${
                subTab === "records"
                  ? "bg-blue-600 text-white shadow-md"
                  : "text-slate-400 hover:text-white hover:bg-slate-800/60"
              }`}
            >
              <Grid3X3 size={14} />
              <span>Records (Combined Timetable)</span>
              <span className="px-1.5 py-0.2 rounded-full bg-slate-800 text-[10px] text-slate-300">
                {timetable.length}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: MAIN - SCHEDULE PAPER ENTRY & MULTI-COURSE COMBINER FORM           */}
      {/* ========================================================================= */}
      {subTab === "main" && (
        <div className="space-y-6">
          {formFeedback && (
            <div className="flex items-center gap-2 p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs animate-fadeIn">
              <CheckCircle2 size={16} className="shrink-0" />
              <span>{formFeedback}</span>
            </div>
          )}

          <div className="rounded-2xl border border-slate-700/80 bg-slate-900/90 shadow-xl overflow-hidden">
            <div className="p-4 border-b border-slate-700/70 bg-slate-800/40 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-blue-500" />
                <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                  {editingId ? "Edit Scheduled Exam Paper" : "Schedule New Paper into University Timetable"}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleResetForm}
                  className="px-3 py-1 text-xs text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition"
                >
                  Clear Form
                </button>
                <button
                  type="button"
                  onClick={() => setSubTab("records")}
                  className="px-3 py-1 text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg transition font-medium"
                >
                  View Matrix →
                </button>
              </div>
            </div>

            <form onSubmit={handleSaveEntry} className="p-6 space-y-6">
              {/* Row 1: Date, Day Preview & Session Slot */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-rose-400 uppercase tracking-wider mb-1.5">
                    Examination Date *
                  </label>
                  <input
                    type="date"
                    value={formState.examDate}
                    onChange={(e) => setFormState({ ...formState, examDate: e.target.value })}
                    required
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 focus:border-blue-500 text-xs text-white outline-none"
                  />
                  <p className="mt-1 text-[11px] text-slate-400">
                    Day: <span className="font-semibold text-blue-400">{getDayOfWeek(formState.examDate)}</span> ({formatDateDisplay(formState.examDate)})
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-rose-400 uppercase tracking-wider mb-1.5">
                    University Session Slot *
                  </label>
                  <select
                    value={formState.slot}
                    onChange={(e) =>
                      setFormState({
                        ...formState,
                        slot: e.target.value as DailySlotType,
                        timeRange: e.target.value.includes("MORNING")
                          ? "10.00am to 12.00pm"
                          : "02.00pm to 04.00pm",
                      })
                    }
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 focus:border-blue-500 text-xs text-white outline-none font-semibold"
                  >
                    <option value="MORNING (10:00 - 13:00)">Morning Session (10:00 - 13:00)</option>
                    <option value="AFTERNOON (14:00 - 17:00)">Afternoon Session (14:00 - 17:00)</option>
                  </select>
                  <p className="mt-1 text-[11px] text-slate-400">
                    As printed on SPPU Central Timetable notification
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-rose-400 uppercase tracking-wider mb-1.5">
                    Paper Timing Interval *
                  </label>
                  <input
                    type="text"
                    value={formState.timeRange}
                    onChange={(e) => setFormState({ ...formState, timeRange: e.target.value })}
                    placeholder="e.g. 10.00am to 12.00pm"
                    required
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 focus:border-blue-500 text-xs text-white outline-none"
                  />
                  {/* Quick Timing Chips */}
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {timePresets
                      .filter((tp) => (formState.slot.includes("MORNING") ? tp.slot.includes("MORNING") : tp.slot.includes("AFTERNOON")))
                      .map((tp) => (
                        <button
                          key={tp.value}
                          type="button"
                          onClick={() => setFormState({ ...formState, timeRange: tp.value })}
                          className={`px-2 py-0.5 rounded text-[10px] font-medium transition ${
                            formState.timeRange === tp.value
                              ? "bg-blue-600 text-white font-bold"
                              : "bg-slate-800 text-slate-400 hover:text-white"
                          }`}
                        >
                          {tp.value}
                        </button>
                      ))}
                  </div>
                </div>
              </div>

              {/* Row 2: Course, Pattern, Semester & Paper Code */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-bold text-rose-400 uppercase tracking-wider mb-1.5">
                    Course / Degree *
                  </label>
                  <select
                    value={formState.courseCode}
                    onChange={(e) => setFormState({ ...formState, courseCode: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 focus:border-blue-500 text-xs text-white outline-none font-bold"
                  >
                    <option value="B.SC.">B.SC.</option>
                    <option value="B.SC. (COMP)">B.SC. (COMP)</option>
                    <option value="B.A.">B.A.</option>
                    <option value="B.COM.">B.COM.</option>
                    <option value="B.B.A. CA">B.B.A. CA</option>
                    <option value="M.SC.">M.SC.</option>
                    <option value="M.COM.">M.COM.</option>
                    {courses.map((c) => (
                      <option key={c.id} value={c.shortName}>
                        {c.shortName} ({c.name})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-rose-400 uppercase tracking-wider mb-1.5">
                    Curriculum Pattern *
                  </label>
                  <input
                    type="text"
                    value={formState.pattern}
                    onChange={(e) => setFormState({ ...formState, pattern: e.target.value })}
                    placeholder="e.g. 2019 or 2024 NEP"
                    required
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 focus:border-blue-500 text-xs text-white outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-rose-400 uppercase tracking-wider mb-1.5">
                    Semester Roman *
                  </label>
                  <select
                    value={formState.sem}
                    onChange={(e) => setFormState({ ...formState, sem: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 focus:border-blue-500 text-xs text-white outline-none font-bold"
                  >
                    {["I", "II", "III", "IV", "V", "VI", "VII", "VIII"].map((sm) => (
                      <option key={sm} value={sm}>
                        Semester {sm}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-rose-400 uppercase tracking-wider mb-1.5">
                    SPPU Paper Code *
                  </label>
                  <input
                    type="text"
                    value={formState.subjectCode}
                    onChange={(e) => handleSubjectChange(e.target.value)}
                    placeholder="e.g. 36131, 36001, 502-CA"
                    required
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 focus:border-blue-500 text-xs text-white outline-none font-mono font-bold text-amber-400"
                  />
                </div>
              </div>

              {/* Row 3: Subject Name (Full Width), Expected Students & QPD Code */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                <div className="md:col-span-8">
                  <label className="block text-xs font-bold text-rose-400 uppercase tracking-wider mb-1.5">
                    Subject / Paper Title (Full Name) *
                  </label>
                  <input
                    type="text"
                    value={formState.subjectName}
                    onChange={(e) => setFormState({ ...formState, subjectName: e.target.value })}
                    placeholder="e.g. CH-601 PHYSICAL CHEMISTRY -II"
                    required
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 focus:border-blue-500 text-xs text-white outline-none font-semibold uppercase"
                  />
                  {/* Subject Master suggestions */}
                  <div className="mt-1 flex items-center gap-1.5 overflow-x-auto text-[11px] text-slate-400">
                    <span className="shrink-0 text-slate-500">Auto-fill from Master:</span>
                    {subjects.slice(0, 5).map((sub) => (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => handleSubjectChange(sub.subjectCode)}
                        className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 truncate max-w-[140px]"
                      >
                        {sub.subjectCode} - {sub.name}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-bold text-rose-400 uppercase tracking-wider mb-1.5">
                    Total Students *
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={formState.expectedStudents}
                    onChange={(e) =>
                      setFormState({ ...formState, expectedStudents: Number(e.target.value) || 0 })
                    }
                    required
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 focus:border-blue-500 text-xs text-white outline-none font-bold text-emerald-400"
                  />
                  <p className="mt-1 text-[10px] text-slate-400">
                    Appearing students
                  </p>
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                    QPD Delivery Code
                  </label>
                  <input
                    type="text"
                    value={formState.qpdCode}
                    onChange={(e) => setFormState({ ...formState, qpdCode: e.target.value })}
                    placeholder="e.g. Q-8901"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 focus:border-blue-500 text-xs text-white outline-none"
                  />
                </div>
              </div>

              {/* Form Action Buttons */}
              <div className="flex items-center justify-between pt-4 border-t border-slate-800">
                <div className="text-xs text-slate-400">
                  Total blocks needed for this paper alone:{" "}
                  <span className="font-bold text-white">
                    {Math.ceil((formState.expectedStudents || 0) / (blockDivisor || 30))} blocks
                  </span>{" "}
                  (at {blockDivisor} per block)
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleResetForm}
                    className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition"
                  >
                    Reset Form
                  </button>
                  <button
                    type="submit"
                    className="flex items-center gap-2 px-6 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-bold shadow-lg shadow-blue-500/25 transition"
                  >
                    <Check size={15} />
                    <span>{editingId ? "Update Exam Entry" : "Add to Timetable Matrix"}</span>
                  </button>
                </div>
              </div>
            </form>
          </div>

          {/* Quick Guidance Box */}
          <div className="p-4 rounded-2xl bg-blue-950/20 border border-blue-800/40 text-xs text-slate-300 space-y-2">
            <div className="flex items-center gap-2 text-blue-400 font-bold">
              <BookmarkCheck size={16} />
              <span>How SPPU Multi-Course Timetable Combining Works</span>
            </div>
            <p className="text-slate-400 leading-relaxed">
              When Savitribai Phule Pune University publishes course-specific schedules (e.g. B.Sc., B.A., B.Com., B.B.A.), enter all scheduled papers for a given date. The software automatically groups them into <strong>Morning (10:00 AM)</strong> and <strong>Afternoon (02:00 PM)</strong> sessions, aggregates student loads into the merged <strong>TOTAL</strong> column, and calculates the exact classroom <strong>TOTAL BLOCK</strong> requirement needed by the college exam committee.
            </p>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: RECORDS - UNIVERSITY COMBINED TIMETABLE (EXACT MATCH TO PHOTOS)    */}
      {/* ========================================================================= */}
      {subTab === "records" && (
        <div className="space-y-6">
          {/* Top Control Bar */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-4 rounded-2xl bg-slate-900/90 border border-slate-700/80 shadow-md">
            {/* Session Filter Tabs (Morning, Afternoon, All) */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider mr-1">
                Session View:
              </span>
              <button
                onClick={() => setSessionFilter("ALL")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  sessionFilter === "ALL"
                    ? "bg-blue-600 text-white shadow-md"
                    : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                }`}
              >
                All Combined Sessions
              </button>
              <button
                onClick={() => setSessionFilter("MORNING")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  sessionFilter === "MORNING"
                    ? "bg-amber-500 text-slate-950 font-black shadow-md"
                    : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                }`}
              >
                <span>🌅 Morning Session</span>
              </button>
              <button
                onClick={() => setSessionFilter("AFTERNOON")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  sessionFilter === "AFTERNOON"
                    ? "bg-indigo-600 text-white font-black shadow-md"
                    : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                }`}
              >
                <span>🌇 Afternoon Session</span>
              </button>
            </div>

            {/* Actions: Search, Divisor, Print, Export */}
            <div className="flex flex-wrap items-center gap-2.5">
              {/* Search */}
              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Filter subject, code, course..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-48 pl-9 pr-3 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                />
              </div>

              {/* Block Divisor setting */}
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-950 border border-slate-700 text-xs text-slate-300">
                <span className="text-[11px] text-slate-400">Cap/Block:</span>
                <input
                  type="number"
                  min="10"
                  max="100"
                  value={blockDivisor}
                  onChange={(e) => setBlockDivisor(Number(e.target.value) || 30)}
                  className="w-12 bg-transparent text-center font-bold text-amber-400 focus:outline-none"
                  title="Students per Block Divisor"
                />
              </div>

              {/* Print Button */}
              <button
                onClick={handlePrintTimetable}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold transition border border-slate-700"
                title="Print Official Timetable Sheet"
              >
                <Printer size={14} />
                <span>Print Timetable</span>
              </button>

              {/* Export to CSV */}
              <button
                onClick={handleExportCSV}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition shadow-sm"
                title="Download as Excel/CSV"
              >
                <Download size={14} />
                <span>Export CSV</span>
              </button>

              {/* Bulk Import SPPU Timetable */}
              <input
                ref={importFileRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                className="hidden"
                onChange={handleImportFile}
              />
              <button
                onClick={() => importFileRef.current?.click()}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition"
                title="Bulk import course-wise SPPU timetable (DATE, SESSION, COURSE, SUB_CODE, SUB_NAME, EXPECTED)"
              >
                <Upload size={14} />
                <span>Import Excel</span>
              </button>
              <button
                onClick={downloadTimetableTemplate}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold transition border border-slate-700"
                title="Download timetable import template"
              >
                <FileSpreadsheet size={14} />
                <span>Template</span>
              </button>

              {/* Switch to Main to add paper */}
              <button
                onClick={() => {
                  handleResetForm();
                  setSubTab("main");
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition"
              >
                <Plus size={14} />
                <span>Add Paper</span>
              </button>
            </div>
          </div>

          {importFeedback && (
            <p className="text-xs font-semibold text-cyan-400">
              {importFeedback}
            </p>
          )}

          {/* Quick Summary KPIs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-700/60">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Exam Days</span>
              <p className="text-xl font-black text-white mt-0.5">{stats.totalDays} Days</p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-700/60">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Distinct Papers</span>
              <p className="text-xl font-black text-blue-400 mt-0.5">{stats.totalPapers} Papers</p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-700/60">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Peak Single-Day Load</span>
              <p className="text-xl font-black text-emerald-400 mt-0.5">{stats.peakStudents} Students</p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-700/60">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Max Concurrent Blocks</span>
              <p className="text-xl font-black text-amber-400 mt-0.5">{stats.maxBlocks} Blocks Req.</p>
            </div>
          </div>

          {/* THE OFFICIAL PRINTABLE / HIGH-PRECISION UNIVERSITY COMBINED TIMETABLE SHEET */}
          <div className="printable-timetable-sheet rounded-2xl border border-slate-700/90 bg-slate-900/95 shadow-2xl overflow-hidden print:border-black print:bg-white print:text-black">
            {/* Official University & College Letterhead */}
            <div className="p-6 text-center border-b border-slate-700/90 bg-slate-800/50 print:bg-white print:border-black print:pb-3">
              <h3 className="text-base sm:text-lg font-black tracking-tight text-white print:text-black uppercase">
                {collegeHeader.university}
              </h3>
              <h4 className="text-sm sm:text-base font-bold text-slate-200 print:text-black mt-0.5">
                {collegeHeader.college}
              </h4>
              <p className="text-xs text-slate-400 print:text-black">
                {collegeHeader.taluka}
              </p>
              <div className="mt-3 inline-block px-4 py-1 rounded-full bg-blue-500/20 text-blue-300 border border-blue-400/30 text-xs sm:text-sm font-black uppercase tracking-wider print:bg-transparent print:border-black print:text-black">
                {collegeHeader.examHeading} (
                {sessionFilter === "MORNING"
                  ? "Morning Session"
                  : sessionFilter === "AFTERNOON"
                  ? "Afternoon Session"
                  : "Combined Sessions"}
                )
              </div>
            </div>

            {/* The Unified Multi-Row Consolidated Table */}
            <div className="overflow-x-auto max-h-[700px] overflow-y-auto">
              <table className="w-full text-xs text-left border-collapse print:text-[10px]">
                <thead className="sticky top-0 z-10 shadow-xs print:static">
                  <tr className="bg-slate-800 text-slate-200 uppercase font-black tracking-wider border-b border-slate-700 print:bg-gray-100 print:text-black print:border-black">
                    <th className="py-3 px-3 border-r border-slate-700 text-center print:border-black w-28">
                      DATE
                    </th>
                    <th className="py-3 px-3 border-r border-slate-700 text-center print:border-black w-36">
                      TIME
                    </th>
                    <th className="py-3 px-3 border-r border-slate-700 text-center print:border-black w-24">
                      COURSE
                    </th>
                    <th className="py-3 px-2 border-r border-slate-700 text-center print:border-black w-16">
                      PATTERN
                    </th>
                    <th className="py-3 px-2 border-r border-slate-700 text-center print:border-black w-14">
                      SEM
                    </th>
                    <th className="py-3 px-3 border-r border-slate-700 text-center print:border-black w-24">
                      PAPER CODE
                    </th>
                    <th className="py-3 px-4 border-r border-slate-700 text-left print:border-black">
                      SUBJECT
                    </th>
                    <th className="py-3 px-3 border-r border-slate-700 text-center print:border-black w-24">
                      TOTAL STUDENTS
                    </th>
                    <th className="py-3 px-3 border-r border-slate-700 text-center print:border-black w-20 font-black">
                      TOTAL
                    </th>
                    <th className="py-3 px-3 border-r border-slate-700 text-center print:border-black w-20 font-black">
                      TOTAL BLOCK
                    </th>
                    <th className="py-3 px-3 text-center print:hidden w-24">
                      ACTIONS
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 print:divide-black">
                  {dateGroups.length === 0 ? (
                    <tr>
                      <td colSpan={11} className="py-12 text-center text-slate-500">
                        No exam papers scheduled matching the current filters. Click &quot;+ Add Paper&quot; or clear search.
                      </td>
                    </tr>
                  ) : (
                    dateGroups.map((group) => {
                      let renderedDateCell = false;
                      let renderedTotalCell = false;

                      return group.timeGroups.map((tg) => {
                        return tg.items.map((entry, itemIdx) => {
                          const isFirstRowOfDate = !renderedDateCell;
                          if (isFirstRowOfDate) renderedDateCell = true;

                          const isFirstRowOfTime = itemIdx === 0;

                          return (
                            <tr
                              key={entry.id}
                              className="hover:bg-slate-800/40 transition border-b border-slate-800/80 print:border-black"
                            >
                              {/* 1. DATE (Row-spanned for the entire date) */}
                              {isFirstRowOfDate && (
                                <td
                                  rowSpan={group.rowCount}
                                  className="py-3 px-2 border-r border-slate-700 text-center align-middle font-bold text-white print:text-black print:border-black bg-slate-900/60 print:bg-transparent"
                                >
                                  <div className="font-extrabold text-[11px] text-blue-400 print:text-black">
                                    {group.dayName}
                                  </div>
                                  <div className="text-[11px] font-mono text-slate-300 print:text-black">
                                    {group.formattedDate}
                                  </div>
                                </td>
                              )}

                              {/* 2. TIME (Row-spanned for this duration group) */}
                              {isFirstRowOfTime && (
                                <td
                                  rowSpan={tg.items.length}
                                  className="py-3 px-2 border-r border-slate-700 text-center align-middle font-medium text-sky-300 print:text-black print:border-black italic bg-slate-900/30 print:bg-transparent"
                                >
                                  {tg.timeRange}
                                </td>
                              )}

                              {/* 3. COURSE */}
                              <td className="py-2.5 px-3 border-r border-slate-700 text-center font-bold text-white print:text-black print:border-black">
                                {entry.courseCode}
                              </td>

                              {/* 4. PATTERN */}
                              <td className="py-2.5 px-2 border-r border-slate-700 text-center font-medium text-slate-300 print:text-black print:border-black">
                                {entry.pattern || "2019"}
                              </td>

                              {/* 5. SEM */}
                              <td className="py-2.5 px-2 border-r border-slate-700 text-center font-bold text-slate-200 print:text-black print:border-black">
                                {entry.sem || "VI"}
                              </td>

                              {/* 6. PAPER CODE */}
                              <td className="py-2.5 px-3 border-r border-slate-700 text-center font-mono font-bold text-amber-400 print:text-black print:border-black">
                                {entry.subjectCode}
                              </td>

                              {/* 7. SUBJECT NAME */}
                              <td className="py-2.5 px-4 border-r border-slate-700 text-left font-semibold text-slate-100 print:text-black print:border-black uppercase">
                                {entry.subjectName}
                              </td>

                              {/* 8. TOTAL STUDENTS FOR THIS PAPER */}
                              <td className="py-2.5 px-3 border-r border-slate-700 text-center font-bold text-emerald-400 print:text-black print:border-black">
                                {entry.actualEnrolled || entry.expectedStudents}
                              </td>

                              {/* 9. DATE TOTAL (Row-spanned across all courses on that date) */}
                              {!renderedTotalCell && (
                                <>
                                  <td
                                    rowSpan={group.rowCount}
                                    className="py-3 px-3 border-r border-slate-700 text-center align-middle font-black text-base text-white print:text-black print:border-black bg-slate-900/60 print:bg-transparent"
                                  >
                                    {group.totalStudents}
                                  </td>

                                  {/* 10. TOTAL BLOCK (Row-spanned across all courses on that date) */}
                                  <td
                                    rowSpan={group.rowCount}
                                    className="py-3 px-3 border-r border-slate-700 text-center align-middle font-black text-base text-amber-400 print:text-black print:border-black bg-slate-900/60 print:bg-transparent"
                                  >
                                    {group.totalBlocks}
                                  </td>
                                  {(() => {
                                    renderedTotalCell = true;
                                    return null;
                                  })()}
                                </>
                              )}

                              {/* 11. ACTIONS (print:hidden) */}
                              <td className="py-2.5 px-2 text-center print:hidden">
                                <div className="flex items-center justify-center gap-1">
                                  <button
                                    onClick={() => handleEditEntry(entry)}
                                    className="p-1 rounded hover:bg-slate-700 text-slate-400 hover:text-blue-400 transition"
                                    title="Edit Paper Entry"
                                  >
                                    <Edit2 size={13} />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteEntry(entry)}
                                    className="p-1 rounded hover:bg-slate-700 text-slate-400 hover:text-rose-400 transition"
                                    title="Delete with Dependency Check"
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                  <button
                                    onClick={() => onSetActiveExamSession(entry.examDate, entry.slot)}
                                    className="p-1 rounded hover:bg-blue-600/30 text-slate-400 hover:text-blue-300 transition"
                                    title="Activate Seating for this slot"
                                  >
                                    <Play size={13} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        });
                      });
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Bottom Footer Note */}
            <div className="p-4 border-t border-slate-800 bg-slate-950/40 text-xs text-slate-400 flex flex-col sm:flex-row items-center justify-between gap-3 print:text-[9px] print:border-black print:bg-transparent print:text-black">
              <div>
                * Total Block count is calculated dynamically based on {blockDivisor} candidates per classroom block.
              </div>
              <div className="font-semibold text-slate-300 print:text-black">
                Exam Section - Savitribai Phule Pune University Center 0234
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Referential Integrity Blocked Modal */}
      {blockedResult && (
        <DependencyBlockedModal
          isOpen={true}
          onClose={() => setBlockedResult(null)}
          result={blockedResult}
        />
      )}
    </div>
  );
}
