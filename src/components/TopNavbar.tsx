// src/components/TopNavbar.tsx
"use client";

import React, { useState, useRef, useEffect } from "react";
import {
  Search,
  Calendar,
  Clock,
  ChevronRight,
  Sliders,
  ShieldCheck,
  Sparkles,
  Download,
  UploadCloud,
  Settings,
  ChevronDown,
  LayoutDashboard,
  CheckCircle2,
  Database,
  Building,
} from "lucide-react";
import { NavItemKey, WORKFLOW_GROUPS } from "./Sidebar";
import {
  AcademicYearString,
  UniversitySessionType,
  DailySlotType,
  ACADEMIC_YEARS,
  EXAM_SESSIONS,
  DAILY_SLOTS,
} from "@/lib/sample-data";

interface TopNavbarProps {
  activeKey: NavItemKey;
  sidebarOpen: boolean;
  academicYear: AcademicYearString;
  onChangeAcademicYear: (year: AcademicYearString) => void;
  examSession: UniversitySessionType;
  onChangeExamSession: (session: UniversitySessionType) => void;
  examDate: string;
  onChangeExamDate: (date: string) => void;
  slot: DailySlotType;
  onChangeSlot: (slot: DailySlotType) => void;
  searchQuery: string;
  onChangeSearch: (query: string) => void;
  onOpenMasterSettings: () => void;
  totalCandidates: number;
  onOpenSeatFinder?: () => void;
  onExportBackup?: () => void;
  onImportBackup?: () => void;
  isSaved?: boolean;
}

export default function TopNavbar({
  activeKey,
  sidebarOpen,
  academicYear,
  onChangeAcademicYear,
  examSession,
  onChangeExamSession,
  examDate,
  onChangeExamDate,
  slot,
  onChangeSlot,
  searchQuery,
  onChangeSearch,
  onOpenMasterSettings,
  totalCandidates,
  onOpenSeatFinder,
  onExportBackup,
  onImportBackup,
  isSaved = true,
}: TopNavbarProps) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const settingsMenuRef = useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (settingsMenuRef.current && !settingsMenuRef.current.contains(event.target as Node)) {
        setSettingsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Compute active navigation breadcrumbs
  let activeGroupTitle = "Operational Workflow";
  let activeItemLabel = "Overview";

  if (activeKey === "dashboard") {
    activeGroupTitle = "Main Hub";
    activeItemLabel = "Executive Dashboard";
  } else {
    for (const group of WORKFLOW_GROUPS) {
      const item = group.items.find((i) => i.key === activeKey);
      if (item) {
        activeGroupTitle = group.title;
        activeItemLabel = item.label;
        break;
      }
    }
  }

  return (
    <header
      className={`sticky top-0 z-30 h-16 border-b px-4 flex items-center justify-between transition-all duration-300 bg-[#0b0f17]/95 backdrop-blur-xl border-[#1e293b] text-slate-200 shadow-xl ${
        sidebarOpen ? "ml-72" : "ml-20"
      }`}
    >
      {/* 1. LEFT: Streamlined Breadcrumbs & Live Pulse */}
      <div className="flex items-center gap-3 overflow-hidden">
        {activeKey === "dashboard" ? (
          <div className="flex items-center gap-2">
            <span className="font-extrabold text-white text-xs px-2.5 py-1 rounded-lg bg-gradient-to-r from-blue-600/30 to-cyan-600/30 text-cyan-300 border border-cyan-500/30 flex items-center gap-1.5 shadow-xs">
              <span className="h-2 w-2 rounded-full bg-cyan-400 animate-pulse" />
              Executive Dashboard
            </span>
            <span className="hidden xl:inline text-[11px] text-gray-400 font-medium truncate">
              Hon. B. J. College, Ale (Center 0234)
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-xs font-semibold truncate">
            <span className="text-gray-400 hidden xl:inline">Workflow</span>
            <ChevronRight size={12} className="text-gray-500 hidden xl:inline" />
            <span className="text-blue-400 font-bold hidden md:inline truncate">{activeGroupTitle}</span>
            <ChevronRight size={12} className="text-gray-500 hidden md:inline" />
            <span className="font-extrabold text-white px-2 py-0.5 rounded-md bg-blue-600/20 text-blue-300 border border-blue-500/30 truncate">
              {activeItemLabel}
            </span>
          </div>
        )}
      </div>

      {/* 2. CENTER: Pure Daily Operational Controls (Date, Slot, Quick Kiosk Search) */}
      <div className="flex items-center gap-2.5">
        {/* Quick Student Kiosk / Seat Finder Bar */}
        {onOpenSeatFinder && (
          <button
            onClick={onOpenSeatFinder}
            className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#111827] hover:bg-[#161f30] border border-slate-700/60 hover:border-cyan-500/50 text-xs text-gray-400 hover:text-gray-200 transition shadow-inner group w-44 sm:w-56 lg:w-64"
            title="Open Student Seat Finder Kiosk (Find by PRN / Seat Number)"
          >
            <Search size={13} className="text-cyan-400 group-hover:scale-110 transition-transform shrink-0" />
            <span className="text-xs truncate">Find PRN / Seat No...</span>
            <kbd className="ml-auto hidden sm:inline-block text-[9px] font-mono px-1.5 py-0.2 rounded bg-slate-800 text-slate-400 border border-slate-700">
              Kiosk
            </kbd>
          </button>
        )}

        {/* Daily Examination Date */}
        <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-bold bg-[#111827] border-slate-700/60 text-slate-300 shadow-inner">
          <Calendar size={13} className="text-blue-400 shrink-0" />
          <input
            type="date"
            value={examDate}
            onChange={(e) => onChangeExamDate(e.target.value)}
            className="bg-transparent border-none outline-none text-xs font-bold cursor-pointer text-slate-200"
            title="Exam Date for Seating & Duty Roster"
          />
        </div>

        {/* Daily Slot Toggle: Morning vs Afternoon Pill */}
        <div className="flex items-center p-0.5 rounded-xl bg-[#111827] border border-slate-700/60 shadow-inner">
          <button
            type="button"
            onClick={() => onChangeSlot("MORNING (10:00 - 13:00)")}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition ${
              slot.startsWith("MORNING")
                ? "bg-amber-500 text-black shadow-xs font-black"
                : "text-gray-400 hover:text-white"
            }`}
            title="Morning Session (10:00 AM - 01:00 PM)"
          >
            <span>☀️ Morning</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeSlot("AFTERNOON (14:00 - 17:00)")}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition ${
              slot.startsWith("AFTERNOON")
                ? "bg-indigo-600 text-white shadow-xs font-black"
                : "text-gray-400 hover:text-white"
            }`}
            title="Afternoon Session (02:00 PM - 05:00 PM)"
          >
            <span>🌙 Afternoon</span>
          </button>
        </div>
      </div>

      {/* 3. RIGHT: Consolidated Settings & Tools Menu + Center Code Badge */}
      <div className="flex items-center gap-2">
        {/* Consolidated Settings & Maintenance Dropdown */}
        <div className="relative" ref={settingsMenuRef}>
          <button
            onClick={() => setSettingsOpen(!settingsOpen)}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold transition border ${
              settingsOpen
                ? "bg-blue-600 text-white border-blue-400 shadow-md shadow-blue-500/20"
                : "bg-[#111827] text-gray-300 border-slate-700/70 hover:text-white hover:border-slate-500"
            }`}
            title="Academic Term, Database Backup & Master Configurations"
          >
            <Settings size={14} className={settingsOpen ? "animate-spin-slow text-white" : "text-gray-400"} />
            <span className="hidden md:inline">Settings & Tools</span>
            <ChevronDown size={12} className={`transition-transform duration-200 ${settingsOpen ? "rotate-180" : ""}`} />
          </button>

          {/* Floating Settings Dropdown Panel */}
          {settingsOpen && (
            <div className="absolute right-0 mt-2 w-80 rounded-2xl bg-[#0f172a] border border-slate-700 shadow-2xl p-3 space-y-3 z-50 animate-fadeIn">
              {/* Header */}
              <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-white uppercase tracking-wider">
                  <Sliders size={13} className="text-cyan-400" />
                  <span>Center Configuration</span>
                </div>
                <span className="text-[10px] text-gray-400">One-Time / Occasional</span>
              </div>

              {/* 1. Academic Year */}
              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase tracking-wider text-purple-400 flex items-center gap-1">
                  <span>🎓 Academic Year:</span>
                </label>
                <select
                  value={academicYear}
                  onChange={(e) => onChangeAcademicYear(e.target.value as AcademicYearString)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#1e293b] border border-purple-500/30 text-purple-200 text-xs font-bold outline-none cursor-pointer focus:border-purple-400"
                >
                  {ACADEMIC_YEARS.map((ay) => (
                    <option key={ay} value={ay} className="bg-slate-900 text-white">
                      Academic Year {ay}
                    </option>
                  ))}
                </select>
              </div>

              {/* 2. University Session */}
              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase tracking-wider text-cyan-400 flex items-center gap-1">
                  <span>🏛️ University Exam Session:</span>
                </label>
                <select
                  value={examSession}
                  onChange={(e) => onChangeExamSession(e.target.value as UniversitySessionType)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#1e293b] border border-cyan-500/30 text-cyan-200 text-xs font-bold outline-none cursor-pointer focus:border-cyan-400"
                >
                  {EXAM_SESSIONS.map((sess) => (
                    <option key={sess.key} value={sess.key} className="bg-slate-900 text-white">
                      {sess.label} ({sess.months})
                    </option>
                  ))}
                </select>
              </div>

              {/* Divider */}
              <div className="border-t border-slate-800 pt-2 space-y-2">
                <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                  Institutional Masters Setup
                </div>
                <button
                  onClick={() => {
                    setSettingsOpen(false);
                    onOpenMasterSettings();
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-gradient-to-r from-amber-500/15 to-orange-500/15 border border-amber-500/30 text-amber-300 hover:text-white hover:border-amber-400 transition text-xs font-bold"
                >
                  <div className="flex items-center gap-2">
                    <Sliders size={14} className="text-amber-400" />
                    <span>One-Time Institutional Masters</span>
                  </div>
                  <ChevronRight size={13} />
                </button>
                <p className="text-[10px] text-gray-400">
                  Manage College Profile, Course List, Master Subjects, Classrooms & Teaching Staff.
                </p>
              </div>

              {/* Database Backup & Restore */}
              <div className="border-t border-slate-800 pt-2 space-y-2">
                <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400 flex items-center justify-between">
                  <span>Database Operations</span>
                  <span className="text-emerald-400 font-bold flex items-center gap-1">
                    <ShieldCheck size={11} /> Auto-Saved
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {onExportBackup && (
                    <button
                      onClick={() => {
                        setSettingsOpen(false);
                        onExportBackup();
                      }}
                      className="flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#1e293b] hover:bg-slate-800 border border-slate-700 text-blue-300 hover:text-white text-xs font-bold transition"
                    >
                      <Download size={13} className="text-blue-400" />
                      <span>Export JSON</span>
                    </button>
                  )}
                  {onImportBackup && (
                    <button
                      onClick={() => {
                        setSettingsOpen(false);
                        onImportBackup();
                      }}
                      className="flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#1e293b] hover:bg-slate-800 border border-slate-700 text-purple-300 hover:text-white text-xs font-bold transition"
                    >
                      <UploadCloud size={13} className="text-purple-400" />
                      <span>Import JSON</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Single Source of Truth / Dedup Confirmation */}
              <div className="p-2 rounded-lg bg-emerald-950/40 border border-emerald-500/20 text-emerald-400 text-[10px] flex items-center gap-1.5">
                <CheckCircle2 size={12} className="shrink-0 text-emerald-400" />
                <span>Single Source of Truth: Automated PRN Deduplication active across all {totalCandidates.toLocaleString()} records.</span>
              </div>
            </div>
          )}
        </div>

        {/* Center Code Badge */}
        <div
          className="px-2.5 py-1.5 rounded-xl border font-black text-[11px] flex items-center gap-1.5 shadow-xs bg-gradient-to-r from-emerald-950 via-[#0d2818] to-emerald-950 border-emerald-600/40 text-emerald-300"
          title="SPPU Examination Center Code"
        >
          <div className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse shadow-xs shadow-emerald-500" />
          <span className="tracking-wide">0234</span>
        </div>
      </div>
    </header>
  );
}
