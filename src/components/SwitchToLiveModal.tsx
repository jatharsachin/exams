// src/components/SwitchToLiveModal.tsx
"use client";

/**
 * Destructive-mode switch guard: leaving DEMO removes every record created by
 * the demo seed (tracked in a manifest), keeps anything the operator added and
 * requires typing DELETE. Without a manifest nothing is removed.
 */

import React, { useState } from "react";
import { AlertTriangle, X } from "lucide-react";

interface Props {
  isOpen: boolean;
  demoRecordCount: number;
  hasManifest: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function SwitchToLiveModal({
  isOpen,
  demoRecordCount,
  hasManifest,
  onConfirm,
  onCancel,
}: Props) {
  const [typed, setTyped] = useState("");
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
      <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-rose-50 text-rose-600 border border-rose-200">
              <AlertTriangle size={16} />
            </span>
            <h2 className="text-sm font-black text-navy-900">Switch to live mode?</h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1 rounded-lg text-slate-400 hover:bg-slate-100"
            aria-label="Close"
          >
            <X size={15} />
          </button>
        </div>

        <p className="text-[11px] leading-relaxed text-slate-600">
          {hasManifest ? (
            <>
              This removes <strong>{demoRecordCount.toLocaleString("en-IN")}</strong>{" "}
              demo-created records (tracked in the demo manifest). Records you added
              yourself are kept. The DEMO bar and watermark disappear.
            </>
          ) : (
            <>
              No demo manifest was found, so <strong>no records will be removed</strong>.
              Only the mode flag changes to live. Delete any remaining demo rows
              manually if needed.
            </>
          )}
        </p>

        <label className="block space-y-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Type DELETE to confirm
          </span>
          <input
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="DELETE"
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono font-bold outline-none focus:border-rose-500"
          />
        </label>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={typed.trim() !== "DELETE"}
            onClick={onConfirm}
            className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white text-xs font-black"
          >
            Switch to live
          </button>
        </div>
      </div>
    </div>
  );
}
