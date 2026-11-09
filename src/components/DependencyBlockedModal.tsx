// src/components/DependencyBlockedModal.tsx
"use client";

import React from "react";
import {
  ShieldAlert,
  AlertTriangle,
  X,
  Layers,
  Info,
  Lock,
} from "lucide-react";
import { DependencyCheckResult } from "@/lib/dependency-checker";

interface Props {
  result: DependencyCheckResult | null;
  isOpen: boolean;
  onClose: () => void;
}

export default function DependencyBlockedModal({ result, isOpen, onClose }: Props) {
  React.useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isOpen, onClose]);

  if (!isOpen || !result) return null;

  const isDelete = result.action === "delete";
  const actionTitle = isDelete ? "Deletion Blocked" : "Edit / Rename Blocked";
  const actionDescription = isDelete
    ? `You cannot delete this ${result.entityType} because other records in the system depend on it.`
    : `You cannot modify the primary identifier for this ${result.entityType} because other records rely on this code.`;

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[100] bg-black/85 backdrop-blur-md flex items-center justify-center p-4 animate-fadeIn"
    >
      <div className="w-full max-w-xl rounded-xl border border-accent-500/40 bg-white shadow-sm shadow-sm overflow-hidden flex flex-col text-slate-700 animate-scaleUp">
        {/* Header Bar */}
        <div className="px-6 py-4 bg-amber-50 border-b border-amber-200 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-amber-400/20 border border-accent-500/40 text-amber-600">
              <ShieldAlert size={22} className="animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-black text-navy-900 uppercase tracking-wider">
                  {actionTitle}
                </h2>
                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-700 border border-amber-200">
                  Integrity Guard
                </span>
              </div>
              <p className="text-xs text-amber-700/80 font-medium">
                Referential Dependency Protection Active
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-600 hover:text-navy-900 hover:bg-rose-600 hover:border-rose-600 transition flex items-center gap-1 text-xs font-bold"
            title="Close (Esc)"
          >
            <X size={15} />
            <span>Close</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
          {/* Target Entity Card */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
            <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">
              Target {result.entityType}
            </span>
            <div className="text-base font-extrabold text-navy-900 flex items-center gap-2">
              <Lock size={15} className="text-amber-600 shrink-0" />
              <span>{result.entityName}</span>
            </div>
            <p className="text-xs text-slate-600">{actionDescription}</p>
          </div>

          {/* Block Reasons List */}
          <div className="space-y-2">
            <h3 className="text-xs font-black uppercase tracking-wider text-amber-600 flex items-center gap-1.5">
              <AlertTriangle size={14} />
              <span>Dependent Records Preventing This Action:</span>
            </h3>

            <div className="space-y-2">
              {result.dependentItems.map((item, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-xl bg-amber-950/20 border border-amber-200 space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-amber-200 flex items-center gap-1.5">
                      <Layers size={13} className="text-amber-600" />
                      {item.category}
                    </span>
                    <span className="text-xs font-black font-mono px-2 py-0.5 rounded-full bg-amber-400/25 text-amber-700 border border-accent-500/40">
                      {item.count} Dependent Record{item.count > 1 ? "s" : ""}
                    </span>
                  </div>

                  {item.examples.length > 0 && (
                    <div className="pt-1 text-[11px] text-slate-600 font-mono space-y-0.5">
                      {item.examples.map((ex, exIdx) => (
                        <div key={exIdx} className="flex items-center gap-1.5 text-slate-400">
                          <span className="text-accent-600">•</span>
                          <span>{ex}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Actionable Guidance Note */}
          <div className="p-3.5 rounded-xl bg-brand-50 border border-brand-200 space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-brand-700">
              <Info size={14} className="text-brand-700 shrink-0" />
              <span>How to proceed safely:</span>
            </div>
            <p className="text-xs text-brand-700/90 leading-relaxed">
              {result.guidance}
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
          <span className="text-[11px] text-slate-500">
            Savitribai Phule Pune University Exam Terminal Database Integrity System
          </span>
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-brand-700 hover:bg-brand-800 text-navy-900 font-extrabold text-xs shadow-lg shadow-amber-950/50 transition hover:scale-[1.02]"
          >
            Understood (OK)
          </button>
        </div>
      </div>
    </div>
  );
}
