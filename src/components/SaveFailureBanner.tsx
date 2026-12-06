// src/components/SaveFailureBanner.tsx
"use client";

/**
 * Persistent red banner shown after three failed save attempts. It stays
 * until a save succeeds; the in-memory data is never dropped.
 */

import React from "react";
import { AlertTriangle, RefreshCw, Download } from "lucide-react";

interface Props {
  message?: string | null;
  onRetry: () => void;
  onBackup: () => void;
}

export default function SaveFailureBanner({ message, onRetry, onBackup }: Props) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-5 py-2 bg-rose-600 text-white print:hidden">
      <div className="flex items-center gap-2 text-[11px] sm:text-xs font-black uppercase tracking-wide">
        <AlertTriangle size={14} />
        SAVE FAILED — data is still in memory
        {message && (
          <span className="normal-case font-semibold text-rose-100">({message})</span>
        )}
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onRetry}
          className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 border border-white/30 text-[10px] font-black uppercase tracking-wide"
        >
          <RefreshCw size={11} />
          Retry
        </button>
        <button
          type="button"
          onClick={onBackup}
          className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white text-rose-700 hover:bg-rose-50 text-[10px] font-black uppercase tracking-wide"
        >
          <Download size={11} />
          Backup
        </button>
      </div>
    </div>
  );
}
