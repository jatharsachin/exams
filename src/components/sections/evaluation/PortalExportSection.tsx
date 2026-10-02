// src/components/sections/evaluation/PortalExportSection.tsx
"use client";

import React from "react";
import { FileSpreadsheet, Download, ShieldCheck } from "lucide-react";
import { PracticalMarkRecord } from "@/lib/sample-data";

interface PortalExportSectionProps {
  marks: PracticalMarkRecord[];
  onExportMarks: () => void;
}

export default function PortalExportSection({
  marks,
  onExportMarks,
}: PortalExportSectionProps) {
  const lockedCount = marks.filter((m) => m.isLocked).length;

  return (
    <div className="max-w-3xl mx-auto space-y-4 animate-fadeIn">
      <div className="p-6 rounded-xl border border-slate-200 bg-white space-y-4 text-center shadow-sm">
        <div className="p-3 rounded-xl bg-emerald-50 text-emerald-700 w-fit mx-auto">
          <FileSpreadsheet size={40} />
        </div>
        <div>
          <h2 className="text-base font-black text-slate-900">
            Export Marks for SPPU Examination Portal
          </h2>
          <p className="text-slate-500 text-xs max-w-md mx-auto mt-1">
            Converts internal continuous evaluation and practical marks to the exact Excel upload layout
            expected by <span className="text-teal-700 font-mono">intmarks.unipune.ac.in</span>.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-md mx-auto pt-2 text-left">
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <span className="text-[10px] uppercase font-bold text-slate-500">Total Records</span>
            <div className="text-lg font-black text-slate-900 font-mono">{marks.length}</div>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <span className="text-[10px] uppercase font-bold text-emerald-700">Locked for Upload</span>
            <div className="text-lg font-black text-emerald-700 font-mono">{lockedCount}</div>
          </div>
        </div>

        <div className="pt-2">
          <button
            onClick={onExportMarks}
            className="px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-slate-900 font-black text-xs inline-flex items-center gap-2 shadow-lg shadow-emerald-900/40 transition hover:scale-[1.02]"
          >
            <Download size={15} />
            <span>Download SPPU Portal Upload File (.xlsx)</span>
          </button>
        </div>

        <div className="pt-2 flex items-center justify-center gap-1.5 text-xs text-emerald-700 font-semibold">
          <ShieldCheck size={14} />
          <span>Validated against SPPU course codes and passing criteria</span>
        </div>
      </div>
    </div>
  );
}
