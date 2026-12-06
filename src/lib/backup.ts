// src/lib/backup.ts
/**
 * Backup safety: persistent-storage request, backup age tracking, and the
 * daily JSON backup (File System Access folder when chosen, download
 * otherwise).
 *
 * Nothing here writes into the EMS database except one config singleton: the
 * directory handle lives in the existing `config` store under its own key, so
 * no schema migration and no entity row is touched.
 */

import { todayIST } from "./date-utils";
import {
  isIdbAvailable,
  openEmsDatabase,
  readConfigRecord,
  writeConfigRecord,
  deleteConfigRecord,
} from "./db/idb";

export const LAST_BACKUP_KEY = "sppu_ems_last_backup_at";
const BACKUP_DIR_KEY = "backupDirHandle";
const BACKUP_KEEP = 7;
export const BACKUP_FILE_PATTERN = /^ems-backup-\d{4}-\d{2}-\d{2}\.json$/;

export type BackupAgeLevel = "ok" | "warn" | "overdue";
export type FsPermissionState = "granted" | "denied" | "prompt";

/** Extra File System Access members that lib.dom does not declare yet. */
interface FsDirHandle extends FileSystemDirectoryHandle {
  queryPermission?(descriptor?: { mode?: "read" | "readwrite" }): Promise<FsPermissionState>;
  requestPermission?(descriptor?: { mode?: "read" | "readwrite" }): Promise<FsPermissionState>;
  entries(): AsyncIterableIterator<[string, FileSystemHandle]>;
}

interface FsWindow extends Window {
  showDirectoryPicker?(options?: {
    mode?: "read" | "readwrite";
    id?: string;
  }): Promise<FileSystemDirectoryHandle>;
}

// ---------------------------------------------------------------------------
// Persistent storage
// ---------------------------------------------------------------------------

/** Asks the browser to keep IndexedDB data (once, at startup). */
export async function requestPersistentStorage(): Promise<boolean> {
  if (typeof navigator === "undefined" || !navigator.storage?.persist) return false;
  try {
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Last backup time
// ---------------------------------------------------------------------------

export function getLastBackupAt(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(LAST_BACKUP_KEY);
  } catch {
    return null;
  }
}

export function setLastBackupAt(iso: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LAST_BACKUP_KEY, iso);
  } catch {
    /* ignore */
  }
}

/** Green under 12h, amber 12-24h, red over 24h (or never backed up). */
export function backupAgeLevel(
  lastBackupAt: string | null,
  now: Date = new Date()
): BackupAgeLevel {
  if (!lastBackupAt) return "overdue";
  const then = new Date(lastBackupAt).getTime();
  if (Number.isNaN(then)) return "overdue";
  const hours = (now.getTime() - then) / 3_600_000;
  if (hours < 12) return "ok";
  if (hours < 24) return "warn";
  return "overdue";
}

/** True when the last backup was on an earlier Asia/Kolkata day. */
export function shouldAutoBackup(
  lastBackupAt: string | null,
  now: Date = new Date()
): boolean {
  if (!lastBackupAt) return true;
  const then = new Date(lastBackupAt);
  if (Number.isNaN(then.getTime())) return true;
  return todayIST(then) !== todayIST(now);
}

// ---------------------------------------------------------------------------
// Backup file naming / pruning (pure, unit-tested)
// ---------------------------------------------------------------------------

export function backupFileName(day: string = todayIST()): string {
  return `ems-backup-${day}.json`;
}

/**
 * Which ems-backup files to delete so only the newest `keep` remain.
 * Names that do not match ems-backup-YYYY-MM-DD.json are NEVER returned.
 */
export function pickBackupsToDelete(names: string[], keep: number = BACKUP_KEEP): string[] {
  const matching = names
    .filter((name) => BACKUP_FILE_PATTERN.test(name))
    .sort(); // ISO dates sort chronologically
  return matching.slice(0, Math.max(0, matching.length - keep));
}

// ---------------------------------------------------------------------------
// Folder handle (config store singleton)
// ---------------------------------------------------------------------------

export async function readBackupDirHandle(): Promise<FileSystemDirectoryHandle | null> {
  if (!isIdbAvailable()) return null;
  try {
    const db = await openEmsDatabase();
    const handle = await readConfigRecord<FileSystemDirectoryHandle>(db, BACKUP_DIR_KEY);
    db.close();
    return handle ?? null;
  } catch {
    return null;
  }
}

export async function storeBackupDirHandle(
  handle: FileSystemDirectoryHandle
): Promise<void> {
  const db = await openEmsDatabase();
  await writeConfigRecord(db, BACKUP_DIR_KEY, handle);
  db.close();
}

export async function clearBackupDirHandle(): Promise<void> {
  if (!isIdbAvailable()) return;
  const db = await openEmsDatabase();
  await deleteConfigRecord(db, BACKUP_DIR_KEY);
  db.close();
}

/** Lets the operator pick the auto-backup folder (requires a user gesture). */
export async function pickBackupDirectory(): Promise<FileSystemDirectoryHandle | null> {
  if (typeof window === "undefined") return null;
  const picker = (window as FsWindow).showDirectoryPicker;
  if (!picker) return null;
  try {
    return await picker({
      mode: "readwrite",
      id: "ems-backup-folder",
    });
  } catch {
    return null; // user cancelled
  }
}

/**
 * Checks (and, when a gesture is available, requests) write permission.
 * After a reload the browser usually reports "prompt", which can only be
 * resolved from a click - auto-backup then falls back to a download.
 */
export async function ensureDirPermission(
  dir: FileSystemDirectoryHandle,
  allowRequest: boolean
): Promise<FsPermissionState> {
  const handle = dir as FsDirHandle;
  try {
    const current = (await handle.queryPermission?.({ mode: "readwrite" })) ?? "granted";
    if (current === "granted" || !allowRequest) return current;
    return (await handle.requestPermission?.({ mode: "readwrite" })) ?? current;
  } catch {
    return "prompt";
  }
}

// ---------------------------------------------------------------------------
// Writing backups
// ---------------------------------------------------------------------------

/** JSON text of a backup. Pure: never mutates the state it is given. */
export function serializeBackup(state: unknown): string {
  return JSON.stringify(state, null, 2);
}

/** Writes the file and prunes ONLY old ems-backup-YYYY-MM-DD.json files. */
export async function writeBackupToDirectory(
  dir: FileSystemDirectoryHandle,
  filename: string,
  json: string
): Promise<void> {
  const handle = dir as FsDirHandle;
  const fileHandle = await handle.getFileHandle(filename, { create: true });
  const writable = await fileHandle.createWritable();
  await writable.write(json);
  await writable.close();

  const names: string[] = [];
  for await (const [name, entry] of handle.entries()) {
    if (entry.kind === "file" && BACKUP_FILE_PATTERN.test(name)) names.push(name);
  }
  for (const name of pickBackupsToDelete(names)) {
    await handle.removeEntry(name);
  }
}

/** Downloads a JSON backup (fallback when no folder is configured). */
export function downloadBackupFile(json: string, filename: string): void {
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
