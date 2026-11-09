// src/components/DashboardView.tsx
"use client";

import React from "react";
import {
  UploadCloud,
  Layers,
  CheckCircle2,
  AlertTriangle,
  Search,
  Printer,
  FileSpreadsheet,
  Package,
  CalendarCheck,
  ScrollText,
  Clock,
  ArrowRight,
  Sparkles,
  Award,
  Download,
  Sliders,
  Database,
} from "lucide-react";
import CollegeLogo from "./CollegeLogo";
import SPPULogo from "./SPPULogo";
import { COLLEGE_PROFILE, CollegeProfile, AcademicYearString, UniversitySessionType, DailySlotType } from "@/lib/sample-data";
import { GeneratedBlock, ClassroomCapacity, StudentCandidate } from "@/lib/seating-engine";
import { NavItemKey } from "./Sidebar";
import { WORKFLOW_STEPS, WorkflowCounts, nextStepIndex } from "@/lib/navigation";

interface Props {
  students: StudentCandidate[];
  rooms: ClassroomCapacity[];
  blocks: GeneratedBlock[];
  academicYear: AcademicYearString;
  examSession: UniversitySessionType;
  examDate: string;
  slot: DailySlotType;
  onNavigate: (key: NavItemKey) => void;
  onOpenSeatFinder: () => void;
  onOpenMasters: () => void;
  onExportBackup: () => void;
  onImportBackup: () => void;
  /** Editable college identity (Masters -> College Profile) */
  collegeProfile?: CollegeProfile;
  capacityShortfall: number;
  /** Live workflow readiness counts (drives the sequential checklist). */
  workflowCounts?: WorkflowCounts;
}

export default function DashboardView({
  students,
  rooms,
  blocks,
  academicYear,
  examSession,
  examDate,
  slot,
  onNavigate,
  onOpenSeatFinder,
  onOpenMasters,
  onExportBackup,
  collegeProfile = COLLEGE_PROFILE,
  capacityShortfall,
  workflowCounts,
}: Props) {
  const totalCapacity = rooms.reduce((acc, r) => acc + r.benchCount * r.studentsPerBench, 0);
  const counts: WorkflowCounts = workflowCounts ?? {
    students: students.length,
    timetableEntries: 0,
    blocks: blocks.length,
    duties: 0,
    attendanceMarked: 0,
    marks: 0,
    unseated: capacityShortfall,
  };
  const nextIdx = nextStepIndex(counts);
  const doneCount = WORKFLOW_STEPS.filter((s) => s.isDone(counts)).length;

  // Group candidate count by course
  const courseCounts = React.useMemo(() => {
    const map: Record<string, number> = {};
    students.forEach((s) => {
      map[s.courseCode] = (map[s.courseCode] || 0) + 1;
    });
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [students]);

  const isWinter = examSession === "WINTER_OCT_NOV";
  const sessionLabel = isWinter ? "Winter Session (Oct/Nov)" : "Summer Session (Mar/Apr)";

  return (
    <div className="space-y-4 animate-fadeIn">
      {/* 1. HERO OPERATIONAL WELCOME BANNER */}
      <div
        className={`rounded-xl border p-6 transition-all ${
          "bg-white border-slate-200/80 text-navy-900 shadow-xs"
        }`}
      >
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <div
              className={`p-2 rounded-xl border shadow-xs shrink-0 flex items-center -space-x-2 ${
                "bg-slate-50 border-slate-200"
              }`}
            >
              <CollegeLogo size={46} />
              <SPPULogo size={40} />
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${
                    "bg-brand-50 text-brand-700 border-brand-200"
                  }`}
                >
                  Examination Control Cell
                </span>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                    "bg-slate-100 text-slate-700 border-slate-200"
                  }`}
                >
                  Center 0234 • PUNCODE CAAP014250
                </span>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full border flex items-center gap-1 ${
                    "bg-emerald-50 text-emerald-700 border-emerald-200"
                  }`}
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Live Operations
                </span>
              </div>
              <h1
                className={`text-xl md:text-2xl font-bold tracking-tight ${
                  "text-navy-900"
                }`}
              >
                {collegeProfile.collegeName}
              </h1>
              <p
                className={`text-xs font-medium ${
                  "text-slate-500"
                }`}
              >
                {collegeProfile.location} • Affiliated to Savitribai Phule Pune University • Center {collegeProfile.centerCode}
              </p>
              {/* Reference signature accent bar */}
              <span className="accent-bar mt-3" />
            </div>
          </div>

          {/* Quick Action Button */}
          <div className="flex items-center gap-3 shrink-0 w-full sm:w-auto">
            <button
              onClick={onOpenSeatFinder}
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-brand-700 hover:bg-brand-800 text-navy-900 font-semibold text-xs flex items-center justify-center gap-2 shadow-lg shadow-brand-500/25 transition"
            >
              <Search size={15} />
              <span>Student Seat Finder Kiosk</span>
            </button>
          </div>
        </div>

        {/* EXAMINATION CONTEXT (read-only â€” year & session are controlled from the top navbar) */}
        <div className="mt-5 pt-4 border-t border-slate-100">
          <div className="p-3.5 rounded-xl border bg-amber-50/50 border-amber-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 text-amber-700">
                <Clock size={13} />
                <span>Active Exam Conduction Slot</span>
              </div>
              <div className="text-sm font-bold tracking-tight text-navy-900">{slot}</div>
              <div className="text-[10px] font-medium text-amber-700/80">
                <span>Date: {examDate}</span>
              </div>
            </div>
            <div className="text-[11px] text-slate-500 leading-relaxed sm:text-right">
              <div>
                Academic Year <strong className="text-navy-900">AY {academicYear}</strong>
              </div>
              <div>
                Session <strong className="text-navy-900">{sessionLabel}</strong>
              </div>
              <div className="text-slate-400">Change from the top bar controls</div>
            </div>
          </div>
        </div>

      </div>

      {/* 1.5 SEQUENTIAL EXAM WORKFLOW CHECKLIST */}
      <div className="p-5 rounded-xl border bg-white border-slate-200/80 shadow-xs">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-sm font-black text-navy-900">Exam Workflow — Sequential Readiness</h3>
            <p className="text-[11px] text-slate-500">Follow the lifecycle in order. The highlighted step is your next action.</p>
          </div>
          <span className="text-xs font-black text-brand-700 bg-brand-50 border border-brand-200 rounded-full px-3 py-1">
            {doneCount} / {WORKFLOW_STEPS.length} done
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          {WORKFLOW_STEPS.map((step, idx) => {
            const done = step.isDone(counts);
            const isNext = idx === nextIdx;
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => onNavigate(step.navKey)}
                className={`relative text-left p-3 rounded-xl border transition group ${
                  isNext
                    ? "border-brand-500 bg-brand-50 ring-2 ring-brand-200"
                    : done
                      ? "border-emerald-200 bg-emerald-50/50 hover:border-emerald-400"
                      : "border-slate-200 bg-slate-50 hover:border-slate-400"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className={`text-[10px] font-black uppercase tracking-wider ${done ? "text-emerald-700" : isNext ? "text-brand-700" : "text-slate-400"}`}>
                    Step {idx + 1}
                  </span>
                  {done ? (
                    <CheckCircle2 size={15} className="text-emerald-600" />
                  ) : isNext ? (
                    <span className="text-[9px] font-black bg-brand-700 text-white px-1.5 py-0.5 rounded-full">NEXT</span>
                  ) : (
                    <span className="text-[10px] font-bold text-slate-400 font-mono">{idx + 1}</span>
                  )}
                </div>
                <div className="text-xs font-black text-navy-900 mt-1">{step.label}</div>
                <div className="text-[10px] text-slate-500 mt-0.5">{step.detail}</div>
                <div className="mt-2 text-[11px] font-bold text-brand-700 flex items-center gap-1 group-hover:translate-x-0.5 transition">
                  Open <ArrowRight size={11} />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. CAPACITY SHORTFALL WARNING (DYNAMIC) */}
      {capacityShortfall > 0 && (
        <div className="p-4 rounded-xl border border-amber-300 bg-amber-50 text-amber-900 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 animate-fadeIn">
          <div className="flex items-start gap-3">
            <AlertTriangle size={22} className="text-amber-600 shrink-0 mt-0.5" />
            <div>
              <h3 className="font-bold text-sm text-navy-900 flex items-center gap-2">
                <span>Classroom Capacity Shortfall Alert</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-200 font-bold">
                  {capacityShortfall.toLocaleString()} Students Unseated
                </span>
              </h3>
              <p className="text-xs text-amber-800 mt-0.5">
                Total candidates: <strong>{students.length.toLocaleString()}</strong> | Room capacity:{""}
                <strong>{totalCapacity.toLocaleString()} seats</strong> across {rooms.length} halls.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 3. FOUR CORE WORKFLOW LAUNCHER CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* Savitribai Phule Pune University Sync */}
        <div
          onClick={() => onNavigate("sppu-data")}
          className={`group cursor-pointer p-4 rounded-xl border transition-all relative overflow-hidden ${
            "bg-white border-slate-200/80 hover:border-brand-400 hover:shadow-md"
          }`}
        >
          <div className="flex items-center justify-between">
            <div className={`p-2.5 rounded-xl ${"bg-brand-50 text-brand-700"} group-hover:scale-105 transition`}>
              <UploadCloud size={20} />
            </div>
          </div>
          <h3 className={`font-bold text-sm mt-3 group-hover:text-brand-700 transition ${"text-navy-900"}`}>
            Savitribai Phule Pune University University Sync
          </h3>
          <p className={`text-xs mt-1 line-clamp-2 ${"text-slate-500"}`}>
            Import university student hall tickets, parse PRN/Seat numbers, and deduplicate records.
          </p>
          <div className="mt-3 text-xs font-semibold text-brand-700 flex items-center gap-1 group-hover:translate-x-1 transition">
            <span>Import Student Records</span>
            <ArrowRight size={13} />
          </div>
        </div>

        {/* Planning & Seating */}
        <div
          onClick={() => onNavigate("planning-seating")}
          className={`group cursor-pointer p-4 rounded-xl border transition-all relative overflow-hidden ${
            "bg-white border-slate-200/80 hover:border-amber-400 hover:shadow-md"
          }`}
        >
          <div className="flex items-center justify-between">
            <div className={`p-2.5 rounded-xl ${"bg-amber-50 text-amber-600"} group-hover:scale-105 transition`}>
              <Layers size={20} />
            </div>
          </div>
          <h3 className={`font-bold text-sm mt-3 group-hover:text-amber-600 transition ${"text-navy-900"}`}>
            Exam Planning Hub
          </h3>
          <p className={`text-xs mt-1 line-clamp-2 ${"text-slate-500"}`}>
            Consolidated University timetables, class student rosters, and anti-collusion bench allocation.
          </p>
          <div className="mt-3 flex items-center justify-between text-xs font-semibold text-amber-600">
            <span className="flex items-center gap-1 group-hover:translate-x-0.5 transition">
              <span>Exam Timetable & Seating</span>
              <ArrowRight size={13} />
            </span>
          </div>
        </div>

        {/* Conduction & Attendance */}
        <div
          onClick={() => onNavigate("conduction-liveblocks")}
          className={`group cursor-pointer p-4 rounded-xl border transition-all relative overflow-hidden ${
            "bg-white border-slate-200/80 hover:border-emerald-400 hover:shadow-md"
          }`}
        >
          <div className="flex items-center justify-between">
            <div className={`p-2.5 rounded-xl ${"bg-emerald-50 text-emerald-600"} group-hover:scale-105 transition`}>
              <CheckCircle2 size={20} />
            </div>
          </div>
          <h3 className={`font-bold text-sm mt-3 group-hover:text-emerald-700 transition ${"text-navy-900"}`}>
            Conduction &amp; Attendance
          </h3>
          <p className={`text-xs mt-1 line-clamp-2 ${"text-slate-500"}`}>
            Track real-time candidate attendance, scan 32P answer books, and print Junior Supervisor reports.
          </p>
          <div className="mt-3 text-xs font-semibold text-emerald-700 flex items-center gap-1 group-hover:translate-x-1 transition">
            <span>Live Block Attendance</span>
            <ArrowRight size={13} />
          </div>
        </div>

        {/* CAP Dispatch & Vouchers */}
        <div
          onClick={() => onNavigate("conduction-cap-bundles")}
          className={`group cursor-pointer p-4 rounded-xl border transition-all relative overflow-hidden ${
            "bg-white border-slate-200/80 hover:border-brand-400 hover:shadow-md"
          }`}
        >
          <div className="flex items-center justify-between">
            <div className={`p-2.5 rounded-xl ${"bg-brand-50 text-brand-600"} group-hover:scale-105 transition`}>
              <Package size={20} />
            </div>
          </div>
          <h3 className={`font-bold text-sm mt-3 group-hover:text-brand-400 transition ${"text-navy-900"}`}>
            CAP Dispatch &amp; Billing
          </h3>
          <p className={`text-xs mt-1 line-clamp-2 ${"text-slate-500"}`}>
            Pack 25/30 script bundles for Pune University CAP center and generate supervisor remuneration bills.
          </p>
          <div className="mt-3 text-xs font-semibold text-brand-400 flex items-center gap-1 group-hover:translate-x-1 transition">
            <span>Form-A & Packing Slips</span>
            <ArrowRight size={13} />
          </div>
        </div>
      </div>

      {/* 4. REAL-TIME CENTER STATS KPI STRIP */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {/* Total Candidates */}
        <div className={`p-4 rounded-xl border ${"bg-white border-slate-200/80 shadow-xs"}`}>
          <div className="text-[10px] uppercase font-bold text-slate-400">Total Enrolled</div>
          <div className={`text-2xl font-bold mt-1 ${"text-navy-900"}`}>
            {students.length.toLocaleString()}
          </div>
          <div className="text-[10px] text-emerald-700 font-semibold mt-0.5 flex items-center gap-1">
            <CheckCircle2 size={11} /> PRN Verified
          </div>
        </div>

        {/* Active Blocks */}
        <div className={`p-4 rounded-xl border ${"bg-white border-slate-200/80 shadow-xs"}`}>
          <div className="text-[10px] uppercase font-bold text-slate-400">Active Blocks</div>
          <div className={`text-2xl font-bold mt-1 ${"text-brand-700"}`}>
            {blocks.length}
          </div>
          <div className="text-[10px] text-slate-400 font-medium mt-0.5">
            Across {rooms.length} Halls
          </div>
        </div>

        {/* Hall Capacity */}
        <div className={`p-4 rounded-xl border ${"bg-white border-slate-200/80 shadow-xs"}`}>
          <div className="text-[10px] uppercase font-bold text-slate-400">Total Seats</div>
          <div className={`text-2xl font-bold mt-1 ${"text-brand-700"}`}>
            {totalCapacity.toLocaleString()}
          </div>
          <div className="text-[10px] text-slate-400 font-medium mt-0.5">
            2-Seater Benches
          </div>
        </div>

        {/* Supervisors */}
        <div className="p-4 rounded-xl border border-slate-200/80 bg-white shadow-xs">
          <div className="text-[10px] uppercase font-bold text-slate-400">Supervisors</div>
          <div className="text-2xl font-bold text-amber-700 mt-1">
            {blocks.length} / {blocks.length + 2}
          </div>
          <div className="text-[10px] text-slate-500 font-medium mt-0.5">
            + Reliever Assigned
          </div>
        </div>

        {/* 32P Answer Books */}
        <div className="p-4 rounded-xl border border-slate-200/80 bg-white shadow-xs">
          <div className="text-[10px] uppercase font-bold text-slate-400">32P Answer Books</div>
          <div className="text-2xl font-bold text-brand-700 mt-1">
            {students.length.toLocaleString()}
          </div>
          <div className="text-[10px] text-slate-500 font-medium mt-0.5">
            Strong Room Ledger
          </div>
        </div>

        {/* System & DB Status */}
        <div className="p-4 rounded-xl border border-slate-200/80 bg-white shadow-xs">
          <div className="text-[10px] uppercase font-bold text-slate-400">Database Engine</div>
          <div className="text-base font-bold text-emerald-600 mt-1 flex items-center gap-1.5">
            <Database size={15} />
            IndexedDB
          </div>
          <div className="text-[10px] text-slate-500 font-medium mt-0.5">
            10,000+ Scalable
          </div>
        </div>
      </div>

      {/* 4.5 EXAMINATION REPORTS & DISPATCH SUITE */}
      <div className={`p-6 rounded-xl border transition-all ${
        "bg-white border-slate-200/80 text-navy-900 shadow-xs"
      }`}>
        <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-4 mb-4 ${
          "border-slate-100"
        }`}>
          <div>
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-amber-400/20 text-amber-600">
                <Sparkles size={18} />
              </span>
              <h3 className="text-base font-black tracking-tight">
                Examination Reports &amp; Dispatch Center
              </h3>
            </div>
            <p className={`text-xs mt-1 ${"text-slate-500"}`}>
              All mandatory Savitribai Phule Pune University college reports generated automatically from Masters &amp; student registries with 0 manual typing
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-200 text-emerald-700 text-xs font-bold">
              <CheckCircle2 size={13} />
              <span>Generated from Masters</span>
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-3">
          {/* Report 1: Consolidated Timetable Matrix */}
          <div
            onClick={() => onNavigate("planning-timetable")}
            className={`p-4 rounded-xl border cursor-pointer group transition transform hover:-translate-y-0.5 ${
              "bg-slate-50 border-slate-200 hover:border-brand-400 hover:bg-white hover:shadow-md"
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="p-2 rounded-lg bg-brand-500/20 text-brand-700 group-hover:scale-110 transition">
                <CalendarCheck size={18} />
              </div>
              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                Live Matrix
              </span>
            </div>
            <h4 className="font-bold text-xs mt-2.5 group-hover:text-brand-700 transition">
              Consolidated Timetable Matrix
            </h4>
            <p className={`text-[11px] mt-1 line-clamp-2 ${"text-slate-500"}`}>
              Multi-course combined schedule with auto Total Students &amp; Total Blocks rowspans.
            </p>
            <div className="mt-3 text-[11px] font-bold text-brand-700 flex items-center gap-1 group-hover:translate-x-1 transition">
              <span>View &amp; Print Matrix</span>
              <ArrowRight size={12} />
            </div>
          </div>

          {/* Report 2: Notice Board Seating Chart */}
          <div
            onClick={() => onNavigate("planning-noticeboard")}
            className={`p-4 rounded-xl border cursor-pointer group transition transform hover:-translate-y-0.5 ${
              "bg-slate-50 border-slate-200 hover:border-brand-400 hover:bg-white hover:shadow-md"
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="p-2 rounded-lg bg-brand-50 text-brand-700 group-hover:scale-110 transition">
                <Printer size={18} />
              </div>
              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                All PRNs
              </span>
            </div>
            <h4 className="font-bold text-xs mt-2.5 group-hover:text-brand-700 transition">
              Notice Board Seating Chart
            </h4>
            <p className={`text-[11px] mt-1 line-clamp-2 ${"text-slate-500"}`}>
              All candidate PRN numbers listed per block &amp; room without range approximations.
            </p>
            <div className="mt-3 text-[11px] font-bold text-brand-700 flex items-center gap-1 group-hover:translate-x-1 transition">
              <span>Generate Poster</span>
              <ArrowRight size={12} />
            </div>
          </div>

          {/* Report 3: Junior Supervisor Attendance Report */}
          <div
            onClick={() => onNavigate("conduction-reports")}
            className={`p-4 rounded-xl border cursor-pointer group transition transform hover:-translate-y-0.5 ${
              "bg-slate-50 border-slate-200 hover:border-emerald-400 hover:bg-white hover:shadow-md"
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="p-2 rounded-lg bg-emerald-500/20 text-emerald-700 group-hover:scale-110 transition">
                <FileSpreadsheet size={18} />
              </div>
              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                Form No. 1
              </span>
            </div>
            <h4 className="font-bold text-xs mt-2.5 group-hover:text-emerald-700 transition">
              Junior Supervisor Report
            </h4>
            <p className={`text-[11px] mt-1 line-clamp-2 ${"text-slate-500"}`}>
              Official Savitribai Phule Pune University Junior Supervisor statement, candidate signatures &amp; 32P book balance.
            </p>
            <div className="mt-3 text-[11px] font-bold text-emerald-700 flex items-center gap-1 group-hover:translate-x-1 transition">
              <span>Print Block Reports</span>
              <ArrowRight size={12} />
            </div>
          </div>

          {/* Report 4: CAP Center Bundle Packing Slips */}
          <div
            onClick={() => onNavigate("conduction-cap-bundles")}
            className={`p-4 rounded-xl border cursor-pointer group transition transform hover:-translate-y-0.5 ${
              "bg-slate-50 border-slate-200 hover:border-brand-400 hover:bg-white hover:shadow-md"
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="p-2 rounded-lg bg-brand-500/20 text-brand-400 group-hover:scale-110 transition">
                <Package size={18} />
              </div>
              <span className="text-[10px] font-bold text-brand-400 bg-brand-500/10 px-1.5 py-0.5 rounded">
                Form-A Slips
              </span>
            </div>
            <h4 className="font-bold text-xs mt-2.5 group-hover:text-brand-400 transition">
              CAP Bundle Packing Slips
            </h4>
            <p className={`text-[11px] mt-1 line-clamp-2 ${"text-slate-500"}`}>
              Chunked 25/30 answer book bundle wrappers with barcoded serial slips for University CAP.
            </p>
            <div className="mt-3 text-[11px] font-bold text-brand-400 flex items-center gap-1 group-hover:translate-x-1 transition">
              <span>Print CAP Bundles</span>
              <ArrowRight size={12} />
            </div>
          </div>

          {/* Report 5: Supervisor Duty Orders & Bills */}
          <div
            onClick={() => onNavigate("execution-duties")}
            className={`p-4 rounded-xl border cursor-pointer group transition transform hover:-translate-y-0.5 ${
              "bg-slate-50 border-slate-200 hover:border-brand-400 hover:bg-white hover:shadow-md"
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="p-2 rounded-lg bg-brand-50 text-brand-700 group-hover:scale-110 transition">
                <ScrollText size={18} />
              </div>
              <span className="text-[10px] font-bold text-brand-700 bg-brand-50 px-1.5 py-0.5 rounded">
                Staff Duties
              </span>
            </div>
            <h4 className="font-bold text-xs mt-2.5 group-hover:text-brand-700 transition">
              Supervisor Duty Orders &amp; Bills
            </h4>
            <p className={`text-[11px] mt-1 line-clamp-2 ${"text-slate-500"}`}>
              Fair-share duty allocations, official appointment orders &amp; Savitribai Phule Pune University honorarium bills.
            </p>
            <div className="mt-3 text-[11px] font-bold text-brand-700 flex items-center gap-1 group-hover:translate-x-1 transition">
              <span>Duty Roster &amp; Bills</span>
              <ArrowRight size={12} />
            </div>
          </div>
        </div>
      </div>

      {/* 5. COURSE BREAKDOWN & QUICK UTILITIES SPLIT */}
      {/* 5. COURSE BREAKDOWN & QUICK UTILITIES SPLIT */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Left: Stream Breakdown */}
        <div
          className={`lg:col-span-2 p-6 rounded-xl border space-y-3 shadow-xs ${
            "bg-white border-slate-200/80 text-navy-900"
          }`}
        >
          <div
            className={`flex items-center justify-between border-b pb-2.5 ${
              "border-slate-100"
            }`}
          >
            <div>
              <h3 className={`text-sm font-bold ${"text-navy-900"}`}>
                Course &amp; Stream Candidate Distribution
              </h3>
              <p className={`text-xs ${"text-slate-500"}`}>
                Candidates seated according to Savitribai Phule Pune University course codes
              </p>
            </div>
            <span
              className={`text-xs font-bold px-2.5 py-1 rounded-full border ${
                "text-brand-700 bg-brand-50 border-brand-200"
              }`}
            >
              {courseCounts.length} Active Streams
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            {courseCounts.map(([course, count]) => {
              const pct = Math.round((count / Math.max(1, students.length)) * 100);
              return (
                <div
                  key={course}
                  className={`p-3 rounded-xl border space-y-1.5 ${
                    "bg-slate-50 border-slate-200/80 text-slate-800"
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold">{course}</span>
                    <span className={`font-bold ${"text-navy-900"}`}>
                      {count.toLocaleString()} ({pct}%)
                    </span>
                  </div>
                  <div
                    className={`h-2 w-full rounded-full overflow-hidden ${
                      "bg-slate-200"
                    }`}
                  >
                    <div
                      className="h-full bg-brand-600 rounded-full"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Quick Tools */}
        <div
          className={`p-6 rounded-xl border space-y-3 flex flex-col justify-between shadow-xs ${
            "bg-white border-slate-200/80 text-navy-900"
          }`}
        >
          <div>
            <div
              className={`flex items-center gap-2 border-b pb-2.5 ${
                "border-slate-100"
              }`}
            >
              <Sparkles size={16} className="text-accent-600" />
              <h3 className={`text-sm font-bold ${"text-navy-900"}`}>
                Institutional Exam Tools
              </h3>
            </div>
            <p className={`text-xs mt-1 ${"text-slate-500"}`}>
              Quick-access administrative utilities
            </p>

            <div className="space-y-2 mt-3">
              <button
                onClick={onOpenMasters}
                className={`w-full flex items-center justify-between p-2.5 rounded-xl border text-xs font-semibold transition ${
                  "bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700"
                }`}
              >
                <div className="flex items-center gap-2">
                  <Sliders size={14} className="text-accent-600" />
                  <span>Institutional Masters Setup</span>
                </div>
                <ArrowRight size={13} />
              </button>

              <button
                onClick={() => onNavigate("planning-noticeboard")}
                className={`w-full flex items-center justify-between p-2.5 rounded-xl border text-xs font-semibold transition ${
                  "bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700"
                }`}
              >
                <div className="flex items-center gap-2">
                  <Printer size={14} className="text-brand-700" />
                  <span>Notice Board Seating Chart</span>
                </div>
                <ArrowRight size={13} />
              </button>

              <button
                onClick={() => onNavigate("evaluation-remuneration")}
                className={`w-full flex items-center justify-between p-2.5 rounded-xl border text-xs font-semibold transition ${
                  "bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700"
                }`}
              >
                <div className="flex items-center gap-2">
                  <Award size={14} className="text-emerald-700" />
                  <span>Staff Remuneration Billing</span>
                </div>
                <ArrowRight size={13} />
              </button>
            </div>
          </div>

          <div
            className={`pt-3 border-t flex items-center justify-between text-xs ${
              "border-slate-100 text-slate-500"
            }`}
          >
            <span>
              Center Code: <strong className={"text-slate-800"}>0234</strong>
            </span>
            <button
              onClick={onExportBackup}
              className="text-brand-600 hover:underline font-semibold flex items-center gap-1"
            >
              <Download size={12} /> Backup DB
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
