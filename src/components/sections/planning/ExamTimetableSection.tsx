// src/components/sections/planning/ExamTimetableSection.tsx
"use client";

import React, { useState, useMemo, useRef, useEffect } from "react";
import {
  Calendar,
  Plus,
  CheckCircle2,
  Search,
  Printer,
  Check,
  Download,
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
  CollegeProfile,
  COLLEGE_PROFILE,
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
import ReportLetterhead from "@/components/ReportLetterhead";
import SubTabBar from "@/components/ui/SubTabBar";
import BulkActionBar from "@/components/BulkActionBar";
import { safeUpper, safeLower } from "@/lib/safe";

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
  collegeProfile?: CollegeProfile;
  /** Called after a timetable import so the session can follow the new dates. */
  onScheduleImported?: (entries: ExamScheduleEntry[]) => void;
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
  collegeProfile = COLLEGE_PROFILE,
  onScheduleImported,
}: ExamTimetableSectionProps) {
  // 2-Tab Navigation: "main" (Schedule Paper Entry & Combiner Form) | "records" (Consolidated Matrix)
  const [subTab, setSubTab] = useState<"main" | "records">("records");

  // Filter in Records view
  const [sessionFilter, setSessionFilter] = useState<"ALL" | "MORNING" | "AFTERNOON">("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [blockDivisor, setBlockDivisor] = useState<number>(30); // 30 students per block

  // Distinct exam dates (sorted) — bounds for the native date picker.
  const examDates = useMemo(
    () => Array.from(new Set(timetable.map((t) => t.examDate).filter(Boolean))).sort(),
    [timetable]
  );

  // Period — ONE control for the whole table scope: All / Today / This Week /
  // This Month / Custom (From–To). A single day = Custom with From = To.
  // Custom is the default (first exam day pre-filled).
  type PeriodPreset = "ALL" | "TODAY" | "WEEK" | "MONTH" | "CUSTOM";
  const [period, setPeriod] = useState<PeriodPreset>("CUSTOM");
  const [custFrom, setCustFrom] = useState("");
  const [custTo, setCustTo] = useState("");

  // The timetable is hydrated asynchronously, so the exam dates are empty on
  // the first render. Re-seed the custom range once the real dates arrive —
  // otherwise the matrix stays filtered to "today" and shows no papers.
  const seededRange = useRef(false);
  useEffect(() => {
    if (seededRange.current || examDates.length === 0) return;
    seededRange.current = true;
    setCustFrom(examDates[0]);
    setCustTo(examDates[0]);
  }, [examDates]);

  // Effective inclusive bounds derived from the preset.
  const { rangeFrom, rangeTo } = useMemo(() => {
    if (period === "ALL") return { rangeFrom: "ALL", rangeTo: "ALL" };
    if (period === "CUSTOM") {
      return { rangeFrom: custFrom || "ALL", rangeTo: custTo || "ALL" };
    }
    const today = new Date().toISOString().slice(0, 10);
    if (period === "TODAY") {
      return { rangeFrom: today, rangeTo: today };
    }
    const anchor =
      today >= (examDates[0] ?? today) && today <= (examDates[examDates.length - 1] ?? today)
        ? today
        : (examDates[0] ?? today);
    const d = new Date(anchor + "T00:00:00");
    if (period === "MONTH") {
      const from = new Date(d.getFullYear(), d.getMonth(), 1).toISOString().slice(0, 10);
      const to = new Date(d.getFullYear(), d.getMonth() + 1, 0).toISOString().slice(0, 10);
      return { rangeFrom: from, rangeTo: to };
    }
    // WEEK: Monday -> Sunday containing the anchor
    const dow = (d.getDay() + 6) % 7;
    const monday = new Date(d);
    monday.setDate(d.getDate() - dow);
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    return {
      rangeFrom: monday.toISOString().slice(0, 10),
      rangeTo: sunday.toISOString().slice(0, 10),
    };
  }, [period, custFrom, custTo, examDates]);

  const periodLabel =
    period === "ALL"
      ? "All days"
      : period === "TODAY"
        ? `Today ${formatDateDisplay(new Date().toISOString().slice(0, 10))}`
        : period === "WEEK"
        ? `Week ${formatDateDisplay(rangeFrom)} — ${formatDateDisplay(rangeTo)}`
        : period === "MONTH"
          ? `Month ${formatDateDisplay(rangeFrom).slice(3)}`
          : rangeFrom !== "ALL" || rangeTo !== "ALL"
            ? `Custom ${rangeFrom !== "ALL" ? formatDateDisplay(rangeFrom) : "…"} — ${rangeTo !== "ALL" ? formatDateDisplay(rangeTo) : "…"}`
            : "Custom (pick dates)";

  // Day order + within-day paper order for the matrix (user can re-sort).
  const [dayOrder, setDayOrder] = useState<"asc" | "desc">("asc");
  const [paperOrder, setPaperOrder] = useState<"time" | "course" | "code">("time");

  // Letterhead comes from the editable College Profile + live session.
  const collegeHeader = {
    examHeading: `UNIVERSITY EXAM ${sessionName} TIME TABLE`,
  };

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
  const [selectedEntryIds, setSelectedEntryIds] = useState<string[]>([]);

  // Bulk import of Savitribai Phule Pune University course-wise timetable sheets (Excel/CSV)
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
              `${t.examDate}|${t.slot}|${safeUpper(t.subjectCode)}|${safeUpper(t.courseCode)}`,
          ),
        );
        // Course is part of the key: the same paper code can legitimately run
        // for two different courses in the same session.
        const fresh = entries.filter(
          (en) =>
            !existingKeys.has(
              `${en.examDate}|${en.slot}|${safeUpper(en.subjectCode)}|${safeUpper(en.courseCode)}`,
            ),
        );
        const duplicates = entries.length - fresh.length;
        if (fresh.length > 0) {
          onUpdateTimetable([...timetable, ...fresh]);
          onScheduleImported?.(fresh);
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

  // Filtered entries for Records view
  const filteredEntries = useMemo(() => {
    return timetable.filter((entry) => {
      // Period bounds (All / Week / Month / Custom) — inclusive both ends
      if (rangeFrom !== "ALL" && entry.examDate < rangeFrom) return false;
      if (rangeTo !== "ALL" && entry.examDate > rangeTo) return false;
      // Session filter
      if (sessionFilter === "MORNING" && !entry.slot.includes("MORNING")) return false;
      if (sessionFilter === "AFTERNOON" && !entry.slot.includes("AFTERNOON")) return false;

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matches =
          safeLower(entry.subjectName).includes(q) ||
          safeLower(entry.subjectCode).includes(q) ||
          safeLower(entry.courseCode).includes(q) ||
          entry.examDate.includes(q) ||
          (entry.timeRange && safeLower(entry.timeRange).includes(q)) ||
          (entry.pattern && safeLower(entry.pattern).includes(q));
        if (!matches) return false;
      }

      return true;
    });
  }, [timetable, sessionFilter, searchQuery, rangeFrom, rangeTo]);

  // Group entries by Date, then calculate rowspans and total students / total blocks
  const dateGroups = useMemo(() => {
    // Group by Date
    const map = new Map<string, ExamScheduleEntry[]>();
    filteredEntries.forEach((e) => {
      const list = map.get(e.examDate) || [];
      list.push(e);
      map.set(e.examDate, list);
    });

    // Sort dates ascending (or user-chosen descending)
    const sortedDates = Array.from(map.keys()).sort((a, b) =>
      dayOrder === "asc" ? a.localeCompare(b) : b.localeCompare(a)
    );

    return sortedDates.map((date) => {
      const entries = map.get(date) || [];

      // Sort entries by slot (MORNING first), then the chosen paper order
      entries.sort((a, b) => {
        if (a.slot !== b.slot) {
          return a.slot.includes("MORNING") ? -1 : 1;
        }
        if (paperOrder === "course") {
          const c = a.courseCode.localeCompare(b.courseCode);
          if (c !== 0) return c;
        } else if (paperOrder === "code") {
          const c = a.subjectCode.localeCompare(b.subjectCode);
          if (c !== 0) return c;
        }
        const trA = a.timeRange || "";
        const trB = b.timeRange || "";
        if (trA !== trB) return trA.localeCompare(trB);
        if (paperOrder !== "course") {
          const c = a.courseCode.localeCompare(b.courseCode);
          if (c !== 0) return c;
        }
        return a.subjectCode.localeCompare(b.subjectCode);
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
  }, [filteredEntries, blockDivisor, dayOrder, paperOrder]);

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
        `"Savitribai Phule Pune University"`,
        `"${collegeProfile.collegeName}"`,
        `"${collegeProfile.location}"`,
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
      {/* 1. Header with Title and 2-Tab Navigation — screen only, never printed */}
      <div className="print:hidden flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-brand-700/20 text-brand-700 border border-brand-200">
              <Calendar className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-xl font-bold text-navy-900 tracking-tight flex items-center gap-2">
                <span>University Consolidated Timetable</span>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-700 border border-emerald-200 font-semibold">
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
          <SubTabBar
            className="mb-0 flex-1"
            tabs={[
              {
                key: "main",
                label: "Main (Schedule Paper)",
                mode: "Data Entry (Main)",
              },
              {
                key: "records",
                label: "Records (Combined Timetable)",
                count: timetable.length,
                mode: "Records Ledger",
              },
            ]}
            active={subTab}
            onChange={setSubTab}
          />
        </div>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: MAIN - SCHEDULE PAPER ENTRY & MULTI-COURSE COMBINER FORM           */}
      {/* ========================================================================= */}
      {subTab === "main" && (
        <div className="space-y-6">
          {formFeedback && (
            <div className="flex items-center gap-2 p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-200 text-emerald-700 text-xs animate-fadeIn">
              <CheckCircle2 size={16} className="shrink-0" />
              <span>{formFeedback}</span>
            </div>
          )}

          <div className="rounded-xl border border-slate-200/80 bg-slate-50/90 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-200/70 bg-slate-100/40 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-brand-500" />
                <h3 className="text-sm font-bold text-navy-900 uppercase tracking-wider">
                  {editingId ? "Edit Scheduled Exam Paper" : "Schedule New Paper into University Timetable"}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleResetForm}
                  className="px-3 py-1 text-xs text-slate-400 hover:text-navy-900 hover:bg-slate-100 rounded-lg transition"
                >
                  Clear Form
                </button>
                <button
                  type="button"
                  onClick={() => setSubTab("records")}
                  className="px-3 py-1 text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition font-medium"
                >
                  View Matrix →
                </button>
              </div>
            </div>

            <form onSubmit={handleSaveEntry} className="p-6 space-y-6">
              {/* Row 1: Date, Day Preview & Session Slot */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-rose-700 uppercase tracking-wider mb-1.5">
                    Examination Date *
                  </label>
                  <input
                    type="date"
                    value={formState.examDate}
                    onChange={(e) => setFormState({ ...formState, examDate: e.target.value })}
                    required
                    className="w-full px-3.5 py-2 rounded-xl bg-white border border-slate-200 focus:border-brand-600 text-xs text-navy-900 outline-none"
                  />
                  <p className="mt-1 text-[11px] text-slate-400">
                    Day: <span className="font-semibold text-brand-700">{getDayOfWeek(formState.examDate)}</span> ({formatDateDisplay(formState.examDate)})
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-rose-700 uppercase tracking-wider mb-1.5">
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
                    className="w-full px-3.5 py-2 rounded-xl bg-white border border-slate-200 focus:border-brand-600 text-xs text-navy-900 outline-none font-semibold"
                  >
                    <option value="MORNING (10:00 - 13:00)">Morning Session (10:00 - 13:00)</option>
                    <option value="AFTERNOON (14:00 - 17:00)">Afternoon Session (14:00 - 17:00)</option>
                  </select>
                  <p className="mt-1 text-[11px] text-slate-400">
                    As printed on Savitribai Phule Pune University Central Timetable notification
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-rose-700 uppercase tracking-wider mb-1.5">
                    Paper Timing Interval *
                  </label>
                  <input
                    type="text"
                    value={formState.timeRange}
                    onChange={(e) => setFormState({ ...formState, timeRange: e.target.value })}
                    placeholder="e.g. 10.00am to 12.00pm"
                    required
                    className="w-full px-3.5 py-2 rounded-xl bg-white border border-slate-200 focus:border-brand-600 text-xs text-navy-900 outline-none"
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
                              ? "bg-brand-700 text-navy-900 font-bold"
                              : "bg-slate-100 text-slate-400 hover:text-navy-900"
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
                  <label className="block text-xs font-bold text-rose-700 uppercase tracking-wider mb-1.5">
                    Course / Degree *
                  </label>
                  <select
                    value={formState.courseCode}
                    onChange={(e) => setFormState({ ...formState, courseCode: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-white border border-slate-200 focus:border-brand-600 text-xs text-navy-900 outline-none font-bold"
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
                  <label className="block text-xs font-bold text-rose-700 uppercase tracking-wider mb-1.5">
                    Curriculum Pattern *
                  </label>
                  <input
                    type="text"
                    value={formState.pattern}
                    onChange={(e) => setFormState({ ...formState, pattern: e.target.value })}
                    placeholder="e.g. 2019 or 2024 NEP"
                    required
                    className="w-full px-3.5 py-2 rounded-xl bg-white border border-slate-200 focus:border-brand-600 text-xs text-navy-900 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-rose-700 uppercase tracking-wider mb-1.5">
                    Semester Roman *
                  </label>
                  <select
                    value={formState.sem}
                    onChange={(e) => setFormState({ ...formState, sem: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-white border border-slate-200 focus:border-brand-600 text-xs text-navy-900 outline-none font-bold"
                  >
                    {["I", "II", "III", "IV", "V", "VI", "VII", "VIII"].map((sm) => (
                      <option key={sm} value={sm}>
                        Semester {sm}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-rose-700 uppercase tracking-wider mb-1.5">
                    Savitribai Phule Pune University Paper Code *
                  </label>
                  <input
                    type="text"
                    value={formState.subjectCode}
                    onChange={(e) => handleSubjectChange(e.target.value)}
                    placeholder="e.g. 36131, 36001, 502-CA"
                    required
                    className="w-full px-3.5 py-2 rounded-xl bg-white border border-slate-200 focus:border-brand-600 text-xs text-navy-900 outline-none font-mono font-bold text-amber-600"
                  />
                </div>
              </div>

              {/* Row 3: Subject Name (Full Width), Expected Students & QPD Code */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                <div className="md:col-span-8">
                  <label className="block text-xs font-bold text-rose-700 uppercase tracking-wider mb-1.5">
                    Subject / Paper Title (Full Name) *
                  </label>
                  <input
                    type="text"
                    value={formState.subjectName}
                    onChange={(e) => setFormState({ ...formState, subjectName: e.target.value })}
                    placeholder="e.g. CH-601 PHYSICAL CHEMISTRY -II"
                    required
                    className="w-full px-3.5 py-2 rounded-xl bg-white border border-slate-200 focus:border-brand-600 text-xs text-navy-900 outline-none font-semibold uppercase"
                  />
                  {/* Subject Master suggestions */}
                  <div className="mt-1 flex items-center gap-1.5 overflow-x-auto text-[11px] text-slate-400">
                    <span className="shrink-0 text-slate-500">Fill from Master:</span>
                    {subjects.slice(0, 5).map((sub) => (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => handleSubjectChange(sub.subjectCode)}
                        className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-600 truncate max-w-[140px]"
                      >
                        {sub.subjectCode} - {sub.name}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-bold text-rose-700 uppercase tracking-wider mb-1.5">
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
                    className="w-full px-3.5 py-2 rounded-xl bg-white border border-slate-200 focus:border-brand-600 text-xs text-navy-900 outline-none font-bold text-emerald-700"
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
                    className="w-full px-3.5 py-2 rounded-xl bg-white border border-slate-200 focus:border-brand-600 text-xs text-navy-900 outline-none"
                  />
                </div>
              </div>

              {/* Form Action Buttons */}
              <div className="flex items-center justify-between pt-4 border-t border-slate-200">
                <div className="text-xs text-slate-400">
                  Total blocks needed for this paper alone:{""}
                  <span className="font-bold text-navy-900">
                    {Math.ceil((formState.expectedStudents || 0) / (blockDivisor || 30))} blocks
                  </span>{""}
                  (at {blockDivisor} per block)
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleResetForm}
                    className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-bold transition"
                  >
                    Reset Form
                  </button>
                  <button
                    type="submit"
                    className="flex items-center gap-2 px-6 py-2 rounded-xl bg-brand-700 hover:bg-brand-800 text-navy-900 text-xs font-bold shadow-lg shadow-brand-500/25 transition"
                  >
                    <Check size={15} />
                    <span>{editingId ? "Update Exam Entry" : "Add to Timetable Matrix"}</span>
                  </button>
                </div>
              </div>
            </form>
          </div>

          {/* Quick Guidance Box — screen only */}
          <div className="print:hidden p-4 rounded-xl bg-slate-50/20 border border-brand-200/40 text-xs text-slate-600 space-y-2">
            <div className="flex items-center gap-2 text-brand-700 font-bold">
              <BookmarkCheck size={16} />
              <span>How Savitribai Phule Pune University Multi-Course Timetable Combining Works</span>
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
          {/* Top Control Bar — screen only, never printed */}
          <div className="print:hidden flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-4 rounded-xl bg-slate-50/90 border border-slate-200/80 shadow-md">
            {/* Session Filter Tabs (Morning, Afternoon, All) */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider mr-1">
                Session View:
              </span>
              <button
                onClick={() => setSessionFilter("ALL")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  sessionFilter === "ALL"
                    ? "bg-brand-700 text-navy-900 shadow-md"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                All Combined Sessions
              </button>
              <button
                onClick={() => setSessionFilter("MORNING")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  sessionFilter === "MORNING"
                    ? "bg-amber-400 text-slate-950 font-black shadow-md"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                <span>🌅 Morning Session</span>
              </button>
              <button
                onClick={() => setSessionFilter("AFTERNOON")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  sessionFilter === "AFTERNOON"
                    ? "bg-brand-700 text-navy-900 font-black shadow-md"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                <span>🌇 Afternoon Session</span>
              </button>
            </div>

            {/* Actions: Search, Divisor, Per-Day Print, Export */}
            <div className="flex flex-wrap items-center gap-2.5">
              {period !== "ALL" && (
                <button
                  type="button"
                  onClick={() => setPeriod("ALL")}
                  className="px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold transition"
                  title="Clear period — show the full timetable"
                >
                  ✕ {periodLabel}
                </button>
              )}

              {/* Search */}
              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Filter subject, code, course..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-48 pl-9 pr-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs text-navy-900 placeholder-slate-500 focus:outline-none focus:border-brand-600"
                />
              </div>

              {/* Block Divisor setting */}
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white border border-slate-200 text-xs text-slate-600">
                <span className="text-[11px] text-slate-400">Cap/Block:</span>
                <input
                  type="number"
                  min="10"
                  max="100"
                  value={blockDivisor}
                  onChange={(e) => setBlockDivisor(Number(e.target.value) || 30)}
                  className="w-12 bg-transparent text-center font-bold text-amber-600 focus:outline-none"
                  title="Students per Block Divisor"
                />
              </div>

              {/* Print Button */}
              <button
                onClick={handlePrintTimetable}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-navy-900 text-xs font-bold transition border border-slate-200"
                title={period === "ALL" ? "Print full combined timetable" : `Print timetable for the selected period (${periodLabel}) only`}
              >
                <Printer size={14} />
                <span>{period === "ALL" ? "Print Timetable" : `Print ${periodLabel}`}</span>
              </button>

              {/* Export to CSV */}
              <button
                onClick={handleExportCSV}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-brand-700 hover:bg-brand-800 text-navy-900 text-xs font-bold transition shadow-sm"
                title="Download as Excel/CSV"
              >
                <Download size={14} />
                <span>Export CSV</span>
              </button>

              {/* Bulk Import Savitribai Phule Pune University Timetable */}
              <input
                ref={importFileRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                className="hidden"
                onChange={handleImportFile}
              />
              <button
                onClick={() => importFileRef.current?.click()}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-brand-700 hover:bg-brand-800 text-navy-900 text-xs font-bold transition"
                title="Bulk import course-wise Savitribai Phule Pune University timetable (DATE, SESSION, COURSE, SUB_CODE, SUB_NAME, EXPECTED)"
              >
                <Upload size={14} />
                <span>Import Excel</span>
              </button>
              <button
                onClick={downloadTimetableTemplate}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-navy-900 text-xs font-bold transition border border-slate-200"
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
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-brand-700 hover:bg-brand-800 text-navy-900 text-xs font-bold transition"
              >
                <Plus size={14} />
                <span>Add Paper</span>
              </button>
            </div>
          </div>

          {importFeedback && (
            <p className="text-xs font-semibold text-brand-700">
              {importFeedback}
            </p>
          )}

          {/* Quick Summary KPIs — screen only */}
          <div className="print:hidden grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Exam Days</span>
              <p className="text-xl font-black text-navy-900 mt-0.5">{stats.totalDays} Days</p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Distinct Papers</span>
              <p className="text-xl font-black text-brand-700 mt-0.5">{stats.totalPapers} Papers</p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Peak Single-Day Load</span>
              <p className="text-xl font-black text-emerald-700 mt-0.5">{stats.peakStudents} Students</p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Max Concurrent Blocks</span>
              <p className="text-xl font-black text-amber-600 mt-0.5">{stats.maxBlocks} Blocks Req.</p>
            </div>
          </div>

          {/* THE OFFICIAL PRINTABLE / HIGH-PRECISION UNIVERSITY COMBINED TIMETABLE SHEET */}
          {/* Period — the ONE scope control (All / Week / Month / Custom) */}
          <div className="p-3.5 rounded-xl border border-slate-200 bg-white shadow-xs space-y-3 print:hidden">
            <div className="flex flex-col lg:flex-row lg:items-center gap-3">
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 shrink-0">
                Period
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { key: "ALL", label: "All" },
                    { key: "TODAY", label: "Today" },
                    { key: "WEEK", label: "This Week" },
                    { key: "MONTH", label: "This Month" },
                    { key: "CUSTOM", label: "Custom" },
                  ] as Array<{ key: PeriodPreset; label: string }>
                ).map((p) => (
                  <button
                    key={p.key}
                    type="button"
                    onClick={() => setPeriod(p.key)}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-black border transition ${
                      period === p.key
                        ? "bg-brand-700 text-white border-brand-700 shadow-md"
                        : "bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200"
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
                {period !== "ALL" && (
                  <span className="px-2.5 py-1.5 rounded-full bg-brand-50 border border-brand-200 text-brand-800 text-[11px] font-black">
                    Showing {periodLabel}
                  </span>
                )}
              </div>

              {period === "CUSTOM" && (
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[11px] font-bold text-slate-400">From</span>
                  <input
                    type="date"
                    value={custFrom}
                    min={examDates[0]}
                    max={custTo || examDates[examDates.length - 1]}
                    onChange={(e) => setCustFrom(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs font-black text-navy-900 outline-none cursor-pointer focus:border-brand-600"
                  />
                  <span className="text-[11px] font-bold text-slate-400">To</span>
                  <input
                    type="date"
                    value={custTo}
                    min={custFrom || examDates[0]}
                    max={examDates[examDates.length - 1]}
                    onChange={(e) => setCustTo(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs font-black text-navy-900 outline-none cursor-pointer focus:border-brand-600"
                  />
                  <span className="text-[10px] text-slate-400">
                    Ek din ke liye From = To wahi date rakho.
                  </span>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 text-[11px]">
              <label className="flex items-center gap-1.5 font-bold text-slate-500">
                Day order
                <select
                  value={dayOrder}
                  onChange={(e) => setDayOrder(e.target.value as "asc" | "desc")}
                  className="px-2 py-1 rounded-lg bg-white border border-slate-300 text-xs font-bold outline-none focus:border-brand-600"
                >
                  <option value="asc">Earliest first</option>
                  <option value="desc">Latest first</option>
                </select>
              </label>
              <label className="flex items-center gap-1.5 font-bold text-slate-500">
                Papers within a day
                <select
                  value={paperOrder}
                  onChange={(e) => setPaperOrder(e.target.value as "time" | "course" | "code")}
                  className="px-2 py-1 rounded-lg bg-white border border-slate-300 text-xs font-bold outline-none focus:border-brand-600"
                >
                  <option value="time">By time</option>
                  <option value="course">By course</option>
                  <option value="code">By paper code</option>
                </select>
              </label>
              <span className="text-[10px] text-slate-400">
                Morning always sorts before afternoon — view and print follow this period.
              </span>
            </div>
          </div>


          <div className="print:hidden mb-3">
            <BulkActionBar
              selectedCount={selectedEntryIds.length}
              totalCount={filteredEntries.length}
              noun="paper"
              isAllSelected={
                filteredEntries.length > 0 &&
                selectedEntryIds.length === filteredEntries.length
              }
              onSelectAll={() =>
                setSelectedEntryIds(
                  selectedEntryIds.length === filteredEntries.length
                    ? []
                    : filteredEntries.map((t) => t.id)
                )
              }
              actions={[
                {
                  key: "edit",
                  label: "Edit Selected",
                  variant: "neutral",
                  onClick: () => {
                    const entry = timetable.find((t) => t.id === selectedEntryIds[0]);
                    if (entry) handleEditEntry(entry);
                  },
                },
                {
                  key: "activate",
                  label: "Activate Session",
                  variant: "brand",
                  onClick: () => {
                    const entry = timetable.find((t) => t.id === selectedEntryIds[0]);
                    if (entry)
                      onSetActiveExamSession(entry.examDate, entry.slot);
                  },
                },
              ]}
              confirmDelete={() => {
                selectedEntryIds.forEach((id) => {
                  const entry = timetable.find((t) => t.id === id);
                  if (entry) handleDeleteEntry(entry);
                });
                setSelectedEntryIds([]);
              }}
              onClearSelection={() => setSelectedEntryIds([])}
              deleteLabel="Delete Papers"
            />
          </div>

          <div className="print-sheet printable-timetable-sheet rounded-xl border border-slate-200/90 bg-slate-50/95 shadow-sm overflow-hidden print:border-black print:bg-white print:text-black">
            {/* Official Letterhead — same on every report */}
            <div className="p-6 text-center border-b border-slate-200/90 bg-slate-100/50 print:bg-white print:border-black print:pb-3 print:px-0">
              <ReportLetterhead collegeProfile={collegeProfile} className="border-b-0 mb-0 pb-0 !px-0" />
              <div className="mt-3 inline-block px-4 py-1 rounded-full bg-brand-500/20 text-brand-700 border border-brand-400/30 text-xs sm:text-sm font-black uppercase tracking-wider print:bg-transparent print:border-black print:text-black">
                {collegeHeader.examHeading} (
                {period === "ALL"
                  ? sessionFilter === "MORNING"
                    ? "Morning Session"
                    : sessionFilter === "AFTERNOON"
                      ? "Afternoon Session"
                      : "Combined Sessions"
                  : periodLabel}
                )
              </div>
            </div>

            {/* The Unified Multi-Row Consolidated Table — fixed layout, 100% width, no horizontal scroll */}
            <div className="max-h-[700px] overflow-y-auto print:max-h-none print:overflow-visible">
              <table className="w-full table-fixed text-xs text-left border-collapse print:text-[10px]">
                <colgroup>
                  <col style={{ width: "10%" }} />
                  <col style={{ width: "12%" }} />
                  <col style={{ width: "10%" }} />
                  <col style={{ width: "9%" }} />
                  <col style={{ width: "6%" }} />
                  <col style={{ width: "9%" }} />
                  <col style={{ width: "auto" }} />
                  <col style={{ width: "9%" }} />
                  <col style={{ width: "7%" }} />
                  <col style={{ width: "8%" }} />
                  <col className="print-collapse" style={{ width: "4%" }} />
                </colgroup>
                <thead className="sticky top-0 z-10 shadow-xs print:static">
                  <tr className="bg-slate-100 text-slate-700 uppercase font-black tracking-normal border-b border-slate-200 print:bg-gray-100 print:text-black print:border-black">
                    <th className="py-2 px-1 border-r border-slate-200 text-center print:border-black whitespace-nowrap">
                      DATE
                    </th>
                    <th className="py-2 px-1 border-r border-slate-200 text-center print:border-black whitespace-nowrap">
                      TIME
                    </th>
                    <th className="py-2 px-1 border-r border-slate-200 text-center print:border-black whitespace-nowrap">
                      COURSE
                    </th>
                    <th className="py-2 px-1 border-r border-slate-200 text-center print:border-black whitespace-nowrap">
                      PATTERN
                    </th>
                    <th className="py-2 px-1 border-r border-slate-200 text-center print:border-black whitespace-nowrap">
                      SEM
                    </th>
                    <th className="py-2 px-2 border-r border-slate-200 text-center print:border-black whitespace-nowrap">
                      PAPER CODE
                    </th>
                    <th className="py-3 px-3 border-r border-slate-200 text-left print:border-black">
                      SUBJECT
                    </th>
                    <th className="py-2 px-1 border-r border-slate-200 text-center print:border-black whitespace-nowrap">
                      STUDENTS
                    </th>
                    <th className="py-2 px-1 border-r border-slate-200 text-center print:border-black font-black whitespace-nowrap">
                      TOTAL
                    </th>
                    <th className="py-2 px-1 border-r border-slate-200 text-center print:border-black font-black whitespace-nowrap">
                      BLOCKS
                    </th>
                    <th className="py-3 px-1 text-center print:hidden"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 print:divide-black">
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

                      return (
                        <React.Fragment key={group.date}>
                          {/* DAY SEPARATOR — har din ka strong divider (print me bhi saaf dikhega) */}
                          <tr className="bg-brand-50 print:bg-gray-200 print-day-sep">
                            <td colSpan={11} className="py-1.5 px-3 border-y-4 border-brand-600 print:border-black">
                              <div className="flex items-center justify-between gap-3 flex-wrap">
                                <span className="text-[11px] font-black uppercase tracking-widest text-brand-800 print:text-black">
                                  {group.dayName} — {group.formattedDate}
                                </span>
                                <span className="text-[10px] font-bold text-slate-600 print:text-black">
                                  {group.entries.length} paper(s) · {group.totalStudents} students · {group.totalBlocks} block(s)
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                      setPeriod("CUSTOM");
                                      setCustFrom(group.date);
                                      setCustTo(group.date);
                                      window.setTimeout(() => window.print(), 60);
                                    }}
                                  className="print:hidden px-2.5 py-1 rounded-lg bg-white border border-brand-300 text-[10px] font-black text-brand-700 hover:bg-brand-50 transition shrink-0"
                                  title={`Print ${group.dayName} ${group.formattedDate} timetable only`}
                                >
                                  Print This Day
                                </button>
                              </div>
                            </td>
                          </tr>
                          {group.timeGroups.map((tg) => {
                            return tg.items.map((entry, itemIdx) => {
                              const isFirstRowOfDate = !renderedDateCell;
                              if (isFirstRowOfDate) renderedDateCell = true;

                              const isFirstRowOfTime = itemIdx === 0;

                          return (
                            <tr
                              key={entry.id}
                              className="hover:bg-slate-100/40 transition border-b border-slate-200/80 print:border-black"
                            >
                              {/* 1. DATE (Row-spanned for the entire date) */}
                              {isFirstRowOfDate && (
                                <td
                                  rowSpan={group.rowCount}
                                  className="py-3 px-2 border-r border-slate-200 text-center align-middle font-bold text-navy-900 print:text-black print:border-black bg-slate-50 print:bg-transparent"
                                >
                                  <div className="font-extrabold text-[11px] text-brand-700 print:text-black whitespace-nowrap">
                                    {group.dayName}
                                  </div>
                                  <div className="text-[11px] font-mono text-slate-600 print:text-black whitespace-nowrap">
                                    {group.formattedDate}
                                  </div>
                                </td>
                              )}

                              {/* 2. TIME (Row-spanned for this duration group) */}
                              {isFirstRowOfTime && (
                                <td
                                  rowSpan={tg.items.length}
                                  className="py-3 px-2 border-r border-slate-200 text-center align-middle font-medium text-brand-700 print:text-black print:border-black italic bg-slate-50 print:bg-transparent"
                                >
                                  {tg.timeRange}
                                </td>
                              )}

                              {/* 3. COURSE */}
                              <td className="py-2.5 px-3 border-r border-slate-200 text-center font-bold text-navy-900 print:text-black print:border-black">
                                {entry.courseCode}
                              </td>

                              {/* 4. PATTERN */}
                              <td className="py-2.5 px-2 border-r border-slate-200 text-center font-medium text-slate-600 print:text-black print:border-black">
                                {entry.pattern || "2019"}
                              </td>

                              {/* 5. SEM */}
                              <td className="py-2.5 px-2 border-r border-slate-200 text-center font-bold text-slate-700 print:text-black print:border-black">
                                {entry.sem || "VI"}
                              </td>

                              {/* 6. PAPER CODE */}
                              <td className="py-2.5 px-3 border-r border-slate-200 text-center font-mono font-bold text-amber-600 print:text-black print:border-black">
                                {entry.subjectCode}
                              </td>

                              {/* 7. SUBJECT NAME */}
                              <td className="py-2.5 px-2 border-r border-slate-200 text-left font-semibold text-navy-900 print:text-black print:border-black uppercase">
                                {entry.subjectName}
                              </td>

                              {/* 8. TOTAL STUDENTS FOR THIS PAPER */}
                              <td className="py-2.5 px-1 border-r border-slate-200 text-center font-bold text-emerald-700 print:text-black print:border-black whitespace-nowrap">
                                {entry.actualEnrolled || entry.expectedStudents}
                              </td>

                              {/* 9. DATE TOTAL (Row-spanned across all courses on that date) */}
                              {!renderedTotalCell && (
                                <>
                                  <td
                                    rowSpan={group.rowCount}
                                    className="py-3 px-1 border-r border-slate-200 text-center align-middle font-black text-sm whitespace-nowrap text-navy-900 print:text-black print:border-black bg-slate-50 print:bg-transparent"
                                  >
                                    {group.totalStudents}
                                  </td>

                                  {/* 10. TOTAL BLOCK (Row-spanned across all courses on that date) */}
                                  <td
                                    rowSpan={group.rowCount}
                                    className="py-3 px-1 border-r border-slate-200 text-center align-middle font-black text-sm whitespace-nowrap text-amber-600 print:text-black print:border-black bg-slate-50 print:bg-transparent"
                                  >
                                    {group.totalBlocks}
                                  </td>
                                  {(() => {
                                    renderedTotalCell = true;
                                    return null;
                                  })()}
                                </>
                              )}

                              {/* 11. SELECTION CHECKBOX (actions live in the common bulk bar) */}
                              <td className="py-2.5 px-2 text-center print:hidden">
                                <input
                                  type="checkbox"
                                  checked={selectedEntryIds.includes(entry.id)}
                                  onChange={() =>
                                    setSelectedEntryIds((prev) =>
                                      prev.includes(entry.id)
                                        ? prev.filter((x) => x !== entry.id)
                                        : [...prev, entry.id]
                                    )
                                  }
                                  className="rounded border-slate-300 text-brand-700"
                                />
                              </td>
                            </tr>
                          );
                        });
                      })}
                    </React.Fragment>
                  );
                })
              )}
              </tbody>
              </table>
            </div>

            {/* Bottom Footer Note */}
            <div className="p-4 border-t border-slate-200 bg-white/40 text-xs text-slate-400 flex flex-col sm:flex-row items-center justify-between gap-3 print:text-[9px] print:border-black print:bg-transparent print:text-black">
              <div>
                * Total Block count is calculated dynamically based on {blockDivisor} candidates per classroom block.
              </div>
              <div className="font-semibold text-slate-600 print:text-black">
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
