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
    <div className="space-y-5 animate-fadeIn">
      {/* 1. HERO OPERATIONAL WELCOME BANNER WITH PROMINENT ACADEMIC YEAR & SESSION */}
      <div className="relative overflow-hidden rounded-2xl border border-cyan-500/30 bg-gradient-to-r from-[#0b1329] via-[#0d1c3a] to-[#0a1224] p-6 shadow-2xl">
        {/* Glow Effects */}
        <div className="absolute -top-16 -right-16 h-64 w-64 rounded-full bg-cyan-500/15 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-16 -left-16 h-64 w-64 rounded-full bg-blue-500/15 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="p-2 rounded-2xl bg-gradient-to-br from-cyan-500/20 to-blue-500/20 border border-cyan-500/40 shadow-lg shrink-0">
              <CollegeLogo size={62} />
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/40">
                  Examination Control Cell
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 border border-blue-500/30 font-mono">
                  Center 0234 • PUNCODE CAAP014250
                </span>
                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Live Operations
                </span>
              </div>
              <h1 className="text-xl md:text-2xl font-black tracking-tight text-white">
                {COLLEGE_PROFILE.collegeName}
              </h1>
              <p className="text-xs font-medium text-slate-300">
                {COLLEGE_PROFILE.location} • Affiliated to Savitribai Phule Pune University (SPPU)
              </p>
            </div>
          </div>

          {/* Quick Action Button */}
          <div className="flex items-center gap-3 shrink-0 w-full sm:w-auto">
            <button
              onClick={onOpenSeatFinder}
              className="w-full sm:w-auto px-4 py-3 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-extrabold text-xs flex items-center justify-center gap-2 shadow-lg shadow-cyan-900/40 transition hover:scale-[1.02]"
            >
              <Search size={16} />
              <span>Porch Student Seat Kiosk</span>
            </button>
          </div>
        </div>

        {/* PROMINENT ACADEMIC YEAR & SESSION HIGHLIGHT BAR */}
        <div className="relative z-10 mt-5 pt-4 border-t border-slate-700/60 grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* Academic Year */}
          <div className="p-3.5 rounded-xl bg-[#111827]/90 border border-purple-500/40 shadow-md flex items-center justify-between">
            <div className="space-y-0.5">
              <div className="text-[10px] font-black uppercase tracking-wider text-purple-400 flex items-center gap-1">
                <Calendar size={13} className="text-purple-400" />
                <span>Academic Year</span>
              </div>
              <div className="text-lg font-black text-white font-mono tracking-tight">
                AY {academicYear}
              </div>
              <div className="text-[10px] text-purple-300/80 font-medium">
                Active Institutional Term
              </div>
            </div>
            {onRequestChangeTerm && (
              <button
                onClick={onRequestChangeTerm}
                className="text-[10px] font-bold px-2 py-1 rounded bg-purple-950/80 text-purple-300 border border-purple-800 hover:bg-purple-900 transition"
              >
                Switch Year
              </button>
            )}
          </div>

          {/* University Exam Session */}
          <div className="p-3.5 rounded-xl bg-[#111827]/90 border border-cyan-500/40 shadow-md flex items-center justify-between">
            <div className="space-y-0.5">
              <div className="text-[10px] font-black uppercase tracking-wider text-cyan-400 flex items-center gap-1">
                <Sparkles size={13} className="text-cyan-400" />
                <span>SPPU Exam Session</span>
              </div>
              <div className="text-base font-black text-cyan-200 tracking-tight">
                {sessionLabel}
              </div>
              <div className="text-[10px] text-cyan-300/80 font-medium">
                {sessionSub}
              </div>
            </div>
            {onRequestChangeTerm && (
              <button
                onClick={onRequestChangeTerm}
                className="text-[10px] font-bold px-2 py-1 rounded bg-cyan-950/80 text-cyan-300 border border-cyan-800 hover:bg-cyan-900 transition"
              >
                Switch Session
              </button>
            )}
          </div>

          {/* Daily Slot & Today's Paper Date */}
          <div className="p-3.5 rounded-xl bg-[#111827]/90 border border-amber-500/40 shadow-md space-y-0.5">
            <div className="text-[10px] font-black uppercase tracking-wider text-amber-400 flex items-center gap-1">
              <Clock size={13} className="text-amber-400" />
              <span>Today's Exam Conduction Slot</span>
            </div>
            <div className="text-sm font-black text-white tracking-tight">
              {slot}
            </div>
            <div className="text-[10px] text-amber-300/80 font-medium flex items-center gap-1 font-mono">
              <span>Date: {examDate}</span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. CAPACITY SHORTFALL WARNING (DYNAMIC) */}
      {capacityShortfall > 0 && (
        <div className="p-4 rounded-xl border border-amber-500/50 bg-gradient-to-r from-amber-950/80 via-[#2a1705] to-amber-950/80 text-amber-200 shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 animate-fadeIn">
          <div className="flex items-start gap-3">
            <AlertTriangle size={24} className="text-amber-400 shrink-0 mt-0.5" />
            <div>
              <h3 className="font-extrabold text-sm text-white flex items-center gap-2">
                <span>Classroom Capacity Shortfall Alert</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-500/30 text-rose-300 border border-rose-500/40 font-bold">
                  {capacityShortfall.toLocaleString()} Students Unseated
                </span>
              </h3>
              <p className="text-xs text-amber-300/90 mt-0.5">
                Total enrolled candidates: <strong>{students.length.toLocaleString()}</strong> | Active room capacity:{" "}
                <strong>{totalCapacity.toLocaleString()} seats</strong> across {rooms.length} halls.
              </p>
            </div>
          </div>
          <button
            onClick={onAutoProvisionRooms}
            className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-black font-black text-xs flex items-center gap-1.5 shadow-md transition shrink-0"
          >
            <Sparkles size={14} /> Auto-Provision Classrooms
          </button>
        </div>
      )}

      {/* 3. FOUR CORE WORKFLOW LAUNCHER CARDS (CLEAN, UNNUMBERED) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* SPPU Sync */}
        <div
          onClick={() => onNavigate("import-hallticket")}
          className="group cursor-pointer p-4 rounded-xl border border-cyan-500/30 bg-[#0d1527] hover:border-cyan-400 hover:bg-[#111e38] transition-all shadow-md relative overflow-hidden"
        >
          <div className="h-1 w-full bg-gradient-to-r from-cyan-500 to-blue-500 absolute top-0 left-0" />
          <div className="flex items-center justify-between">
            <div className="p-2.5 rounded-xl bg-cyan-500/15 text-cyan-400 group-hover:scale-110 transition">
              <UploadCloud size={22} />
            </div>
          </div>
          <h3 className="font-extrabold text-sm text-white mt-3 group-hover:text-cyan-300 transition">
            SPPU University Sync
          </h3>
          <p className="text-[11px] text-gray-400 mt-1 line-clamp-2">
            Import university student hall tickets, parse PRN/Seat numbers, and deduplicate records.
          </p>
          <div className="mt-3 text-[11px] font-bold text-cyan-400 flex items-center gap-1 group-hover:translate-x-1 transition">
            <span>Import Student Records</span>
            <ArrowRight size={13} />
          </div>
        </div>

        {/* Planning & Seating */}
        <div
          onClick={() => onNavigate("planning-seating")}
          className="group cursor-pointer p-4 rounded-xl border border-blue-500/30 bg-[#0d1527] hover:border-blue-400 hover:bg-[#111e38] transition-all shadow-md relative overflow-hidden"
        >
          <div className="h-1 w-full bg-gradient-to-r from-blue-500 to-indigo-500 absolute top-0 left-0" />
          <div className="flex items-center justify-between">
            <div className="p-2.5 rounded-xl bg-blue-500/15 text-blue-400 group-hover:scale-110 transition">
              <Layers size={22} />
            </div>
          </div>
          <h3 className="font-extrabold text-sm text-white mt-3 group-hover:text-blue-300 transition">
            Planning & Operations
          </h3>
          <p className="text-[11px] text-gray-400 mt-1 line-clamp-2">
            Consolidated University timetables, class student rosters, and anti-collusion bench allocation.
          </p>
          <div className="mt-3 flex items-center justify-between text-[11px] font-bold text-blue-400">
            <span className="flex items-center gap-1 group-hover:translate-x-0.5 transition">
              <span>Exam Timetable & Seating</span>
              <ArrowRight size={13} />
            </span>
          </div>
        </div>

        {/* Conduction & Attendance */}
        <div
          onClick={() => onNavigate("conduction-liveblocks")}
          className="group cursor-pointer p-4 rounded-xl border border-emerald-500/30 bg-[#0d1527] hover:border-emerald-400 hover:bg-[#111e38] transition-all shadow-md relative overflow-hidden"
        >
          <div className="h-1 w-full bg-gradient-to-r from-emerald-500 to-teal-500 absolute top-0 left-0" />
          <div className="flex items-center justify-between">
            <div className="p-2.5 rounded-xl bg-emerald-500/15 text-emerald-400 group-hover:scale-110 transition">
              <CheckCircle2 size={22} />
            </div>
          </div>
          <h3 className="font-extrabold text-sm text-white mt-3 group-hover:text-emerald-300 transition">
            Conduction & Attendance
          </h3>
          <p className="text-[11px] text-gray-400 mt-1 line-clamp-2">
            Track real-time candidate attendance, scan 32P answer books, and print Junior Supervisor reports.
          </p>
          <div className="mt-3 text-[11px] font-bold text-emerald-400 flex items-center gap-1 group-hover:translate-x-1 transition">
            <span>Live Block Attendance</span>
            <ArrowRight size={13} />
          </div>
        </div>

        {/* CAP Dispatch & Vouchers */}
        <div
          onClick={() => onNavigate("conduction-cap-bundles")}
          className="group cursor-pointer p-4 rounded-xl border border-teal-500/30 bg-[#0d1527] hover:border-teal-400 hover:bg-[#111e38] transition-all shadow-md relative overflow-hidden"
        >
          <div className="h-1 w-full bg-gradient-to-r from-teal-500 to-emerald-500 absolute top-0 left-0" />
          <div className="flex items-center justify-between">
            <div className="p-2.5 rounded-xl bg-teal-500/15 text-teal-400 group-hover:scale-110 transition">
              <Package size={22} />
            </div>
          </div>
          <h3 className="font-extrabold text-sm text-white mt-3 group-hover:text-teal-300 transition">
            CAP Dispatch & Vouchers
          </h3>
          <p className="text-[11px] text-gray-400 mt-1 line-clamp-2">
            Pack 25/30 script bundles for Pune University CAP center and generate supervisor remuneration bills.
          </p>
          <div className="mt-3 text-[11px] font-bold text-teal-400 flex items-center gap-1 group-hover:translate-x-1 transition">
            <span>Form-A & Packing Slips</span>
            <ArrowRight size={13} />
          </div>
        </div>
      </div>

      {/* 4. REAL-TIME CENTER STATS KPI STRIP */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {/* Total Candidates */}
        <div className="p-3.5 rounded-xl border border-[#1e293b] bg-[#0d121c] relative overflow-hidden">
          <div className="text-[10px] uppercase font-black text-gray-400">Total Enrolled</div>
          <div className="text-2xl font-black text-white mt-1 font-mono">
            {students.length.toLocaleString()}
          </div>
          <div className="text-[10px] text-emerald-400 font-semibold mt-0.5 flex items-center gap-1">
            <CheckCircle2 size={11} /> 10-Digit PRN Verified
          </div>
        </div>

        {/* Active Blocks */}
        <div className="p-3.5 rounded-xl border border-[#1e293b] bg-[#0d121c] relative overflow-hidden">
          <div className="text-[10px] uppercase font-black text-gray-400">Active Blocks</div>
          <div className="text-2xl font-black text-cyan-400 mt-1 font-mono">
            {blocks.length}
          </div>
          <div className="text-[10px] text-gray-400 font-medium mt-0.5">
            Across {rooms.length} Halls
          </div>
        </div>

        {/* Hall Capacity */}
        <div className="p-3.5 rounded-xl border border-[#1e293b] bg-[#0d121c] relative overflow-hidden">
          <div className="text-[10px] uppercase font-black text-gray-400">Total Seats</div>
          <div className="text-2xl font-black text-blue-400 mt-1 font-mono">
            {totalCapacity.toLocaleString()}
          </div>
          <div className="text-[10px] text-emerald-400 font-medium mt-0.5">
            2-Seater Benches
          </div>
        </div>

        {/* Supervisors */}
        <div className="p-3.5 rounded-xl border border-[#1e293b] bg-[#0d121c] relative overflow-hidden">
          <div className="text-[10px] uppercase font-black text-gray-400">Junior Supervisors</div>
          <div className="text-2xl font-black text-amber-400 mt-1 font-mono">
            {blocks.length} / {blocks.length + 2}
          </div>
          <div className="text-[10px] text-amber-300/80 font-medium mt-0.5">
            + Reliever Assigned
          </div>
        </div>

        {/* 32P Answer Books */}
        <div className="p-3.5 rounded-xl border border-[#1e293b] bg-[#0d121c] relative overflow-hidden">
          <div className="text-[10px] uppercase font-black text-gray-400">32P Answer Books</div>
          <div className="text-2xl font-black text-purple-400 mt-1 font-mono">
            {students.length.toLocaleString()}
          </div>
          <div className="text-[10px] text-purple-300/80 font-medium mt-0.5">
            Strong Room Ledger
          </div>
        </div>

        {/* System & DB Status */}
        <div className="p-3.5 rounded-xl border border-[#1e293b] bg-[#0d121c] relative overflow-hidden">
          <div className="text-[10px] uppercase font-black text-gray-400">Database Engine</div>
          <div className="text-base font-black text-emerald-400 mt-1 flex items-center gap-1.5">
            <Database size={15} />
            IndexedDB
          </div>
          <div className="text-[10px] text-emerald-300 font-medium mt-0.5">
            10,000+ Students Scalable
          </div>
        </div>
      </div>

      {/* 5. COURSE BREAKDOWN & QUICK UTILITIES SPLIT */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Left: Stream Breakdown */}
        <div className="lg:col-span-2 p-5 rounded-2xl border border-[#1e293b] bg-[#0d121c] space-y-3">
          <div className="flex items-center justify-between border-b border-[#1e293b] pb-2.5">
            <div>
              <h3 className="text-sm font-extrabold text-white">Course & Stream Candidate Distribution</h3>
              <p className="text-[11px] text-gray-400">Candidates seated according to SPPU course codes</p>
            </div>
            <span className="text-xs font-bold text-cyan-400 font-mono">
              {courseCounts.length} Active Streams
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            {courseCounts.map(([course, count]) => {
              const pct = Math.round((count / Math.max(1, students.length)) * 100);
              return (
                <div
                  key={course}
                  className="p-3 rounded-xl bg-[#111827] border border-slate-800 space-y-1.5"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-200">{course}</span>
                    <span className="font-mono text-cyan-400 font-extrabold">
                      {count.toLocaleString()} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-cyan-500 to-blue-500 rounded-full"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Quick Tools */}
        <div className="p-5 rounded-2xl border border-[#1e293b] bg-[#0d121c] space-y-3 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 border-b border-[#1e293b] pb-2.5">
              <Sparkles size={16} className="text-amber-400" />
              <h3 className="text-sm font-extrabold text-white">Institutional Exam Tools</h3>
            </div>
            <p className="text-[11px] text-gray-400 mt-1">Quick-access administrative utilities</p>

            <div className="space-y-2 mt-3">
              <button
                onClick={onOpenMasters}
                className="w-full flex items-center justify-between p-2.5 rounded-xl bg-[#111827] hover:bg-[#161f30] border border-slate-800 text-xs font-bold text-amber-300 transition"
              >
                <div className="flex items-center gap-2">
                  <Sliders size={14} className="text-amber-400" />
                  <span>Institutional Masters Setup</span>
                </div>
                <ArrowRight size={13} />
              </button>

              <button
                onClick={onOpenSeatFinder}
                className="w-full flex items-center justify-between p-2.5 rounded-xl bg-[#111827] hover:bg-[#161f30] border border-slate-800 text-xs font-bold text-cyan-300 transition"
              >
                <div className="flex items-center gap-2">
                  <Search size={14} className="text-cyan-400" />
                  <span>Entrance Porch Desk Kiosk</span>
                </div>
                <ArrowRight size={13} />
              </button>

              <button
                onClick={onExportBackup}
                className="w-full flex items-center justify-between p-2.5 rounded-xl bg-[#111827] hover:bg-[#161f30] border border-slate-800 text-xs font-bold text-blue-300 transition"
              >
                <div className="flex items-center gap-2">
                  <Download size={14} className="text-blue-400" />
                  <span>Export JSON Database Backup</span>
                </div>
                <ArrowRight size={13} />
              </button>

              <button
                onClick={onImportBackup}
                className="w-full flex items-center justify-between p-2.5 rounded-xl bg-[#111827] hover:bg-[#161f30] border border-slate-800 text-xs font-bold text-purple-300 transition"
              >
                <div className="flex items-center gap-2">
                  <UploadCloud size={14} className="text-purple-400" />
                  <span>Restore JSON Database Backup</span>
                </div>
                <ArrowRight size={13} />
              </button>
            </div>
          </div>

          <div className="pt-3 border-t border-[#1e293b] flex items-center justify-between text-[11px] text-gray-400">
            <span className="flex items-center gap-1 text-emerald-400 font-bold">
              <ShieldCheck size={13} />
              Anti-Duplication Active
            </span>
            <span className="font-mono">SPPU Center 0234</span>
          </div>
        </div>
      </div>
    </div>
  );
}
