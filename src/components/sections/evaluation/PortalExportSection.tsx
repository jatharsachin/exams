// src/components/sections/evaluation/PortalExportSection.tsx
"use client";

import React from "react";
import { FileSpreadsheet, Download, CheckCircle2, ShieldCheck } from "lucide-react";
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
      <div className="p-6 rounded-2xl border border-slate-800 bg-[#0d121c] space-y-4 text-center shadow-xl">
        <div className="p-3 rounded-2xl bg-emerald-500/10 text-emerald-400 w-fit mx-auto">
          <FileSpreadsheet size={40} />
        </div>
        <div>
          <h2 className="text-base font-black text-white">
            Export Marks for SPPU Examination Portal
          </h2>
          <p className="text-gray-400 text-xs max-w-md mx-auto mt-1">
            Converts internal continuous evaluation and practical marks to the exact Excel upload layout
            expected by <span className="text-cyan-400 font-mono">intmarks.unipune.ac.in</span>.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-md mx-auto pt-2 text-left">
          <div className="p-3 rounded-xl bg-[#111827] border border-slate-700/60">
            <span className="text-[10px] uppercase font-bold text-gray-400">Total Records</span>
            <div className="text-lg font-black text-white font-mono">{marks.length}</div>
          </div>
          <div className="p-3 rounded-xl bg-[#111827] border border-slate-700/60">
            <span className="text-[10px] uppercase font-bold text-emerald-400">Locked for Upload</span>
            <div className="text-lg font-black text-emerald-400 font-mono">{lockedCount}</div>
          </div>
        </div>

        <div className="pt-2">
          <button
            onClick={onExportMarks}
            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs inline-flex items-center gap-2 shadow-lg shadow-emerald-900/40 transition hover:scale-[1.02]"
          >
            <Download size={15} />
            <span>Download SPPU Portal Upload File (.xlsx)</span>
          </button>
        </div>

        <div className="pt-2 flex items-center justify-center gap-1.5 text-xs text-emerald-400 font-semibold">
          <ShieldCheck size={14} />
          <span>Validated against SPPU course codes and passing criteria</span>
        </div>
      </div>
    </div>
  );
}
