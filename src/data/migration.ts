// src/data/migration.ts
/**
 * Safe migration from the old database (D4).
 *
 * The old database is opened READ-ONLY by the adapter and is never written,
 * renamed or deleted here. Every old collection is copied in chunks into the
 * new repository, then verified per collection:
 *
 *   - record count equal,
 *   - checksum over sorted (old primary key + canonical row JSON) equal.
 *
 * If any verification fails the report is `ok: false`; the caller keeps using
 * the old database and shows the red banner. The old database remains until
 * the operator deletes it manually (typed confirmation).
 */

import { stableHash } from "@/lib/db/diff";
import { isEnvelopeKey } from "./envelope";
import {
  LEGACY_COLLECTIONS,
  type LegacyCollectionDef,
} from "./registry";
import type { EntityRow, Repository } from "./repository";

/** Bump when the migration algorithm or mapping changes. */
export const MIGRATION_VERSION = 1;

// ---------------------------------------------------------------------------
// Ports
// ---------------------------------------------------------------------------

export interface SourceRow {
  key: string;
  row: unknown;
}

export interface MigrationSource {
  name: string;
  stores(): Promise<string[]>;
  count(store: string): Promise<number>;
  readChunk(store: string, offset: number, limit: number): Promise<SourceRow[]>;
  readConfig(key: string): Promise<unknown | undefined>;
  /** Legacy v1 whole-state blob, if the old database still has one. */
  readLegacyBlob?(): Promise<Record<string, unknown> | null>;
  close?(): void;
}

export type MigrationPhase =
  | "start"
  | "copy"
  | "verify"
  | "finish"
  | "skip"
  | "fail";

export interface MigrationProgress {
  phase: MigrationPhase;
  collection?: string;
  done: number;
  total: number;
  message?: string;
}

export interface CollectionReport {
  collection: string;
  entity: string;
  sourceCount: number;
  targetCount: number;
  sourceChecksum: string;
  targetChecksum: string;
  ok: boolean;
  durationMs: number;
}

export interface ConfigReport {
  key: string;
  migrated: boolean;
  ok: boolean;
  note?: string;
}

export interface MigrationReport {
  ok: boolean;
  skipped: boolean;
  reason?: string;
  source: string;
  target: string;
  version: number;
  startedAt: string;
  durationMs: number;
  collections: CollectionReport[];
  config: ConfigReport[];
  checksum: string;
}

export interface MigrationOptions {
  source: MigrationSource;
  repo: Repository;
  targetName?: string;
  chunkSize?: number;
  onProgress?: (progress: MigrationProgress) => void;
  actor?: string;
  now?: () => string;
  /** Persist the report (migrationLog + audit + schemaMigration). */
  writeReport?: boolean;
  collections?: LegacyCollectionDef[];
  configKeys?: string[];
  signal?: AbortSignal;
}

// ---------------------------------------------------------------------------
// Canonical JSON + checksums
// ---------------------------------------------------------------------------

/** Deterministic JSON: object keys sorted, undefined dropped like JSON. */
export function canonicalJson(value: unknown): string {
  if (value === undefined) return "null";
  if (value === null || typeof value !== "object") return JSON.stringify(value) ?? "null";
  if (Array.isArray(value)) {
    return `[${value.map((v) => canonicalJson(v)).join(",")}]`;
  }
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => a.localeCompare(b));
  return `{${entries
    .map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`)
    .join(",")}}`;
}

/** Checksum over entries sorted by key: key + canonical row JSON. */
export function checksumEntries(entries: SourceRow[]): string {
  const sorted = [...entries].sort((a, b) => a.key.localeCompare(b.key));
  return stableHash(sorted.map((e) => `${e.key}:${canonicalJson(e.row)}`).join("\n"));
}

export interface VerifyInput {
  sourceEntries: SourceRow[];
  targetEntries: SourceRow[];
}

export interface VerifyResult {
  sourceCount: number;
  targetCount: number;
  sourceChecksum: string;
  targetChecksum: string;
  ok: boolean;
}

export function verifyCollection(input: VerifyInput): VerifyResult {
  const sourceChecksum = checksumEntries(input.sourceEntries);
  const targetChecksum = checksumEntries(input.targetEntries);
  return {
    sourceCount: input.sourceEntries.length,
    targetCount: input.targetEntries.length,
    sourceChecksum,
    targetChecksum,
    ok:
      input.sourceEntries.length === input.targetEntries.length &&
      sourceChecksum === targetChecksum,
  };
}

// ---------------------------------------------------------------------------
// Legacy row <-> envelope mapping
// ---------------------------------------------------------------------------

export const legacyRowId = (store: string, key: string): string =>
  `L:${store}:${key}`;

export interface LegacyEnvelopeOptions {
  now: string;
  actor: string;
}

/**
 * Wraps an old row in the standard envelope WITHOUT losing data: any old
 * field that collides with an envelope name (id, createdAt, …) is preserved
 * under `extra.legacy`, and the old store/key is kept for verification.
 */
export function toLegacyEnvelope(
  store: string,
  entry: SourceRow,
  options: LegacyEnvelopeOptions
): EntityRow {
  const row = (entry.row ?? {}) as Record<string, unknown>;
  const collisions: Record<string, unknown> = {};
  const payload: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) {
    if (isEnvelopeKey(key)) collisions[key] = value;
    else payload[key] = value;
  }
  return {
    ...payload,
    id: legacyRowId(store, entry.key),
    createdAt: options.now,
    createdBy: options.actor,
    updatedAt: options.now,
    updatedBy: options.actor,
    rev: 1,
    deletedAt: null,
    extra: {
      legacyKey: entry.key,
      legacyStore: store,
      legacy: collisions,
    },
  };
}

/** Rebuilds the old row (and old key) from a stored envelope. */
export function fromLegacyEnvelope(stored: EntityRow): SourceRow {
  const extra = (stored.extra ?? {}) as Record<string, unknown>;
  const legacy = (extra.legacy ?? {}) as Record<string, unknown>;
  const row: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(stored)) {
    if (!isEnvelopeKey(key)) row[key] = value;
  }
  return {
    key: String(extra.legacyKey ?? stored.id),
    row: { ...row, ...legacy },
  };
}

// ---------------------------------------------------------------------------
// Migration runner
// ---------------------------------------------------------------------------

const DEFAULT_CONFIG_KEYS = ["scalars", "collegeProfile", "schema", "backupDir"];

async function readAllTarget(
  repo: Repository,
  entity: string
): Promise<SourceRow[]> {
  const out: SourceRow[] = [];
  let cursor: string | null = null;
  do {
    const page: { rows: EntityRow[]; nextCursor: string | null } = await repo.query(entity, {
      includeDeleted: true,
      limit: 10_000,
      cursor,
    });
    out.push(...page.rows.map(fromLegacyEnvelope));
    cursor = page.nextCursor;
  } while (cursor);
  return out;
}

async function sourceEntries(
  source: MigrationSource,
  store: string,
  chunkSize: number,
  signal?: AbortSignal
): Promise<SourceRow[]> {
  const total = await source.count(store);
  const entries: SourceRow[] = [];
  for (let offset = 0; offset < total; offset += chunkSize) {
    if (signal?.aborted) throw new Error("Migration cancelled");
    const chunk = await source.readChunk(store, offset, chunkSize);
    if (chunk.length === 0) break;
    entries.push(...chunk);
  }
  return entries;
}

/**
 * Runs the whole migration. Never touches the source database.
 * Fresh install (nothing to migrate) resolves with `skipped: true`.
 */
export async function runMigration(
  options: MigrationOptions
): Promise<MigrationReport> {
  const {
    source,
    repo,
    targetName = "SPPU_EMS_V2",
    chunkSize = 500,
    onProgress,
    actor = "migration",
    now = () => new Date().toISOString(),
    writeReport = true,
    collections = LEGACY_COLLECTIONS,
    configKeys = DEFAULT_CONFIG_KEYS,
    signal,
  } = options;

  const startedAt = now();
  const t0 = Date.now();
  const progress = (p: MigrationProgress) => onProgress?.(p);

  progress({ phase: "start", done: 0, total: 0, message: `Reading ${source.name}` });

  // Already migrated? The versioned migrations table is authoritative.
  const applied = await repo.query("schemaMigration", {
    filters: [{ field: "version", op: "eq", value: MIGRATION_VERSION }],
  });
  if (applied.total > 0) {
    const report: MigrationReport = {
      ok: true,
      skipped: true,
      reason: `Migration version ${MIGRATION_VERSION} already applied`,
      source: source.name,
      target: targetName,
      version: MIGRATION_VERSION,
      startedAt,
      durationMs: Date.now() - t0,
      collections: [],
      config: [],
      checksum: "",
    };
    progress({ phase: "skip", done: 0, total: 0, message: report.reason });
    return report;
  }

  const sourceStores = await source.stores();
  const byOldStore = new Map(collections.map((c) => [c.oldStore, c]));
  const known = sourceStores.filter((store) => byOldStore.has(store));

  // Count everything first so a fresh install skips cheaply.
  const totals = new Map<string, number>();
  let grandTotal = 0;
  for (const store of known) {
    const n = await source.count(store);
    totals.set(store, n);
    grandTotal += n;
  }

  const legacyBlob = grandTotal === 0 ? (await source.readLegacyBlob?.()) ?? null : null;

  // Fresh install: nothing to migrate.
  if (grandTotal === 0 && !legacyBlob) {
    const report: MigrationReport = {
      ok: true,
      skipped: true,
      reason: "Fresh install — nothing to migrate",
      source: source.name,
      target: targetName,
      version: MIGRATION_VERSION,
      startedAt,
      durationMs: Date.now() - t0,
      collections: [],
      config: [],
      checksum: "",
    };
    progress({ phase: "skip", done: 0, total: 0, message: report.reason });
    return report;
  }

  const collectionReports: CollectionReport[] = [];
  let overallOk = true;

  for (const store of known) {
    if (signal?.aborted) break;
    const def = byOldStore.get(store)!;
    const c0 = Date.now();
    const total = totals.get(store) ?? 0;
    progress({ phase: "copy", collection: store, done: 0, total });

    const entries = await sourceEntries(source, store, chunkSize, signal);
    const envelopes = entries.map((entry) =>
      toLegacyEnvelope(store, entry, { now: now(), actor })
    );

    await repo.importRows(def.entity, envelopes, {
      chunkSize,
      audit: false,
      signal,
      onProgress: (done) =>
        progress({ phase: "copy", collection: store, done, total }),
    });

    progress({ phase: "verify", collection: store, done: total, total });
    const targetEntries = await readAllTarget(repo, def.entity);
    const verify = verifyCollection({ sourceEntries: entries, targetEntries });

    collectionReports.push({
      collection: store,
      entity: def.entity,
      ...verify,
      durationMs: Date.now() - c0,
    });
    if (!verify.ok) overallOk = false;
  }

  // Legacy single-blob fallback: only when the per-entity stores were empty.
  if (legacyBlob && collectionReports.length === 0) {
    for (const [store, value] of Object.entries(legacyBlob)) {
      const def = byOldStore.get(store);
      if (!def || !Array.isArray(value)) continue;
      const c0 = Date.now();
      const entries: SourceRow[] = value.map((row, i) => ({
        key: String(i),
        row,
      }));
      const envelopes = entries.map((entry) =>
        toLegacyEnvelope(store, entry, { now: now(), actor })
      );
      progress({ phase: "copy", collection: store, done: 0, total: entries.length });
      await repo.importRows(def.entity, envelopes, { chunkSize, audit: false, signal });
      const targetEntries = await readAllTarget(repo, def.entity);
      const verify = verifyCollection({ sourceEntries: entries, targetEntries });
      collectionReports.push({
        collection: store,
        entity: def.entity,
        ...verify,
        durationMs: Date.now() - c0,
      });
      if (!verify.ok) overallOk = false;
    }
  }

  // Config singletons (scalars, college profile, schema marker, backup dir).
  const configReports: ConfigReport[] = [];
  for (const key of configKeys) {
    if (signal?.aborted) break;
    const value = await source.readConfig(key);
    if (value === undefined) continue;
    const id = `cfg:${key}`;
    try {
      await repo.put(
        "appSetting",
        { id, key, value },
        { actor: { name: actor }, audit: { summary: `Migration: config ${key}` } }
      );
      const stored = await repo.get<EntityRow>("appSetting", id);
      const ok =
        stored?.key === key &&
        (typeof value === "object" && value !== null
          ? canonicalJson(stored?.value) === canonicalJson(value)
          : stored?.value === value);
      configReports.push({ key, migrated: true, ok });
      if (!ok) overallOk = false;
    } catch (error) {
      configReports.push({
        key,
        migrated: false,
        ok: false,
        note: error instanceof Error ? error.message : String(error),
      });
      overallOk = false;
    }
  }

  const report: MigrationReport = {
    ok: overallOk,
    skipped: false,
    source: source.name,
    target: targetName,
    version: MIGRATION_VERSION,
    startedAt,
    durationMs: Date.now() - t0,
    collections: collectionReports,
    config: configReports,
    checksum: checksumEntries(
      collectionReports.map((c) => ({
        key: c.collection,
        row: { source: c.sourceChecksum, target: c.targetChecksum, ok: c.ok },
      }))
    ),
  };

  if (writeReport) {
    const at = now();
    await repo.put(
      "migrationLog",
      {
        source: report.source,
        target: report.target,
        status: report.ok ? "OK" : "FAILED",
        counts: Object.fromEntries(
          report.collections.map((c) => [c.collection, c.sourceCount])
        ),
        checksums: Object.fromEntries(
          report.collections.map((c) => [c.collection, c.sourceChecksum])
        ),
        durationMs: report.durationMs,
        message: report.ok
          ? `Migrated ${report.collections.length} collection(s)`
          : "Verification failed — old database kept active",
        at,
      },
      { actor: { name: actor } }
    );
    await repo.put(
      "auditLog",
      {
        timestamp: at,
        user: actor,
        action: "MIGRATE",
        entity: "database",
        summary: report.ok
          ? `Migration OK: ${report.collections.map((c) => `${c.collection}=${c.sourceCount}`).join(", ")}`
          : `Migration FAILED verification: ${report.collections.filter((c) => !c.ok).map((c) => c.collection).join(", ")}`,
        after: report.collections.map((c) => ({
          collection: c.collection,
          sourceCount: c.sourceCount,
          targetCount: c.targetCount,
          ok: c.ok,
        })),
      },
      { actor: { name: actor } }
    );
    if (report.ok) {
      await repo.put(
        "schemaMigration",
        {
          id: `schema:${MIGRATION_VERSION}`,
          version: MIGRATION_VERSION,
          appliedAt: at,
          checksum: report.checksum,
          description: `Data migration ${report.source} -> ${report.target}`,
        },
        { actor: { name: actor } }
      );
    }
  }

  progress({
    phase: report.ok ? "finish" : "fail",
    done: grandTotal,
    total: grandTotal,
    message: report.ok
      ? "Migration verified"
      : "Migration verification failed — old database kept active",
  });
  return report;
}

/** True when the operator may delete the old database (typed confirm in UI). */
export function canDeleteOldDatabase(migrationOk: boolean): boolean {
  return migrationOk;
}
