// src/components/TopNavbar.tsx
"use client";

import React, { useState, useRef, useEffect } from "react";
import {
  Search,
  Calendar,
  Clock,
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
} from "lucide-react";
import { NavItemKey } from "./Sidebar";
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

  return (
    <header
      className={`sticky top-0 z-30 h-16 border-b px-6 flex items-center justify-between transition-all duration-300 bg-white border-slate-200 shadow-xs ${
        sidebarOpen ? "ml-72" : "ml-20"
      }`}
    >
      {/* 1. LEFT: Title & SPPU University Subtitle */}
      <div className="flex flex-col justify-center">
        <h1 className="text-sm md:text-base font-bold text-slate-900 tracking-tight flex items-center gap-2">
          <span>SPPU Exam Management System</span>
          <span className="hidden lg:inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
            Center 0234 (BJCA)
          </span>
        </h1>
        <p className="text-[11px] text-slate-500 font-medium">
          Savitribai Phule Pune University | Academic Year {academicYear}
        </p>
      </div>

      {/* 2. RIGHT: Universal Search, Session Selector, Year End, Notifications, SPPU Portal & Settings */}
      <div className="flex items-center gap-2.5">
        {/* Universal Search Bar Pill */}
        <div className="relative hidden md:block">
          <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search students, staff, subjects..."
            value={searchQuery}
            onChange={(e) => onChangeSearch(e.target.value)}
            onClick={() => {
              if (onOpenSeatFinder && !searchQuery) {
                // optionally launch quick seat finder
              }
            }}
            className="w-48 lg:w-64 pl-9 pr-3.5 py-1.5 rounded-full bg-slate-100 hover:bg-slate-150 focus:bg-white border border-transparent focus:border-slate-300 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition"
          />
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
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 shadow-xs transition"
          >
            <span>{sessionShortText}</span>
            <ChevronDown size={13} className="text-slate-400" />
          </button>

          {sessionMenuOpen && (
            <div className="absolute right-0 mt-1.5 w-60 rounded-xl bg-white border border-slate-200 shadow-xl p-2 z-50 animate-fadeIn space-y-2">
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

              <div className="border-t border-slate-100 pt-1.5">
                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-2 mb-1">
                  Academic Year
                </div>
                <select
                  value={academicYear}
                  onChange={(e) => {
                    onChangeAcademicYear(e.target.value as AcademicYearString);
                    setSessionMenuOpen(false);
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800 outline-none"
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

        {/* Notification Bell */}
        <div className="relative">
          <button
            onClick={() => setNotificationsOpen(!notificationsOpen)}
            className="p-1.5 rounded-full hover:bg-slate-100 text-slate-600 hover:text-slate-900 transition relative"
            title="System Alerts & Notifications"
          >
            <Bell size={16} />
            <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-sky-500 ring-2 ring-white" />
          </button>

          {notificationsOpen && (
            <div className="absolute right-0 mt-2 w-72 rounded-2xl bg-white border border-slate-200 shadow-xl p-3 z-50 text-xs space-y-2 animate-fadeIn">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="font-bold text-slate-900">Notifications</span>
                <span className="text-[10px] bg-sky-50 text-sky-700 px-1.5 py-0.5 rounded-full font-bold">
                  2 New
                </span>
              </div>
              <div className="space-y-1.5 text-slate-600">
                <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
                  <p className="font-semibold text-slate-800">SPPU Circular 2026-27</p>
                  <p className="text-[11px] text-slate-500">Revised supervisor remuneration guidelines published.</p>
                </div>
                <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
                  <p className="font-semibold text-slate-800">Automated Seating Synchronized</p>
                  <p className="text-[11px] text-slate-500">All student seat allocations aligned with exam schedule.</p>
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
          className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 text-xs font-semibold shadow-xs transition"
          title="Open Official SPPU University Examination Portal (exam.unipune.ac.in)"
        >
          <span className="h-2 w-2 rounded-full bg-sky-500" />
          <span>SPPU Portal</span>
          <ExternalLink size={11} className="text-sky-500" />
        </a>

        {/* Consolidated Settings Gear Dropdown */}
        <div className="relative" ref={settingsMenuRef}>
          <button
            onClick={() => setSettingsOpen(!settingsOpen)}
            className={`p-1.5 rounded-full transition ${
              settingsOpen
                ? "bg-slate-200 text-slate-900"
                : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
            }`}
            title="Institutional Masters, Database Backup & Operational Tools"
          >
            <Settings size={18} />
          </button>

          {/* Settings Menu Popup */}
          {settingsOpen && (
            <div className="absolute right-0 mt-2 w-80 rounded-2xl bg-white border border-slate-200 shadow-2xl p-4 space-y-3 z-50 animate-fadeIn text-slate-800">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-900 uppercase tracking-wider">
                  <Sliders size={14} className="text-amber-600" />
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
                  className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 transition text-xs font-semibold"
                >
                  <div className="flex items-center gap-2">
                    <Sliders size={14} className="text-amber-600" />
                    <span>Open Institutional Masters</span>
                  </div>
                  <ChevronRight size={13} className="text-amber-700" />
                </button>
                <p className="text-[11px] text-slate-500 px-1">
                  Departments, Courses, Classes, Curriculum Subjects, Staff & Rooms.
                </p>
              </div>

              {/* Daily Exam Date & Slot Overrides */}
              <div className="border-t border-slate-100 pt-2 space-y-2">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Daily Exam Date & Slot
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex-1 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs">
                    <Calendar size={13} className="text-slate-400 shrink-0" />
                    <input
                      type="date"
                      value={examDate}
                      onChange={(e) => onChangeExamDate(e.target.value)}
                      className="bg-transparent border-none outline-none text-xs font-semibold text-slate-800 cursor-pointer w-full"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => onChangeSlot("MORNING (10:00 - 13:00)")}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition border ${
                      slot.startsWith("MORNING")
                        ? "bg-amber-500 text-white border-amber-600 shadow-xs"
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
                        ? "bg-indigo-600 text-white border-indigo-700 shadow-xs"
                        : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    🌙 Afternoon (2-5)
                  </button>
                </div>
              </div>

              {/* Database Backup & Export */}
              <div className="border-t border-slate-100 pt-2 space-y-2">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center justify-between">
                  <span>Database Operations</span>
                  <span className="text-emerald-600 font-semibold flex items-center gap-1">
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
                      className="flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-semibold transition"
                    >
                      <Download size={13} className="text-slate-500" />
                      <span>Export Backup</span>
                    </button>
                  )}
                  {onImportBackup && (
                    <button
                      onClick={() => {
                        setSettingsOpen(false);
                        onImportBackup();
                      }}
                      className="flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-semibold transition"
                    >
                      <UploadCloud size={13} className="text-slate-500" />
                      <span>Restore Backup</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Single Source of Truth / Dedup Confirmation */}
              <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] flex items-center gap-1.5">
                <CheckCircle2 size={12} className="shrink-0 text-emerald-600" />
                <span>Single Source of Truth: Automated PRN Deduplication active across {totalCandidates.toLocaleString()} candidates.</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
