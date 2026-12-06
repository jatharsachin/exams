// src/data/backup-archive.ts
/**
 * NDJSON-in-ZIP backup and restore at scale (D8).
 *
 * Export streams one NDJSON file per table into a single .zip plus a
 * `manifest.json` with schema version, row counts and per-table checksums.
 *
 * Restore NEVER writes into the live database: it validates the manifest and
 * every table checksum first, then loads the data in chunks into a NEW empty
 * repository. Only when the restored database verifies does the caller get it
 * back to swap in. Any failure returns errors and the caller discards it.
 */

import { stableHash } from "@/lib/db/diff";
import { todayIST } from "@/lib/date-utils";
import { canonicalJson } from "./migration";
import type { EntityRow, QueryPage, Repository } from "./repository";
import { createZip, readZip, zipEntryText, zipText, type ZipEntryInput } from "./zip";

export const BACKUP_FORMAT = "sppu-ems-backup";
export const BACKUP_VERSION = 1;
export const BACKUP_MANIFEST = "manifest.json";
export const BACKUP_KEEP = 7;
export const BACKUP_ARCHIVE_PATTERN = /^ems-backup-\d{4}-\d{2}-\d{2}\.zip$/;

export function archiveFileName(day: string = todayIST()): string {
  return `ems-backup-${day}.zip`;
}

/** Oldest archives to delete so only `keep` newest remain (never others). */
export function pickArchivesToDelete(
  names: string[],
  keep: number = BACKUP_KEEP
): string[] {
  const matching = names
    .filter((name) => BACKUP_ARCHIVE_PATTERN.test(name))
    .sort();
  return matching.slice(0, Math.max(0, matching.length - keep));
}

// ---------------------------------------------------------------------------
// Checksums
// ---------------------------------------------------------------------------

/** Stable checksum of a table: sorted id + canonical JSON of the full row. */
export function checksumRows(rows: EntityRow[]): string {
  const lines = [...rows]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((row) => `${row.id}:${canonicalJson(row)}`);
  return stableHash(lines.join("\n"));
}

export function manifestChecksum(
  tables: Array<Pick<BackupTable, "entity" | "rows" | "checksum">>
): string {
  return stableHash(
    [...tables]
      .sort((a, b) => a.entity.localeCompare(b.entity))
      .map((t) => `${t.entity}:${t.rows}:${t.checksum}`)
      .join("|")
  );
}

// ---------------------------------------------------------------------------
// Manifest
// ---------------------------------------------------------------------------

export interface BackupTable {
  entity: string;
  file: string;
  rows: number;
  checksum: string;
  bytes: number;
}

export interface BackupManifest {
  format: typeof BACKUP_FORMAT;
  version: number;
  createdAt: string;
  schemaVersion: number;
  source: string;
  totalRows: number;
  tables: BackupTable[];
  checksum: string;
}

export interface BackupProgress {
  phase: "export" | "verify" | "import" | "verify-target" | "done" | "failed";
  entity?: string;
  done: number;
  total: number;
  message?: string;
}

// ---------------------------------------------------------------------------
// Export
// ---------------------------------------------------------------------------

const encoder = new TextEncoder();

async function readAll(
  repo: Repository,
  entity: string,
  onPage?: (done: number) => void,
  signal?: AbortSignal
): Promise<EntityRow[]> {
  const rows: EntityRow[] = [];
  let cursor: string | null = null;
  do {
    if (signal?.aborted) throw new Error("Backup cancelled");
    const page: QueryPage<EntityRow> = await repo.query(entity, { limit: 5000, cursor });
    rows.push(...page.rows);
    cursor = page.nextCursor;
    onPage?.(rows.length);
  } while (cursor);
  return rows;
}

export interface ExportBackupOptions {
  repo: Repository;
  entities?: string[];
  source?: string;
  schemaVersion?: number;
  onProgress?: (progress: BackupProgress) => void;
  signal?: AbortSignal;
}

export interface ExportBackupResult {
  bytes: Uint8Array;
  manifest: BackupManifest;
}

export async function exportBackupArchive(
  options: ExportBackupOptions
): Promise<ExportBackupResult> {
  const { repo, signal, onProgress } = options;
  const entities = options.entities ?? Object.keys(repo.catalog);
  const entries: ZipEntryInput[] = [];
  const tables: BackupTable[] = [];
  const createdAt = new Date().toISOString();

  let index = 0;
  for (const entity of entities) {
    if (!repo.catalog[entity]) continue;
    index++;
    onProgress?.({ phase: "export", entity, done: index - 1, total: entities.length });
    const rows = await readAll(
      repo,
      entity,
      (done) =>
        onProgress?.({
          phase: "export",
          entity,
          done: index - 1,
          total: entities.length,
          message: `${done.toLocaleString("en-IN")} rows`,
        }),
      signal
    );
    const ndjson =
      rows.map((row) => JSON.stringify(row)).join("\n") + (rows.length ? "\n" : "");
    const data = encoder.encode(ndjson);
    const file = `${entity}.ndjson`;
    entries.push({ name: file, data });
    tables.push({
      entity,
      file,
      rows: rows.length,
      checksum: checksumRows(rows),
      bytes: data.length,
    });
  }

  const manifest: BackupManifest = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    createdAt,
    schemaVersion: options.schemaVersion ?? 1,
    source: options.source ?? "SPPU EMS",
    totalRows: tables.reduce((sum, table) => sum + table.rows, 0),
    tables,
    checksum: manifestChecksum(tables),
  };
  entries.push(zipText(BACKUP_MANIFEST, JSON.stringify(manifest, null, 2)));
  onProgress?.({ phase: "done", done: entities.length, total: entities.length });
  return { bytes: createZip(entries), manifest };
}

// ---------------------------------------------------------------------------
// Verify (Restore test)
// ---------------------------------------------------------------------------

export interface BackupVerifyTable {
  entity: string;
  expected: number;
  found: number;
  checksumOk: boolean;
}

export interface BackupVerifyResult {
  ok: boolean;
  errors: string[];
  manifest?: BackupManifest;
  tables: BackupVerifyTable[];
  entries?: Map<string, string>;
}

function validateManifest(raw: unknown): { ok: boolean; errors: string[]; manifest?: BackupManifest } {
  const errors: string[] = [];
  const manifest = raw as Partial<BackupManifest> | null;
  if (!manifest || typeof manifest !== "object") {
    return { ok: false, errors: ["manifest.json is not an object"] };
  }
  if (manifest.format !== BACKUP_FORMAT) errors.push(`Unknown backup format: ${String(manifest.format)}`);
  if (typeof manifest.version !== "number" || manifest.version > BACKUP_VERSION) {
    errors.push(`Unsupported backup version: ${String(manifest.version)}`);
  }
  if (!Array.isArray(manifest.tables)) errors.push("manifest.tables is missing");
  else {
    for (const table of manifest.tables) {
      if (!table.entity || !table.file || typeof table.checksum !== "string") {
        errors.push("A manifest table entry is incomplete");
      }
    }
  }
  return errors.length ? { ok: false, errors } : { ok: true, errors, manifest: manifest as BackupManifest };
}

/** Validates a backup without touching any database ("Restore test"). */
export function verifyBackupArchive(bytes: Uint8Array): BackupVerifyResult {
  try {
    const entries = readZip(bytes);
    const manifestEntry = entries.find((entry) => entry.name === BACKUP_MANIFEST);
    if (!manifestEntry) {
      return { ok: false, errors: ["manifest.json missing from the archive"], tables: [] };
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(zipEntryText(manifestEntry));
    } catch {
      return { ok: false, errors: ["manifest.json is not valid JSON"], tables: [] };
    }
    const validation = validateManifest(parsed);
    if (!validation.ok || !validation.manifest) {
      return { ok: false, errors: validation.errors, tables: [] };
    }
    const manifest = validation.manifest;
    const errors: string[] = [];
    const tables: BackupVerifyTable[] = [];
    const texts = new Map<string, string>();

    for (const table of manifest.tables) {
      const entry = entries.find((e) => e.name === table.file);
      if (!entry) {
        errors.push(`${table.entity}: ${table.file} missing`);
        tables.push({ entity: table.entity, expected: table.rows, found: 0, checksumOk: false });
        continue;
      }
      let rows: EntityRow[] = [];
      let parseError: string | null = null;
      const text = zipEntryText(entry);
      try {
        rows = text
          .split("\n")
          .filter((line) => line.trim().length > 0)
          .map((line) => JSON.parse(line) as EntityRow);
      } catch (error) {
        parseError = error instanceof Error ? error.message : String(error);
      }
      const checksumOk = !parseError && checksumRows(rows) === table.checksum;
      if (parseError) errors.push(`${table.entity}: invalid NDJSON (${parseError})`);
      if (rows.length !== table.rows) {
        errors.push(`${table.entity}: manifest says ${table.rows} rows, archive has ${rows.length}`);
      }
      if (!checksumOk && !parseError) errors.push(`${table.entity}: checksum mismatch`);
      tables.push({ entity: table.entity, expected: table.rows, found: rows.length, checksumOk });
      texts.set(table.entity, text);
    }

    const recomputed = manifestChecksum(manifest.tables);
    if (recomputed !== manifest.checksum) {
      errors.push("Manifest checksum does not match its table list");
    }

    return {
      ok: errors.length === 0,
      errors,
      manifest,
      tables,
      entries: texts,
    };
  } catch (error) {
    return {
      ok: false,
      errors: [error instanceof Error ? error.message : String(error)],
      tables: [],
    };
  }
}

// ---------------------------------------------------------------------------
// Restore into a NEW database
// ---------------------------------------------------------------------------

function* lineChunks(text: string, chunkSize: number): Generator<string[]> {
  let start = 0;
  let chunk: string[] = [];
  while (start < text.length) {
    let end = text.indexOf("\n", start);
    if (end === -1) end = text.length;
    const line = text.slice(start, end).trim();
    if (line) chunk.push(line);
    if (chunk.length >= chunkSize) {
      yield chunk;
      chunk = [];
    }
    start = end + 1;
  }
  if (chunk.length) yield chunk;
}

export interface RestoreOptions {
  bytes: Uint8Array;
  /** Must return a repository on an EMPTY, disposable database. */
  createRepository: () => Repository;
  onProgress?: (progress: BackupProgress) => void;
  signal?: AbortSignal;
  chunkSize?: number;
}

export interface RestoreResult {
  ok: boolean;
  errors: string[];
  manifest?: BackupManifest;
  /** The verified NEW repository; only present on success. */
  repository?: Repository;
  tables: BackupVerifyTable[];
}

export async function restoreBackupArchive(
  options: RestoreOptions
): Promise<RestoreResult> {
  const { createRepository, onProgress, signal, chunkSize = 500 } = options;
  onProgress?.({ phase: "verify", done: 0, total: 1 });
  const verify = verifyBackupArchive(options.bytes);
  if (!verify.ok || !verify.manifest || !verify.entries) {
    onProgress?.({ phase: "failed", done: 0, total: 1, message: verify.errors[0] });
    return { ok: false, errors: verify.errors, manifest: verify.manifest, tables: verify.tables };
  }
  onProgress?.({ phase: "verify", done: 1, total: 1 });

  const repository = createRepository();
  const errors: string[] = [];
  const tables: BackupVerifyTable[] = [];

  try {
    let index = 0;
    for (const table of verify.manifest.tables) {
      index++;
      const text = verify.entries.get(table.entity) ?? "";
      const total = table.rows;
      let done = 0;
      for (const lines of lineChunks(text, chunkSize)) {
        if (signal?.aborted) throw new Error("Restore cancelled");
        const rows = lines.map((line) => JSON.parse(line) as EntityRow);
        await repository.importRows(table.entity, rows, {
          chunkSize: rows.length,
          audit: false,
          signal,
        });
        done += rows.length;
        onProgress?.({
          phase: "import",
          entity: table.entity,
          done: index - 1 + done / Math.max(1, total),
          total: verify.manifest.tables.length,
          message: `${table.entity}: ${done.toLocaleString("en-IN")} / ${total.toLocaleString("en-IN")}`,
        });
      }
    }

    // Verify the restored database before handing it back for the swap.
    for (const table of verify.manifest.tables) {
      onProgress?.({
        phase: "verify-target",
        entity: table.entity,
        done: 0,
        total: verify.manifest.tables.length,
      });
      const rows = await readAll(repository, table.entity);
      const checksumOk = checksumRows(rows) === table.checksum;
      if (rows.length !== table.rows) {
        errors.push(`${table.entity}: restored ${rows.length} rows, expected ${table.rows}`);
      }
      if (!checksumOk) errors.push(`${table.entity}: restored checksum mismatch`);
      tables.push({
        entity: table.entity,
        expected: table.rows,
        found: rows.length,
        checksumOk,
      });
    }
  } catch (error) {
    errors.push(error instanceof Error ? error.message : String(error));
  }

  if (errors.length > 0) {
    repository.close();
    onProgress?.({ phase: "failed", done: 0, total: 1, message: errors[0] });
    return { ok: false, errors, manifest: verify.manifest, tables };
  }

  onProgress?.({ phase: "done", done: 1, total: 1, message: "Restore verified" });
  return { ok: true, errors: [], manifest: verify.manifest, repository, tables };
}
