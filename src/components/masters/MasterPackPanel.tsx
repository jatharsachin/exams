// src/components/masters/MasterPackPanel.tsx
"use client";

/**
 * Masters → Import / Export (D5-G).
 *
 * Every master exports as Excel and as a full JSON Master Pack. Import always
 * shows the diff (new / changed / unchanged / invalid) and applies only after
 * confirmation. Nothing is overwritten silently: changed rows are written
 * with their expected rev, so a stale file is rejected per row.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import * as XLSX from "xlsx";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileJson,
  FileSpreadsheet,
  Loader2,
  Upload,
  X,
} from "lucide-react";
import { useExcelImport } from "@/data/use-excel-import";
import { getRepository } from "@/data";
import { MASTER_ENTITIES, REGISTRY, importColumnMap } from "@/data/registry";
import type { EntityRow, QueryPage } from "@/data/repository";import {
  buildMasterPack,
  diffMasterPack,
  validateMasterPack,
  type EntityDiff,
  type MasterPack,
} from "@/data/master-pack";
import type { CustomFieldDef } from "@/data/custom-fields";
import { auditExport } from "@/lib/privacy";
import type { ActorProp } from "./MasterFormModal";
import {
  diffHeaders,
  loadImportProfile,
  mappingFromHeaders,
  saveImportProfile,
  type HeaderDiff,
} from "@/data/import-profiles";

type Pending =
  | {
      kind: "json";
      fileName: string;
      pack: MasterPack;
      diffs: EntityDiff[];
    }
  | {
      kind: "excel";
      fileName: string;
      entity: string;
      diff: EntityDiff;
      payloads: Array<Record<string, unknown>>;
      unknownHeaders: string[];
      headers: string[];
      mapping: Record<string, string>;
    };

async function readAll(entity: string): Promise<EntityRow[]> {
  const repo = getRepository();
  const out: EntityRow[] = [];
  let cursor: string | null = null;
  do {
    const page: QueryPage<EntityRow> = await repo.query(entity, { limit: 5000, cursor });
    out.push(...page.rows);
    cursor = page.nextCursor;
  } while (cursor);
  return out;
}

function downloadJson(name: string, value: unknown): void {
  const blob = new Blob([JSON.stringify(value, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

export default function MasterPackPanel({
  customFields = [],
  actor,
}: {
  customFields?: CustomFieldDef[];
  actor?: ActorProp;
}) {
  const [entity, setEntity] = useState("student");
  const [pending, setPending] = useState<Pending | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [profileWarning, setProfileWarning] = useState<HeaderDiff | null>(null);
  const jsonInput = useRef<HTMLInputElement>(null);
  const excelInput = useRef<HTMLInputElement>(null);
  const excelImport = useExcelImport();
  const processedToken = useRef(0);

  const meta = REGISTRY[entity];
  const packEntities = useMemo(
    () => [...MASTER_ENTITIES.map((e) => e.name), "customField"],
    []
  );

  const handleExportExcel = async () => {
    setBusy(true);
    setError(null);
    try {
      const rows = await readAll(entity);
      const fields = meta.fields.filter((f) => f.type !== "json");
      const custom = customFields.filter((c) => c.entity === entity && c.active);
      const exportRows = rows.map((row) => {
        const out: Record<string, unknown> = { id: row.id, rev: row.rev };
        for (const field of fields) out[field.label.en] = row[field.key];
        for (const field of custom) {
          out[field.labelEn] =
            (row.extra as Record<string, unknown> | undefined)?.[field.key];
        }
        return out;
      });
      const ws = XLSX.utils.json_to_sheet(exportRows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, meta.label.en.slice(0, 30));
      XLSX.writeFile(wb, `${entity}-master-${new Date().toISOString().slice(0, 10)}.xlsx`);
      await auditExport(getRepository(), actor, {
        kind: "masterPack",
        entity,
        format: "excel",
        count: rows.length,
      });
      setMessage(`Exported ${rows.length} ${meta.label.en} row(s) to Excel.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleExportPack = async () => {
    setBusy(true);
    setError(null);
    try {
      const entities: Record<string, EntityRow[]> = {};
      for (const name of packEntities) entities[name] = await readAll(name);
      const pack = buildMasterPack(entities);
      downloadJson(`sppu-master-pack-${new Date().toISOString().slice(0, 10)}.json`, pack);
      await auditExport(getRepository(), actor, {
        kind: "masterPack",
        entity: "all",
        format: "json-master-pack",
        count: pack.entities
          ? Object.values(pack.entities).reduce((sum, rows) => sum + rows.length, 0)
          : 0,
      });
      setMessage("Full Master Pack exported.");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleJsonFile = async (file: File) => {
    setError(null);
    setMessage(null);
    const parsed = validateMasterPack(JSON.parse(await file.text()));
    if (!parsed.ok) {
      setError(parsed.errors.join("; "));
      return;
    }
    const repo = getRepository();
    const diffs: EntityDiff[] = [];
    for (const [name, rows] of Object.entries(parsed.pack.entities)) {
      if (!REGISTRY[name]) continue;
      const existing = await readAll(name);
      diffs.push(
        diffMasterPack(existing, rows as Array<Record<string, unknown>>, {
          name,
          schema: REGISTRY[name].schema,
          indexes: REGISTRY[name].indexes,
          uniqueKeys: REGISTRY[name].uniqueKeys,
        })
      );
    }
    setPending({ kind: "json", fileName: file.name, pack: parsed.pack, diffs });
  };

  const handleExcelFile = (file: File) => {
    setError(null);
    setMessage(null);
    if (!meta) return;
    excelImport.start(file, entity);
  };

  // When the worker finishes, run the diff on the main thread (registry access
  // only, no heavy parsing) and open the preview.
  useEffect(() => {
    const state = excelImport.state;
    if (state.status !== "done" || state.token === processedToken.current) return;
    processedToken.current = state.token;
    const targetEntity = state.entity ?? entity;
    const targetMeta = REGISTRY[targetEntity];
    const payloads = state.payloads ?? [];
    void (async () => {
      const existing = await readAll(targetEntity);
      const diff = diffMasterPack(existing, payloads, {
        name: targetEntity,
        schema: targetMeta.schema,
        indexes: targetMeta.indexes,
        uniqueKeys: targetMeta.uniqueKeys,
      });
      for (const err of state.errors ?? []) {
        diff.rows.push({
          key: `row ${err.rowNumber}`,
          status: "invalid",
          errors: [err.message],
          after: {},
        });
        diff.counts.invalid++;
      }
      // X1: compare the columns with the remembered profile for this source.
      const headers = state.headers ?? [];
      const mapping = mappingFromHeaders(headers, importColumnMap(targetEntity));
      const profile = await loadImportProfile(getRepository(), targetEntity);
      const headerDiff = profile ? diffHeaders(profile.headers, headers) : null;
      setProfileWarning(headerDiff?.changed ? headerDiff : null);
      setPending({
        kind: "excel",
        fileName: state.fileName ?? "import.xlsx",
        entity: targetEntity,
        diff,
        payloads,
        unknownHeaders: state.unknownHeaders ?? [],
        headers,
        mapping,
      });
    })();
  }, [excelImport.state, entity]);

  const apply = async () => {
    if (!pending) return;
    setBusy(true);
    setError(null);
    setProgress("Starting…");
    const repo = getRepository();
    const writeActor = actor ?? { name: "Exam Clerk", role: "Exam Clerk" };
    let applied = 0;
    let conflicts = 0;
    try {
      if (pending.kind === "json") {
        for (const diff of pending.diffs) {
          const fresh = diff.rows.filter((r) => r.status === "new");
          const changed = diff.rows.filter((r) => r.status === "changed");
          const total = fresh.length + changed.length;
          let done = 0;
          if (fresh.length) {
            await repo.importRows(
              diff.entity,
              fresh.map((r) => r.after as EntityRow),
              {
                chunkSize: 500,
                audit: false,
                onProgress: (n) => setProgress(`${diff.entity}: ${done + n}/${total}`),
              }
            );
            applied += fresh.length;
            done += fresh.length;
          }
          for (const row of changed) {
            const before = row.before as EntityRow;
            try {
              await repo.put(
                diff.entity,
                { ...row.after, id: before.id },
                { actor: writeActor, expectedRev: before.rev }
              );
              applied++;
            } catch {
              conflicts++;
            }
            done++;
            setProgress(`${diff.entity}: ${done}/${total}`);
          }
        }
      } else {
        const fresh = pending.diff.rows.filter((r) => r.status === "new");
        const changed = pending.diff.rows.filter((r) => r.status === "changed");
        const total = fresh.length + changed.length;
        let done = 0;
        if (fresh.length) {
          await repo.bulkPut(
            pending.entity,
            fresh.map((r) => r.after),
            {
              actor: writeActor,
              chunkSize: 500,
              onProgress: (n) => setProgress(`${pending.entity}: ${done + n}/${total}`),
            }
          );
          applied += fresh.length;
          done += fresh.length;
        }
        for (const row of changed) {
          const before = row.before as EntityRow;
          try {
            await repo.update(pending.entity, before.id, row.after, {
              actor: writeActor,
              expectedRev: before.rev,
            });
            applied++;
          } catch {
            conflicts++;
          }
          done++;
          setProgress(`${pending.entity}: ${done}/${total}`);
        }
      }
      setMessage(
        `Applied ${applied} row(s)${conflicts ? ` · ${conflicts} stale row(s) rejected` : ""}.`
      );
      if (pending.kind === "excel") {
        // X1: remember this source's columns for the next session.
        await saveImportProfile(
          getRepository(),
          {
            source: pending.entity,
            headers: pending.headers,
            mapping: pending.mapping,
          },
          writeActor
        );
        setProfileWarning(null);
      }
      setPending(null);
      excelImport.reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  const diffViews: Array<{ entity: string; diff: EntityDiff; extra?: string }> =
    pending?.kind === "json"
      ? pending.diffs.map((d) => ({ entity: d.entity, diff: d }))
      : pending?.kind === "excel"
        ? [
            {
              entity: pending.entity,
              diff: pending.diff,
              extra: pending.unknownHeaders.length
                ? `Ignored columns: ${pending.unknownHeaders.join(", ")}`
                : undefined,
            },
          ]
        : [];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs space-y-2">
          <h3 className="text-xs font-black text-navy-900 flex items-center gap-1.5">
            <Download size={14} className="text-brand-700" /> Export
          </h3>
          <select
            value={entity}
            onChange={(e) => setEntity(e.target.value)}
            className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs"
          >
            {MASTER_ENTITIES.map((e) => (
              <option key={e.name} value={e.name}>
                {e.label.en}
              </option>
            ))}
          </select>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleExportExcel()}
              className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5 disabled:opacity-50"
            >
              <FileSpreadsheet size={13} /> Excel
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleExportPack()}
              className="px-3 py-1.5 rounded-lg bg-brand-700 text-white text-xs font-bold hover:bg-brand-800 flex items-center gap-1.5 disabled:opacity-50"
            >
              <FileJson size={13} /> JSON Master Pack
            </button>
          </div>
          <p className="text-[10px] text-slate-400">
            Master Pack includes every master with its record envelope.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs space-y-2">
          <h3 className="text-xs font-black text-navy-900 flex items-center gap-1.5">
            <Upload size={14} className="text-brand-700" /> Import Excel
          </h3>
          <select
            value={entity}
            onChange={(e) => setEntity(e.target.value)}
            className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs"
          >
            {MASTER_ENTITIES.map((e) => (
              <option key={e.name} value={e.name}>
                {e.label.en}
              </option>
            ))}
          </select>
          <input
            ref={excelInput}
            type="file"
            accept=".xlsx,.xls,.csv"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleExcelFile(file);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            onClick={() => excelInput.current?.click()}
            className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5"
          >
            <FileSpreadsheet size={13} /> Choose Excel…
          </button>
          <p className="text-[10px] text-slate-400">
            Headers are matched through registry aliases; unknown columns are reported.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs space-y-2">
          <h3 className="text-xs font-black text-navy-900 flex items-center gap-1.5">
            <Upload size={14} className="text-brand-700" /> Import Master Pack
          </h3>
          <input
            ref={jsonInput}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleJsonFile(file);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            onClick={() => jsonInput.current?.click()}
            className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5"
          >
            <FileJson size={13} /> Choose JSON…
          </button>
          <p className="text-[10px] text-slate-400">
            Diff preview first. Stale revisions are rejected, never overwritten.
          </p>
        </div>
      </div>

      {message && (
        <div className="rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-[11px] text-green-800 flex items-center gap-1.5">
          <CheckCircle2 size={13} /> {message}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[11px] text-red-800 flex items-center gap-1.5">
          <AlertTriangle size={13} /> {error}
        </div>
      )}
      {profileWarning && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800 flex items-start gap-1.5">
          <AlertTriangle size={13} className="mt-0.5 shrink-0" />
          <span>
            Columns changed since the last import of this source
            {profileWarning.added.length > 0 && ` · added: ${profileWarning.added.join(", ")}`}
            {profileWarning.removed.length > 0 && ` · removed: ${profileWarning.removed.join(", ")}`}
            . Check the mapping before applying.
          </span>
        </div>
      )}
      {progress && (
        <div className="rounded-lg border border-brand-200 bg-brand-50 px-3 py-2 text-[11px] text-brand-800 flex items-center gap-1.5">
          <Loader2 size={13} className="animate-spin" /> {progress}
        </div>
      )}

      {excelImport.state.status === "working" && (
        <div className="rounded-lg border border-brand-200 bg-brand-50/60 px-3 py-2 space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-[11px] text-brand-900">
            <span className="flex items-center gap-1.5">
              <Loader2 size={13} className="animate-spin" />
              {excelImport.state.phase === "parse"
                ? `Parsing ${excelImport.state.fileName ?? "Excel"} in worker…`
                : `Validating rows ${excelImport.state.done.toLocaleString("en-IN")} / ${excelImport.state.total.toLocaleString("en-IN")}`}
            </span>
            <button
              type="button"
              onClick={excelImport.cancel}
              className="px-2 py-0.5 rounded border border-brand-300 text-[10px] font-bold flex items-center gap-1"
            >
              <X size={10} /> Cancel
            </button>
          </div>
          {excelImport.state.phase === "validate" && excelImport.state.total > 0 && (
            <div className="h-1.5 rounded-full bg-white overflow-hidden">
              <div
                className="h-full bg-brand-700"
                style={{
                  width: `${Math.round((excelImport.state.done / excelImport.state.total) * 100)}%`,
                }}
              />
            </div>
          )}
        </div>
      )}

      {excelImport.state.status === "cancelled" && (
        <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-600 flex items-center justify-between">
          Excel import cancelled.
          <button type="button" onClick={excelImport.reset} className="font-bold">
            ×
          </button>
        </div>
      )}

      {excelImport.state.status === "error" && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[11px] text-red-800 flex items-center gap-1.5">
          <AlertTriangle size={13} /> {excelImport.state.message}
        </div>
      )}

      {pending && (
        <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="text-xs font-black text-navy-900">Import preview</h3>
              <p className="text-[10px] text-slate-500 font-mono">{pending.fileName}</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setPending(null);
                  excelImport.reset();
                }}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void apply()}
                className="px-3 py-1.5 rounded-lg bg-brand-700 text-white text-xs font-bold disabled:opacity-50"
              >
                Apply valid rows
              </button>
            </div>
          </div>
          <div className="max-h-[45vh] overflow-y-auto divide-y divide-slate-50">
            {diffViews.map(({ entity: name, diff, extra }) => (
              <div key={name} className="px-4 py-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-black text-navy-900">
                    {REGISTRY[name]?.label.en ?? name}
                  </span>
                  {(["new", "changed", "unchanged", "invalid"] as const).map((status) => (
                    <span
                      key={status}
                      className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                        status === "new"
                          ? "bg-green-100 text-green-700"
                          : status === "changed"
                            ? "bg-amber-100 text-amber-700"
                            : status === "invalid"
                              ? "bg-red-100 text-red-700"
                              : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {status} {diff.counts[status]}
                    </span>
                  ))}
                </div>
                {extra && <p className="text-[10px] text-amber-600 mt-0.5">{extra}</p>}
                <div className="mt-1 space-y-0.5">
                  {diff.rows
                    .filter((r) => r.status !== "unchanged")
                    .slice(0, 8)
                    .map((row, i) => (
                      <p key={`${row.key}-${i}`} className="text-[10px] text-slate-500 font-mono truncate">
                        <span
                          className={
                            row.status === "invalid"
                              ? "text-red-600"
                              : row.status === "changed"
                                ? "text-amber-600"
                                : "text-green-600"
                          }
                        >
                          {row.status}
                        </span>{" "}
                        {row.key}
                        {row.errors ? ` — ${row.errors.slice(0, 2).join("; ")}` : ""}
                      </p>
                    ))}
                  {diff.rows.filter((r) => r.status !== "unchanged").length > 8 && (
                    <p className="text-[10px] text-slate-400">
                      …and {diff.rows.filter((r) => r.status !== "unchanged").length - 8} more
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
