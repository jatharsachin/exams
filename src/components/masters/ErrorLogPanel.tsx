// src/components/masters/ErrorLogPanel.tsx
"use client";

/**
 * Error log screen (X6) — copyable diagnostics for support.
 */

import { useEffect, useState } from "react";
import { AlertTriangle, Copy, Download, RefreshCw, Trash2 } from "lucide-react";
import {
  clearErrorLog,
  errorDiagnostics,
  readErrorLog,
  type ErrorLogEntry,
} from "@/data/error-log";
import { activeDatabaseName } from "@/data";
import { BUILD_ID } from "@/lib/build-info";

export default function ErrorLogPanel() {
  const [entries, setEntries] = useState<ErrorLogEntry[]>([]);
  const [confirmClear, setConfirmClear] = useState(false);
  const [copied, setCopied] = useState(false);

  const refresh = () => setEntries(readErrorLog());
  useEffect(refresh, []);

  const diagnostics = () =>
    errorDiagnostics(entries, {
      appVersion: BUILD_ID,
      activeDatabase: activeDatabaseName(),
    });

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-black text-navy-900 flex items-center gap-1.5">
            <AlertTriangle size={15} className="text-amber-600" /> Error log
          </h3>
          <p className="text-[10px] text-slate-500">
            The last {entries.length} captured error(s). Nothing leaves this computer
            unless you copy it.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={refresh}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-[10px] font-bold text-slate-600 flex items-center gap-1"
          >
            <RefreshCw size={11} /> Refresh
          </button>
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard.writeText(diagnostics());
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            }}
            className="px-2.5 py-1.5 rounded-lg bg-brand-700 text-white text-[10px] font-bold flex items-center gap-1"
          >
            <Copy size={11} /> {copied ? "Copied" : "Copy diagnostics"}
          </button>
          <button
            type="button"
            onClick={() => {
              const blob = new Blob([JSON.stringify(entries, null, 2)], {
                type: "application/json",
              });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = `sppu-error-log-${new Date().toISOString().slice(0, 10)}.json`;
              a.click();
              URL.revokeObjectURL(url);
            }}
            disabled={entries.length === 0}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-[10px] font-bold text-slate-600 flex items-center gap-1 disabled:opacity-40"
          >
            <Download size={11} /> JSON
          </button>
          {confirmClear ? (
            <span className="flex items-center gap-1.5 text-[10px]">
              <button
                type="button"
                onClick={() => {
                  clearErrorLog();
                  setConfirmClear(false);
                  refresh();
                }}
                className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white font-bold"
              >
                Confirm clear
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="px-2 py-1.5 rounded-lg border border-slate-200 font-bold text-slate-500"
              >
                Cancel
              </button>
            </span>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              disabled={entries.length === 0}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-[10px] font-bold text-slate-600 flex items-center gap-1 disabled:opacity-40"
            >
              <Trash2 size={11} /> Clear
            </button>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        {entries.length === 0 ? (
          <p className="p-8 text-center text-xs text-slate-400">
            No errors captured. The log fills automatically when something throws.
          </p>
        ) : (
          <div className="divide-y divide-slate-50 max-h-[55vh] overflow-y-auto">
            {entries.map((entry, index) => (
              <div key={entry.id} className="px-4 py-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase ${
                      entry.kind === "unhandledrejection"
                        ? "bg-amber-100 text-amber-700"
                        : "bg-red-100 text-red-700"
                    }`}
                  >
                    {entry.kind}
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">
                    {new Date(entry.at).toLocaleString("en-IN")}
                  </span>
                  <span className="text-[9px] text-slate-300 font-mono">#{entries.length - index}</span>
                </div>
                <p className="text-[11px] font-bold text-navy-900 mt-0.5 break-words">
                  {entry.message}
                </p>
                {entry.source && (
                  <p className="text-[9px] text-slate-400 font-mono break-all">{entry.source}</p>
                )}
                {entry.stack && (
                  <details className="mt-1">
                    <summary className="text-[9px] text-slate-400 cursor-pointer">
                      Stack trace
                    </summary>
                    <pre className="mt-1 text-[9px] text-slate-500 bg-slate-50 rounded p-2 overflow-x-auto whitespace-pre-wrap">
                      {entry.stack}
                    </pre>
                  </details>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
