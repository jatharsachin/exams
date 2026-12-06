// src/components/Sidebar.tsx
"use client";

import React, { useState } from "react";
import {
  Layers,
  Users,
  CheckCircle2,
  Package,
  ChevronDown,
  ChevronRight,
  CalendarCheck,
  FolderSync,
  Award,
  ScrollText,
  LayoutDashboard,
  DollarSign,
  ExternalLink,
  Trophy,
  Sliders,
  Printer,
  MessageSquareWarning,
  FileText,
  ShieldAlert,
  History,
  ClipboardCheck,
  Lock,
  UserCheck,
  CalendarRange,
  Database,
} from "lucide-react";
import { NAV_GROUPS, groupForKey, NavItemKey } from "@/lib/navigation";
import { Session, ROLE_LABELS } from "@/lib/auth";
import CollegeLogo from "./CollegeLogo";
import SPPULogo from "./SPPULogo";

// Re-exported so existing imports (`import Sidebar, { NavItemKey }`) keep working.
export type { NavItemKey };

const ICONS: Record<string, React.ElementType> = {
  Layers,
  Users,
  CheckCircle2,
  Package,
  CalendarCheck,
  FolderSync,
  Award,
  ScrollText,
  LayoutDashboard,
  DollarSign,
  ExternalLink,
  Trophy,
  Sliders,
  Printer,
  MessageSquareWarning,
  FileText,
  ShieldAlert,
  History,
  ClipboardCheck,
  Lock,
  UserCheck,
  CalendarRange,
  Database,
};

export const SIDEBAR_NAV_GROUPS = NAV_GROUPS.map((group) => ({
  ...group,
  items: group.items.map((item) => ({
    ...item,
    icon: ICONS[item.icon] ?? LayoutDashboard,
  })),
}));
interface SidebarProps {
  activeKey: NavItemKey;
  onSelectKey: (key: NavItemKey) => void;
  isOpen: boolean;
  onToggleOpen: () => void;
  onOpenMasterSettings?: () => void;
  /** Signed-in operator (drives the bottom user card + lock button). */
  user?: Session;
  onLock?: () => void;
}

export default function Sidebar({
  activeKey,
  onSelectKey,
  isOpen,
  onToggleOpen,
  onOpenMasterSettings,
  user,
  onLock,
  }: SidebarProps) {
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    masters: true,
    overview: true,
    setup: true,
    planning: true,
    conduction: true,
    evaluation: true,
    reports: true,
    records: true,
    "sppu-links": false,
  });

  const toggleGroup = (groupId: string) => {
    setOpenGroups((prev) => ({ ...prev, [groupId]: !prev[groupId] }));
  };

  const activeGroupId = groupForKey(activeKey);

  const handleItemClick = (key: NavItemKey | "masters") => {
    if (key === "masters") {
      onOpenMasterSettings?.();
      return;
    }
    onSelectKey(key);
    if (typeof window !== "undefined" && window.innerWidth < 1024 && isOpen) {
      onToggleOpen();
    }
  };

  return (
    <>
      {/* Mobile Backdrop Overlay */}
      {isOpen && (
        <div
          onClick={onToggleOpen}
          className="fixed inset-0 bg-white/60 backdrop-blur-xs z-35 lg:hidden transition-opacity"
          aria-label="Close navigation menu"
        />
      )}

      <aside
        className={`fixed top-0 left-0 bottom-0 z-40 transition-all duration-300 border-r flex flex-col print:hidden ${
          "bg-white border-slate-200 text-slate-800 shadow-xs"
        } ${
          isOpen
            ? "w-72 translate-x-0"
            : "-translate-x-full lg:translate-x-0 lg:w-20 w-0"
        }`}
      >
        {/* 1. Header: Dual Logos + "Exam Management" + Subtitle */}
        <div
          className={`h-20 px-4 border-b flex items-center justify-between shrink-0 ${
            "bg-white border-slate-200"
          }`}
        >
        <div className="flex items-center gap-3 overflow-hidden">
          {/* Dual Logos (Savitribai Phule Pune University + BJ College) */}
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
                  "text-navy-900"
                }`}
              >
                Exam Management
              </h2>
              <p
                className={`text-[11px] font-medium truncate ${
                  "text-slate-500"
                }`}
              >
                B.J. College, Ale | Savitribai Phule Pune University Affiliated
              </p>
            </div>
          )}
        </div>

        {/* Sidebar collapse lives in the top navbar hamburger only — a second
            toggle here duplicated the same action. */}
      </div>

      {/* 2. Navigation Items Categorized by Section */}
      <div className="flex-1 overflow-y-auto py-3 px-3 space-y-3 select-none custom-scrollbar">
        {SIDEBAR_NAV_GROUPS.map((group) => {
          const isGroupOpen = !!openGroups[group.id];
          const isGroupActive = group.id === activeGroupId;

          return (
            <div key={group.id} className="space-y-0.5">
              {/* Group Header Button */}
              {isOpen ? (
                <button
                  onClick={() => toggleGroup(group.id)}
                  className={`w-full flex items-center justify-between px-2 py-1.5 rounded-md text-[11px] font-bold tracking-wider uppercase transition ${
                    isGroupActive
                      ? "text-brand-700"
                      : "text-slate-500 hover:text-navy-900 hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center gap-1.5 truncate">
                    {isGroupOpen ? (
                      <ChevronDown size={12} className={"text-slate-400"} />
                    ) : (
                      <ChevronRight size={12} className={"text-slate-400"} />
                    )}
                    <span className="truncate">{group.title}</span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {group.step && (
                      <span className="text-[9px] font-bold text-slate-400 normal-case tracking-normal">
                        {group.step}
                      </span>
                    )}
                    {isGroupActive && (
                      <span className="h-1.5 w-1.5 rounded-full bg-brand-500 mr-1" />
                    )}
                  </div>
                </button>
              ) : (
                <div
                  className={`py-1 flex justify-center ${
                    "text-slate-400"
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
                    // Merged / retired entries stay in the map for labels and
                    // deep links but are not shown in the sidebar.
                    if (item.hidden) return null;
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
                            "text-slate-600 hover:bg-slate-100 hover:text-navy-900"
                          }`}
                          title={item.label}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <ItemIcon size={14} className={"text-slate-400 shrink-0"} />
                            {isOpen && <span className="leading-snug">{item.label}</span>}
                          </div>
                          {isOpen && <ExternalLink size={10} className={"text-slate-400"} />}
                        </a>
                      );
                    }

                    return (
                      <button
                        key={item.key}
                        onClick={() => handleItemClick(item.key)}
                        title={!isOpen ? item.label : undefined}
                        className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs transition border-l-2 ${
                          isItemActive
                            ? "bg-brand-50 text-brand-800 font-semibold border-brand-600"
                            : "text-slate-600 hover:bg-slate-50 hover:text-navy-900 font-medium border-transparent"
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <ItemIcon
                            size={15}
                            className={
                              isItemActive
                                ? "text-brand-700 shrink-0"
                                : "text-slate-400 shrink-0"
                            }
                          />
                          {isOpen && <span className="leading-snug">{item.label}</span>}
                        </div>
                        {isOpen && isItemActive && (
                          <span className="h-1.5 w-1.5 rounded-full bg-brand-500" />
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

      {/* 3. Bottom User Profile Card — signed-in operator */}
      {isOpen && (
        <div
          className={`p-3 border-t shrink-0 ${
            "border-slate-200 bg-white"
          }`}
        >
          <div
            className={`flex items-center gap-2.5 p-2 rounded-xl border ${
              "bg-slate-100/80 border-slate-200/60"
            }`}
          >
            <div className="h-8 w-8 rounded-full bg-brand-700 text-navy-900 flex items-center justify-center font-bold text-xs shrink-0 shadow-sm">
              {(user?.name ?? "G").charAt(0).toUpperCase()}
            </div>
            <div className="leading-tight truncate flex-1">
              <p
                className={`text-xs font-bold truncate ${
                  "text-slate-800"
                }`}
              >
                {user?.name ?? "Guest"}
              </p>
              <p
                className={`text-[10px] truncate font-medium ${
                  "text-slate-500"
                }`}
              >
                {user ? ROLE_LABELS[user.role] : "—"}
              </p>
            </div>
            {onLock && (
              <button
                type="button"
                onClick={onLock}
                title="Lock software (PIN)"
                className="p-1.5 rounded-lg text-slate-400 hover:text-brand-700 hover:bg-brand-50 transition shrink-0"
              >
                <Lock size={14} />
              </button>
            )}
          </div>
        </div>
      )}
    </aside>
    </>
  );
}
