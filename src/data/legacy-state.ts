// src/data/legacy-state.ts
/**
 * Repository-backed persistence for the existing application state (D11).
 *
 * The old modules still work with one `DatabaseState` object. This adapter
 * stores that state through the repository instead of talking to IndexedDB
 * directly:
 *
 *   - each old collection lives in a `legacy<Store>` entity with the standard
 *     envelope (old fields are preserved verbatim; envelope-colliding fields
 *     are kept under `extra.legacy`),
 *   - scalars + college profile live in `appSetting`,
 *   - saves are incremental (unchanged row objects are skipped by reference),
 *   - rows removed from the old state are SOFT deleted (never destroyed).
 */

import { hashKey, stableHash } from "@/lib/db/diff";
import {
  ENTITIES,
  ENTITY_BY_FIELD,
  type DatabaseState,
  type EntityField,
} from "@/lib/db/schema";
import { LEGACY_COLLECTIONS, REGISTRY } from "./registry";
import type { Actor, EntityRow, QueryPage, Repository } from "./repository";
import { isEnvelopeKey } from "./envelope";
import { canonicalJson, fromLegacyEnvelope } from "./migration";

export const LEGACY_SCALARS_KEY = "cfg:scalars";
export const LEGACY_PROFILE_KEY = "cfg:collegeProfile";

const STORE_TO_ENTITY = new Map(
  LEGACY_COLLECTIONS.map((collection) => [collection.oldStore, collection.entity])
);

/** Old collection field (== old store name) for every legacy entity. */
const ENTITY_TO_STORE = new Map(
  LEGACY_COLLECTIONS.map((collection) => [collection.entity, collection.oldStore])
);

let actor: Actor = { name: "Exam Clerk", role: "Exam Clerk" };
export function setLegacyStateActor(next: Actor): void {
  actor = next;
}

interface SnapshotRow {
  id: string;
  ref: unknown;
  canonical: string;
}

/** entity -> natural key -> row currently stored. */
const snapshots = new Map<string, Map<string, SnapshotRow>>();
let snapshotsReady = false;
let snapshotsOwner: Repository | null = null;

/** Snapshots belong to exactly one repository (restore swaps the repo). */
function ensureOwner(repo: Repository): void {
  if (snapshotsOwner === repo) return;
  snapshots.clear();
  snapshotsReady = false;
  snapshotsOwner = repo;
}

function keyOf(store: string, row: unknown): string {
  const field = store as EntityField;
  const def = ENTITY_BY_FIELD.get(field);
  const natural = def?.keyOf(row) || "";
  return natural || hashKey(row);
}

function splitEnvelope(row: Record<string, unknown>): {
  data: Record<string, unknown>;
  legacy: Record<string, unknown>;
} {
  const data: Record<string, unknown> = {};
  const legacy: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) {
    if (isEnvelopeKey(key)) legacy[key] = value;
    else data[key] = value;
  }
  return { data, legacy };
}

async function readActive(repo: Repository, entity: string): Promise<EntityRow[]> {
  const rows: EntityRow[] = [];
  let cursor: string | null = null;
  do {
    const page: QueryPage<EntityRow> = await repo.query(entity, { limit: 5000, cursor });
    rows.push(...page.rows);
    cursor = page.nextCursor;
  } while (cursor);
  return rows;
}

function seedSnapshots(rowsByEntity: Map<string, EntityRow[]>): void {
  snapshots.clear();
  for (const [entity, rows] of rowsByEntity) {
    const map = new Map<string, SnapshotRow>();
    const store = ENTITY_TO_STORE.get(entity) ?? entity;
    const seen = new Map<string, number>();
    for (const row of rows) {
      const old = fromLegacyEnvelope(row).row;
      const base = keyOf(store, old);
      const count = seen.get(base) ?? 0;
      seen.set(base, count + 1);
      const key = count === 0 ? base : `${base}~${count}`;
      map.set(key, { id: row.id, ref: old, canonical: canonicalJson(old) });
    }
    snapshots.set(entity, map);
  }
  snapshotsReady = true;
}

/** Loads the old application state from the repository (null when empty). */
export async function loadLegacyState(
  repo: Repository
): Promise<DatabaseState | null> {
  ensureOwner(repo);
  const scalars = await repo.get<EntityRow>("appSetting", LEGACY_SCALARS_KEY);
  const profile = await repo.get<EntityRow>("appSetting", LEGACY_PROFILE_KEY);
  const rowsByEntity = new Map<string, EntityRow[]>();
  const collections: Record<string, unknown[]> = {};
  let anyRows = false;

  for (const collection of LEGACY_COLLECTIONS) {
    const rows = await readActive(repo, collection.entity);
    rowsByEntity.set(collection.entity, rows);
    collections[collection.oldStore] = rows.map((row) => fromLegacyEnvelope(row).row);
    if (rows.length) anyRows = true;
  }

  // A previous save already recorded rows in the snapshot; a fresh load seeds
  // it from what is actually stored.
  seedSnapshots(rowsByEntity);

  if (!anyRows && !scalars && !profile) return null;

  const scalarValues = (scalars?.value ?? {}) as Record<string, unknown>;
  const state = {
    ...scalarValues,
    ...collections,
    collegeProfile: profile?.value,
  } as unknown as DatabaseState;

  for (const def of ENTITIES) {
    const value = (state as unknown as Record<string, unknown>)[def.field];
    if (!Array.isArray(value)) {
      (state as unknown as Record<string, unknown>)[def.field] = [];
    }
  }
  return state;
}

export interface SaveLegacyResult {
  written: number;
  removed: number;
}

/**
 * Writes the old application state through the repository.
 * Only changed rows are written; removed rows are soft-deleted.
 */
export async function saveLegacyState(
  repo: Repository,
  state: DatabaseState
): Promise<SaveLegacyResult> {
  ensureOwner(repo);
  if (!snapshotsReady) await loadLegacyState(repo);
  let written = 0;
  let removed = 0;

  for (const collection of LEGACY_COLLECTIONS) {
    const store = collection.oldStore;
    const entity = collection.entity;
    const rows = ((state as unknown as Record<string, unknown[]>)[store] ?? []) as unknown[];
    const previous = snapshots.get(entity) ?? new Map<string, SnapshotRow>();
    const next = new Map<string, SnapshotRow>();
    const writes: EntityRow[] = [];
    const seen = new Map<string, number>();

    for (const row of rows) {
      const old = (row ?? {}) as Record<string, unknown>;
      const base = keyOf(store, old);
      const count = seen.get(base) ?? 0;
      seen.set(base, count + 1);
      const key = count === 0 ? base : `${base}~${count}`;
      const existing = previous.get(key);

      if (existing && existing.ref === old) {
        next.set(key, existing);
        continue;
      }
      const canonical = canonicalJson(old);
      if (existing && existing.canonical === canonical) {
        next.set(key, { ...existing, ref: old });
        continue;
      }

      const { data, legacy } = splitEnvelope(old);
      const id = existing?.id ?? `L:${store}:${base}`;
      writes.push({
        ...data,
        id,
        extra: {
          legacyKey: base,
          legacyStore: store,
          legacy,
        },
      } as unknown as EntityRow);
      next.set(key, { id, ref: old, canonical });
    }

    if (writes.length) {
      await repo.bulkPut(entity, writes, {
        chunkSize: 500,
        actor,
        audit: {
          summary: `Saved ${writes.length} ${store} row(s) from the exam workspace`,
        },
      });
      written += writes.length;
    }

    const removedIds = [...previous.entries()]
      .filter(([key]) => !next.has(key))
      .map(([, value]) => value.id);
    for (const id of removedIds) {
      await repo.softDelete(entity, id, {
        actor,
        audit: { summary: `Row removed from ${store} workspace (recoverable)` },
      });
      removed++;
    }
    snapshots.set(entity, next);
  }

  // Scalars + college profile (small config singletons).
  const scalars = {
    academicYear: state.academicYear,
    examSession: state.examSession,
    slot: state.slot,
    examDate: state.examDate,
    lastSavedAt: state.lastSavedAt,
  };
  const storedScalars = await repo.get<EntityRow>("appSetting", LEGACY_SCALARS_KEY);
  if (canonicalJson(storedScalars?.value) !== canonicalJson(scalars)) {
    await repo.put(
      "appSetting",
      { id: LEGACY_SCALARS_KEY, key: "scalars", value: scalars },
      { actor }
    );
  }
  if (state.collegeProfile) {
    const storedProfile = await repo.get<EntityRow>("appSetting", LEGACY_PROFILE_KEY);
    if (canonicalJson(storedProfile?.value) !== canonicalJson(state.collegeProfile)) {
      await repo.put(
        "appSetting",
        {
          id: LEGACY_PROFILE_KEY,
          key: "collegeProfile",
          value: state.collegeProfile,
        },
        { actor }
      );
    }
  }

  return { written, removed };
}

/** User-confirmed reset: soft-deletes everything and drops the config. */
export async function resetLegacyState(repo: Repository): Promise<void> {
  ensureOwner(repo);
  for (const collection of LEGACY_COLLECTIONS) {
    const rows = await readActive(repo, collection.entity);
    if (!rows.length) continue;
    await repo.transaction([collection.entity], async (tx) => {
      for (const row of rows) {
        await tx.softDelete(collection.entity, row.id, {
          actor,
          audit: { summary: `Reset ${collection.oldStore} (recoverable)` },
        });
      }
    });
  }
  for (const key of [LEGACY_SCALARS_KEY, LEGACY_PROFILE_KEY]) {
    const row = await repo.get<EntityRow>("appSetting", key);
    if (row) {
      await repo.softDelete("appSetting", row.id, {
        actor,
        audit: { summary: `Reset config ${key}` },
      });
    }
  }
  snapshots.clear();
  snapshotsReady = false;
}

/** Row counts per legacy store, for the storage health panel. */
export async function legacyStateStats(
  repo: Repository
): Promise<Array<{ store: string; count: number }>> {
  const out: Array<{ store: string; count: number }> = [];
  for (const collection of LEGACY_COLLECTIONS) {
    out.push({
      store: collection.oldStore,
      count: await repo.count(collection.entity),
    });
  }
  out.push({ store: "config", count: await repo.count("appSetting") });
  return out.sort((a, b) => a.store.localeCompare(b.store));
}

/** Deterministic id for a migrated legacy row (used by tests + migration). */
export function legacyIdFor(store: string, row: unknown): string {
  return `L:${store}:${keyOf(store, row)}`;
}

/** Short fingerprint of the whole old state (migration verification helper). */
export function legacyStateFingerprint(state: DatabaseState): string {
  const parts: string[] = [];
  for (const collection of LEGACY_COLLECTIONS) {
    const rows = ((state as unknown as Record<string, unknown[]>)[collection.oldStore] ?? []) as unknown[];
    parts.push(
      `${collection.oldStore}:${rows.length}:${stableHash(rows.map((row) => canonicalJson(row)).sort().join("|"))}`
    );
  }
  return stableHash(parts.join("\n"));
}

/** Registered legacy entity for an old store name. */
export function legacyEntityFor(store: string): string | undefined {
  return STORE_TO_ENTITY.get(store);
}

/** Registry label for a legacy store. */
export function legacyLabelFor(store: string): string {
  const entity = STORE_TO_ENTITY.get(store);
  return entity ? (REGISTRY[entity]?.label.en ?? store) : store;
}
