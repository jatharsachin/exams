// src/components/ShortcutsGuideModal.tsx
"use client";

import React from "react";
import { Keyboard, X } from "lucide-react";
import { SHORTCUTS } from "@/lib/keyboard-shortcuts";

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export default function ShortcutsGuideModal({ isOpen, onClose }: Props) {
  if (!isOpen) return null;
  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Keyboard shortcuts"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden animate-fadeIn"
      >
        <div className="flex items-center justify-between p-4 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <Keyboard size={17} className="text-brand-700" />
            <h2 className="text-sm font-black text-navy-900">Keyboard Shortcuts</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-navy-900 hover:bg-slate-100 transition"
            aria-label="Close shortcuts guide"
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-4 space-y-2">
          {SHORTCUTS.map((s) => (
            <div
              key={s.keys}
              className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-slate-50 border border-slate-100"
            >
              <span className="text-xs font-semibold text-slate-700">{s.action}</span>
              <kbd className="shrink-0 px-2 py-1 rounded-md bg-white border border-slate-300 text-[11px] font-black text-navy-900 shadow-xs">
                {s.keys}
              </kbd>
            </div>
          ))}
        </div>

        <div className="px-4 pb-4">
          <p className="text-[11px] text-slate-400">
            Tip: after signing in, the audit trail records who used what and when —
            shortcuts count as actions like any other.
          </p>
        </div>
      </div>
    </div>
  );
}
