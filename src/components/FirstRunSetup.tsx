// src/components/FirstRunSetup.tsx
"use client";

/**
 * One-time blocking screen on a fresh, empty database: the operator decides
 * whether this installation starts with fictional demo data or empty for real
 * exam use. Nothing is seeded until a choice is made.
 */

import React from "react";
import { Database, FlaskConical, ShieldCheck, AlertTriangle } from "lucide-react";

interface Props {
  onChooseDemo: () => void;
  onChooseLive: () => void;
}

export default function FirstRunSetup({ onChooseDemo, onChooseLive }: Props) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f2f5f9] p-4">
      <div className="w-full max-w-3xl bg-white rounded-2xl border border-slate-200 shadow-xl p-6 sm:p-8 space-y-6">
        <div className="text-center space-y-1">
          <h1 className="text-xl font-black text-navy-900 tracking-tight">
            First run — choose how to start
          </h1>
          <p className="text-xs text-slate-500 font-medium">
            This choice is stored as <code className="font-mono">ems_mode</code> and
            can be changed later from Settings. No existing data is touched.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <button
            type="button"
            onClick={onChooseDemo}
            className="text-left p-5 rounded-2xl border-2 border-amber-200 bg-amber-50/60 hover:border-amber-400 hover:bg-amber-50 transition group"
          >
            <div className="flex items-center gap-2 text-amber-800 font-black text-sm">
              <FlaskConical size={18} />
              Start with demo data
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-amber-900/80">
              Loads fictional sample students, masters, duties and stock so every
              screen can be explored. A permanent DEMO bar is shown and every
              printout carries a diagonal DEMO watermark. Not for official use.
            </p>
          </button>

          <button
            type="button"
            onClick={onChooseLive}
            className="text-left p-5 rounded-2xl border-2 border-brand-200 bg-brand-50/50 hover:border-brand-500 hover:bg-brand-50 transition group"
          >
            <div className="flex items-center gap-2 text-brand-800 font-black text-sm">
              <ShieldCheck size={18} />
              Start empty (real exam use)
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-brand-900/80">
              No sample records are created. Set up departments, courses, classes,
              subjects, staff and rooms in Masters, then import the SPPU namelist.
              This is the mode for actual examination work.
            </p>
          </button>
        </div>

        <div className="flex items-start gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-500">
          <AlertTriangle size={14} className="shrink-0 mt-0.5 text-amber-500" />
          <span>
            If this browser already holds an examination database, this screen is
            skipped and the database continues unchanged in live mode.
          </span>
        </div>

        <div className="flex items-center justify-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
          <Database size={12} />
          Data stays in this browser (IndexedDB)
        </div>
      </div>
    </div>
  );
}
