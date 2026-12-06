// src/components/masters/MergeChangesPanel.tsx
"use client";

/**
 * Multi-PC sync review screen (D10).
 *
 * Export the changes since a timestamp on one PC, merge the file on the other.
 * New rows are added, newer revisions applied, and every ambiguous row is
 * shown side-by-side for a decision. Deletions are never merged.
 */

import { useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  GitMerge,
  Loader2,
  Upload,
} from "lucide-react";
import { getRepository } from "@/data";
import type { EntityRow } from "@/data/repository";
import {
  applyMergePlan,
  buildChangePack,
  planMergeFromRepository,
  validateChangePack,
  type ChangePack,
  type MergeApplyResult,
  type MergePlan,
} from "@/data/merge-changes";

function defaultSince(): string {
  const date = new Date(Date.now() - 7 * 86_400_000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function downloadJson(name: string, value: unknown): void {
  const blob = new Blob([JSON.stringify(value, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

function diffFields(local: EntityRow, incoming: EntityRow): Array<[string, unknown, unknown]> {
  const keys = new Set([...Object.keys(local), ...Object.keys(incoming)]);
  const out: Array<[string, unknown, unknown]> = [];
  for (const key of keys) {
    if (["createdAt", "createdBy", "updatedAt", "updatedBy", "rev", "deletedAt", "sessionId"].includes(key)) {
      continue;
    }
    const a = local[key];
    const b = incoming[key];
    if (JSON.stringify(a) !== JSON.stringify(b)) out.push([key, a, b]);
  }
  return out.slice(0, 8);
}

export default function MergeChangesPanel() {
  const [since, setSince] = useState(defaultSince);
  const [exported, setExported] = useState<ChangePack | null>(null);
  const [plan, setPlan] = useState<MergePlan | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [resolutions, setResolutions] = useState<Record<string, "local" | "incoming">>({});
  const [result, setResult] = useState<MergeApplyResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const conflictCount = plan?.conflicts.length ?? 0;
  const resolvedCount = useMemo(
    () => (plan?.conflicts ?? []).filter((row) => resolutions[row.key]).length,
    [plan, resolutions]
  );

  const handleExport = async () => {
    setBusy(true);
    setError(null);
    try {
      const sinceIso = new Date(since).toISOString();
      const changes = await getRepository().exportChangesSince(sinceIso);
      const pack = buildChangePack(changes, { since: sinceIso });
      setExported(pack);
      downloadJson(`sppu-changes-${sinceIso.slice(0, 10)}.json`, pack);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleFile = async (file: File) => {
    setError(null);
    setResult(null);
    setPlan(null);
    setResolutions({});
    setFileName(file.name);
    try {
      const parsed = validateChangePack(JSON.parse(await file.text()));
      if (!parsed.ok) {
        setError(parsed.errors.join("; "));
        return;
      }
      setPlan(await planMergeFromRepository(getRepository(), parsed.pack));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleApply = async () => {
    if (!plan) return;
    setBusy(true);
    setError(null);
    try {
      const applied = await applyMergePlan(getRepository(), plan, {
        actor: { name: "Exam Clerk", role: "Exam Clerk" },
        resolutions,
      });
      setResult(applied);
      setPlan(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-[11px] text-slate-500">
        Two clerks, two PCs, no server. Changes merge by <strong>rev + updatedAt + id</strong>:
        nothing is overwritten silently and deletions are never propagated.
      </p>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs space-y-2">
          <h3 className="text-xs font-black text-navy-900 flex items-center gap-1.5">
            <Download size={14} className="text-brand-700" /> Export changes since
          </h3>
          <input
            type="datetime-local"
            value={since}
            onChange={(e) => setSince(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleExport()}
            className="px-3 py-1.5 rounded-lg bg-brand-700 hover:bg-brand-800 text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
          >
            {busy ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}
            Export change pack
          </button>
          {exported && (
            <p className="text-[10px] text-slate-500">
              {exported.totalRows.toLocaleString("en-IN")} changed row(s) across{" "}
              {Object.keys(exported.tables).length} tables · checksum{" "}
              <span className="font-mono">{exported.checksum.slice(0, 12)}…</span>
            </p>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs space-y-2">
          <h3 className="text-xs font-black text-navy-900 flex items-center gap-1.5">
            <Upload size={14} className="text-brand-700" /> Merge change pack
          </h3>
          <input
            ref={fileInput}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleFile(file);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5"
          >
            <Upload size={13} /> Choose change pack…
          </button>
          <p className="text-[10px] text-slate-400">
            The pack is checksum-validated before anything is compared.
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[11px] text-red-800 flex items-center gap-1.5">
          <AlertTriangle size={13} /> {error}
        </div>
      )}

      {result && (
        <div className="rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-[11px] text-green-800 flex items-center gap-1.5">
          <CheckCircle2 size={13} />
          Merge applied: {result.applied} row(s)
          {result.unresolvedConflicts > 0 && ` · ${result.unresolvedConflicts} conflict(s) left for review`}
          {result.errors.length > 0 && ` · ${result.errors.length} error(s): ${result.errors[0].message}`}
        </div>
      )}

      {plan && (
        <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-black text-navy-900">
                Merge preview · {fileName}
              </h3>
              <p className="text-[10px] text-slate-500">
                add {plan.counts.add} · update {plan.counts.update} · identical{" "}
                {plan.counts.identical} · conflict {plan.counts.conflict} · local newer{" "}
                {plan.counts["local-newer"]} · ignored delete{" "}
                {plan.counts["ignored-delete"]}
              </p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleApply()}
              className="px-3 py-1.5 rounded-lg bg-brand-700 text-white text-xs font-bold disabled:opacity-50 flex items-center gap-1.5"
            >
              {busy ? <Loader2 size={13} className="animate-spin" /> : <GitMerge size={13} />}
              Apply merge
            </button>
          </div>

          {conflictCount === 0 ? (
            <p className="px-4 py-5 text-[11px] text-slate-500">
              No conflicts. New rows and newer revisions will be applied; nothing is deleted.
            </p>
          ) : (
            <div className="divide-y divide-slate-50 max-h-[50vh] overflow-y-auto">
              <p className="px-4 py-2 text-[10px] font-bold text-amber-700 bg-amber-50">
                {conflictCount} conflict(s) · {resolvedCount} decided · unresolved conflicts are skipped
              </p>
              {plan.conflicts.map((row) => {
                const local = row.local!;
                const fields = diffFields(local, row.incoming);
                return (
                  <div key={row.key} className="px-4 py-3 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[11px] font-black text-navy-900">
                        {row.entity} · <span className="font-mono">{row.id}</span>
                      </p>
                      <div className="flex items-center gap-2 text-[10px]">
                        <label className="flex items-center gap-1">
                          <input
                            type="radio"
                            name={row.key}
                            checked={resolutions[row.key] === "local"}
                            onChange={() =>
                              setResolutions((prev) => ({ ...prev, [row.key]: "local" }))
                            }
                          />
                          Keep local
                        </label>
                        <label className="flex items-center gap-1">
                          <input
                            type="radio"
                            name={row.key}
                            checked={resolutions[row.key] === "incoming"}
                            onChange={() =>
                              setResolutions((prev) => ({ ...prev, [row.key]: "incoming" }))
                            }
                          />
                          Take incoming
                        </label>
                      </div>
                    </div>
                    <p className="text-[10px] text-amber-700">{row.reason}</p>
                    <table className="w-full text-[10px]">
                      <thead className="text-slate-400">
                        <tr>
                          <th className="text-left py-0.5">Field</th>
                          <th className="text-left py-0.5">Local (rev {local.rev})</th>
                          <th className="text-left py-0.5">Incoming (rev {row.incoming.rev})</th>
                        </tr>
                      </thead>
                      <tbody>
                        {fields.map(([field, a, b]) => (
                          <tr key={field} className="border-t border-slate-50">
                            <td className="py-0.5 font-mono text-slate-500">{field}</td>
                            <td className="py-0.5 text-slate-700">{String(a ?? "—").slice(0, 60)}</td>
                            <td className="py-0.5 text-brand-800">{String(b ?? "—").slice(0, 60)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
