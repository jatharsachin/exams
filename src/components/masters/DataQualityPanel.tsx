// src/components/masters/DataQualityPanel.tsx
"use client";

/**
 * Data quality dashboard (X3) — read-only checks with a copyable report.
 */

import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Gauge,
  Info,
  Loader2,
  XCircle,
} from "lucide-react";
import { getRepository } from "@/data";
import {
  dataQualityText,
  runDataQuality,
  type DataQualityReport,
} from "@/data/data-quality";

export default function DataQualityPanel() {
  const [report, setReport] = useState<DataQualityReport | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      setReport(await runDataQuality(getRepository()));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-black text-navy-900 flex items-center gap-1.5">
            <Gauge size={15} className="text-brand-700" /> Data quality
          </h3>
          <p className="text-[10px] text-slate-500">
            Missing mobile, duplicate names, invalid PRN, students without
            subject mapping, staff without bank details. Read-only.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void run()}
            className="px-3 py-1.5 rounded-lg bg-brand-700 hover:bg-brand-800 text-white text-xs font-bold disabled:opacity-50 flex items-center gap-1.5"
          >
            {busy ? <Loader2 size={13} className="animate-spin" /> : <Gauge size={13} />}
            Run checks
          </button>
          {report && (
            <button
              type="button"
              onClick={() => void navigator.clipboard.writeText(dataQualityText(report))}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-[10px] font-bold text-slate-600 flex items-center gap-1"
            >
              <Copy size={11} /> Copy report
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[11px] text-red-800 flex items-center gap-1.5">
          <AlertTriangle size={13} /> {error}
        </div>
      )}

      {report && (
        <>
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span
              className={`px-2 py-1 rounded-lg border font-bold ${
                report.ok
                  ? "bg-green-50 text-green-700 border-green-200"
                  : "bg-red-50 text-red-700 border-red-200"
              }`}
            >
              {report.ok ? "No blocking issues" : "Blocking issues found"}
            </span>
            <span className="text-slate-500">
              {report.totalIssues.toLocaleString("en-IN")} finding(s) ·{" "}
              {new Date(report.generatedAt).toLocaleString("en-IN")}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
            {report.checks.map((check) => {
              const Icon =
                check.count === 0
                  ? CheckCircle2
                  : check.severity === "error"
                    ? XCircle
                    : check.severity === "warning"
                      ? AlertTriangle
                      : Info;
              const color =
                check.count === 0
                  ? "text-green-600 border-green-200 bg-green-50/50"
                  : check.severity === "error"
                    ? "text-red-600 border-red-200 bg-red-50/50"
                    : check.severity === "warning"
                      ? "text-amber-600 border-amber-200 bg-amber-50/50"
                      : "text-slate-500 border-slate-200 bg-slate-50";
              return (
                <div key={check.key} className={`rounded-xl border p-3 ${color}`}>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-black text-navy-900">{check.labelEn}</p>
                    <Icon size={14} />
                  </div>
                  <p className="text-[10px] text-slate-500">{check.labelMr}</p>
                  <p className="text-lg font-black text-navy-900 mt-1">
                    {check.count.toLocaleString("en-IN")}
                    <span className="text-[10px] font-normal text-slate-400">
                      {" "}
                      / {check.total.toLocaleString("en-IN")}
                    </span>
                  </p>
                  {check.examples.length > 0 && (
                    <p className="text-[9px] text-slate-500 mt-0.5 truncate" title={check.examples.join(", ")}>
                      {check.examples.join(", ")}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
