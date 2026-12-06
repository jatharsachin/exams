// src/components/DemoModeBanner.tsx
"use client";

/**
 * Permanent amber bar while the installation runs in DEMO mode. It cannot be
 * dismissed; switching to live mode is the only way out.
 */

import React from "react";
import { FlaskConical } from "lucide-react";

export default function DemoModeBanner({
  onSwitchToLive,
}: {
  onSwitchToLive?: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-5 py-2 bg-amber-400 text-amber-950 border-b border-amber-500 print:hidden">
      <div className="flex items-center gap-2 text-[11px] sm:text-xs font-black uppercase tracking-wide">
        <FlaskConical size={14} />
        DEMO DATA – not for official use
      </div>
      {onSwitchToLive && (
        <button
          type="button"
          onClick={onSwitchToLive}
          className="px-2.5 py-1 rounded-lg bg-amber-950 text-amber-50 text-[10px] font-black uppercase tracking-wide hover:bg-amber-900 transition"
        >
          Switch to live mode
        </button>
      )}
    </div>
  );
}
