// src/components/masters/BackupIntegrityPanel.tsx
"use client";

/**
 * Masters → Backup & Integrity (D8).
 *
 *  - export NDJSON-in-ZIP with a checksum manifest (streamed per table),
 *  - "Restore test" verifies a backup without applying it,
 *  - restore loads into a NEW database and only points the app at it after
 *    every table verifies (the old database is never deleted here),
 *  - integrity checker with a copyable read-only report.
 */

import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Copy,
  Database,
  Download,
  HardDrive,
  Loader2,
  ShieldCheck,
  Upload,
  XCircle,
} from "lucide-react";
import {
  activeDatabaseName,
  enterTrainingMode,
  exitTrainingMode,
  getRepository,
  isTrainingMode,
  setActiveDatabaseName,
  setRepository,
} from "@/data";
import { DexieDriver } from "@/data/dexie-driver";
import { RepositoryCore, type Repository } from "@/data/repository";
import { registryCatalog } from "@/data/registry";
import {
  BACKUP_ARCHIVE_PATTERN,
  archiveFileName,
  exportBackupArchive,
  pickArchivesToDelete,
  restoreBackupArchive,
  verifyBackupArchive,
  type BackupManifest,
  type BackupVerifyResult,
} from "@/data/backup-archive";
import {
  integrityReportText,
  runIntegrityCheck,
  type IntegrityReport,
} from "@/data/integrity";
import {
  backupAgeLevel,
  ensureDirPermission,
  getLastBackupAt,
  readBackupDirHandle,
  requestPersistentStorage,
  setLastBackupAt,
} from "@/lib/backup";

function downloadBytes(name: string, bytes: Uint8Array, type: string): void {
  const blob = new Blob([bytes.slice().buffer], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

interface FsDirHandle extends FileSystemDirectoryHandle {
  entries(): AsyncIterableIterator<[string, FileSystemHandle]>;
}

async function writeArchiveToDirectory(
  dir: FileSystemDirectoryHandle,
  name: string,
  bytes: Uint8Array
): Promise<void> {
  const handle = dir as FsDirHandle;
  const fileHandle = await handle.getFileHandle(name, { create: true });
  const writable = await fileHandle.createWritable();
  await writable.write(bytes.slice().buffer);
  await writable.close();

  const names: string[] = [];
  for await (const [entryName, entry] of handle.entries()) {
    if (entry.kind === "file" && BACKUP_ARCHIVE_PATTERN.test(entryName)) {
      names.push(entryName);
    }
  }
  for (const old of pickArchivesToDelete(names)) {
    await handle.removeEntry(old);
  }
}

function deleteDatabase(name: string): Promise<void> {
  return new Promise((resolve) => {
    const request = indexedDB.deleteDatabase(name);
    request.onsuccess = () => resolve();
    request.onerror = () => resolve();
    request.onblocked = () => resolve();
  });
}

export default function BackupIntegrityPanel() {
  const [busy, setBusy] = useState<string | null>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [manifest, setManifest] = useState<BackupManifest | null>(null);
  const [lastBackupAt, setLastBackupAtState] = useState<string | null>(null);
  const [folderName, setFolderName] = useState<string | null>(null);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const [training, setTraining] = useState(false);

  const [fileName, setFileName] = useState<string | null>(null);
  const bytesRef = useRef<Uint8Array | null>(null);
  const [verify, setVerify] = useState<BackupVerifyResult | null>(null);
  const [confirmRestore, setConfirmRestore] = useState(false);
  const [restoredDb, setRestoredDb] = useState<string | null>(null);

  const [integrity, setIntegrity] = useState<IntegrityReport | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setLastBackupAtState(getLastBackupAt());
    void readBackupDirHandle().then((handle) => setFolderName(handle?.name ?? null));
    void requestPersistentStorage().then(setPersisted);
    setTraining(isTrainingMode());
  }, []);

  const schemaVersion = async (): Promise<number> => {
    const page = await getRepository().query("schemaMigration", {
      sort: { field: "version", direction: "desc" },
      limit: 1,
    });
    return Number(page.rows[0]?.version ?? 1);
  };

  const handleExport = async () => {
    setBusy("export");
    setError(null);
    setMessage(null);
    setManifest(null);
    try {
      const result = await exportBackupArchive({
        repo: getRepository(),
        schemaVersion: await schemaVersion(),
        onProgress: (p) =>
          setProgress(
            p.phase === "done"
              ? "Backup complete"
              : `${p.entity ?? "…"} · ${p.message ?? ""}`
          ),
      });
      setManifest(result.manifest);
      const name = archiveFileName();
      const dir = await readBackupDirHandle();
      if (dir && (await ensureDirPermission(dir, true)) === "granted") {
        await writeArchiveToDirectory(dir, name, result.bytes);
        setMessage(
          `Backup saved to ${dir.name}\\${name} · ${result.manifest.totalRows.toLocaleString("en-IN")} rows`
        );
      } else {
        downloadBytes(name, result.bytes, "application/zip");
        setMessage(
          `Backup downloaded: ${name} · ${result.manifest.totalRows.toLocaleString("en-IN")} rows`
        );
      }
      setLastBackupAt(new Date().toISOString());
      setLastBackupAtState(new Date().toISOString());
      await getRepository().writeAudit({
        user: "Exam Clerk",
        role: "Exam Clerk",
        action: "EXPORT",
        entity: "backup",
        summary: `Backup archive exported (${result.manifest.totalRows.toLocaleString("en-IN")} rows)`,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(null);
      setProgress(null);
    }
  };

  const handleFile = async (file: File) => {
    setError(null);
    setMessage(null);
    setVerify(null);
    setRestoredDb(null);
    setConfirmRestore(false);
    const bytes = new Uint8Array(await file.arrayBuffer());
    bytesRef.current = bytes;
    setFileName(file.name);
    const result = verifyBackupArchive(bytes);
    setVerify(result);
  };

  const handleRestore = async () => {
    const bytes = bytesRef.current;
    if (!bytes || !verify?.ok) return;
    setBusy("restore");
    setError(null);
    setMessage(null);
    const stagingName = `SPPU_EMS_V2_restore_${Date.now()}`;
    try {
      const result = await restoreBackupArchive({
        bytes,
        createRepository: () =>
          new RepositoryCore({
            catalog: registryCatalog(),
            driver: new DexieDriver(stagingName, registryCatalog()),
          }),
        onProgress: (p) =>
          setProgress(p.message ?? `${p.phase} ${Math.round(p.done)}/${p.total}`),
      });
      if (!result.ok || !result.repository) {
        await deleteDatabase(stagingName);
        setError(result.errors.join("; ") || "Restore failed");
        return;
      }
      setActiveDatabaseName(stagingName);
      setRepository(result.repository);
      await result.repository.writeAudit({
        user: "Exam Clerk",
        role: "Exam Clerk",
        action: "RESTORE",
        entity: "backup",
        summary: `Restored backup ${fileName ?? ""} into a new database`,
      });
      setRestoredDb(stagingName);
      setMessage(
        "Restore verified. The app now points at the restored database; the old one was kept untouched."
      );
    } catch (err) {
      await deleteDatabase(stagingName);
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(null);
      setProgress(null);
    }
  };

  const handleIntegrity = async () => {
    setBusy("integrity");
    setError(null);
    try {
      setIntegrity(await runIntegrityCheck(getRepository()));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(null);
    }
  };

  const age = backupAgeLevel(lastBackupAt);
  const ageColor =
    age === "ok" ? "bg-green-500" : age === "warn" ? "bg-amber-500" : "bg-red-500";

  return (
    <div className="space-y-4">
      {/* Backup health strip */}
      <div className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 shadow-xs flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[11px]">
        <span className="flex items-center gap-1.5 font-bold text-navy-900">
          <span className={`h-2 w-2 rounded-full ${ageColor}`} />
          Backup health
        </span>
        <span className="text-slate-600">
          Last backup:{" "}
          <strong>
            {lastBackupAt
              ? new Date(lastBackupAt).toLocaleString("en-IN", {
                  dateStyle: "medium",
                  timeStyle: "short",
                })
              : "never"}
          </strong>
        </span>
        <span className="text-slate-600">
          Folder: <strong>{folderName ?? "download"}</strong>
        </span>
        <span className="text-slate-600">
          Persistent storage:{" "}
          <strong>
            {persisted === null ? "…" : persisted ? "granted" : "not granted"}
          </strong>
        </span>
        <span className="text-slate-400 font-mono">active DB: {activeDatabaseName()}</span>
      </div>

      {/* Training mode (X5): separate practice database */}
      <div
        className={`rounded-xl border px-4 py-3 shadow-xs flex flex-wrap items-center justify-between gap-2 ${
          training ? "border-amber-200 bg-amber-50/60" : "border-slate-200 bg-white"
        }`}
      >
        <div>
          <p className="text-[11px] font-black text-navy-900">
            Training mode {training ? "· ON" : ""}
          </p>
          <p className="text-[10px] text-slate-500">
            Clerks practise in a separate demo database (`SPPU_EMS_V2_DEMO`).
            Live data is never touched; the app reloads when you switch.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (training) exitTrainingMode(window.localStorage);
            else enterTrainingMode(window.localStorage);
            window.location.reload();
          }}
          className={`px-3 py-1.5 rounded-lg text-xs font-bold text-white ${
            training ? "bg-amber-600 hover:bg-amber-700" : "bg-brand-700 hover:bg-brand-800"
          }`}
        >
          {training ? "Exit training mode" : "Enter training mode"}
        </button>
      </div>

      {message && (
        <div className="rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-[11px] text-green-800 flex items-center gap-1.5">
          <CheckCircle2 size={13} /> {message}
          {restoredDb && (
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="ml-auto px-2 py-0.5 rounded bg-green-700 text-white text-[10px] font-bold"
            >
              Reload now
            </button>
          )}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[11px] text-red-800 flex items-center gap-1.5">
          <AlertTriangle size={13} /> {error}
        </div>
      )}
      {progress && (
        <div className="rounded-lg border border-brand-200 bg-brand-50 px-3 py-2 text-[11px] text-brand-800 flex items-center gap-1.5">
          <Loader2 size={13} className="animate-spin" /> {progress}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {/* Export */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs space-y-2">
          <h3 className="text-xs font-black text-navy-900 flex items-center gap-1.5">
            <Archive size={14} className="text-brand-700" /> Export backup (.zip)
          </h3>
          <p className="text-[10px] text-slate-500">
            One NDJSON file per table inside a single zip, with schema version,
            row counts and a per-table checksum manifest.
          </p>
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => void handleExport()}
            className="px-3 py-1.5 rounded-lg bg-brand-700 hover:bg-brand-800 text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
          >
            {busy === "export" ? (
              <Loader2 size={13} className="animate-spin" />
            ) : (
              <Download size={13} />
            )}
            Create backup now
          </button>
          {manifest && (
            <div className="rounded-lg bg-slate-50 border border-slate-100 p-2 text-[10px] text-slate-600 space-y-0.5">
              <p>
                <strong>{manifest.tables.length}</strong> tables ·{" "}
                <strong>{manifest.totalRows.toLocaleString("en-IN")}</strong> rows ·
                schema v{manifest.schemaVersion}
              </p>
              <p className="font-mono text-slate-400">
                checksum {manifest.checksum.slice(0, 18)}…
              </p>
            </div>
          )}
        </div>

        {/* Restore */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs space-y-2">
          <h3 className="text-xs font-black text-navy-900 flex items-center gap-1.5">
            <Upload size={14} className="text-brand-700" /> Restore test &amp; restore
          </h3>
          <p className="text-[10px] text-slate-500">
            A backup is verified table-by-table before anything is written. A
            restore loads into a NEW database and switches only when every
            table verifies.
          </p>
          <input
            ref={fileInput}
            type="file"
            accept=".zip,application/zip"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleFile(file);
              e.target.value = "";
            }}
          />
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5"
            >
              <Upload size={13} /> Choose backup…
            </button>
            {verify?.ok && (
              <label className="flex items-center gap-1.5 text-[10px] text-slate-600">
                <input
                  type="checkbox"
                  checked={confirmRestore}
                  onChange={(e) => setConfirmRestore(e.target.checked)}
                  className="h-3.5 w-3.5"
                />
                switch to the restored copy after reload
              </label>
            )}
            {verify?.ok && (
              <button
                type="button"
                disabled={!confirmRestore || busy !== null}
                onClick={() => void handleRestore()}
                className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold disabled:opacity-40 flex items-center gap-1.5"
              >
                {busy === "restore" ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : (
                  <Database size={13} />
                )}
                Restore into new DB
              </button>
            )}
          </div>
          {fileName && verify && (
            <div className="rounded-lg border border-slate-100 bg-slate-50 p-2 text-[10px] space-y-1">
              <p className="font-bold text-slate-700 flex items-center gap-1">
                {verify.ok ? (
                  <CheckCircle2 size={12} className="text-green-600" />
                ) : (
                  <XCircle size={12} className="text-red-600" />
                )}
                {fileName} ·{" "}
                {verify.ok
                  ? `restore test passed (${verify.manifest?.totalRows.toLocaleString("en-IN")} rows)`
                  : "restore test failed"}
              </p>
              {verify.tables.map((table) => (
                <p key={table.entity} className="text-slate-500 font-mono">
                  {table.checksumOk ? "✓" : "✗"} {table.entity}: {table.found}/
                  {table.expected}
                </p>
              ))}
              {verify.errors.map((err, i) => (
                <p key={i} className="text-red-600">
                  {err}
                </p>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Integrity */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-black text-navy-900 flex items-center gap-1.5">
            <ShieldCheck size={14} className="text-brand-700" /> Integrity checker
            <span className="text-[10px] font-normal text-slate-400">
              read-only · never fixes user data
            </span>
          </h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void handleIntegrity()}
              className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50 flex items-center gap-1.5"
            >
              {busy === "integrity" ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <HardDrive size={13} />
              )}
              Run check
            </button>
            {integrity && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    void navigator.clipboard.writeText(integrityReportText(integrity))
                  }
                  className="px-2 py-1.5 rounded-lg border border-slate-200 text-[10px] font-bold text-slate-600 flex items-center gap-1"
                >
                  <Copy size={11} /> Copy report
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadBytes(
                      `integrity-report-${integrity.generatedAt.slice(0, 10)}.json`,
                      new TextEncoder().encode(JSON.stringify(integrity, null, 2)),
                      "application/json"
                    )
                  }
                  className="px-2 py-1.5 rounded-lg border border-slate-200 text-[10px] font-bold text-slate-600 flex items-center gap-1"
                >
                  <Download size={11} /> JSON
                </button>
              </>
            )}
          </div>
        </div>
        {integrity && (
          <div className="space-y-1.5">
            <p className="text-[11px] text-slate-600">
              Checked {integrity.rowsChecked.toLocaleString("en-IN")} rows in{" "}
              {integrity.entitiesChecked} entities ·{" "}
              <strong className={integrity.ok ? "text-green-700" : "text-red-700"}>
                {integrity.errorCount} error(s)
              </strong>{" "}
              · {integrity.warningCount} warning(s)
            </p>
            {integrity.issues.length === 0 && (
              <p className="text-[11px] text-green-700 font-bold">No issues found.</p>
            )}
            {integrity.issues.map((issue, i) => (
              <div
                key={`${issue.kind}-${issue.entity}-${i}`}
                className={`rounded-lg border px-2.5 py-1.5 text-[10px] ${
                  issue.severity === "error"
                    ? "border-red-200 bg-red-50 text-red-800"
                    : issue.severity === "warning"
                      ? "border-amber-200 bg-amber-50 text-amber-800"
                      : "border-slate-200 bg-slate-50 text-slate-600"
                }`}
              >
                <p className="font-bold">
                  {issue.kind} · {issue.entity} · {issue.count}
                </p>
                <p>{issue.message}</p>
                {issue.examples.length > 0 && (
                  <p className="font-mono opacity-70">e.g. {issue.examples.join(", ")}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
