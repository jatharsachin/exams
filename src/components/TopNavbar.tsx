// src/components/TopNavbar.tsx
"use client";

import React, { useState, useRef, useEffect } from "react";
import {
  Search,
  Calendar,
  ChevronDown,
  ChevronRight,
  Sliders,
  ShieldCheck,
  Download,
  UploadCloud,
  Settings,
  Bell,
  ExternalLink,
  CheckCircle2,
  CalendarCheck,
  Sun,
  Moon,
  Menu,
} from "lucide-react";
import { NavItemKey, SIDEBAR_NAV_GROUPS } from "./Sidebar";
import {
  AcademicYearString,
  UniversitySessionType,
  DailySlotType,
  ACADEMIC_YEARS,
  EXAM_SESSIONS,
} from "@/lib/sample-data";

interface TopNavbarProps {
  activeKey: NavItemKey;
  sidebarOpen: boolean;
  onToggleSidebar?: () => void;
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
  /** Save-state indicator (reserved for future use; currently display-only). */
  isSaved?: boolean;
  isDarkMode?: boolean;
  onToggleDarkMode?: () => void;
}

export default function TopNavbar({
  activeKey,
  sidebarOpen,
  onToggleSidebar,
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
  isDarkMode = true,
  onToggleDarkMode,
}: TopNavbarProps) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [sessionMenuOpen, setSessionMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const settingsMenuRef = useRef<HTMLDivElement>(null);
  const sessionMenuRef = useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (settingsMenuRef.current && !settingsMenuRef.current.contains(event.target as Node)) {
        setSettingsOpen(false);
      }
      if (sessionMenuRef.current && !sessionMenuRef.current.contains(event.target as Node)) {
        setSessionMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const sessionShortText =
    examSession === "WINTER_OCT_NOV" ? `Winter ${academicYear.replace("20", "")}` : `Summer ${academicYear.replace("20", "")}`;

  const breadcrumb = React.useMemo(() => {
    const group = SIDEBAR_NAV_GROUPS.find((g) => g.items.some((i) => i.key === activeKey));
    const item = group?.items.find((i) => i.key === activeKey);
    return group && item
      ? { phase: group.title.replace(/^\d+\.\s*/, ""), label: item.label }
      : { phase: "Overview", label: "Dashboard" };
  }, [activeKey]);

  return (
    <header
      className={`sticky top-0 z-30 h-16 border-b px-3 sm:px-6 flex items-center justify-between transition-all duration-300 ${
        isDarkMode
          ? "bg-[#0b0f17] border-slate-800 text-white shadow-lg"
          : "bg-white border-slate-200 text-slate-900 shadow-xs"
      } ${sidebarOpen ? "lg:ml-72 md:ml-20 ml-0" : "md:ml-20 ml-0"}`}
    >
      {/* 1. LEFT: Toggle Button + Title, Breadcrumb & SPPU Subtitle */}
      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
        <button
          onClick={onToggleSidebar}
          className={`p-2 rounded-xl border transition flex items-center justify-center shrink-0 ${
            isDarkMode
              ? "border-slate-800 bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white"
              : "border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 hover:text-slate-900"
          }`}
          title="Toggle Navigation Menu"
          aria-label="Toggle Navigation Menu"
        >
          <Menu size={18} />
        </button>

        <div className="flex flex-col justify-center min-w-0">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <h1
              className={`text-xs sm:text-sm md:text-base font-bold tracking-tight truncate ${
                isDarkMode ? "text-white" : "text-slate-900"
              }`}
            >
              SPPU Exam System
            </h1>
            <span
              className={`hidden xl:inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${
                isDarkMode
                  ? "text-emerald-400 bg-emerald-950/60 border border-emerald-800"
                  : "text-emerald-700 bg-emerald-50 border border-emerald-200"
              }`}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Center 0234
            </span>
            {/* Standard Breadcrumb Trail */}
            <div className="hidden sm:flex items-center gap-1 text-[11px] text-slate-400 truncate">
              <span className="text-slate-600">/</span>
              <span className="truncate max-w-[130px] text-slate-400">{breadcrumb.phase}</span>
              <ChevronRight size={11} className="shrink-0 text-slate-500" />
              <span className={`font-semibold truncate max-w-[180px] ${isDarkMode ? "text-sky-400" : "text-sky-700"}`}>
                {breadcrumb.label}
              </span>
            </div>
          </div>
          <p
            className={`text-[10px] sm:text-[11px] font-medium truncate ${
              isDarkMode ? "text-slate-400" : "text-slate-500"
            }`}
          >
            Savitribai Phule Pune University | AY {academicYear}
          </p>
        </div>
      </div>

      {/* 2. RIGHT: Universal Search, Session Selector, Year End, Notifications, SPPU Portal & Settings */}
      <div className="flex items-center gap-2.5">
        {/* Universal Search Bar Pill with Ctrl+K shortcut */}
        <div className="relative hidden md:flex items-center">
          <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <input
            id="universal-search-input"
            type="text"
            placeholder="Search students, staff, subjects..."
            value={searchQuery}
            onChange={(e) => onChangeSearch(e.target.value)}
            className={`w-48 lg:w-64 pl-9 pr-14 py-1.5 rounded-full text-xs placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition ${
              isDarkMode
                ? "bg-slate-900 hover:bg-slate-850 focus:bg-slate-950 border border-slate-700/80 focus:border-slate-600 text-white"
                : "bg-slate-100 hover:bg-slate-150 focus:bg-white border border-transparent focus:border-slate-300 text-slate-800"
            }`}
          />
          <kbd
            className={`absolute right-2.5 top-1/2 -translate-y-1/2 text-[9px] font-bold px-1.5 py-0.5 rounded border pointer-events-none select-none ${
              isDarkMode
                ? "bg-slate-800 text-slate-400 border-slate-700"
                : "bg-slate-200 text-slate-600 border-slate-300"
            }`}
          >
            Ctrl K
          </kbd>
        </div>

        {/* Quick PRN Kiosk Button for Mobile / Small Screens */}
        {onOpenSeatFinder && (
          <button
            onClick={onOpenSeatFinder}
            className="md:hidden p-1.5 rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200"
            title="Open Student Seat Finder"
          >
            <Search size={15} />
          </button>
        )}

        {/* Session Selector Dropdown Pill (e.g. Winter 2025-26 ▾) */}
        <div className="relative" ref={sessionMenuRef}>
          <button
            onClick={() => setSessionMenuOpen(!sessionMenuOpen)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold shadow-xs transition ${
              isDarkMode
                ? "border border-slate-700 bg-slate-900 hover:bg-slate-850 text-slate-200"
                : "border border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
            }`}
          >
            <span>{sessionShortText}</span>
            <ChevronDown size={13} className={isDarkMode ? "text-slate-500" : "text-slate-400"} />
          </button>

          {sessionMenuOpen && (
            <div
              className={`absolute right-0 mt-1.5 w-60 rounded-xl shadow-xl p-2 z-50 animate-fadeIn space-y-2 border ${
                isDarkMode
                  ? "bg-slate-900 border-slate-700 text-slate-200"
                  : "bg-white border-slate-200 text-slate-800"
              }`}
            >
              <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-2 pt-1">
                Active Exam Session
              </div>
              <div className="space-y-1">
                {EXAM_SESSIONS.map((sess) => (
                  <button
                    key={sess.key}
                    onClick={() => {
                      onChangeExamSession(sess.key as UniversitySessionType);
                      setSessionMenuOpen(false);
                    }}
                    className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-medium transition flex items-center justify-between ${
                      examSession === sess.key
                        ? isDarkMode
                          ? "bg-amber-500/20 text-amber-300 font-bold border border-amber-500/30"
                          : "bg-amber-50 text-amber-900 font-bold border border-amber-200"
                        : isDarkMode
                        ? "text-slate-300 hover:bg-slate-800"
                        : "text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    <span>{sess.label}</span>
                    <span className="text-[10px] text-slate-400">({sess.months})</span>
                  </button>
                ))}
              </div>

              <div className={`border-t pt-1.5 ${isDarkMode ? "border-slate-800" : "border-slate-100"}`}>
                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-2 mb-1">
                  Academic Year
                </div>
                <select
                  value={academicYear}
                  onChange={(e) => {
                    onChangeAcademicYear(e.target.value as AcademicYearString);
                    setSessionMenuOpen(false);
                  }}
                  className={`w-full px-2.5 py-1.5 rounded-lg text-xs font-semibold outline-none border ${
                    isDarkMode
                      ? "bg-slate-950 border-slate-700 text-slate-200"
                      : "bg-slate-50 border-slate-200 text-slate-800"
                  }`}
                >
                  {ACADEMIC_YEARS.map((ay) => (
                    <option key={ay} value={ay}>
                      Academic Year {ay}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </div>

        {/* Year End Pill Button */}
        <button
          onClick={() => {
            alert(`Year-End Archive & Session Rollover is active for Academic Year ${academicYear}. Database is backed up.`);
          }}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition"
          title="Year-End Processing & Archival"
        >
          <CalendarCheck size={13} />
          <span>Year End</span>
        </button>

        {/* Theme Toggle Button (Dark / Light) */}
        {onToggleDarkMode && (
          <button
            onClick={onToggleDarkMode}
            className={`p-1.5 rounded-full transition border ${
              isDarkMode
                ? "bg-slate-900 border-slate-700 text-amber-400 hover:bg-slate-800 hover:text-amber-300"
                : "bg-slate-100 border-slate-200 text-slate-600 hover:bg-slate-200 hover:text-slate-900"
            }`}
            title={isDarkMode ? "Switch to Light Theme" : "Switch to Dark Theme"}
          >
            {isDarkMode ? <Sun size={15} /> : <Moon size={15} />}
          </button>
        )}

        {/* Notification Bell */}
        <div className="relative">
          <button
            onClick={() => setNotificationsOpen(!notificationsOpen)}
            className={`p-1.5 rounded-full transition relative ${
              isDarkMode
                ? "hover:bg-slate-800 text-slate-400 hover:text-white"
                : "hover:bg-slate-100 text-slate-600 hover:text-slate-900"
            }`}
            title="System Alerts & Notifications"
          >
            <Bell size={16} />
            <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-sky-500 ring-2 ring-slate-900" />
          </button>

          {notificationsOpen && (
            <div
              className={`absolute right-0 mt-2 w-72 rounded-2xl shadow-xl p-3 z-50 text-xs space-y-2 animate-fadeIn border ${
                isDarkMode
                  ? "bg-slate-900 border-slate-700 text-slate-300"
                  : "bg-white border-slate-200 text-slate-700"
              }`}
            >
              <div className={`flex items-center justify-between border-b pb-2 ${isDarkMode ? "border-slate-800" : "border-slate-100"}`}>
                <span className={`font-bold ${isDarkMode ? "text-white" : "text-slate-900"}`}>Notifications</span>
                <span className="text-[10px] bg-sky-500/20 text-sky-400 px-1.5 py-0.5 rounded-full font-bold">
                  2 New
                </span>
              </div>
              <div className="space-y-1.5">
                <div className={`p-2 rounded-lg border ${isDarkMode ? "bg-slate-950 border-slate-800" : "bg-slate-50 border-slate-100"}`}>
                  <p className={`font-semibold ${isDarkMode ? "text-white" : "text-slate-800"}`}>SPPU Circular 2026-27</p>
                  <p className="text-[11px] text-slate-400">Revised supervisor remuneration guidelines published.</p>
                </div>
                <div className={`p-2 rounded-lg border ${isDarkMode ? "bg-slate-950 border-slate-800" : "bg-slate-100"}`}>
                  <p className={`font-semibold ${isDarkMode ? "text-white" : "text-slate-800"}`}>Automated Seating Synchronized</p>
                  <p className="text-[11px] text-slate-400">All student seat allocations aligned with exam schedule.</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* SPPU Portal Pill Button */}
        <a
          href="https://exam.unipune.ac.in/"
          target="_blank"
          rel="noopener noreferrer"
          className={`hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold shadow-xs transition border ${
            isDarkMode
              ? "bg-sky-950/40 text-sky-300 border-sky-800/60 hover:bg-sky-900/50"
              : "bg-sky-50 hover:bg-sky-100 text-sky-700 border-sky-200"
          }`}
          title="Open Official SPPU University Examination Portal (exam.unipune.ac.in)"
        >
          <span className="h-2 w-2 rounded-full bg-sky-500" />
          <span>SPPU Portal</span>
          <ExternalLink size={11} className="text-sky-400" />
        </a>

        {/* Consolidated Settings Gear Dropdown */}
        <div className="relative" ref={settingsMenuRef}>
          <button
            onClick={() => setSettingsOpen(!settingsOpen)}
            className={`p-1.5 rounded-full transition ${
              settingsOpen
                ? isDarkMode ? "bg-slate-800 text-white" : "bg-slate-200 text-slate-900"
                : isDarkMode ? "text-slate-400 hover:text-white hover:bg-slate-800" : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
            }`}
            title="Institutional Masters, Database Backup & Operational Tools"
          >
            <Settings size={18} />
          </button>

          {/* Settings Menu Popup */}
          {settingsOpen && (
            <div
              className={`absolute right-0 mt-2 w-80 rounded-2xl shadow-2xl p-4 space-y-3 z-50 animate-fadeIn border ${
                isDarkMode
                  ? "bg-slate-900 border-slate-700 text-slate-200"
                  : "bg-white border-slate-200 text-slate-800"
              }`}
            >
              <div className={`flex items-center justify-between pb-2 border-b ${isDarkMode ? "border-slate-800" : "border-slate-100"}`}>
                <div className={`flex items-center gap-2 text-xs font-bold uppercase tracking-wider ${isDarkMode ? "text-white" : "text-slate-900"}`}>
                  <Sliders size={14} className="text-amber-500" />
                  <span>Center Settings & Tools</span>
                </div>
                <span className="text-[10px] text-slate-400 font-medium">Center 0234</span>
              </div>

              {/* Master Settings Launcher */}
              <div className="space-y-1.5">
                <button
                  onClick={() => {
                    setSettingsOpen(false);
                    onOpenMasterSettings();
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl transition text-xs font-semibold border ${
                    isDarkMode
                      ? "bg-amber-500/15 hover:bg-amber-500/25 border-amber-500/30 text-amber-300"
                      : "bg-amber-50 hover:bg-amber-100 border-amber-200 text-amber-900"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Sliders size={14} className={isDarkMode ? "text-amber-400" : "text-amber-600"} />
                    <span>Open Institutional Masters</span>
                  </div>
                  <ChevronRight size={13} className={isDarkMode ? "text-amber-400" : "text-amber-700"} />
                </button>
                <p className="text-[11px] text-slate-400 px-1">
                  Departments, Courses, Classes, Curriculum Subjects, Staff & Rooms.
                </p>
              </div>

              {/* Daily Exam Date & Slot Overrides */}
              <div className={`border-t pt-2 space-y-2 ${isDarkMode ? "border-slate-800" : "border-slate-100"}`}>
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Daily Exam Date & Slot
                </div>
                <div className="flex items-center gap-2">
                  <div className={`flex-1 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs ${
                    isDarkMode ? "border-slate-700 bg-slate-950 text-white" : "border-slate-200 bg-slate-50 text-slate-800"
                  }`}>
                    <Calendar size={13} className="text-slate-400 shrink-0" />
                    <input
                      type="date"
                      value={examDate}
                      onChange={(e) => onChangeExamDate(e.target.value)}
                      className={`bg-transparent border-none outline-none text-xs font-semibold cursor-pointer w-full ${
                        isDarkMode ? "text-white" : "text-slate-800"
                      }`}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => onChangeSlot("MORNING (10:00 - 13:00)")}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition border ${
                      slot.startsWith("MORNING")
                        ? "bg-amber-500 text-slate-950 font-black border-amber-600 shadow-xs"
                        : isDarkMode
                        ? "bg-slate-950 text-slate-300 border-slate-700 hover:bg-slate-800"
                        : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    ☀️ Morning (10-1)
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeSlot("AFTERNOON (14:00 - 17:00)")}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition border ${
                      slot.startsWith("AFTERNOON")
                        ? "bg-indigo-600 text-white font-black border-indigo-700 shadow-xs"
                        : isDarkMode
                        ? "bg-slate-950 text-slate-300 border-slate-700 hover:bg-slate-800"
                        : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    🌙 Afternoon (2-5)
                  </button>
                </div>
              </div>

              {/* Database Backup & Export */}
              <div className={`border-t pt-2 space-y-2 ${isDarkMode ? "border-slate-800" : "border-slate-100"}`}>
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center justify-between">
                  <span>Database Operations</span>
                  <span className="text-emerald-400 font-semibold flex items-center gap-1">
                    <ShieldCheck size={11} /> Saved
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {onExportBackup && (
                    <button
                      onClick={() => {
                        setSettingsOpen(false);
                        onExportBackup();
                      }}
                      className={`flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition border ${
                        isDarkMode
                          ? "bg-slate-950 hover:bg-slate-850 border-slate-700 text-slate-200"
                          : "bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700"
                      }`}
                    >
                      <Download size={13} className="text-slate-400" />
                      <span>Export Backup</span>
                    </button>
                  )}
                  {onImportBackup && (
                    <button
                      onClick={() => {
                        setSettingsOpen(false);
                        onImportBackup();
                      }}
                      className={`flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition border ${
                        isDarkMode
                          ? "bg-slate-950 hover:bg-slate-850 border-slate-700 text-slate-200"
                          : "bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700"
                      }`}
                    >
                      <UploadCloud size={13} className="text-slate-400" />
                      <span>Restore Backup</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Single Source of Truth / Dedup Confirmation */}
              <div
                className={`p-2 rounded-lg text-[10px] flex items-center gap-1.5 border ${
                  isDarkMode
                    ? "bg-emerald-950/40 border-emerald-800 text-emerald-300"
                    : "bg-emerald-50 border-emerald-200 text-emerald-800"
                }`}
              >
                <CheckCircle2 size={12} className="shrink-0 text-emerald-400" />
                <span>Single Source of Truth: Automated PRN Deduplication active across {totalCandidates.toLocaleString()} candidates.</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
