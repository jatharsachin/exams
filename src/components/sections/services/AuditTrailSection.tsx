// src/components/sections/services/AuditTrailSection.tsx
"use client";

import { todayIST } from "@/lib/date-utils";

/**
 * Audit trail — who changed what, when.
 *
 * The app appends an entry on every important mutation (candidate add/edit/
 * delete, marks, register updates, imports, backup, restores). This screen
 * is the read-only trail with filters and a CSV export for the Principal.
 */

import React, { useMemo, useState } from "react";
import { History, Download, Search, Trash2 } from "lucide-react";
import { AuditRecord } from "@/lib/sample-data";
import { recordsToCsv, downloadCsv } from "@/lib/csv-export";
import {
  AUDIT_ACTION_LABELS,
  entityLabel,
  formatAuditTime,
} from "@/lib/audit-utils";
import {
  ScreenHeader,
  Toolbar,
  Field,
  KpiStrip,
  btn,
} from "@/components/ui/ScreenKit";

interface Props {
  logs: AuditRecord[];
  onUpdateLogs: (logs: AuditRecord[]) => void;
  /** Only administrators may clear the trail. */
  canClear?: boolean;
}

const ACTION_STYLES: Record<AuditRecord["action"], string> = {
  CREATE: "bg-emerald-50 text-emerald-700 border-emerald-200",
  UPDATE: "bg-brand-50 text-brand-700 border-brand-200",
  DELETE: "bg-rose-50 text-rose-700 border-rose-200",
  IMPORT: "bg-amber-50 text-amber-700 border-amber-200",
  EXPORT: "bg-slate-100 text-slate-600 border-slate-300",
  RESTORE: "bg-purple-50 text-purple-700 border-purple-200",
};

export default function AuditTrailSection({ logs, onUpdateLogs, canClear = false }: Props) {
  const [search, setSearch] = useState("");
  const [actionFilter, setActionFilter] = useState<"ALL" | AuditRecord["action"]>("ALL");
  const [entityFilter, setEntityFilter] = useState<string>("ALL");
  const [confirmClear, setConfirmClear] = useState(false);

  const entities = useMemo(
    () => Array.from(new Set(logs.map((l) => l.entity))).sort(),
    [logs]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs
      .filter((l) => (actionFilter === "ALL" ? true : l.action === actionFilter))
      .filter((l) => (entityFilter === "ALL" ? true : l.entity === entityFilter))
      .filter((l) =>
        !q
          ? true
          : [l.summary, l.user, l.entity, l.entityId]
              .filter(Boolean)
              .some((v) => String(v).toLowerCase().includes(q))
      )
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  }, [logs, search, actionFilter, entityFilter]);

  const todayCount = logs.filter(
    (l) => todayIST(new Date(l.timestamp)) === todayIST()
  ).length;

  const exportCsv = () => {
    downloadCsv(
      "Audit_Trail.csv",
      recordsToCsv(filtered, [
        { header: "Timestamp", get: (l) => l.timestamp },
        { header: "User", get: (l) => l.user },
        { header: "Role", get: (l) => l.role },
        { header: "Action", get: (l) => l.action },
        { header: "Entity", get: (l) => entityLabel(l.entity) },
        { header: "Record ID", get: (l) => l.entityId ?? "" },
        { header: "Summary", get: (l) => l.summary },
      ])
    );
  };

  const [rowLimit, setRowLimit] = useState(200);
  const visible = filtered.slice(0, rowLimit);

  return (
    <div className="space-y-2.5 animate-fadeIn">
      <ScreenHeader
        icon={<History className="h-5 w-5" />}
        title="Audit Trail"
        subtitle="Every important change is recorded automatically — who did it, which register, and when. Entries are newest first and kept even across backup restores."
      />

      <Toolbar
        className="print:hidden"
        filters={
          <>
            <Field label="Action">
              <select
                value={actionFilter}
                onChange={(e) => setActionFilter(e.target.value as "ALL" | AuditRecord["action"])}
                className="bg-transparent outline-none text-xs font-bold text-navy-900 cursor-pointer"
              >
                <option value="ALL">All actions</option>
                {Object.entries(AUDIT_ACTION_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Register">
              <select
                value={entityFilter}
                onChange={(e) => setEntityFilter(e.target.value)}
                className="bg-transparent outline-none text-xs font-bold text-navy-900 cursor-pointer"
              >
                <option value="ALL">All registers</option>
                {entities.map((e) => (
                  <option key={e} value={e}>
                    {entityLabel(e)}
                  </option>
                ))}
              </select>
            </Field>
            <Field icon={<Search size={13} />}>
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search who / what..."
                className="w-44 bg-transparent outline-none text-xs text-navy-900 placeholder-slate-400"
              />
            </Field>
          </>
        }
        actions={
          <>
            <button
              type="button"
              onClick={exportCsv}
              disabled={filtered.length === 0}
              className={btn.secondary}
            >
              <Download size={14} />
              <span>Export CSV</span>
            </button>
            {canClear && (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                disabled={logs.length === 0}
                className={btn.danger}
              >
                <Trash2 size={14} />
                <span>Clear Trail</span>
              </button>
            )}
          </>
        }
      />

      <KpiStrip
        className="print:hidden"
        items={[
          { label: "Total Entries", value: logs.length.toLocaleString("en-IN"), tone: "slate" },
          { label: "Today", value: todayCount, tone: "brand" },
          {
            label: "Creates",
            value: logs.filter((l) => l.action === "CREATE").length,
            tone: "emerald",
          },
          {
            label: "Deletes",
            value: logs.filter((l) => l.action === "DELETE").length,
            tone: "rose",
          },
        ]}
      />

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="p-3 border-b border-slate-200">
          <h3 className="text-[11px] font-black uppercase tracking-wider text-navy-900">
            Change Log ({filtered.length})
          </h3>
        </div>

        {filtered.length === 0 ? (
          <div className="p-10 text-center text-slate-400 text-xs">
            {logs.length === 0
              ? "No changes recorded yet. Edit any register and the trail starts automatically."
              : "No entries match the current filters."}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50">
                <tr className="border-b border-slate-200">
                  {["When", "Who", "Action", "Register", "What changed"].map((h) => (
                    <th key={h} className="px-3 py-2.5 text-left text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visible.map((l) => (
                  <tr key={l.id} className="border-b border-slate-100 hover:bg-slate-50/60">
                    <td className="px-3 py-2.5 whitespace-nowrap font-semibold text-slate-600">
                      {formatAuditTime(l.timestamp)}
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="font-bold text-navy-900">{l.user}</span>
                      <span className="block text-[10px] text-slate-400">{l.role}</span>
                    </td>
                    <td className="px-3 py-2.5">
                      <span className={`px-2 py-1 rounded border text-[10px] font-black ${ACTION_STYLES[l.action]}`}>
                        {l.action}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-slate-600 whitespace-nowrap">
                      {entityLabel(l.entity)}
                      {l.entityId && (
                        <span className="block text-[10px] text-slate-400 font-mono">{l.entityId}</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-slate-700 max-w-[420px]">{l.summary}</td>
                  </tr>
                ))}
                {visible.length < filtered.length && (
                  <tr>
                    <td colSpan={5} className="px-4 py-3 text-center">
                      <button
                        type="button"
                        onClick={() => setRowLimit((l) => l + 500)}
                        className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-navy-900 transition"
                      >
                        Showing {visible.length} of {filtered.length} — Load next 500
                      </button>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {confirmClear && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl max-w-md w-full p-5 space-y-3">
            <h3 className="text-sm font-black text-navy-900">Clear the audit trail?</h3>
            <p className="text-xs text-slate-500">
              All {logs.length.toLocaleString("en-IN")} entries will be deleted. This
              cannot be undone — export a CSV copy first if you need the record.
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setConfirmClear(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  onUpdateLogs([]);
                  setConfirmClear(false);
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black"
              >
                Clear Trail
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
