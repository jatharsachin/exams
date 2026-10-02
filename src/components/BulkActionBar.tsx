// src/components/BulkActionBar.tsx
"use client";

import React from "react";
import {
  Trash2,
  X,
  Check,
  TriangleAlert,
  ListChecks,
} from "lucide-react";

export interface BulkAction {
  key: string;
  label: string;
  icon?: React.ElementType;
  onClick: () => void;
  variant?: "brand" | "neutral" | "danger";
}

/**
 * Common (non per-row) action bar for data tables.
 *
 * Rows expose a selection checkbox only; every action — including destructive
 * ones — lives here so the table stays clean and a single confirmation covers
 * the whole selection.
 */
export default function BulkActionBar({
  selectedCount,
  totalCount,
  noun,
  onSelectAll,
  isAllSelected,
  actions,
  onClearSelection,
  confirmDelete,
  deleteLabel = "Delete Selected",
}: {
  selectedCount: number;
  totalCount: number;
  noun: string;
  onSelectAll?: () => void;
  isAllSelected?: boolean;
  actions?: BulkAction[];
  onClearSelection: () => void;
  /** When provided, a confirmation is demanded before the delete runs */
  confirmDelete?: () => void;
  deleteLabel?: string;
}) {
  // Confirmation is tied to the exact selection it was opened for, so changing
  // the selection silently cancels it (no effect / cascading render needed).
  const [confirmFor, setConfirmFor] = React.useState<number | null>(null);
  const confirming = confirmFor !== null && confirmFor === selectedCount && selectedCount > 0;

  const hasSelection = selectedCount > 0;

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl border transition ${
        hasSelection
          ? "bg-brand-50 border-brand-200"
          : "bg-slate-50 border-slate-200"
      }`}
    >
      <div className="flex items-center gap-3">
        {onSelectAll && (
          <button
            onClick={onSelectAll}
            className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 hover:text-brand-700 transition"
          >
            <span
              className={`h-3.5 w-3.5 rounded border grid place-items-center ${
                isAllSelected
                  ? "bg-brand-700 border-brand-700 text-white"
                  : "bg-white border-slate-300"
              }`}
            >
              {isAllSelected && <Check size={10} />}
            </span>
            Select all {totalCount} {noun}
          </button>
        )}
        <span
          className={`text-xs font-black ${
            hasSelection ? "text-brand-800" : "text-slate-400"
          }`}
        >
          {selectedCount > 0
            ? `${selectedCount} ${noun}${selectedCount === 1 ? "" : "s"} selected`
            : "No selection — tick rows to act on them"}
        </span>
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        {actions?.map((a) => {
          const Icon = a.icon;
          const base =
            a.variant === "danger"
              ? "bg-rose-600 hover:bg-rose-500 text-white"
              : a.variant === "brand"
              ? "bg-brand-700 hover:bg-brand-800 text-white"
              : "bg-white hover:bg-slate-50 text-slate-700 border border-slate-300";
          return (
            <button
              key={a.key}
              onClick={a.onClick}
              disabled={!hasSelection}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed ${base}`}
            >
              {Icon && <Icon size={13} />}
              <span>{a.label}</span>
            </button>
          );
        })}

        {confirmDelete && (
          <>
            {!confirming ? (
              <button
                onClick={() => setConfirmFor(selectedCount)}
                disabled={!hasSelection}
                className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Trash2 size={13} />
                <span>{deleteLabel}</span>
              </button>
            ) : (
              <span className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-rose-50 border border-rose-300">
                <TriangleAlert size={14} className="text-rose-600" />
                <span className="text-[11px] font-bold text-rose-700">
                  Delete {selectedCount} {noun}
                  {selectedCount === 1 ? "" : "s"}?
                </span>
                <button
                  onClick={() => {
                    setConfirmFor(null);
                    confirmDelete();
                  }}
                  className="px-2 py-1 rounded-md bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold"
                >
                  Yes, delete
                </button>
                <button
                  onClick={() => setConfirmFor(null)}
                  className="px-2 py-1 rounded-md bg-white hover:bg-slate-100 text-slate-600 text-[11px] font-bold border border-slate-300"
                >
                  Cancel
                </button>
              </span>
            )}
          </>
        )}

        {hasSelection && (
          <button
            onClick={onClearSelection}
            className="p-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-500 border border-slate-300"
            title="Clear selection"
          >
            <X size={13} />
          </button>
        )}
      </div>
    </div>
  );
}

/** Read-only variant for tables that only need the "select all" affordance. */
export function BulkActionHint({ noun }: { noun: string }) {
  return (
    <span className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
      <ListChecks size={13} />
      Tick rows to use the action bar for {noun}s
    </span>
  );
}