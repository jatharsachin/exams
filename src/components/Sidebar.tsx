// src/components/Sidebar.tsx
"use client";

import React, { useState } from "react";
import {
  FileSpreadsheet,
  Layers,
  Users,
  CheckCircle2,
  Package,
  ShieldCheck,
  Printer,
  ChevronDown,
  ChevronRight,
  CalendarCheck,
  FolderSync,
  Cpu,
  Grid3X3,
  Award,
  ScrollText,
  Sliders,
  Settings,
  LayoutDashboard,
} from "lucide-react";
import CollegeLogo from "./CollegeLogo";
import SPPULogo from "./SPPULogo";

export type NavItemKey =
  | "dashboard"
  // Step 1: SPPU University Sync
  | "import-hallticket"
  | "import-templates"
  // Step 2: Planning & Dispatch
  | "planning-timetable"
  | "planning-class-students"
  | "planning-seating"
  | "planning-benches2d"
  | "planning-supervisors"
  | "planning-noticeboard"
  // Step 3: Conduction Day (Live)
  | "conduction-liveblocks"
  | "conduction-reports"
  | "conduction-cap-bundles"
  // Step 4: Internal & Practical (College)
  | "evaluation-internal"
  | "evaluation-export"
  | "evaluation-remuneration"
  // Step 5: Audits & Deadstock
  | "audit-deadstock";

export interface NavGroup {
  id: string;
  title: string;
  colorClass: string;
  icon: React.ElementType;
  items: {
    key: NavItemKey;
    label: string;
    icon: React.ElementType;
  }[];
}

export const WORKFLOW_GROUPS: NavGroup[] = [
  {
    id: "step-1",
    title: "SPPU University Sync",
    colorClass: "text-cyan-400 group-hover:text-cyan-300",
    icon: FolderSync,
    items: [
      { key: "import-hallticket", label: "Import SPPU Excel/CSV", icon: FileSpreadsheet },
      { key: "import-templates", label: "Download SPPU Templates", icon: ScrollText },
    ],
  },
  {
    id: "step-2",
    title: "Planning & Operations",
    colorClass: "text-blue-400 group-hover:text-blue-300",
    icon: Cpu,
    items: [
      { key: "planning-timetable", label: "Consolidated Exam Timetable", icon: CalendarCheck },
      { key: "planning-class-students", label: "Class-Wise Student Manager", icon: Users },
      { key: "planning-seating", label: "Anti-Collusion Seating", icon: Layers },
      { key: "planning-benches2d", label: "2D Classroom Matrix", icon: Grid3X3 },
      { key: "planning-supervisors", label: "Supervisor Duty Roster", icon: Users },
      { key: "planning-noticeboard", label: "Notice Board Seating Chart", icon: Printer },
    ],
  },
  {
    id: "step-3",
    title: "Conduction Day Operations",
    colorClass: "text-emerald-400 group-hover:text-emerald-300",
    icon: CalendarCheck,
    items: [
      { key: "conduction-liveblocks", label: "Live Blocks & Attendance", icon: CheckCircle2 },
      { key: "conduction-reports", label: "Junior Supervisor Reports", icon: Printer },
      { key: "conduction-cap-bundles", label: "CAP Bundle Slips (Form-A)", icon: Package },
    ],
  },
  {
    id: "step-4",
    title: "Internal & Practical",
    colorClass: "text-amber-400 group-hover:text-amber-300",
    icon: Award,
    items: [
      { key: "evaluation-internal", label: "Continuous Evaluation Marks", icon: Award },
      { key: "evaluation-export", label: "Export for SPPU Portal", icon: FileSpreadsheet },
      { key: "evaluation-remuneration", label: "Staff Remuneration Bills", icon: Award },
    ],
  },
  {
    id: "step-5",
    title: "Stationery & Audits",
    colorClass: "text-rose-400 group-hover:text-rose-300",
    icon: Package,
    items: [
      { key: "audit-deadstock", label: "Answer Book & Barcode Ledger", icon: Package },
    ],
  },
];

interface SidebarProps {
  activeKey: NavItemKey;
  onSelectKey: (key: NavItemKey) => void;
  isDarkMode: boolean;
  isOpen: boolean;
  onToggleOpen: () => void;
  onOpenMasterSettings: () => void;
}

export default function Sidebar({
  activeKey,
  onSelectKey,
  isDarkMode,
  isOpen,
  onToggleOpen,
  onOpenMasterSettings,
}: SidebarProps) {
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    "step-1": true,
    "step-2": true,
    "step-3": true,
    "step-4": true,
    "step-5": true,
  });

  const toggleGroup = (groupId: string) => {
    setOpenGroups((prev) => ({ ...prev, [groupId]: !prev[groupId] }));
  };

  return (
    <aside
      className={`fixed top-0 left-0 bottom-0 z-40 transition-all duration-300 border-r flex flex-col ${
        isOpen ? "w-72" : "w-20"
      } ${
        isDarkMode
          ? "bg-[#0b0f17] border-[#1e293b] text-slate-300 shadow-2xl"
          : "bg-white border-slate-200 text-slate-700 shadow-lg"
      }`}
    >
      {/* Sidebar Header Brand with Dual Logos */}
      <div
        className={`h-20 px-3 border-b flex items-center justify-between shrink-0 ${
          isDarkMode
            ? "border-[#1e293b] bg-gradient-to-r from-[#0f172a] via-[#111827] to-[#0f172a]"
            : "border-slate-200 bg-gradient-to-r from-blue-50/70 via-indigo-50/50 to-white"
        }`}
      >
        <div className="flex items-center gap-2.5 overflow-hidden">
          {/* Dual Logos (BJCA + SPPU) */}
          <div className="flex items-center -space-x-2 shrink-0">
            <div className="relative z-10 transition-transform hover:scale-105">
              <CollegeLogo size={36} className="drop-shadow-md" />
            </div>
            <div className="relative z-0 transition-transform hover:scale-105">
              <SPPULogo size={32} className="drop-shadow-md" />
            </div>
          </div>

          {isOpen && (
            <div className="leading-tight truncate">
              <div className="font-black text-xs tracking-wider uppercase text-slate-100 dark:text-white flex items-center gap-1.5 truncate">
                <span>SPPU-EMS</span>
                <span className="text-[9px] font-black px-1.5 py-0.2 rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 text-white">
                  v3.0
                </span>
              </div>
              <div className="text-[10px] font-bold text-amber-400 truncate">
                Hon. B. J. College, Ale
              </div>
              <div className="text-[9px] text-emerald-400 font-semibold truncate flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Center 0234 | CAAP014250
              </div>
            </div>
          )}
        </div>

        <button
          onClick={onToggleOpen}
          className={`p-1.5 rounded-lg border text-xs transition ${
            isDarkMode
              ? "bg-[#1e293b]/70 border-[#334155] hover:bg-[#334155] text-gray-300"
              : "bg-white border-slate-200 hover:bg-slate-100 text-slate-600 shadow-xs"
          }`}
          title={isOpen ? "Collapse Sidebar" : "Expand Sidebar"}
        >
          {isOpen ? "◀" : "▶"}
        </button>
      </div>

      {/* PINNED EXECUTIVE DASHBOARD LAUNCHER */}
      <div className="p-2 border-b border-inherit shrink-0">
        <button
          onClick={() => onSelectKey("dashboard")}
          className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-black transition ${
            activeKey === "dashboard"
              ? "bg-gradient-to-r from-blue-600 via-indigo-600 to-cyan-600 text-white shadow-lg shadow-blue-500/25 border border-blue-400/40"
              : isDarkMode
              ? "bg-[#111827] hover:bg-[#161f30] text-cyan-300 border border-slate-800"
              : "bg-blue-50 hover:bg-blue-100 text-blue-900 border border-blue-300"
          }`}
          title="Executive Examination Center Dashboard"
        >
          <div className="flex items-center gap-2.5 truncate">
            <LayoutDashboard
              size={17}
              className={activeKey === "dashboard" ? "text-white animate-pulse" : "text-cyan-400"}
            />
            {isOpen && <span className="truncate">Executive Dashboard</span>}
          </div>
          {isOpen && (
            <span className="h-2 w-2 rounded-full bg-cyan-400 animate-ping" />
          )}
        </button>
      </div>

      {/* Sequential Operational Workflow Navigation */}
      <div className="flex-1 overflow-y-auto py-3 px-2 space-y-3 select-none custom-scrollbar">
        {WORKFLOW_GROUPS.map((group) => {
          const isGroupOpen = !!openGroups[group.id];
          const hasActiveItem = group.items.some((item) => item.key === activeKey);
          const GroupIcon = group.icon;

          return (
            <div
              key={group.id}
              className={`rounded-xl transition-all ${
                hasActiveItem
                  ? isDarkMode
                    ? "bg-[#111827]/60 border border-blue-900/30"
                    : "bg-blue-50/40 border border-blue-200/60"
                  : ""
              }`}
            >
              {/* Group Header */}
              {isOpen ? (
                <button
                  onClick={() => toggleGroup(group.id)}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[11px] font-bold uppercase tracking-wider transition group ${
                    hasActiveItem
                      ? group.colorClass
                      : isDarkMode
                      ? "text-gray-400 hover:text-gray-200 hover:bg-[#161f30]"
                      : "text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                  }`}
                >
                  <div className="flex items-center gap-2 truncate">
                    <GroupIcon size={14} className={group.colorClass} />
                    <span className="truncate">{group.title}</span>
                  </div>
                  {isGroupOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                </button>
              ) : (
                <div
                  className="py-1 flex justify-center text-gray-400"
                  title={group.title}
                >
                  <GroupIcon size={16} />
                </div>
              )}

              {/* Sub-menu Items (Clean, No Badges) */}
              {(isGroupOpen || !isOpen) && (
                <div className={`space-y-1 mt-1 ${isOpen ? "pl-2 pr-1 pb-1" : ""}`}>
                  {group.items.map((item) => {
                    const isItemActive = activeKey === item.key;
                    const ItemIcon = item.icon;

                    return (
                      <button
                        key={item.key}
                        onClick={() => onSelectKey(item.key)}
                        title={!isOpen ? item.label : undefined}
                        className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-semibold transition group ${
                          isItemActive
                            ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-600/20"
                            : isDarkMode
                            ? "text-gray-300 hover:text-white hover:bg-[#161f30]"
                            : "text-slate-700 hover:text-slate-900 hover:bg-slate-100"
                        }`}
                      >
                        <div className="flex items-center gap-2.5 truncate">
                          <ItemIcon
                            size={15}
                            className={`${
                              isItemActive
                                ? "text-white"
                                : isDarkMode
                                ? "text-slate-400 group-hover:text-blue-400"
                                : "text-slate-500 group-hover:text-blue-600"
                            }`}
                          />
                          {isOpen && <span className="truncate">{item.label}</span>}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>



      {/* Sidebar Footer Info */}
      {isOpen && (
        <div
          className={`px-3 py-2 border-t text-[10px] flex justify-between items-center shrink-0 ${
            isDarkMode
              ? "border-[#1e293b] bg-gradient-to-b from-[#0f172a] to-[#0b0f17] text-gray-400"
              : "border-slate-200 bg-slate-50 text-slate-500"
          }`}
        >
          <span className="font-bold text-slate-300">BJ College Ale</span>
          <span className="text-emerald-400 font-black text-[9px] px-1.5 py-0.5 rounded-full bg-emerald-950 border border-emerald-800">
            ● CONNECTED
          </span>
        </div>
      )}
    </aside>
  );
}
