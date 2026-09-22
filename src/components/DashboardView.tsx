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
  CalendarCheck,
  ScrollText,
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
  isDarkMode?: boolean;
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
  isDarkMode = true,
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
      <div
        className={`rounded-2xl border p-6 transition-all ${
          isDarkMode
            ? "bg-slate-900/90 border-slate-800 text-white shadow-xl"
            : "bg-white border-slate-200/80 text-slate-900 shadow-xs"
        }`}
      >
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <div
              className={`p-2 rounded-2xl border shadow-xs shrink-0 flex items-center -space-x-2 ${
                isDarkMode ? "bg-slate-950 border-slate-700" : "bg-slate-50 border-slate-200"
              }`}
            >
              <CollegeLogo size={46} />
              <SPPULogo size={40} />
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${
                    isDarkMode
                      ? "bg-blue-500/20 text-blue-300 border-blue-500/40"
                      : "bg-blue-50 text-blue-700 border-blue-200"
                  }`}
                >
                  Examination Control Cell
                </span>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                    isDarkMode
                      ? "bg-slate-800 text-slate-300 border-slate-700"
                      : "bg-slate-100 text-slate-700 border-slate-200"
                  }`}
                >
                  Center 0234 • PUNCODE CAAP014250
                </span>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full border flex items-center gap-1 ${
                    isDarkMode
                      ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                      : "bg-emerald-50 text-emerald-700 border-emerald-200"
                  }`}
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Live Operations
                </span>
              </div>
              <h1
                className={`text-xl md:text-2xl font-bold tracking-tight ${
                  isDarkMode ? "text-white" : "text-slate-900"
                }`}
              >
                {COLLEGE_PROFILE.collegeName}
              </h1>
              <p
                className={`text-xs font-medium ${
                  isDarkMode ? "text-slate-400" : "text-slate-500"
                }`}
              >
                {COLLEGE_PROFILE.location} • Affiliated to Savitribai Phule Pune University (SPPU)
              </p>
            </div>
          </div>

          {/* Quick Action Button */}
          <div className="flex items-center gap-3 shrink-0 w-full sm:w-auto">
            <button
              onClick={onOpenSeatFinder}
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-semibold text-xs flex items-center justify-center gap-2 shadow-lg shadow-blue-500/25 transition"
            >
              <Search size={15} />
              <span>Student Seat Finder Kiosk</span>
            </button>
          </div>
        </div>

        {/* PROMINENT ACADEMIC YEAR & SESSION HIGHLIGHT BAR */}
        <div
          className={`mt-5 pt-4 border-t grid grid-cols-1 md:grid-cols-3 gap-3 ${
            isDarkMode ? "border-slate-800" : "border-slate-100"
          }`}
        >
          {/* Academic Year */}
          <div
            className={`p-3.5 rounded-xl border flex items-center justify-between ${
              isDarkMode
                ? "bg-purple-950/40 border-purple-900/60"
                : "bg-purple-50/50 border-purple-100"
            }`}
          >
            <div className="space-y-0.5">
              <div
                className={`text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 ${
                  isDarkMode ? "text-purple-400" : "text-purple-700"
                }`}
              >
                <Calendar size={13} />
                <span>Academic Year</span>
              </div>
              <div
                className={`text-lg font-bold tracking-tight ${
                  isDarkMode ? "text-white" : "text-slate-900"
                }`}
              >
                AY {academicYear}
              </div>
              <div
                className={`text-[10px] font-medium ${
                  isDarkMode ? "text-purple-300" : "text-purple-700/80"
                }`}
              >
                Active Institutional Term
              </div>
            </div>
            {onRequestChangeTerm && (
              <button
                onClick={onRequestChangeTerm}
                className={`text-[10px] font-bold px-2.5 py-1 rounded-lg border transition shadow-xs ${
                  isDarkMode
                    ? "bg-slate-900 border-purple-800 text-purple-300 hover:bg-purple-950/50"
                    : "bg-white border-purple-200 text-purple-700 hover:bg-purple-100"
                }`}
              >
                Switch Year
              </button>
            )}
          </div>

          {/* University Exam Session */}
          <div
            className={`p-3.5 rounded-xl border flex items-center justify-between ${
              isDarkMode
                ? "bg-sky-950/40 border-sky-900/60"
                : "bg-sky-50/50 border-sky-100"
            }`}
          >
            <div className="space-y-0.5">
              <div
                className={`text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 ${
                  isDarkMode ? "text-sky-400" : "text-sky-700"
                }`}
              >
                <Sparkles size={13} />
                <span>SPPU Exam Session</span>
              </div>
              <div
                className={`text-base font-bold tracking-tight ${
                  isDarkMode ? "text-white" : "text-slate-900"
                }`}
              >
                {sessionLabel}
              </div>
              <div
                className={`text-[10px] font-medium ${
                  isDarkMode ? "text-sky-300" : "text-sky-700/80"
                }`}
              >
                {sessionSub}
              </div>
            </div>
            {onRequestChangeTerm && (
              <button
                onClick={onRequestChangeTerm}
                className={`text-[10px] font-bold px-2.5 py-1 rounded-lg border transition shadow-xs ${
                  isDarkMode
                    ? "bg-slate-900 border-sky-800 text-sky-300 hover:bg-sky-950/50"
                    : "bg-white border-sky-200 text-sky-700 hover:bg-sky-100"
                }`}
              >
                Switch Session
              </button>
            )}
          </div>

          {/* Daily Slot & Today's Paper Date */}
          <div
            className={`p-3.5 rounded-xl border space-y-0.5 ${
              isDarkMode
                ? "bg-amber-950/40 border-amber-900/60"
                : "bg-amber-50/50 border-amber-100"
            }`}
          >
            <div
              className={`text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 ${
                isDarkMode ? "text-amber-400" : "text-amber-700"
              }`}
            >
              <Clock size={13} />
              <span>Active Exam Conduction Slot</span>
            </div>
            <div
              className={`text-sm font-bold tracking-tight ${
                isDarkMode ? "text-white" : "text-slate-900"
              }`}
            >
              {slot}
            </div>
            <div
              className={`text-[10px] font-medium flex items-center gap-1 ${
                isDarkMode ? "text-amber-300" : "text-amber-700/80"
              }`}
            >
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
          className={`group cursor-pointer p-4 rounded-2xl border transition-all relative overflow-hidden ${
            isDarkMode
              ? "bg-slate-900 border-slate-800 hover:border-blue-500/60 hover:bg-slate-850"
              : "bg-white border-slate-200/80 hover:border-blue-400 hover:shadow-md"
          }`}
        >
          <div className="flex items-center justify-between">
            <div className={`p-2.5 rounded-xl ${isDarkMode ? "bg-blue-500/20 text-blue-400" : "bg-blue-50 text-blue-600"} group-hover:scale-105 transition`}>
              <UploadCloud size={20} />
            </div>
          </div>
          <h3 className={`font-bold text-sm mt-3 group-hover:text-blue-400 transition ${isDarkMode ? "text-white" : "text-slate-900"}`}>
            SPPU University Sync
          </h3>
          <p className={`text-xs mt-1 line-clamp-2 ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}>
            Import university student hall tickets, parse PRN/Seat numbers, and deduplicate records.
          </p>
          <div className="mt-3 text-xs font-semibold text-blue-400 flex items-center gap-1 group-hover:translate-x-1 transition">
            <span>Import Student Records</span>
            <ArrowRight size={13} />
          </div>
        </div>

        {/* Planning & Seating */}
        <div
          onClick={() => onNavigate("planning-hub")}
          className={`group cursor-pointer p-4 rounded-2xl border transition-all relative overflow-hidden ${
            isDarkMode
              ? "bg-slate-900 border-slate-800 hover:border-amber-500/60 hover:bg-slate-850"
              : "bg-white border-slate-200/80 hover:border-amber-400 hover:shadow-md"
          }`}
        >
          <div className="flex items-center justify-between">
            <div className={`p-2.5 rounded-xl ${isDarkMode ? "bg-amber-500/20 text-amber-400" : "bg-amber-50 text-amber-600"} group-hover:scale-105 transition`}>
              <Layers size={20} />
            </div>
          </div>
          <h3 className={`font-bold text-sm mt-3 group-hover:text-amber-400 transition ${isDarkMode ? "text-white" : "text-slate-900"}`}>
            Exam Planning Hub
          </h3>
          <p className={`text-xs mt-1 line-clamp-2 ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}>
            Consolidated University timetables, class student rosters, and anti-collusion bench allocation.
          </p>
          <div className="mt-3 flex items-center justify-between text-xs font-semibold text-amber-400">
            <span className="flex items-center gap-1 group-hover:translate-x-0.5 transition">
              <span>Exam Timetable & Seating</span>
              <ArrowRight size={13} />
            </span>
          </div>
        </div>

        {/* Conduction & Attendance */}
        <div
          onClick={() => onNavigate("conduction-liveblocks")}
          className={`group cursor-pointer p-4 rounded-2xl border transition-all relative overflow-hidden ${
            isDarkMode
              ? "bg-slate-900 border-slate-800 hover:border-emerald-500/60 hover:bg-slate-850"
              : "bg-white border-slate-200/80 hover:border-emerald-400 hover:shadow-md"
          }`}
        >
          <div className="flex items-center justify-between">
            <div className={`p-2.5 rounded-xl ${isDarkMode ? "bg-emerald-500/20 text-emerald-400" : "bg-emerald-50 text-emerald-600"} group-hover:scale-105 transition`}>
              <CheckCircle2 size={20} />
            </div>
          </div>
          <h3 className={`font-bold text-sm mt-3 group-hover:text-emerald-400 transition ${isDarkMode ? "text-white" : "text-slate-900"}`}>
            Conduction &amp; Attendance
          </h3>
          <p className={`text-xs mt-1 line-clamp-2 ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}>
            Track real-time candidate attendance, scan 32P answer books, and print Junior Supervisor reports.
          </p>
          <div className="mt-3 text-xs font-semibold text-emerald-400 flex items-center gap-1 group-hover:translate-x-1 transition">
            <span>Live Block Attendance</span>
            <ArrowRight size={13} />
          </div>
        </div>

        {/* CAP Dispatch & Vouchers */}
        <div
          onClick={() => onNavigate("conduction-cap-bundles")}
          className={`group cursor-pointer p-4 rounded-2xl border transition-all relative overflow-hidden ${
            isDarkMode
              ? "bg-slate-900 border-slate-800 hover:border-teal-500/60 hover:bg-slate-850"
              : "bg-white border-slate-200/80 hover:border-teal-400 hover:shadow-md"
          }`}
        >
          <div className="flex items-center justify-between">
            <div className={`p-2.5 rounded-xl ${isDarkMode ? "bg-teal-500/20 text-teal-400" : "bg-teal-50 text-teal-600"} group-hover:scale-105 transition`}>
              <Package size={20} />
            </div>
          </div>
          <h3 className={`font-bold text-sm mt-3 group-hover:text-teal-400 transition ${isDarkMode ? "text-white" : "text-slate-900"}`}>
            CAP Dispatch &amp; Billing
          </h3>
          <p className={`text-xs mt-1 line-clamp-2 ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}>
            Pack 25/30 script bundles for Pune University CAP center and generate supervisor remuneration bills.
          </p>
          <div className="mt-3 text-xs font-semibold text-teal-400 flex items-center gap-1 group-hover:translate-x-1 transition">
            <span>Form-A & Packing Slips</span>
            <ArrowRight size={13} />
          </div>
        </div>
      </div>

      {/* 4. REAL-TIME CENTER STATS KPI STRIP */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {/* Total Candidates */}
        <div className={`p-4 rounded-2xl border ${isDarkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200/80 shadow-xs"}`}>
          <div className="text-[10px] uppercase font-bold text-slate-400">Total Enrolled</div>
          <div className={`text-2xl font-bold mt-1 ${isDarkMode ? "text-white" : "text-slate-900"}`}>
            {students.length.toLocaleString()}
          </div>
          <div className="text-[10px] text-emerald-400 font-semibold mt-0.5 flex items-center gap-1">
            <CheckCircle2 size={11} /> PRN Verified
          </div>
        </div>

        {/* Active Blocks */}
        <div className={`p-4 rounded-2xl border ${isDarkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200/80 shadow-xs"}`}>
          <div className="text-[10px] uppercase font-bold text-slate-400">Active Blocks</div>
          <div className={`text-2xl font-bold mt-1 ${isDarkMode ? "text-blue-400" : "text-blue-700"}`}>
            {blocks.length}
          </div>
          <div className="text-[10px] text-slate-400 font-medium mt-0.5">
            Across {rooms.length} Halls
          </div>
        </div>

        {/* Hall Capacity */}
        <div className={`p-4 rounded-2xl border ${isDarkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200/80 shadow-xs"}`}>
          <div className="text-[10px] uppercase font-bold text-slate-400">Total Seats</div>
          <div className={`text-2xl font-bold mt-1 ${isDarkMode ? "text-indigo-400" : "text-indigo-700"}`}>
            {totalCapacity.toLocaleString()}
          </div>
          <div className="text-[10px] text-slate-400 font-medium mt-0.5">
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

      {/* 4.5 AUTO-GENERATED EXAMINATION REPORTS & DISPATCH SUITE */}
      <div className={`p-6 rounded-2xl border transition-all ${
        isDarkMode
          ? "bg-slate-900 border-slate-800 text-white shadow-xl"
          : "bg-white border-slate-200/80 text-slate-900 shadow-xs"
      }`}>
        <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-4 mb-4 ${
          isDarkMode ? "border-slate-800" : "border-slate-100"
        }`}>
          <div>
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-amber-500/20 text-amber-400">
                <Sparkles size={18} />
              </span>
              <h3 className="text-base font-black tracking-tight">
                Auto-Generated Examination Reports &amp; Dispatch Center
              </h3>
            </div>
            <p className={`text-xs mt-1 ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}>
              All mandatory SPPU college reports generated automatically from Masters &amp; student registries with 0 manual typing
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-xs font-bold">
              <CheckCircle2 size={13} />
              <span>Auto-Synced from Masters</span>
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-3">
          {/* Report 1: Consolidated Timetable Matrix */}
          <div
            onClick={() => onNavigate("planning-timetable")}
            className={`p-4 rounded-xl border cursor-pointer group transition transform hover:-translate-y-0.5 ${
              isDarkMode ? "bg-slate-950/60 border-slate-800 hover:border-blue-500/60 hover:bg-slate-800/40" : "bg-slate-50 border-slate-200 hover:border-blue-400 hover:bg-white hover:shadow-md"
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="p-2 rounded-lg bg-blue-500/20 text-blue-400 group-hover:scale-110 transition">
                <CalendarCheck size={18} />
              </div>
              <span className="text-[10px] font-bold text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded">
                Live Matrix
              </span>
            </div>
            <h4 className="font-bold text-xs mt-2.5 group-hover:text-blue-400 transition">
              Consolidated Timetable Matrix
            </h4>
            <p className={`text-[11px] mt-1 line-clamp-2 ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}>
              Multi-course combined schedule with auto Total Students &amp; Total Blocks rowspans.
            </p>
            <div className="mt-3 text-[11px] font-bold text-blue-400 flex items-center gap-1 group-hover:translate-x-1 transition">
              <span>View &amp; Print Matrix</span>
              <ArrowRight size={12} />
            </div>
          </div>

          {/* Report 2: Notice Board Seating Chart */}
          <div
            onClick={() => onNavigate("planning-noticeboard")}
            className={`p-4 rounded-xl border cursor-pointer group transition transform hover:-translate-y-0.5 ${
              isDarkMode ? "bg-slate-950/60 border-slate-800 hover:border-indigo-500/60 hover:bg-slate-800/40" : "bg-slate-50 border-slate-200 hover:border-indigo-400 hover:bg-white hover:shadow-md"
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="p-2 rounded-lg bg-indigo-500/20 text-indigo-400 group-hover:scale-110 transition">
                <Printer size={18} />
              </div>
              <span className="text-[10px] font-bold text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded">
                All Seat Nos
              </span>
            </div>
            <h4 className="font-bold text-xs mt-2.5 group-hover:text-indigo-400 transition">
              Notice Board Seating Chart
            </h4>
            <p className={`text-[11px] mt-1 line-clamp-2 ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}>
              All candidate seat numbers listed per block &amp; room without range approximations.
            </p>
            <div className="mt-3 text-[11px] font-bold text-indigo-400 flex items-center gap-1 group-hover:translate-x-1 transition">
              <span>Generate Poster</span>
              <ArrowRight size={12} />
            </div>
          </div>

          {/* Report 3: Junior Supervisor Attendance Report */}
          <div
            onClick={() => onNavigate("conduction-reports")}
            className={`p-4 rounded-xl border cursor-pointer group transition transform hover:-translate-y-0.5 ${
              isDarkMode ? "bg-slate-950/60 border-slate-800 hover:border-emerald-500/60 hover:bg-slate-800/40" : "bg-slate-50 border-slate-200 hover:border-emerald-400 hover:bg-white hover:shadow-md"
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="p-2 rounded-lg bg-emerald-500/20 text-emerald-400 group-hover:scale-110 transition">
                <FileSpreadsheet size={18} />
              </div>
              <span className="text-[10px] font-bold text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded">
                Form No. 1
              </span>
            </div>
            <h4 className="font-bold text-xs mt-2.5 group-hover:text-emerald-400 transition">
              Junior Supervisor Report
            </h4>
            <p className={`text-[11px] mt-1 line-clamp-2 ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}>
              Official SPPU Junior Supervisor statement, candidate signatures &amp; 32P book balance.
            </p>
            <div className="mt-3 text-[11px] font-bold text-emerald-400 flex items-center gap-1 group-hover:translate-x-1 transition">
              <span>Print Block Reports</span>
              <ArrowRight size={12} />
            </div>
          </div>

          {/* Report 4: CAP Center Bundle Packing Slips */}
          <div
            onClick={() => onNavigate("conduction-cap-bundles")}
            className={`p-4 rounded-xl border cursor-pointer group transition transform hover:-translate-y-0.5 ${
              isDarkMode ? "bg-slate-950/60 border-slate-800 hover:border-teal-500/60 hover:bg-slate-800/40" : "bg-slate-50 border-slate-200 hover:border-teal-400 hover:bg-white hover:shadow-md"
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="p-2 rounded-lg bg-teal-500/20 text-teal-400 group-hover:scale-110 transition">
                <Package size={18} />
              </div>
              <span className="text-[10px] font-bold text-teal-400 bg-teal-500/10 px-1.5 py-0.5 rounded">
                Form-A Slips
              </span>
            </div>
            <h4 className="font-bold text-xs mt-2.5 group-hover:text-teal-400 transition">
              CAP Bundle Packing Slips
            </h4>
            <p className={`text-[11px] mt-1 line-clamp-2 ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}>
              Chunked 25/30 answer book bundle wrappers with barcoded serial slips for University CAP.
            </p>
            <div className="mt-3 text-[11px] font-bold text-teal-400 flex items-center gap-1 group-hover:translate-x-1 transition">
              <span>Print CAP Bundles</span>
              <ArrowRight size={12} />
            </div>
          </div>

          {/* Report 5: Supervisor Duty Orders & Bills */}
          <div
            onClick={() => onNavigate("planning-supervisors")}
            className={`p-4 rounded-xl border cursor-pointer group transition transform hover:-translate-y-0.5 ${
              isDarkMode ? "bg-slate-950/60 border-slate-800 hover:border-purple-500/60 hover:bg-slate-800/40" : "bg-slate-50 border-slate-200 hover:border-purple-400 hover:bg-white hover:shadow-md"
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="p-2 rounded-lg bg-purple-500/20 text-purple-400 group-hover:scale-110 transition">
                <ScrollText size={18} />
              </div>
              <span className="text-[10px] font-bold text-purple-400 bg-purple-500/10 px-1.5 py-0.5 rounded">
                Staff Duties
              </span>
            </div>
            <h4 className="font-bold text-xs mt-2.5 group-hover:text-purple-400 transition">
              Supervisor Duty Orders &amp; Bills
            </h4>
            <p className={`text-[11px] mt-1 line-clamp-2 ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}>
              Fair-share duty allocations, official appointment orders &amp; SPPU honorarium bills.
            </p>
            <div className="mt-3 text-[11px] font-bold text-purple-400 flex items-center gap-1 group-hover:translate-x-1 transition">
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
          className={`lg:col-span-2 p-6 rounded-2xl border space-y-3 shadow-xs ${
            isDarkMode
              ? "bg-slate-900 border-slate-800 text-white"
              : "bg-white border-slate-200/80 text-slate-900"
          }`}
        >
          <div
            className={`flex items-center justify-between border-b pb-2.5 ${
              isDarkMode ? "border-slate-800" : "border-slate-100"
            }`}
          >
            <div>
              <h3 className={`text-sm font-bold ${isDarkMode ? "text-white" : "text-slate-900"}`}>
                Course &amp; Stream Candidate Distribution
              </h3>
              <p className={`text-xs ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}>
                Candidates seated according to SPPU course codes
              </p>
            </div>
            <span
              className={`text-xs font-bold px-2.5 py-1 rounded-full border ${
                isDarkMode
                  ? "text-blue-400 bg-blue-950/60 border-blue-800"
                  : "text-blue-700 bg-blue-50 border-blue-200"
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
                    isDarkMode
                      ? "bg-slate-800/60 border-slate-700/60 text-slate-200"
                      : "bg-slate-50 border-slate-200/80 text-slate-800"
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold">{course}</span>
                    <span className={`font-bold ${isDarkMode ? "text-white" : "text-slate-900"}`}>
                      {count.toLocaleString()} ({pct}%)
                    </span>
                  </div>
                  <div
                    className={`h-2 w-full rounded-full overflow-hidden ${
                      isDarkMode ? "bg-slate-700" : "bg-slate-200"
                    }`}
                  >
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
        <div
          className={`p-6 rounded-2xl border space-y-3 flex flex-col justify-between shadow-xs ${
            isDarkMode
              ? "bg-slate-900 border-slate-800 text-white"
              : "bg-white border-slate-200/80 text-slate-900"
          }`}
        >
          <div>
            <div
              className={`flex items-center gap-2 border-b pb-2.5 ${
                isDarkMode ? "border-slate-800" : "border-slate-100"
              }`}
            >
              <Sparkles size={16} className="text-amber-500" />
              <h3 className={`text-sm font-bold ${isDarkMode ? "text-white" : "text-slate-900"}`}>
                Institutional Exam Tools
              </h3>
            </div>
            <p className={`text-xs mt-1 ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}>
              Quick-access administrative utilities
            </p>

            <div className="space-y-2 mt-3">
              <button
                onClick={onOpenMasters}
                className={`w-full flex items-center justify-between p-2.5 rounded-xl border text-xs font-semibold transition ${
                  isDarkMode
                    ? "bg-slate-800/80 hover:bg-slate-750 border-slate-700 text-slate-200"
                    : "bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700"
                }`}
              >
                <div className="flex items-center gap-2">
                  <Sliders size={14} className="text-amber-500" />
                  <span>Institutional Masters Setup</span>
                </div>
                <ArrowRight size={13} />
              </button>

              <button
                onClick={() => onNavigate("planning-noticeboard")}
                className={`w-full flex items-center justify-between p-2.5 rounded-xl border text-xs font-semibold transition ${
                  isDarkMode
                    ? "bg-slate-800/80 hover:bg-slate-750 border-slate-700 text-slate-200"
                    : "bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700"
                }`}
              >
                <div className="flex items-center gap-2">
                  <Printer size={14} className="text-blue-400" />
                  <span>Notice Board Seating Chart</span>
                </div>
                <ArrowRight size={13} />
              </button>

              <button
                onClick={() => onNavigate("evaluation-remuneration")}
                className={`w-full flex items-center justify-between p-2.5 rounded-xl border text-xs font-semibold transition ${
                  isDarkMode
                    ? "bg-slate-800/80 hover:bg-slate-750 border-slate-700 text-slate-200"
                    : "bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700"
                }`}
              >
                <div className="flex items-center gap-2">
                  <Award size={14} className="text-emerald-400" />
                  <span>Staff Remuneration Billing</span>
                </div>
                <ArrowRight size={13} />
              </button>
            </div>
          </div>

          <div
            className={`pt-3 border-t flex items-center justify-between text-xs ${
              isDarkMode ? "border-slate-800 text-slate-400" : "border-slate-100 text-slate-500"
            }`}
          >
            <span>
              Center Code: <strong className={isDarkMode ? "text-slate-200" : "text-slate-800"}>0234</strong>
            </span>
            <button
              onClick={onExportBackup}
              className="text-blue-500 hover:underline font-semibold flex items-center gap-1"
            >
              <Download size={12} /> Backup DB
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
