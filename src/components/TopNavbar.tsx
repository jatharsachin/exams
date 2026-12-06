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
  Menu,
  Keyboard,
  AlertTriangle,
  FolderCog,
  KeyRound,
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
  /** Returns to the Executive Dashboard (used by the printable-report breadcrumb) */
  onNavigateDashboard?: () => void;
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
  onOpenShortcuts?: () => void;
  onExportBackup?: () => void;
  onImportBackup?: () => void;
  /** Save-state indicator (reserved for future use; currently display-only). */
  isSaved?: boolean;
  /** Installation mode: demo shows the live-mode switch in Settings. */
  installMode?: "demo" | "live" | null;
  onSwitchToLive?: () => void;
  /** Auto-backup folder (File System Access API). */
  backupFolderName?: string | null;
  onChooseBackupFolder?: () => void;
  /** Admin-only: reset a forgotten user PIN. */
  onManagePins?: () => void;
  /** Live save indicator for the navbar dot. */
  saveStatus?: "saved" | "saving" | "failed";
  lastSavedAt?: string | null;
}

function relativeSaved(iso: string | null | undefined, now: number): string {
  if (!iso) return "Not saved yet";
  const seconds = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 1000));
  if (seconds < 60) return `Saved ${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `Saved ${minutes}m ago`;
  return `Saved ${Math.floor(minutes / 60)}h ago`;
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
  onOpenShortcuts,
  onExportBackup,
  onImportBackup,
  onNavigateDashboard,
  installMode,
  onSwitchToLive,
  backupFolderName,
  onChooseBackupFolder,
  onManagePins,
  saveStatus = "saved",
  lastSavedAt,
  }: TopNavbarProps) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [sessionMenuOpen, setSessionMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const settingsMenuRef = useRef<HTMLDivElement>(null);
  const sessionMenuRef = useRef<HTMLDivElement>(null);

  // Live save dot: re-renders every 10 s so "Saved 42s ago" stays truthful.
  const [nowTick, setNowTick] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNowTick(Date.now()), 10_000);
    return () => clearInterval(timer);
  }, []);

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

  // Savitribai Phule Pune University naming: for AY 2026-2027 the winter (Oct/Nov) exam belongs to 2026 and
  // the summer (Mar/Apr) exam to 2027 — never "Winter 2026-2027".
  const [ayStart, ayEnd] = academicYear.split("-");
  const sessionChipLabel =
    examSession === "WINTER_OCT_NOV"
      ? `Winter ${ayStart}`
      : `Summer ${ayEnd ?? ayStart}`;

  const breadcrumb = React.useMemo(() => {
    const group = SIDEBAR_NAV_GROUPS.find((g) => g.items.some((i) => i.key === activeKey));
    const item = group?.items.find((i) => i.key === activeKey);
    if (group && item) {
      return { phase: group.title.replace(/^\d+\.\s*/, ""), label: item.label };
    }
    // Printable reports are reached from the dashboard's report cards, not the
    // sidebar, so they have no nav group — label them explicitly.
    const standalone: Partial<Record<NavItemKey, string>> = {
      "planning-noticeboard": "Notice Board Seating Chart",
      "conduction-reports": "Supervisor Reports (Form 1)",
      "conduction-cap-bundles": "CAP Bundle Slips (Form A)",
    };
    const label = standalone[activeKey];
    if (label) return { phase: "Reports & Dispatch", label };
    return { phase: "Overview", label: "Dashboard" };
  }, [activeKey]);

  return (
    <header
      className={`sticky top-0 z-30 border-b px-3 sm:px-6 flex items-center transition-all duration-300 print:hidden ${
        "bg-white border-slate-200 text-navy-900 shadow-xs"
      } ${sidebarOpen ? "lg:ml-72 ml-0" : "lg:ml-20 ml-0"}`}
    >
      {/* Reference signature: university navy hairline across the very top */}
      <div className="absolute inset-x-0 top-0 h-1 bg-navy-900" />
      <div className="flex items-center justify-between w-full h-16">
      {/* 1. LEFT: Toggle Button + Title, Breadcrumb & Savitribai Phule Pune University Subtitle */}
      {/* 1. LEFT: Toggle Button + Title, Breadcrumb & Savitribai Phule Pune University Subtitle */}
      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
        <button
          onClick={onToggleSidebar}
          className={`p-2 rounded-xl border transition flex items-center justify-center shrink-0 ${
            "border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 hover:text-navy-900"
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
                "text-navy-900"
              }`}
            >
              Savitribai Phule Pune University Exam System
            </h1>
            <span
              className={`hidden xl:inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${
                "text-emerald-700 bg-emerald-50 border border-emerald-200"
              }`}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Center 0234
            </span>
            {/* Standard Breadcrumb Trail — the phase crumb returns to the dashboard,
                which is how printable reports are reached now. */}
            <div className="hidden sm:flex items-center gap-1 text-[11px] text-slate-400 truncate">
              <button
                onClick={breadcrumb.phase === "Reports & Dispatch" ? onNavigateDashboard : undefined}
                className={`truncate max-w-[130px] ${
                  breadcrumb.phase === "Reports & Dispatch"
                    ? "text-slate-500 hover:text-brand-700 hover:underline"
                    : "text-slate-400"
                }`}
                title={
                  breadcrumb.phase === "Reports & Dispatch"
                    ? "Back to Executive Dashboard"
                    : undefined
                }
              >
                {breadcrumb.phase}
              </button>
              <ChevronRight size={11} className="shrink-0 text-slate-500" />
              <span className={`font-semibold truncate max-w-[180px] ${"text-brand-700"}`}>
                {breadcrumb.label}
              </span>
            </div>
          </div>
          <p
            className={`text-[10px] sm:text-[11px] font-medium truncate ${
              "text-slate-500"
            }`}
          >
            Savitribai Phule Pune University | AY {academicYear}
          </p>
        </div>
      </div>

      {/* 2. RIGHT: Universal Search, Session Selector, Year End, Notifications, Savitribai Phule Pune University Portal & Settings */}
      <div className="flex items-center gap-2.5">
        {/* Save-status dot: Saved Xs ago / Saving / SAVE FAILED */}
        <div
          className={`hidden lg:flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10px] font-bold whitespace-nowrap ${
            saveStatus === "failed"
              ? "bg-rose-50 text-rose-700 border-rose-200"
              : saveStatus === "saving"
              ? "bg-amber-50 text-amber-700 border-amber-200"
              : "bg-emerald-50 text-emerald-700 border-emerald-200"
          }`}
          title="Database save status"
        >
          <span
            className={`h-2 w-2 rounded-full ${
              saveStatus === "failed"
                ? "bg-rose-500"
                : saveStatus === "saving"
                ? "bg-amber-500 animate-pulse"
                : "bg-emerald-500"
            }`}
          />
          {saveStatus === "failed"
            ? "SAVE FAILED"
            : saveStatus === "saving"
            ? "Saving…"
            : relativeSaved(lastSavedAt, nowTick)}
        </div>

        {/* Universal Search Bar Pill with Ctrl+K shortcut */}
        <div className="relative hidden md:flex items-center">
          <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <input
            id="universal-search-input"
            type="text"
            placeholder="Search students, staff, subjects..."
            value={searchQuery}
            onChange={(e) => onChangeSearch(e.target.value)}
            className={`w-48 lg:w-64 pl-9 pr-14 py-1.5 rounded-full text-xs placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-500/20 transition ${
              "bg-slate-100 hover:bg-slate-150 focus:bg-white border border-transparent focus:border-slate-300 text-slate-800"
            }`}
          />
          <kbd
            className={`absolute right-2.5 top-1/2 -translate-y-1/2 text-[9px] font-bold px-1.5 py-0.5 rounded border pointer-events-none select-none ${
              "bg-slate-200 text-slate-600 border-slate-300"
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
              "border border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
            }`}
          >
            <span>{sessionChipLabel}</span>
            <ChevronDown size={13} className={"text-slate-400"} />
          </button>

          {sessionMenuOpen && (
            <div
              className={`absolute right-0 mt-1.5 w-60 rounded-xl shadow-sm p-2 z-50 animate-fadeIn space-y-2 border ${
                "bg-white border-slate-200 text-slate-800"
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
                        ? "bg-amber-50 text-amber-900 font-bold border border-amber-200"
                        : "text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    <span>{sess.label}</span>
                    <span className="text-[10px] text-slate-400">({sess.months})</span>
                  </button>
                ))}
              </div>

              <div className={`border-t pt-1.5 ${"border-slate-100"}`}>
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
                    "bg-slate-50 border-slate-200 text-slate-800"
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

        {/* Shortcuts Guide */}
        {onOpenShortcuts && (
          <button
            onClick={onOpenShortcuts}
            className="p-1.5 rounded-full hover:bg-slate-100 text-slate-600 hover:text-navy-900 transition"
            title="Keyboard shortcuts ( ? )"
          >
            <Keyboard size={16} />
          </button>
        )}

        {/* Notification Bell */}
        <div className="relative">
          <button
            onClick={() => setNotificationsOpen(!notificationsOpen)}
            className={`p-1.5 rounded-full transition relative ${
              "hover:bg-slate-100 text-slate-600 hover:text-navy-900"
            }`}
            title="System Alerts & Notifications"
          >
            <Bell size={16} />
            <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-brand-500 ring-2 ring-white" />
          </button>

          {notificationsOpen && (
            <div
              className={`absolute right-0 mt-2 w-72 rounded-xl shadow-sm p-3 z-50 text-xs space-y-2 animate-fadeIn border ${
                "bg-white border-slate-200 text-slate-700"
              }`}
            >
              <div className={`flex items-center justify-between border-b pb-2 ${"border-slate-100"}`}>
                <span className={`font-bold ${"text-navy-900"}`}>Notifications</span>
                <span className="text-[10px] bg-brand-50 text-brand-700 px-1.5 py-0.5 rounded-full font-bold">
                  2 New
                </span>
              </div>
              <div className="space-y-1.5">
                <div className={`p-2 rounded-lg border ${"bg-slate-50 border-slate-100"}`}>
                  <p className={`font-semibold ${"text-slate-800"}`}>Savitribai Phule Pune University Circular 2026-27</p>
                  <p className="text-[11px] text-slate-400">Revised supervisor remuneration guidelines published.</p>
                </div>
                <div className={`p-2 rounded-lg border ${"bg-slate-100"}`}>
                  <p className={`font-semibold ${"text-slate-800"}`}>Automated Seating Synchronized</p>
                  <p className="text-[11px] text-slate-400">All student seat allocations aligned with exam schedule.</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Savitribai Phule Pune University Portal Pill Button */}
        <a
          href="https://exam.unipune.ac.in/"
          target="_blank"
          rel="noopener noreferrer"
          className={`hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold shadow-xs transition border whitespace-nowrap ${
            "bg-brand-50 hover:bg-brand-50 text-brand-700 border-brand-200"
          }`}
          title="Open Official Savitribai Phule Pune University University Examination Portal (exam.unipune.ac.in)"
        >
          <span className="h-2 w-2 rounded-full bg-brand-500" />
          <span>SPPU Portal</span>
          <ExternalLink size={11} className="text-brand-700" />
        </a>

        {/* Consolidated Settings Gear Dropdown */}
        <div className="relative" ref={settingsMenuRef}>
          <button
            onClick={() => setSettingsOpen(!settingsOpen)}
            className={`p-1.5 rounded-full transition ${
              settingsOpen
                ? "bg-slate-200 text-navy-900"
                : "text-slate-600 hover:text-navy-900 hover:bg-slate-100"
            }`}
            title="Institutional Masters, Database Backup & Operational Tools"
          >
            <Settings size={18} />
          </button>

          {/* Settings Menu Popup */}
          {settingsOpen && (
            <div
              className={`absolute right-0 mt-2 w-80 rounded-xl shadow-sm p-4 space-y-3 z-50 animate-fadeIn border ${
                "bg-white border-slate-200 text-slate-800"
              }`}
            >
              <div className={`flex items-center justify-between pb-2 border-b ${"border-slate-100"}`}>
                <div className={`flex items-center gap-2 text-xs font-bold uppercase tracking-wider ${"text-navy-900"}`}>
                  <Sliders size={14} className="text-accent-600" />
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
                    "bg-amber-50 hover:bg-amber-100 border-amber-200 text-amber-900"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Sliders size={14} className={"text-amber-600"} />
                    <span>Open Institutional Masters</span>
                  </div>
                  <ChevronRight size={13} className={"text-amber-700"} />
                </button>
                {onManagePins && (
                  <button
                    onClick={() => {
                      setSettingsOpen(false);
                      onManagePins();
                    }}
                    className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl transition text-xs font-semibold border bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700"
                  >
                    <div className="flex items-center gap-2">
                      <KeyRound size={14} className={"text-slate-500"} />
                      <span>User PINs (reset)</span>
                    </div>
                    <ChevronRight size={13} className={"text-slate-500"} />
                  </button>
                )}
                {installMode === "demo" && (
                  <button
                    onClick={() => {
                      setSettingsOpen(false);
                      onSwitchToLive?.();
                    }}
                    className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl transition text-xs font-semibold border bg-rose-50 hover:bg-rose-100 border-rose-200 text-rose-900"
                  >
                    <div className="flex items-center gap-2">
                      <AlertTriangle size={14} className={"text-rose-600"} />
                      <span>Switch to live mode</span>
                    </div>
                    <ChevronRight size={13} className={"text-rose-700"} />
                  </button>
                )}
                <button
                  onClick={() => {
                    setSettingsOpen(false);
                    alert(
                      `Year-End Archive & Session Rollover for Academic Year ${academicYear}.\n\nDownload a database backup before rolling over, then switch the Academic Year from the header control.`
                    );
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl transition text-xs font-semibold border ${
                    "bg-brand-50 hover:bg-brand-100 border-brand-200 text-brand-800"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <CalendarCheck size={14} className={"text-brand-700"} />
                    <span>Year-End Processing &amp; Archive</span>
                  </div>
                  <ChevronRight size={13} className={"text-brand-700"} />
                </button>

                <p className="text-[11px] text-slate-400 px-1">
                  Departments, Courses, Classes, Curriculum Subjects, Staff & Rooms.
                </p>
              </div>

              {/* Daily Exam Date & Slot Overrides */}
              <div className={`border-t pt-2 space-y-2 ${"border-slate-100"}`}>
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Daily Exam Date & Slot
                </div>
                <div className="flex items-center gap-2">
                  <div className={`flex-1 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs ${
                    "border-slate-200 bg-slate-50 text-slate-800"
                  }`}>
                    <Calendar size={13} className="text-slate-400 shrink-0" />
                    <input
                      type="date"
                      value={examDate}
                      onChange={(e) => onChangeExamDate(e.target.value)}
                      className={`bg-transparent border-none outline-none text-xs font-semibold cursor-pointer w-full ${
                        "text-slate-800"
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
                        ? "bg-amber-400 text-slate-950 font-black border-amber-600 shadow-xs"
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
                        ? "bg-brand-700 text-navy-900 font-black border-brand-200 shadow-xs"
                        : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    🌙 Afternoon (2-5)
                  </button>
                </div>
              </div>

              {/* Database Backup & Export */}
              <div className={`border-t pt-2 space-y-2 ${"border-slate-100"}`}>
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center justify-between">
                  <span>Database Operations</span>
                  <span
                    className={`font-semibold flex items-center gap-1 ${
                      saveStatus === "failed" ? "text-rose-700" : "text-emerald-700"
                    }`}
                  >
                    <ShieldCheck size={11} />{" "}
                    {saveStatus === "failed" ? "Save failed" : saveStatus === "saving" ? "Saving…" : "Saved"}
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
                        "bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700"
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
                        "bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700"
                      }`}
                    >
                      <UploadCloud size={13} className="text-slate-400" />
                      <span>Restore Backup</span>
                    </button>
                  )}
                </div>
                {onChooseBackupFolder && (
                  <button
                    onClick={() => {
                      setSettingsOpen(false);
                      onChooseBackupFolder();
                    }}
                    className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-semibold transition border bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700"
                    title="Choose the folder used for daily auto-backup (File System Access API)"
                  >
                    <span className="flex items-center gap-1.5">
                      <FolderCog size={13} className="text-slate-400" />
                      Auto-backup folder
                    </span>
                    <span className="text-[10px] font-mono text-slate-500 truncate max-w-[110px]">
                      {backupFolderName || "Downloads"}
                    </span>
                  </button>
                )}
              </div>

              {/* Single Source of Truth / Dedup Confirmation */}
              <div
                className={`p-2 rounded-lg text-[10px] flex items-center gap-1.5 border ${
                  "bg-emerald-50 border-emerald-200 text-emerald-800"
                }`}
              >
                <CheckCircle2 size={12} className="shrink-0 text-emerald-700" />
                <span>Single Source of Truth: Automated PRN Deduplication active across {totalCandidates.toLocaleString()} candidates.</span>
              </div>
            </div>
          )}
        </div>
      </div>
      </div>
    </header>
  );
}
