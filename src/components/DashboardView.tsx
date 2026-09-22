// src/components/DashboardView.tsx
"use client";

import React from "react";
import {
  UploadCloud,
  Layers,
  Users,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Search,
  Printer,
  FileSpreadsheet,
  Package,
  Calendar,
  Clock,
  ArrowRight,
  Sparkles,
  Grid3X3,
  Award,
  Download,
  School,
  Sliders,
  Database,
  Check,
  RotateCcw,
} from "lucide-react";
import CollegeLogo from "./CollegeLogo";
import SPPULogo from "./SPPULogo";
import { COLLEGE_PROFILE, AcademicYearString, UniversitySessionType, DailySlotType } from "@/lib/sample-data";
import { GeneratedBlock, ClassroomCapacity, StudentCandidate } from "@/lib/seating-engine";
import { NavItemKey } from "./Sidebar";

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
  onAutoProvisionRooms: () => void;
  onRequestChangeTerm?: () => void;
  capacityShortfall: number;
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
  onImportBackup,
  onAutoProvisionRooms,
  onRequestChangeTerm,
  capacityShortfall,
}: Props) {
  const totalCapacity = rooms.reduce((acc, r) => acc + r.benchCount * r.studentsPerBench, 0);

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
  const sessionSub = isWinter ? "Theory & Practical Examination" : "Annual / Semester Examination";

  return (
    <div className="space-y-4 animate-fadeIn">
      {/* 1. HERO OPERATIONAL WELCOME BANNER */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="p-2 rounded-2xl bg-slate-50 border border-slate-200 shadow-xs shrink-0 flex items-center -space-x-2">
              <CollegeLogo size={46} />
              <SPPULogo size={40} />
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                  Examination Control Cell
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                  Center 0234 • PUNCODE CAAP014250
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Live Operations
                </span>
              </div>
              <h1 className="text-xl md:text-2xl font-bold tracking-tight text-slate-900">
                {COLLEGE_PROFILE.collegeName}
              </h1>
              <p className="text-xs font-medium text-slate-500">
                {COLLEGE_PROFILE.location} • Affiliated to Savitribai Phule Pune University (SPPU)
              </p>
            </div>
          </div>

          {/* Quick Action Button */}
          <div className="flex items-center gap-3 shrink-0 w-full sm:w-auto">
            <button
              onClick={onOpenSeatFinder}
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-semibold text-xs flex items-center justify-center gap-2 shadow-xs transition"
            >
              <Search size={15} />
              <span>Student Seat Finder Kiosk</span>
            </button>
          </div>
        </div>

        {/* PROMINENT ACADEMIC YEAR & SESSION HIGHLIGHT BAR */}
        <div className="mt-5 pt-4 border-t border-slate-100 grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* Academic Year */}
          <div className="p-3.5 rounded-xl bg-purple-50/50 border border-purple-100 flex items-center justify-between">
            <div className="space-y-0.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-purple-700 flex items-center gap-1">
                <Calendar size={13} />
                <span>Academic Year</span>
              </div>
              <div className="text-lg font-bold text-slate-900 tracking-tight">
                AY {academicYear}
              </div>
              <div className="text-[10px] text-purple-700/80 font-medium">
                Active Institutional Term
              </div>
            </div>
            {onRequestChangeTerm && (
              <button
                onClick={onRequestChangeTerm}
                className="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-white border border-purple-200 text-purple-700 hover:bg-purple-100 transition shadow-xs"
              >
                Switch Year
              </button>
            )}
          </div>

          {/* University Exam Session */}
          <div className="p-3.5 rounded-xl bg-sky-50/50 border border-sky-100 flex items-center justify-between">
            <div className="space-y-0.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-sky-700 flex items-center gap-1">
                <Sparkles size={13} />
                <span>SPPU Exam Session</span>
              </div>
              <div className="text-base font-bold text-slate-900 tracking-tight">
                {sessionLabel}
              </div>
              <div className="text-[10px] text-sky-700/80 font-medium">
                {sessionSub}
              </div>
            </div>
            {onRequestChangeTerm && (
              <button
                onClick={onRequestChangeTerm}
                className="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-white border border-sky-200 text-sky-700 hover:bg-sky-100 transition shadow-xs"
              >
                Switch Session
              </button>
            )}
          </div>

          {/* Daily Slot & Today's Paper Date */}
          <div className="p-3.5 rounded-xl bg-amber-50/50 border border-amber-100 space-y-0.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-amber-700 flex items-center gap-1">
              <Clock size={13} />
              <span>Active Exam Conduction Slot</span>
            </div>
            <div className="text-sm font-bold text-slate-900 tracking-tight">
              {slot}
            </div>
            <div className="text-[10px] text-amber-700/80 font-medium flex items-center gap-1">
              <span>Date: {examDate}</span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. CAPACITY SHORTFALL WARNING (DYNAMIC) */}
      {capacityShortfall > 0 && (
        <div className="p-4 rounded-xl border border-amber-300 bg-amber-50 text-amber-900 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 animate-fadeIn">
          <div className="flex items-start gap-3">
            <AlertTriangle size={22} className="text-amber-600 shrink-0 mt-0.5" />
            <div>
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <span>Classroom Capacity Shortfall Alert</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-200 font-bold">
                  {capacityShortfall.toLocaleString()} Students Unseated
                </span>
              </h3>
              <p className="text-xs text-amber-800 mt-0.5">
                Total candidates: <strong>{students.length.toLocaleString()}</strong> | Room capacity:{" "}
                <strong>{totalCapacity.toLocaleString()} seats</strong> across {rooms.length} halls.
              </p>
            </div>
          </div>
          <button
            onClick={onAutoProvisionRooms}
            className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs flex items-center gap-1.5 shadow-xs transition shrink-0"
          >
            <Sparkles size={14} /> Auto-Provision Classrooms
          </button>
        </div>
      )}

      {/* 3. FOUR CORE WORKFLOW LAUNCHER CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* SPPU Sync */}
        <div
          onClick={() => onNavigate("import-hallticket")}
          className="group cursor-pointer p-4 rounded-2xl border border-slate-200/80 bg-white hover:border-blue-400 hover:shadow-md transition-all relative overflow-hidden"
        >
          <div className="flex items-center justify-between">
            <div className="p-2.5 rounded-xl bg-blue-50 text-blue-600 group-hover:scale-105 transition">
              <UploadCloud size={20} />
            </div>
          </div>
          <h3 className="font-bold text-sm text-slate-900 mt-3 group-hover:text-blue-600 transition">
            SPPU University Sync
          </h3>
          <p className="text-xs text-slate-500 mt-1 line-clamp-2">
            Import university student hall tickets, parse PRN/Seat numbers, and deduplicate records.
          </p>
          <div className="mt-3 text-xs font-semibold text-blue-600 flex items-center gap-1 group-hover:translate-x-1 transition">
            <span>Import Student Records</span>
            <ArrowRight size={13} />
          </div>
        </div>

        {/* Planning & Seating */}
        <div
          onClick={() => onNavigate("planning-hub")}
          className="group cursor-pointer p-4 rounded-2xl border border-slate-200/80 bg-white hover:border-amber-400 hover:shadow-md transition-all relative overflow-hidden"
        >
          <div className="flex items-center justify-between">
            <div className="p-2.5 rounded-xl bg-amber-50 text-amber-600 group-hover:scale-105 transition">
              <Layers size={20} />
            </div>
          </div>
          <h3 className="font-bold text-sm text-slate-900 mt-3 group-hover:text-amber-600 transition">
            Exam Planning Hub
          </h3>
          <p className="text-xs text-slate-500 mt-1 line-clamp-2">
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
          className="group cursor-pointer p-4 rounded-2xl border border-slate-200/80 bg-white hover:border-emerald-400 hover:shadow-md transition-all relative overflow-hidden"
        >
          <div className="flex items-center justify-between">
            <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-600 group-hover:scale-105 transition">
              <CheckCircle2 size={20} />
            </div>
          </div>
          <h3 className="font-bold text-sm text-slate-900 mt-3 group-hover:text-emerald-600 transition">
            Conduction &amp; Attendance
          </h3>
          <p className="text-xs text-slate-500 mt-1 line-clamp-2">
            Track real-time candidate attendance, scan 32P answer books, and print Junior Supervisor reports.
          </p>
          <div className="mt-3 text-xs font-semibold text-emerald-600 flex items-center gap-1 group-hover:translate-x-1 transition">
            <span>Live Block Attendance</span>
            <ArrowRight size={13} />
          </div>
        </div>

        {/* CAP Dispatch & Vouchers */}
        <div
          onClick={() => onNavigate("conduction-cap-bundles")}
          className="group cursor-pointer p-4 rounded-2xl border border-slate-200/80 bg-white hover:border-teal-400 hover:shadow-md transition-all relative overflow-hidden"
        >
          <div className="flex items-center justify-between">
            <div className="p-2.5 rounded-xl bg-teal-50 text-teal-600 group-hover:scale-105 transition">
              <Package size={20} />
            </div>
          </div>
          <h3 className="font-bold text-sm text-slate-900 mt-3 group-hover:text-teal-600 transition">
            CAP Dispatch &amp; Billing
          </h3>
          <p className="text-xs text-slate-500 mt-1 line-clamp-2">
            Pack 25/30 script bundles for Pune University CAP center and generate supervisor remuneration bills.
          </p>
          <div className="mt-3 text-xs font-semibold text-teal-600 flex items-center gap-1 group-hover:translate-x-1 transition">
            <span>Form-A & Packing Slips</span>
            <ArrowRight size={13} />
          </div>
        </div>
      </div>

      {/* 4. REAL-TIME CENTER STATS KPI STRIP */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {/* Total Candidates */}
        <div className="p-4 rounded-2xl border border-slate-200/80 bg-white shadow-xs">
          <div className="text-[10px] uppercase font-bold text-slate-400">Total Enrolled</div>
          <div className="text-2xl font-bold text-slate-900 mt-1">
            {students.length.toLocaleString()}
          </div>
          <div className="text-[10px] text-emerald-600 font-semibold mt-0.5 flex items-center gap-1">
            <CheckCircle2 size={11} /> PRN Verified
          </div>
        </div>

        {/* Active Blocks */}
        <div className="p-4 rounded-2xl border border-slate-200/80 bg-white shadow-xs">
          <div className="text-[10px] uppercase font-bold text-slate-400">Active Blocks</div>
          <div className="text-2xl font-bold text-blue-700 mt-1">
            {blocks.length}
          </div>
          <div className="text-[10px] text-slate-500 font-medium mt-0.5">
            Across {rooms.length} Halls
          </div>
        </div>

        {/* Hall Capacity */}
        <div className="p-4 rounded-2xl border border-slate-200/80 bg-white shadow-xs">
          <div className="text-[10px] uppercase font-bold text-slate-400">Total Seats</div>
          <div className="text-2xl font-bold text-indigo-700 mt-1">
            {totalCapacity.toLocaleString()}
          </div>
          <div className="text-[10px] text-slate-500 font-medium mt-0.5">
            2-Seater Benches
          </div>
        </div>

        {/* Supervisors */}
        <div className="p-4 rounded-2xl border border-slate-200/80 bg-white shadow-xs">
          <div className="text-[10px] uppercase font-bold text-slate-400">Supervisors</div>
          <div className="text-2xl font-bold text-amber-700 mt-1">
            {blocks.length} / {blocks.length + 2}
          </div>
          <div className="text-[10px] text-slate-500 font-medium mt-0.5">
            + Reliever Assigned
          </div>
        </div>

        {/* 32P Answer Books */}
        <div className="p-4 rounded-2xl border border-slate-200/80 bg-white shadow-xs">
          <div className="text-[10px] uppercase font-bold text-slate-400">32P Answer Books</div>
          <div className="text-2xl font-bold text-purple-700 mt-1">
            {students.length.toLocaleString()}
          </div>
          <div className="text-[10px] text-slate-500 font-medium mt-0.5">
            Strong Room Ledger
          </div>
        </div>

        {/* System & DB Status */}
        <div className="p-4 rounded-2xl border border-slate-200/80 bg-white shadow-xs">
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

      {/* 5. COURSE BREAKDOWN & QUICK UTILITIES SPLIT */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Left: Stream Breakdown */}
        <div className="lg:col-span-2 p-6 rounded-2xl border border-slate-200/80 bg-white shadow-xs space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Course &amp; Stream Candidate Distribution
              </h3>
              <p className="text-xs text-slate-500">
                Candidates seated according to SPPU course codes
              </p>
            </div>
            <span className="text-xs font-bold text-blue-700 bg-blue-50 px-2.5 py-1 rounded-full border border-blue-200">
              {courseCounts.length} Active Streams
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            {courseCounts.map(([course, count]) => {
              const pct = Math.round((count / Math.max(1, students.length)) * 100);
              return (
                <div
                  key={course}
                  className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800">{course}</span>
                    <span className="text-slate-900 font-bold">
                      {count.toLocaleString()} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-blue-500 to-indigo-600 rounded-full"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Quick Tools */}
        <div className="p-6 rounded-2xl border border-slate-200/80 bg-white shadow-xs space-y-3 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
              <Sparkles size={16} className="text-amber-500" />
              <h3 className="text-sm font-bold text-slate-900">Institutional Exam Tools</h3>
            </div>
            <p className="text-xs text-slate-500 mt-1">Quick-access administrative utilities</p>

            <div className="space-y-2 mt-3">
              <button
                onClick={onOpenMasters}
                className="w-full flex items-center justify-between p-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700 transition"
              >
                <div className="flex items-center gap-2">
                  <Sliders size={14} className="text-amber-600" />
                  <span>Institutional Masters Setup</span>
                </div>
                <ArrowRight size={13} />
              </button>

              <button
                onClick={() => onNavigate("planning-noticeboard")}
                className="w-full flex items-center justify-between p-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700 transition"
              >
                <div className="flex items-center gap-2">
                  <Printer size={14} className="text-blue-600" />
                  <span>Notice Board Seating Chart</span>
                </div>
                <ArrowRight size={13} />
              </button>

              <button
                onClick={() => onNavigate("evaluation-remuneration")}
                className="w-full flex items-center justify-between p-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700 transition"
              >
                <div className="flex items-center gap-2">
                  <Award size={14} className="text-emerald-600" />
                  <span>Staff Remuneration Billing</span>
                </div>
                <ArrowRight size={13} />
              </button>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>Center Code: <strong>0234</strong></span>
            <button
              onClick={onExportBackup}
              className="text-blue-600 hover:underline font-semibold flex items-center gap-1"
            >
              <Download size={12} /> Backup DB
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
