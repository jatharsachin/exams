// src/components/masters/MasterCrudTable.tsx
"use client";

/**
 * Generic registry-driven CRUD table (D2/D5/D6).
 *
 * Columns, form fields and the delete-protection graph all come from the
 * registry. Where-used masters cannot be hard deleted: the dialog offers
 * "Deactivate" instead. Every edit carries the row's `rev`, so a stale edit is
 * rejected by the repository with a clear message.
 */

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Clock,
  History,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import { useRepositoryQuery } from "@/data/hooks";
import { getRepository } from "@/data";
import type { EntityRow, QueryFilter } from "@/data/repository";
import type { FieldMeta, RegisteredEntity } from "@/data/registry";
import {
  canDeleteMaster,
  deactivateMaster,
  masterHistory,
  restoreMasterVersion,
  type DeleteCheck,
  type MasterHistoryEntry,
} from "@/data/masters";
import MasterFormModal, { type ActorProp } from "./MasterFormModal";
import type { CustomFieldDef } from "@/data/custom-fields";
import { useVirtualRows } from "@/components/ui/useVirtualRows";
import { canViewFullContact, maskEmail, maskMobile } from "@/lib/privacy";

const PAGE_SIZE = 200;
const ROW_HEIGHT = 34;
const VIEWPORT_HEIGHT = 420;

function formatCell(
  field: FieldMeta | undefined,
  value: unknown,
  maskContact = false
): string {
  if (value === undefined || value === null || value === "") return "—";
  if (maskContact && field?.type === "mobile") return maskMobile(value);
  if (maskContact && field?.type === "email") return maskEmail(value);
  if (field?.display === "date" || field?.type === "date") {
    const text = String(value);
    const [y, m, d] = text.slice(0, 10).split("-");
    return y && m && d ? `${d}/${m}/${y}` : text;
  }
  if (field?.type === "money" || field?.display === "money") {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    }).format(Number(value) || 0);
  }
  if (field?.type === "boolean") return value ? "Yes" : "No";
  if (typeof value === "object") {
    const text = JSON.stringify(value);
    return text.length > 70 ? `${text.slice(0, 70)}…` : text;
  }
  const text = String(value);
  return text.length > 70 ? `${text.slice(0, 70)}…` : text;
}

function customMeta(def: CustomFieldDef): FieldMeta {
  return {
    key: def.key,
    label: { en: def.labelEn, mr: def.labelMr },
    type: def.type === "dropdown" ? "select" : def.type,
    options: def.options,
    custom: true,
  };
}

interface Props {
  entity: RegisteredEntity;
  actor?: ActorProp;
  customFields?: CustomFieldDef[];
  sessionId?: string | null;
  fixedId?: string;
  extraFilters?: QueryFilter[];
  hideAdd?: boolean;
  defaults?: Record<string, unknown>;
  /** Called after a create / update / delete / restore so the hub can refresh. */
  onChanged?: () => void;
}

export default function MasterCrudTable({
  entity,
  actor,
  customFields = [],
  sessionId,
  fixedId,
  extraFilters = [],
  hideAdd,
  defaults,
  onChanged,
}: Props) {
  const [search, setSearch] = useState("");
  const [pageIndex, setPageIndex] = useState(0);
  const [cursors, setCursors] = useState<Array<string | null>>([null]);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<EntityRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<EntityRow | null>(null);
  const [deleteCheck, setDeleteCheck] = useState<DeleteCheck | null>(null);
  const [historyTarget, setHistoryTarget] = useState<EntityRow | null>(null);
  const [history, setHistory] = useState<MasterHistoryEntry[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    setPageIndex(0);
    setCursors([null]);
  }, [entity.name, search, extraFilters.length, fixedId]);

  const filters: QueryFilter[] = [
    ...(fixedId ? [{ field: "id", op: "eq" as const, value: fixedId }] : []),
    ...extraFilters,
  ];

  const queryOptions = useMemo(
    () => ({
      filters,
      search: search
        ? {
            fields: [
              entity.labelField ?? "id",
              ...entity.fields
                .filter((f) => f.type === "text" || f.type === "lookup")
                .slice(0, 4)
                .map((f) => f.key),
            ],
            term: search,
            mode: "prefix" as const,
          }
        : undefined,
      sort: { field: "updatedAt", direction: "desc" as const },
      limit: PAGE_SIZE,
      cursor: cursors[pageIndex],
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [entity.name, search, pageIndex, cursors, fixedId, JSON.stringify(extraFilters)]
  );

  const page = useRepositoryQuery(entity.name, queryOptions);
  const rows = page?.rows ?? [];
  const maskContact = !canViewFullContact(actor?.role);
  const virtual = useVirtualRows({
    count: rows.length,
    rowHeight: ROW_HEIGHT,
    viewportHeight: VIEWPORT_HEIGHT,
  });

  const columns = useMemo(() => {
    const keys = entity.printColumns?.length
      ? entity.printColumns
      : entity.fields
          .filter((f) => f.type !== "json" && f.type !== "textarea" && f.key !== "id")
          .slice(0, 6)
          .map((f) => f.key);
    const cols: FieldMeta[] = keys.map(
      (key) =>
        entity.fields.find((f) => f.key === key) ??
        customFields.filter((c) => c.key === key).map(customMeta)[0] ?? {
          key,
          label: { en: key, mr: key },
          type: "text",
        }
    );
    for (const custom of customFields.filter((c) => c.active).slice(0, 3)) {
      if (!cols.some((c) => c.key === custom.key)) cols.push(customMeta(custom));
    }
    return cols;
  }, [entity, customFields]);

  const openDelete = async (row: EntityRow) => {
    setDeleteTarget(row);
    setDeleteCheck(null);
    setDeleteCheck(await canDeleteMaster(getRepository(), entity.name, row.id));
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await getRepository().softDelete(entity.name, deleteTarget.id, {
        actor,
        expectedRev: deleteTarget.rev,
      });
      setMessage(`${entity.label.en} moved to the recycle bin.`);
      setDeleteTarget(null);
      onChanged?.();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleDeactivate = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await deactivateMaster(getRepository(), entity.name, deleteTarget.id, actor);
      setMessage(
        `${entity.label.en} deactivated (kept for old records, hidden from new entries).`
      );
      setDeleteTarget(null);
      onChanged?.();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const openHistory = async (row: EntityRow) => {
    setHistoryTarget(row);
    setHistory([]);
    setHistory(await masterHistory(getRepository(), entity.name, row.id));
  };

  const handleRestore = async (entry: MasterHistoryEntry) => {
    setBusy(true);
    try {
      await restoreMasterVersion(getRepository(), entry.auditId, actor);
      setMessage("Previous version restored as a new revision.");
      setHistoryTarget(null);
      onChanged?.();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-black text-navy-900">{entity.label.en}</h3>
          <span className="text-[10px] text-slate-400">{entity.label.mr}</span>
          <span className="px-1.5 py-0.5 rounded bg-slate-100 text-[10px] font-bold text-slate-500">
            {(page?.total ?? 0).toLocaleString("en-IN")}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search…"
              className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs w-48 outline-none focus:ring-2 focus:ring-brand-100"
            />
          </div>
          {!hideAdd && (!fixedId || rows.length === 0) && (
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
              className="px-3 py-1.5 rounded-lg bg-brand-700 hover:bg-brand-800 text-white text-xs font-bold flex items-center gap-1.5"
            >
              <Plus size={13} /> New
            </button>
          )}
        </div>
      </div>

      {message && (
        <div className="rounded-lg border border-brand-200 bg-brand-50 px-3 py-2 text-[11px] text-brand-800 flex items-center justify-between">
          <span>{message}</span>
          <button type="button" onClick={() => setMessage(null)} className="font-bold">
            ×
          </button>
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-xs">
        <div
          className="overflow-x-auto overflow-y-auto"
          style={{ maxHeight: VIEWPORT_HEIGHT + 42 }}
          onScroll={virtual.onScroll}
        >
          <table className="w-full text-left">
            <thead className="bg-slate-50 border-b border-slate-200 sticky top-0 z-10">
              <tr>
                {columns.map((col) => (
                  <th key={col.key} className="px-3 py-2 text-[10px] font-black uppercase tracking-wide text-slate-500">
                    {col.label.en}
                    {col.custom && <span className="ml-1 text-brand-600">*</span>}
                    <span className="block normal-case font-medium text-slate-400">
                      {col.label.mr}
                    </span>
                  </th>
                ))}
                <th className="px-3 py-2 text-[10px] font-black uppercase tracking-wide text-slate-500 text-right">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {rows.length === 0 && (
                <tr>
                  <td colSpan={columns.length + 1} className="px-3 py-10 text-center text-xs text-slate-400">
                    {page === undefined ? "Loading…" : "No records yet."}
                  </td>
                </tr>
              )}
              {virtual.topPad > 0 && (
                <tr style={{ height: virtual.topPad }} aria-hidden>
                  <td colSpan={columns.length + 1} />
                </tr>
              )}
              {rows.slice(virtual.start, virtual.end).map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/60" style={{ height: ROW_HEIGHT }}>
                  {columns.map((col) => (
                    <td key={col.key} className="px-3 py-1.5 text-[11px] text-slate-700 whitespace-nowrap overflow-hidden max-w-[260px] text-ellipsis">
                      {formatCell(col, row[col.key], maskContact)}
                    </td>
                  ))}
                  <td className="px-3 py-1.5 text-right whitespace-nowrap">
                    <button
                      type="button"
                      title="Edit"
                      onClick={() => {
                        setEditing(row);
                        setFormOpen(true);
                      }}
                      className="p-1 rounded text-slate-400 hover:text-brand-700 hover:bg-brand-50"
                    >
                      <Pencil size={13} />
                    </button>
                    <button
                      type="button"
                      title="History"
                      onClick={() => void openHistory(row)}
                      className="p-1 rounded text-slate-400 hover:text-brand-700 hover:bg-brand-50"
                    >
                      <History size={13} />
                    </button>
                    <button
                      type="button"
                      title="Delete / deactivate"
                      onClick={() => void openDelete(row)}
                      className="p-1 rounded text-slate-400 hover:text-red-600 hover:bg-red-50"
                    >
                      <Trash2 size={13} />
                    </button>
                  </td>
                </tr>
              ))}
              {virtual.bottomPad > 0 && (
                <tr style={{ height: virtual.bottomPad }} aria-hidden>
                  <td colSpan={columns.length + 1} />
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="px-3 py-2 border-t border-slate-100 bg-slate-50 flex items-center justify-between text-[10px] text-slate-500">
          <span>
            Page {pageIndex + 1} · {PAGE_SIZE} rows per page · newest first
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={pageIndex === 0}
              onClick={() => setPageIndex((i) => Math.max(0, i - 1))}
              className="px-2 py-1 rounded border border-slate-200 bg-white disabled:opacity-40 flex items-center gap-0.5"
            >
              <ChevronLeft size={11} /> Prev
            </button>
            <button
              type="button"
              disabled={!page?.nextCursor}
              onClick={() => {
                if (!page?.nextCursor) return;
                setCursors((prev) => [...prev.slice(0, pageIndex + 1), page.nextCursor]);
                setPageIndex((i) => i + 1);
              }}
              className="px-2 py-1 rounded border border-slate-200 bg-white disabled:opacity-40 flex items-center gap-0.5"
            >
              Next <ChevronRight size={11} />
            </button>
            <button
              type="button"
              onClick={() => setPageIndex((i) => i)}
              className="p-1 rounded border border-slate-200 bg-white"
              title="Refresh"
            >
              <RefreshCw size={11} />
            </button>
          </div>
        </div>
      </div>

      {formOpen && (
        <MasterFormModal
          entity={entity}
          initial={editing}
          customFields={customFields}
          actor={actor}
          sessionId={sessionId}
          defaults={editing ? undefined : defaults}
          onClose={() => setFormOpen(false)}
          onSaved={onChanged}
        />
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl p-5 space-y-3">
            <div className="flex items-start gap-2">
              <AlertTriangle size={18} className="text-amber-600 mt-0.5" />
              <div>
                <h3 className="text-sm font-black text-navy-900">
                  Delete {entity.label.en}?
                </h3>
                <p className="text-[11px] text-slate-500">
                  {String(deleteTarget[entity.labelField ?? "id"] ?? deleteTarget.id)}
                </p>
              </div>
            </div>

            {deleteCheck === null ? (
              <p className="text-[11px] text-slate-500">Checking where this master is used…</p>
            ) : deleteCheck.used.length > 0 ? (
              <div className="space-y-2">
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-900">
                  <p className="font-bold">This master is in use — delete is blocked.</p>
                  <ul className="mt-1 space-y-1">
                    {deleteCheck.used.map((used) => (
                      <li key={`${used.entity}:${used.field}`}>
                        <strong>{used.entityLabel}</strong> · {used.field} ·{" "}
                        {used.count.toLocaleString("en-IN")} record(s)
                        {used.examples.length > 0 && (
                          <span className="text-amber-700"> e.g. {used.examples.join(", ")}</span>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
                <p className="text-[11px] text-slate-500">
                  Deactivate it instead: old records keep it, new entries stop
                  offering it.
                </p>
              </div>
            ) : (
              <p className="text-[11px] text-slate-600">
                Nothing references this record. It will be soft-deleted and can
                be restored from the Recycle Bin.
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-600"
              >
                Cancel
              </button>
              {deleteCheck && deleteCheck.used.length > 0 ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleDeactivate()}
                  className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold disabled:opacity-50"
                >
                  Deactivate
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busy || !deleteCheck?.ok}
                  onClick={() => void confirmDelete()}
                  className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold disabled:opacity-50"
                >
                  Move to recycle bin
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {historyTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="w-full max-w-2xl max-h-[80vh] flex flex-col rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-black text-navy-900 flex items-center gap-1.5">
                  <Clock size={14} /> Change history
                </h3>
                <p className="text-[10px] text-slate-500 font-mono">
                  {entity.name} · {historyTarget.id}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryTarget(null)}
                className="text-slate-400 font-bold"
              >
                ×
              </button>
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-slate-50">
              {history.length === 0 && (
                <p className="p-6 text-center text-xs text-slate-400">No history yet.</p>
              )}
              {history.map((entry) => (
                <div key={entry.auditId} className="px-4 py-2.5 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold text-navy-900">
                      {entry.action} · rev {entry.rev ?? "—"} · {entry.user}
                    </p>
                    <p className="text-[10px] text-slate-500">{entry.summary}</p>
                    <p className="text-[9px] text-slate-400 font-mono">
                      {entry.timestamp}
                    </p>
                  </div>
                  {entry.rev !== null && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleRestore(entry)}
                      className="px-2 py-1 rounded border border-brand-200 text-[10px] font-bold text-brand-700 hover:bg-brand-50 disabled:opacity-50"
                    >
                      Restore
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
