// src/components/MigrationScreen.tsx
"use client";

/**
 * Safe migration screen (D4).
 *
 * Copies the old `SPPU_EMS_DATABASE` into the new repository, verifies every
 * collection and reports the result. The old database is opened read-only and
 * is NEVER deleted automatically: the delete button needs a typed
 * confirmation and is only enabled after a verified migration.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Loader2,
  ShieldCheck,
  Trash2,
  XCircle,
} from "lucide-react";
import { getRepository } from "@/data";
import {
  deleteLegacyDatabase,
  legacyDatabaseExists,
  migrateLegacyDatabase,
} from "@/data/legacy-idb";
import type { MigrationProgress, MigrationReport } from "@/data/migration";

type Status = "checking" | "none" | "ready" | "running" | "done" | "failed" | "deleted";

const CONFIRM_TEXT = "DELETE OLD DATA";

export default function MigrationScreen({ onClose }: { onClose?: () => void }) {
  const [status, setStatus] = useState<Status>("checking");
  const [progress, setProgress] = useState<MigrationProgress | null>(null);
  const [report, setReport] = useState<MigrationReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmText, setConfirmText] = useState("");
  const started = useRef(false);

  const run = useCallback(async () => {
    setStatus("running");
    setError(null);
    try {
      const result = await migrateLegacyDatabase({
        repo: getRepository(),
        onProgress: setProgress,
        actor: "Exam Clerk",
      });
      if (!result) {
        setStatus("none");
        return;
      }
      setReport(result);
      setStatus(result.ok ? "done" : "failed");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setStatus("failed");
    }
  }, []);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void legacyDatabaseExists().then((exists) => {
      if (!exists) {
        setStatus("none");
        return;
      }
      setStatus("ready");
      void run();
    });
  }, [run]);

  const handleDelete = async () => {
    if (confirmText !== CONFIRM_TEXT) return;
    try {
      await deleteLegacyDatabase();
      setStatus("deleted");
      setConfirmText("");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const pct =
    progress && progress.total > 0
      ? Math.min(100, Math.round((progress.done / progress.total) * 100))
      : status === "done"
        ? 100
        : 0;

  return (
    <div className="space-y-4 animate-fadeIn">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-navy-900 flex items-center gap-2">
            <Database size={16} className="text-brand-700" />
            Data migration to the new storage engine
          </h3>
          <p className="text-[11px] text-slate-500 mt-0.5">
            The old database is opened read-only. It is copied, verified and
            kept until you delete it yourself.
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50"
          >
            Close
          </button>
        )}
      </div>

      {(status === "checking" || status === "ready" || status === "running") && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-navy-900">
            <Loader2 size={14} className="animate-spin text-brand-700" />
            {status === "checking"
              ? "Checking for an old database…"
              : status === "ready"
                ? "Starting migration…"
                : `${progress?.phase ?? "working"}${progress?.collection ? ` · ${progress.collection}` : ""}`}
          </div>
          <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full bg-brand-700 transition-all"
              style={{ width: `${pct}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-500 font-mono">
            {progress ? `${progress.done.toLocaleString("en-IN")} / ${progress.total.toLocaleString("en-IN")}` : "…"}
          </p>
        </div>
      )}

      {status === "none" && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 text-xs text-slate-600 flex items-start gap-2">
          <CheckCircle2 size={15} className="text-green-600 mt-0.5" />
          <div>
            <p className="font-bold text-navy-900">Fresh install — nothing to migrate.</p>
            <p className="mt-0.5 text-slate-500">
              No old database was found on this computer. The new storage engine
              starts empty and the demo/live choice seeds it.
            </p>
          </div>
        </div>
      )}

      {report && (status === "done" || status === "failed") && (
        <div
          className={`rounded-xl border p-4 shadow-xs ${
            report.ok
              ? "border-green-200 bg-green-50/60"
              : "border-red-300 bg-red-50"
          }`}
        >
          <div className="flex items-start gap-2">
            {report.ok ? (
              <ShieldCheck size={16} className="text-green-700 mt-0.5" />
            ) : (
              <AlertTriangle size={16} className="text-red-700 mt-0.5" />
            )}
            <div className="min-w-0">
              <p className={`text-xs font-black ${report.ok ? "text-green-800" : "text-red-800"}`}>
                {report.ok
                  ? "Migration verified — the new database is complete."
                  : "Migration could NOT be verified. Your old database is still active and untouched."}
              </p>
              <p className="text-[11px] text-slate-600 mt-0.5">
                {report.ok
                  ? "Counts and checksums match for every collection. Old data stays until you delete it."
                  : "Do not delete the old data. Re-run after closing other tabs, or continue with the old database."}
              </p>
              <p className="text-[10px] text-slate-400 font-mono mt-1">
                {report.source} → {report.target} · {report.durationMs} ms · checksum {report.checksum || "—"}
              </p>
            </div>
          </div>
        </div>
      )}

      {report && report.collections.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div className="px-4 py-2.5 border-b border-slate-100 bg-slate-50 flex justify-between">
            <span className="text-xs font-bold text-navy-900">Collection verification</span>
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Count · checksum
            </span>
          </div>
          <div className="divide-y divide-slate-50">
            {report.collections.map((c) => (
              <div key={c.collection} className="px-4 py-2 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-navy-900 truncate">{c.collection}</p>
                  <p className="text-[10px] text-slate-400 font-mono truncate">
                    {c.sourceCount.toLocaleString("en-IN")} rows · {c.sourceChecksum}
                  </p>
                </div>
                {c.ok ? (
                  <CheckCircle2 size={15} className="text-green-600 shrink-0" />
                ) : (
                  <XCircle size={15} className="text-red-600 shrink-0" />
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-300 bg-red-50 p-3 text-[11px] text-red-800 flex gap-2">
          <XCircle size={14} className="shrink-0 mt-0.5" />
          <span className="font-mono break-all">{error}</span>
        </div>
      )}

      {status === "done" && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 space-y-3">
          <div className="flex items-start gap-2 text-[11px] text-amber-900">
            <AlertTriangle size={14} className="shrink-0 mt-0.5" />
            <p>
              Keep the old data until at least one complete exam cycle has run
              successfully on the new engine. Then type{" "}
              <strong className="font-mono">{CONFIRM_TEXT}</strong> to delete it.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder={CONFIRM_TEXT}
              className="px-3 py-1.5 rounded-lg border border-amber-300 bg-white text-xs font-mono w-56 outline-none focus:ring-2 focus:ring-amber-200"
            />
            <button
              type="button"
              onClick={() => void handleDelete()}
              disabled={confirmText !== CONFIRM_TEXT}
              className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-40 text-white text-xs font-bold flex items-center gap-1.5"
            >
              <Trash2 size={13} />
              Delete old data
            </button>
          </div>
        </div>
      )}

      {status === "deleted" && (
        <div className="rounded-xl border border-green-200 bg-green-50 p-4 text-xs font-bold text-green-800 flex items-center gap-2">
          <CheckCircle2 size={15} />
          Old database deleted. The new storage engine is now the only copy.
        </div>
      )}
    </div>
  );
}
