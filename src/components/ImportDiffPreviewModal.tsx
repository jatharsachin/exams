// src/components/ImportDiffPreviewModal.tsx
"use client";

import React, { useMemo, useState } from "react";
import {
  X,
  GitMerge,
  RefreshCcw,
  Plus,
  Pencil,
  Equal,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import { ImportDiff } from "@/lib/sppu-file-utils";

interface ImportDiffPreviewModalProps {
  isOpen: boolean;
  diff: ImportDiff;
  fileName: string;
  onApply: (mode: "MERGE" | "REPLACE") => void;
  onCancel: () => void;
}

type FilterKey = "ALL" | "NEW" | "UPDATED" | "UNCHANGED" | "ORPHANED";

const STATUS_META: Record<
  string,
  { label: string; cls: string; Icon: typeof Plus }
> = {
  NEW: {
    label: "New",
    cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
    Icon: Plus,
  },
  UPDATED: {
    label: "Updated",
    cls: "bg-amber-50 text-amber-600 border-amber-200",
    Icon: Pencil,
  },
  UNCHANGED: {
    label: "Unchanged",
    cls: "bg-slate-500/10 text-slate-400 border-slate-500/30",
    Icon: Equal,
  },
  ORPHANED: {
    label: "Missing in file",
    cls: "bg-rose-50 text-rose-700 border-rose-200",
    Icon: Trash2,
  },
};

export default function ImportDiffPreviewModal({
  isOpen,
  diff,
  fileName,
  onApply,
  onCancel,
}: ImportDiffPreviewModalProps) {
  const [filter, setFilter] = useState<FilterKey>("ALL");

  const visibleRows = useMemo(() => {
    if (filter === "ALL") return diff.rows;
    if (filter === "ORPHANED") {
      return diff.orphaned.map((c) => ({
        status: "ORPHANED" as const,
        seatNumber: c.seatNumber,
        subjectCode: c.subjectCode,
        studentName: c.studentName,
        existing: c,
      }));
    }
    return diff.rows.filter((r) => r.status === filter);
  }, [diff, filter]);

  if (!isOpen) return null;

  const counts: { key: FilterKey; label: string; value: number }[] = [
    { key: "ALL", label: "All file rows", value: diff.rows.length },
    { key: "NEW", label: "New", value: diff.newCount },
    { key: "UPDATED", label: "Updated", value: diff.updatedCount },
    { key: "UNCHANGED", label: "Unchanged", value: diff.unchangedCount },
    { key: "ORPHANED", label: "Missing in file", value: diff.orphanedCount },
  ];

  return (
    <div className="fixed inset-0 z-[60] bg-black/85 backdrop-blur-sm flex items-start justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-4xl bg-white border border-slate-200 rounded-xl shadow-sm my-8 space-y-4">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 p-5 border-b border-slate-200">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-brand-50 text-brand-700">
              <GitMerge size={22} />
            </div>
            <div>
              <h2 className="text-base font-black text-navy-900">
                Review Import — {fileName}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Nothing is saved yet. Check what this Savitribai Phule Pune University file will change.
              </p>
            </div>
          </div>
          <button
            onClick={onCancel}
            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-navy-900 transition"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        {/* Summary tiles */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-2 px-5">
          {counts.map((c) => {
            const active = filter === c.key;
            return (
              <button
                key={c.key}
                onClick={() => setFilter(c.key)}
                className={`p-3 rounded-xl border text-left transition ${
                  active
                    ? "border-brand-300 bg-brand-50"
                    : "border-slate-200 bg-slate-50 hover:border-slate-300"
                }`}
              >
                <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">
                  {c.label}
                </span>
                <span className="text-lg font-black text-navy-900 font-mono">
                  {c.value.toLocaleString()}
                </span>
              </button>
            );
          })}
        </div>

        {/* Rows */}
        <div className="px-5">
          <div className="rounded-xl border border-slate-200 overflow-hidden">
            <div className="max-h-[42vh] overflow-y-auto">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-slate-50 z-10">
                  <tr className="border-b border-slate-200">
                    <th className="px-3 py-2.5 text-left text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      Status
                    </th>
                    <th className="px-3 py-2.5 text-left text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      PRN
                    </th>
                    <th className="px-3 py-2.5 text-left text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      Paper
                    </th>
                    <th className="px-3 py-2.5 text-left text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      Candidate
                    </th>
                    <th className="px-3 py-2.5 text-left text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      Changes
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {visibleRows.map((r, idx) => {
                    const meta = STATUS_META[r.status];
                    const Icon = meta.Icon;
                    return (
                      <tr
                        key={`${r.status}-${r.seatNumber}-${r.subjectCode}-${idx}`}
                        className="border-b border-slate-200 hover:bg-slate-100/30"
                      >
                        <td className="px-3 py-2">
                          <span
                            className={`px-1.5 py-0.5 rounded border text-[10px] font-bold inline-flex items-center gap-1 ${meta.cls}`}
                          >
                            <Icon size={10} /> {meta.label}
                          </span>
                        </td>
                        <td className="px-3 py-2 font-mono font-bold text-navy-900">
                          {r.seatNumber}
                        </td>
                        <td className="px-3 py-2 font-mono text-brand-700">
                          {r.subjectCode}
                        </td>
                        <td className="px-3 py-2 text-slate-700">
                          {r.studentName}
                        </td>
                        <td className="px-3 py-2 text-[11px] text-slate-400">
                          {r.status === "ORPHANED"
                            ? "Present in database, absent from uploaded file"
                            : r.changes && r.changes.length > 0
                            ? r.changes.join(" · ")
                            : "—"}
                        </td>
                      </tr>
                    );
                  })}
                  {visibleRows.length === 0 && (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-3 py-8 text-center text-slate-500 text-xs"
                      >
                        No rows for this filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="p-5 border-t border-slate-200 space-y-3">
          <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-50 border border-amber-200">
            <TriangleAlert size={16} className="text-amber-600 mt-0.5 shrink-0" />
            <p className="text-[11px] text-amber-200">
              <strong>Merge (recommended)</strong> adds/updates the rows in this
              file and keeps everything else — attendance, answer-book barcodes,
              hall-ticket distribution and concessions stay intact.{""}
              <strong>Replace</strong> makes this file the entire candidate list
              and discards{""}
              <strong>
                {diff.newCount + diff.updatedCount > 0 ? "all existing" : "any existing"}
              </strong>{""}
              operational data for{""}
              {diff.orphanedCount} record(s) missing from this file.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              onClick={onCancel}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-navy-900 text-xs font-bold transition border border-slate-200"
            >
              Cancel
            </button>
            <button
              onClick={() => onApply("REPLACE")}
              className="px-4 py-2 rounded-xl bg-rose-600/80 hover:bg-rose-600 text-navy-900 text-xs font-bold transition inline-flex items-center gap-1.5"
            >
              <RefreshCcw size={14} /> Replace Everything
            </button>
            <button
              onClick={() => onApply("MERGE")}
              className="px-4 py-2 rounded-xl bg-brand-700 hover:bg-brand-800 text-navy-900 text-xs font-bold transition inline-flex items-center gap-1.5"
            >
              <GitMerge size={14} /> Merge (
              {diff.newCount + diff.updatedCount} change
              {diff.newCount + diff.updatedCount === 1 ? "" : "s"})
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}