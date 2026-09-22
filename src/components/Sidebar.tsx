// src/components/Sidebar.tsx
"use client";

import React, { useState } from "react";
import {
  Layers,
  Users,
  CheckCircle2,
  Package,
  Printer,
  ChevronDown,
  ChevronRight,
  CalendarCheck,
  FolderSync,
  Cpu,
  Grid3X3,
  Award,
  ScrollText,
  FileSpreadsheet,
  Settings,
  LayoutDashboard,
  DollarSign,
  Receipt,
  Landmark,
  ShieldCheck,
  BookOpen,
  FileText,
  ExternalLink,
} from "lucide-react";
import CollegeLogo from "./CollegeLogo";
import SPPULogo from "./SPPULogo";

export type NavItemKey =
  | "dashboard"
  // Planning & Operations
  | "planning-hub"
  | "planning-timetable"
  | "planning-class-students"
  | "planning-seating"
  | "planning-benches2d"
  | "planning-supervisors"
  | "planning-noticeboard"
  // Conduction & Execution
  | "execution-duties"
  | "conduction-liveblocks"
  | "conduction-reports"
  | "conduction-cap-bundles"
  // Finance & Remuneration
  | "evaluation-remuneration"
  | "finance-billing"
  | "finance-budget"
  | "finance-audit"
  // Exam Types
  | "examtypes-university"
  | "examtypes-internal"
  // Records & Sync
  | "import-hallticket"
  | "import-templates"
  | "evaluation-internal"
  | "evaluation-export"
  | "audit-deadstock";

export interface NavGroup {
  id: string;
  title: string;
  items: {
    key: NavItemKey;
    label: string;
    icon: React.ElementType;
    isExternal?: boolean;
    externalUrl?: string;
  }[];
}

export const SIDEBAR_NAV_GROUPS: NavGroup[] = [
  {
    id: "overview",
    title: "OVERVIEW",
    items: [
      { key: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    ],
  },
  {
    id: "planning",
    title: "PLANNING",
    items: [
      { key: "planning-hub", label: "Exam Planning", icon: Cpu },
      { key: "planning-timetable", label: "Consolidated Timetable", icon: CalendarCheck },
      { key: "planning-class-students", label: "Class-Wise Students", icon: Users },
      { key: "planning-seating", label: "Seating Arrangement", icon: Layers },
      { key: "planning-benches2d", label: "2D Classroom Matrix", icon: Grid3X3 },
      { key: "planning-supervisors", label: "Supervisor Duty Roster", icon: Users },
      { key: "planning-noticeboard", label: "Notice Board Seating Chart", icon: Printer },
    ],
  },
  {
    id: "execution",
    title: "EXECUTION",
    items: [
      { key: "execution-duties", label: "Duty Orders", icon: ScrollText },
      { key: "conduction-liveblocks", label: "Attendance", icon: CheckCircle2 },
      { key: "conduction-reports", label: "Supervisor Reports", icon: Printer },
      { key: "conduction-cap-bundles", label: "CAP Bundle Slips", icon: Package },
    ],
  },
  {
    id: "finance",
    title: "FINANCE",
    items: [
      { key: "evaluation-remuneration", label: "Remuneration", icon: DollarSign },
      { key: "finance-billing", label: "Billing", icon: Receipt },
      { key: "finance-budget", label: "Exam Finance", icon: Landmark },
      { key: "finance-audit", label: "Audit & Approval", icon: ShieldCheck },
    ],
  },
  {
    id: "exam-types",
    title: "EXAM TYPES",
    items: [
      { key: "examtypes-university", label: "SPPU University Exams", icon: BookOpen },
      { key: "examtypes-internal", label: "College Internal Tests", icon: FileText },
    ],
  },
  {
    id: "records",
    title: "RECORDS",
    items: [
      { key: "import-hallticket", label: "Import SPPU Data", icon: FolderSync },
      { key: "evaluation-internal", label: "Internal Marks Ledger", icon: Award },
      { key: "evaluation-export", label: "SPPU Portal Export", icon: FileSpreadsheet },
      { key: "audit-deadstock", label: "Stationery & Deadstock", icon: Package },
    ],
  },
  {
    id: "sppu-links",
    title: "SPPU QUICK LINKS",
    items: [
      {
        key: "dashboard",
        label: "SPPU Exam Online",
        icon: ExternalLink,
        isExternal: true,
        externalUrl: "https://exam.unipune.ac.in/",
      },
      {
        key: "dashboard",
        label: "SPPU Circulars & Forms",
        icon: ExternalLink,
        isExternal: true,
        externalUrl: "https://exam.unipune.ac.in/Pages/Download_Circular.html",
      },
    ],
  },
];

interface SidebarProps {
  activeKey: NavItemKey;
  onSelectKey: (key: NavItemKey) => void;
  isDarkMode: boolean;
  isOpen: boolean;
  onToggleOpen: () => void;
  onOpenMasterSettings?: () => void;
}

export default function Sidebar({
  activeKey,
  onSelectKey,
  isOpen,
  onToggleOpen,
  isDarkMode = true,
}: SidebarProps) {
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    overview: true,
    planning: true,
    execution: true,
    finance: true,
    "exam-types": false,
    records: false,
    "sppu-links": false,
  });

  const toggleGroup = (groupId: string) => {
    setOpenGroups((prev) => ({ ...prev, [groupId]: !prev[groupId] }));
  };

  const isPlanningActive =
    activeKey === "planning-hub" ||
    activeKey === "planning-timetable" ||
    activeKey === "planning-class-students" ||
    activeKey === "planning-seating" ||
    activeKey === "planning-benches2d" ||
    activeKey === "planning-supervisors" ||
    activeKey === "planning-noticeboard";

  return (
    <aside
      className={`fixed top-0 left-0 bottom-0 z-40 transition-all duration-300 border-r flex flex-col ${
        isDarkMode
          ? "bg-[#0b0f17] border-slate-800 text-slate-300 shadow-2xl"
          : "bg-white border-slate-200 text-slate-800 shadow-xs"
      } ${isOpen ? "w-72" : "w-20"}`}
    >
      {/* 1. Header: Dual Logos + "Exam Management" + Subtitle */}
      <div
        className={`h-20 px-4 border-b flex items-center justify-between shrink-0 ${
          isDarkMode ? "bg-[#0b0f17] border-slate-800" : "bg-white border-slate-200"
        }`}
      >
        <div className="flex items-center gap-3 overflow-hidden">
          {/* Dual Logos (SPPU + BJ College) */}
          <div className="flex items-center -space-x-2 shrink-0">
            <div className="relative z-10">
              <CollegeLogo size={36} className="drop-shadow-xs" />
            </div>
            <div className="relative z-0">
              <SPPULogo size={32} className="drop-shadow-xs" />
            </div>
          </div>

          {isOpen && (
            <div className="leading-tight truncate">
              <h2
                className={`text-sm font-bold tracking-tight truncate ${
                  isDarkMode ? "text-white" : "text-slate-900"
                }`}
              >
                Exam Management
              </h2>
              <p
                className={`text-[11px] font-medium truncate ${
                  isDarkMode ? "text-slate-400" : "text-slate-500"
                }`}
              >
                B.J. College, Ale | SPPU Affiliated
              </p>
            </div>
          )}
        </div>

        <button
          onClick={onToggleOpen}
          className={`p-1 rounded-lg border text-xs transition ${
            isDarkMode
              ? "border-slate-800 hover:bg-slate-800 text-slate-400 hover:text-white"
              : "border-slate-200 hover:bg-slate-100 text-slate-500"
          }`}
          title={isOpen ? "Collapse Sidebar" : "Expand Sidebar"}
        >
          {isOpen ? "◀" : "▶"}
        </button>
      </div>

      {/* 2. Navigation Items Categorized by Section */}
      <div className="flex-1 overflow-y-auto py-3 px-3 space-y-3 select-none custom-scrollbar">
        {SIDEBAR_NAV_GROUPS.map((group) => {
          const isGroupOpen = !!openGroups[group.id];
          const hasActiveItem = group.items.some((item) => item.key === activeKey);
          const isPlanningGroup = group.id === "planning";

          return (
            <div key={group.id} className="space-y-0.5">
              {/* Group Header Button */}
              {isOpen ? (
                <button
                  onClick={() => toggleGroup(group.id)}
                  className={`w-full flex items-center justify-between px-2 py-1.5 rounded-md text-[11px] font-bold tracking-wider uppercase transition ${
                    isPlanningGroup && isPlanningActive
                      ? isDarkMode ? "text-blue-400" : "text-blue-600"
                      : isDarkMode
                      ? "text-slate-400 hover:text-white hover:bg-slate-800/60"
                      : "text-slate-500 hover:text-slate-900 hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center gap-1.5 truncate">
                    {isGroupOpen ? (
                      <ChevronDown size={12} className={isDarkMode ? "text-slate-500" : "text-slate-400"} />
                    ) : (
                      <ChevronRight size={12} className={isDarkMode ? "text-slate-500" : "text-slate-400"} />
                    )}
                    <span className="truncate">{group.title}</span>
                  </div>
                  {isPlanningGroup && isPlanningActive && (
                    <span className="h-1.5 w-1.5 rounded-full bg-blue-500 mr-1" />
                  )}
                </button>
              ) : (
                <div
                  className={`py-1 flex justify-center ${
                    isDarkMode ? "text-slate-500" : "text-slate-400"
                  }`}
                  title={group.title}
                >
                  <span className="text-[10px] font-bold uppercase">{group.title.slice(0, 3)}</span>
                </div>
              )}

              {/* Group Children */}
              {(isGroupOpen || !isOpen) && (
                <div className={`space-y-0.5 ${isOpen ? "pl-2" : ""}`}>
                  {group.items.map((item) => {
                    const isItemActive = activeKey === item.key;
                    const ItemIcon = item.icon;

                    if (item.isExternal && item.externalUrl) {
                      return (
                        <a
                          key={item.label}
                          href={item.externalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                            isDarkMode
                              ? "text-slate-400 hover:bg-slate-800/60 hover:text-white"
                              : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                          }`}
                          title={item.label}
                        >
                          <div className="flex items-center gap-2.5 truncate">
                            <ItemIcon size={14} className={isDarkMode ? "text-slate-500" : "text-slate-400"} />
                            {isOpen && <span className="truncate">{item.label}</span>}
                          </div>
                          {isOpen && <ExternalLink size={10} className={isDarkMode ? "text-slate-500" : "text-slate-400"} />}
                        </a>
                      );
                    }

                    return (
                      <button
                        key={item.key}
                        onClick={() => onSelectKey(item.key)}
                        title={!isOpen ? item.label : undefined}
                        className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition ${
                          isItemActive
                            ? isDarkMode
                              ? "bg-slate-800 text-white font-bold border border-slate-700 shadow-inner"
                              : "bg-slate-100 text-slate-900 font-semibold"
                            : isDarkMode
                            ? "text-slate-400 hover:bg-slate-850 hover:text-slate-200 font-medium"
                            : "text-slate-600 hover:bg-slate-50 hover:text-slate-900 font-medium"
                        }`}
                      >
                        <div className="flex items-center gap-2.5 truncate">
                          <ItemIcon
                            size={15}
                            className={
                              isItemActive
                                ? "text-blue-400"
                                : isDarkMode
                                ? "text-slate-500"
                                : "text-slate-400"
                            }
                          />
                          {isOpen && <span className="truncate">{item.label}</span>}
                        </div>
                        {isOpen && isItemActive && (
                          <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* 3. Bottom User Profile Card */}
      {isOpen && (
        <div
          className={`p-3 border-t shrink-0 ${
            isDarkMode ? "border-slate-800 bg-[#0b0f17]" : "border-slate-200 bg-white"
          }`}
        >
          <div
            className={`flex items-center gap-2.5 p-2 rounded-xl border ${
              isDarkMode
                ? "bg-slate-900/90 border-slate-800"
                : "bg-slate-100/80 border-slate-200/60"
            }`}
          >
            <div className="h-8 w-8 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-sm">
              N
            </div>
            <div className="leading-tight truncate">
              <p
                className={`text-xs font-bold truncate ${
                  isDarkMode ? "text-white" : "text-slate-800"
                }`}
              >
                Smt. Asha Bhosale
              </p>
              <p
                className={`text-[10px] truncate font-medium ${
                  isDarkMode ? "text-slate-400" : "text-slate-500"
                }`}
              >
                Exam Clerk
              </p>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
