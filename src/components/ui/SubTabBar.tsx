// src/components/ui/SubTabBar.tsx
"use client";

import React from "react";

export interface SubTabDef<T extends string = string> {
  key: T;
  label: string;
  /** Optional record count rendered next to the label, e.g. "Records (12)" */
  count?: number;
  /** Short mode name shown on the right, e.g. "Data Entry (Main)" */
  mode?: string;
}

/**
 * The single tab pattern used across the application.
 *
 * Every screen that offers more than one view (data entry vs records ledger,
 * summary vs detail, register vs graph) renders this bar so navigation feels
 * identical everywhere — no screen invents its own tab styling.
 */
export default function SubTabBar<T extends string = string>({
  tabs,
  active,
  onChange,
  className = "",
}: {
  tabs: SubTabDef<T>[];
  active: T;
  onChange: (key: T) => void;
  className?: string;
}) {
  const activeTab = tabs.find((t) => t.key === active) ?? tabs[0];

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 mb-4 bg-slate-50/80 px-4 pt-2 rounded-t-xl ${className}`}
    >
      <div className="flex items-center gap-1 -mb-px">
        {tabs.map((t) => {
          const isActive = t.key === active;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => onChange(t.key)}
              aria-current={isActive ? "page" : undefined}
              className={`px-6 sm:px-8 py-2 text-xs font-bold transition rounded-t-lg border-t-2 ${
                isActive
                  ? "bg-white text-brand-700 border-brand-600 border-x border-slate-200 shadow-xs"
                  : "bg-transparent text-slate-600 border-transparent hover:text-navy-900 hover:bg-slate-100"
              }`}
            >
              {t.label}
              {typeof t.count === "number" && ` (${t.count})`}
            </button>
          );
        })}
      </div>
      <div className="text-[11px] font-semibold text-slate-500 pb-1.5 flex items-center gap-1.5">
        <span className="h-1.5 w-1.5 rounded-full bg-brand-700" />
        <span>Submenu Mode:</span>
        <span className="text-brand-700 font-bold uppercase">
          {activeTab?.mode ?? activeTab?.label}
        </span>
      </div>
    </div>
  );
}