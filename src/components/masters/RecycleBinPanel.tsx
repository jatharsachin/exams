// src/components/masters/RecycleBinPanel.tsx
"use client";

/**
 * Recycle Bin (D9).
 *
 * Soft-deleted rows only. Restore is one click; nothing is ever purged
 * automatically and there is no "delete forever" button here.
 */

import { useMemo, useState } from "react";
import { ArchiveRestore, Recycle, Search } from "lucide-react";
import { useRepositoryQuery } from "@/data/hooks";
import { getRepository } from "@/data";
import { REGISTRY } from "@/data/registry";
import type { EntityRow } from "@/data/repository";

const ENTITIES = Object.values(REGISTRY)
  .filter((entity) => !entity.legacy && entity.name !== "auditLog")
  .map((entity) => entity.name);

export default function RecycleBinPanel({
  actor = { name: "Exam Clerk", role: "Exam Clerk" },
}: {
  actor?: { name: string; role?: string };
}) {
  const [entity, setEntity] = useState("student");
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const meta = REGISTRY[entity];
  const page = useRepositoryQuery(entity, {
    filters: [{ field: "deletedAt", op: "exists", value: true }],
    sort: { field: "deletedAt", direction: "desc" },
    limit: 200,
  });
  const rows = page?.rows ?? [];
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter((row) =>
      JSON.stringify(row).toLowerCase().includes(term)
    );
  }, [rows, search]);

  const restore = async (row: EntityRow) => {
    setBusy(row.id);
    setMessage(null);
    try {
      await getRepository().restore(entity, row.id, {
        actor,
        expectedRev: row.rev,
      });
      setMessage(`Restored ${entity} ${row.id}.`);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-black text-navy-900 flex items-center gap-1.5">
          <Recycle size={15} className="text-brand-700" /> Recycle Bin
          <span className="text-[10px] font-normal text-slate-400">
            soft-deleted records · nothing is purged automatically
          </span>
        </h3>
        <div className="flex items-center gap-2">
          <select
            value={entity}
            onChange={(e) => setEntity(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
          >
            {ENTITIES.map((name) => (
              <option key={name} value={name}>
                {REGISTRY[name].label.en}
              </option>
            ))}
          </select>
          <div className="relative">
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter deleted…"
              className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs w-44"
            />
          </div>
        </div>
      </div>

      {message && (
        <div className="rounded-lg border border-brand-200 bg-brand-50 px-3 py-2 text-[11px] text-brand-800">
          {message}
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-xs">
        <table className="w-full text-left">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="px-3 py-2 text-[10px] font-black uppercase tracking-wide text-slate-500">
                Record
              </th>
              <th className="px-3 py-2 text-[10px] font-black uppercase tracking-wide text-slate-500">
                Deleted at
              </th>
              <th className="px-3 py-2 text-[10px] font-black uppercase tracking-wide text-slate-500">
                Rev
              </th>
              <th className="px-3 py-2 text-[10px] font-black uppercase tracking-wide text-slate-500 text-right">
                Action
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {filtered.length === 0 && (
              <tr>
                <td colSpan={4} className="px-3 py-8 text-center text-xs text-slate-400">
                  {page === undefined ? "Loading…" : "The recycle bin is empty."}
                </td>
              </tr>
            )}
            {filtered.map((row) => (
              <tr key={row.id} className="hover:bg-slate-50/60">
                <td className="px-3 py-1.5 text-[11px] text-slate-700">
                  {String(row[meta.labelField ?? "id"] ?? row.id)}
                  <span className="block text-[9px] text-slate-400 font-mono">{row.id}</span>
                </td>
                <td className="px-3 py-1.5 text-[11px] text-slate-500">
                  {row.deletedAt
                    ? new Date(String(row.deletedAt)).toLocaleString("en-IN", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })
                    : "—"}
                </td>
                <td className="px-3 py-1.5 text-[11px] font-mono text-slate-500">{row.rev}</td>
                <td className="px-3 py-1.5 text-right">
                  <button
                    type="button"
                    disabled={busy === row.id}
                    onClick={() => void restore(row)}
                    className="px-2 py-1 rounded border border-brand-200 text-[10px] font-bold text-brand-700 hover:bg-brand-50 disabled:opacity-50 inline-flex items-center gap-1"
                  >
                    <ArchiveRestore size={11} /> Restore
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
