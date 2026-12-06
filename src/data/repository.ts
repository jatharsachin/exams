// src/data/repository.ts
/**
 * Storage-agnostic repository layer.
 *
 * Every module talks to THIS interface only — never to Dexie / IndexedDB
 * directly. The IndexedDB implementation lives in `dexie-driver.ts`; an
 * in-memory driver backs the unit tests (and is used when IndexedDB is not
 * available). Swapping the engine means writing one new StorageDriver.
 *
 * Records carry a standard envelope (D3):
 *   id, createdAt, createdBy, updatedAt, updatedBy, rev, deletedAt,
 *   sessionId (when scoped), extra (admin-defined custom fields).
 *
 * Safety guarantees enforced here, not in the UI:
 *   - optimistic `rev` check on update/put (stale edits are rejected),
 *   - unique-key checks from the entity registry,
 *   - zod validation from the entity registry,
 *   - soft delete / restore (nothing is hard-deleted),
 *   - a global audit entry written in the SAME transaction as the change.
 */

import { ulid } from "ulid";
import type { ZodType } from "zod";

// ---------------------------------------------------------------------------
// Envelope
// ---------------------------------------------------------------------------

export interface RecordEnvelope {
  /** ULID primary key. */
  id: string;
  createdAt: string;
  createdBy: string;
  updatedAt: string;
  updatedBy: string;
  /** Integer, incremented on every change. */
  rev: number;
  /** Soft delete marker (ISO timestamp) or null. */
  deletedAt?: string | null;
  /** Exam session scope for session-scoped entities. */
  sessionId?: string | null;
  /** Admin-defined custom fields (no schema migration needed). */
  extra?: Record<string, unknown>;
}

export type EntityRow = RecordEnvelope & Record<string, unknown>;

export type EnvelopeDraft = Partial<RecordEnvelope>;

export const ENVELOPE_KEYS: ReadonlyArray<keyof RecordEnvelope> = [
  "id",
  "createdAt",
  "createdBy",
  "updatedAt",
  "updatedBy",
  "rev",
  "deletedAt",
  "sessionId",
  "extra",
];

// ---------------------------------------------------------------------------
// Actor + audit
// ---------------------------------------------------------------------------

export interface Actor {
  id?: string;
  name: string;
  role?: string;
}

export const SYSTEM_ACTOR: Actor = { name: "system" };

export type AuditAction =
  | "CREATE"
  | "UPDATE"
  | "DELETE"
  | "RESTORE"
  | "IMPORT"
  | "EXPORT"
  | "MIGRATE"
  | "MERGE";

export interface AuditEntry {
  id: string;
  timestamp: string;
  user: string;
  role?: string;
  action: AuditAction;
  entity: string;
  entityId?: string;
  summary: string;
  before?: unknown;
  after?: unknown;
}

export interface AuditOptions {
  action?: AuditAction;
  summary?: string;
  /** Store before/after snapshots (default: true for single writes). */
  snapshots?: boolean;
}

// ---------------------------------------------------------------------------
// Entity metadata (supplied by the registry, D2)
// ---------------------------------------------------------------------------

export interface EntityMeta {
  /** Store / entity name, e.g. "student". */
  name: string;
  /** Validates the domain payload (envelope is added by the repository). */
  schema: ZodType;
  /** Dexie-style indexes: "prnNumber", "[sessionId+prnNumber]". */
  indexes: string[];
  /** Unique key groups, e.g. [["prnNumber"]], [["patternCode","code"]]. */
  uniqueKeys?: string[][];
  /** Session-scoped rows carry the session in the envelope. */
  sessionScoped?: boolean;
}

export type Catalog = Record<string, EntityMeta>;

// ---------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------

export type RepositoryErrorCode =
  | "NOT_FOUND"
  | "CONFLICT"
  | "DUPLICATE"
  | "VALIDATION"
  | "UNKNOWN_ENTITY"
  | "ABORTED";

export class RepositoryError extends Error {
  constructor(
    public readonly code: RepositoryErrorCode,
    message: string
  ) {
    super(message);
    this.name = "RepositoryError";
  }
}

export class NotFoundError extends RepositoryError {
  constructor(entity: string, id: string) {
    super("NOT_FOUND", `${entity} ${id} was not found`);
    this.name = "NotFoundError";
  }
}

export class ConflictError extends RepositoryError {
  constructor(
    entity: string,
    id: string,
    public readonly expectedRev: number,
    public readonly currentRev: number,
    public readonly current?: EntityRow
  ) {
    super(
      "CONFLICT",
      `Stale edit rejected: ${entity} ${id} is at rev ${currentRev}, you edited rev ${expectedRev}. Reload the record and re-apply your change.`
    );
    this.name = "ConflictError";
  }
}

export class DuplicateKeyError extends RepositoryError {
  constructor(
    entity: string,
    public readonly fields: string[],
    public readonly value: unknown
  ) {
    super(
      "DUPLICATE",
      `${entity}: a record with ${fields.join(" + ")} = ${String(value)} already exists`
    );
    this.name = "DuplicateKeyError";
  }
}

export class ValidationError extends RepositoryError {
  constructor(
    entity: string,
    public readonly issues: unknown
  ) {
    super(
      "VALIDATION",
      `${entity}: record failed validation — ${JSON.stringify(issues)}`
    );
    this.name = "ValidationError";
  }
}

// ---------------------------------------------------------------------------
// Query
// ---------------------------------------------------------------------------

export type FilterOp =
  | "eq"
  | "startsWith"
  | "contains"
  | "gt"
  | "gte"
  | "lt"
  | "lte"
  | "in"
  /** Field is present and not empty (e.g. deletedAt for the recycle bin). */
  | "exists";

export interface QueryFilter {
  field: string;
  op?: FilterOp;
  /** Not needed by the `exists` operator. */
  value?: unknown;
}

export interface QueryPlan {
  filters: QueryFilter[];
  search?: { fields: string[]; term: string; mode: "prefix" | "contains" };
  sort?: { field: string; direction: "asc" | "desc" };
  offset: number;
  limit: number;
  includeDeleted: boolean;
}

export interface QueryOptions {
  filters?: QueryFilter[];
  search?: { fields: string[]; term: string; mode?: "prefix" | "contains" };
  sort?: { field: string; direction?: "asc" | "desc" };
  limit?: number;
  offset?: number;
  /** Opaque cursor from a previous page (offset based). */
  cursor?: string | null;
  includeDeleted?: boolean;
}

export interface QueryPage<T> {
  rows: T[];
  total: number;
  nextCursor: string | null;
}

export interface QueryResult {
  rows: EntityRow[];
  total: number;
}

export const DEFAULT_LIMIT = 100;
export const MAX_LIMIT = 10_000;

export function compileQuery(options: QueryOptions = {}): QueryPlan {
  const offset =
    options.cursor !== undefined && options.cursor !== null
      ? decodeCursor(options.cursor)
      : Math.max(0, options.offset ?? 0);
  const limit = Math.min(
    MAX_LIMIT,
    Math.max(0, options.limit ?? DEFAULT_LIMIT)
  );
  return {
    filters: options.filters ?? [],
    search: options.search && options.search.term
      ? {
          fields: options.search.fields,
          term: options.search.term,
          mode: options.search.mode ?? "prefix",
        }
      : undefined,
    sort: options.sort
      ? { field: options.sort.field, direction: options.sort.direction ?? "asc" }
      : undefined,
    offset,
    limit,
    includeDeleted: options.includeDeleted ?? false,
  };
}

export function encodeCursor(offset: number): string {
  return `o:${offset}`;
}

export function decodeCursor(cursor: string): number {
  const parsed = cursor.startsWith("o:") ? Number(cursor.slice(2)) : Number(cursor);
  return Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : 0;
}

const normalise = (value: unknown): string =>
  value === undefined || value === null ? "" : String(value).toLowerCase();

export function matchesFilter(row: EntityRow, filter: QueryFilter): boolean {
  const value = row[filter.field];
  const op = filter.op ?? "eq";
  switch (op) {
    case "eq":
      return value === filter.value || String(value) === String(filter.value);
    case "startsWith":
      return normalise(value).startsWith(normalise(filter.value));
    case "contains":
      return normalise(value).includes(normalise(filter.value));
    case "gt":
      return (value as number) > (filter.value as number);
    case "gte":
      return (value as number) >= (filter.value as number);
    case "lt":
      return (value as number) < (filter.value as number);
    case "lte":
      return (value as number) <= (filter.value as number);
    case "in":
      return Array.isArray(filter.value)
        ? filter.value.some((v) => String(v) === String(value))
        : false;
    case "exists":
      return value !== undefined && value !== null && value !== "";
    default:
      return false;
  }
}

export function matchesPlan(row: EntityRow, plan: QueryPlan): boolean {
  if (!plan.includeDeleted && row.deletedAt) return false;
  if (!plan.filters.every((f) => matchesFilter(row, f))) return false;
  if (plan.search) {
    const term = normalise(plan.search.term);
    const hit = plan.search.fields.some((field) => {
      const value = normalise(row[field]);
      return plan.search!.mode === "prefix"
        ? value.startsWith(term)
        : value.includes(term);
    });
    if (!hit) return false;
  }
  return true;
}

export function compareRows(
  a: EntityRow,
  b: EntityRow,
  field: string,
  direction: "asc" | "desc"
): number {
  const av = a[field];
  const bv = b[field];
  let result: number;
  if (typeof av === "number" && typeof bv === "number") result = av - bv;
  else result = String(av ?? "").localeCompare(String(bv ?? ""), "en");
  if (result === 0) result = a.id.localeCompare(b.id);
  return direction === "desc" ? -result : result;
}

// ---------------------------------------------------------------------------
// Storage driver contract
// ---------------------------------------------------------------------------

export interface RawPut {
  id: string;
  row: EntityRow;
}

export interface StorageDriver {
  read(entity: string, id: string): Promise<EntityRow | null>;
  readMany(entity: string, ids: string[]): Promise<EntityRow[]>;
  /** Atomic write of rows + deletes (must run inside the ambient tx). */
  write(entity: string, puts: RawPut[], deletes: string[]): Promise<void>;
  query(entity: string, plan: QueryPlan, meta: EntityMeta): Promise<QueryResult>;
  count(entity: string, plan: QueryPlan, meta: EntityMeta): Promise<number>;
  /** Runs fn inside one storage transaction over `scope` tables. */
  transaction<T>(scope: string[], fn: () => Promise<T>): Promise<T>;
  /** Subscribe to writes on an entity; returns unsubscribe. */
  live(entity: string, onChange: () => void): () => void;
  /** Reactively evaluate a query against the driver's change feed. */
  liveValue<T>(fn: () => Promise<T>, onValue: (value: T) => void): () => void;
  close?(): void;
}

// ---------------------------------------------------------------------------
// Repository contract
// ---------------------------------------------------------------------------

export interface WriteOptions {
  actor?: Actor;
  /** Reject the write when the stored row is not at this rev. */
  expectedRev?: number;
  sessionId?: string | null;
  audit?: AuditOptions;
  /** Allow writing over a soft-deleted row. */
  allowDeleted?: boolean;
}

export interface BulkWriteOptions extends WriteOptions {
  chunkSize?: number;
  onProgress?: (done: number, total: number) => void;
  signal?: AbortSignal;
}

export interface BulkWriteResult {
  inserted: number;
  updated: number;
  total: number;
}

export interface TransactionContext {
  get<T = EntityRow>(entity: string, id: string): Promise<T | null>;
  put<T = EntityRow>(
    entity: string,
    row: Partial<T> & EnvelopeDraft,
    options?: WriteOptions
  ): Promise<T & EntityRow>;
  update<T = EntityRow>(
    entity: string,
    id: string,
    patch: Partial<T>,
    options?: WriteOptions
  ): Promise<T & EntityRow>;
  softDelete(entity: string, id: string, options?: WriteOptions): Promise<void>;
  restore(entity: string, id: string, options?: WriteOptions): Promise<void>;
  writeAudit(
    entry: Omit<AuditEntry, "id" | "timestamp"> & { timestamp?: string }
  ): Promise<AuditEntry>;
}

export interface Repository {
  readonly catalog: Catalog;
  meta(entity: string): EntityMeta;
  get<T = EntityRow>(
    entity: string,
    id: string,
    options?: { includeDeleted?: boolean }
  ): Promise<T | null>;
  getMany<T = EntityRow>(
    entity: string,
    ids: string[],
    options?: { includeDeleted?: boolean }
  ): Promise<T[]>;
  put<T = EntityRow>(
    entity: string,
    row: Partial<T> & EnvelopeDraft,
    options?: WriteOptions
  ): Promise<T & EntityRow>;
  bulkPut<T = EntityRow>(
    entity: string,
    rows: Array<Partial<T> & EnvelopeDraft>,
    options?: BulkWriteOptions
  ): Promise<BulkWriteResult>;
  /**
   * Writes rows preserving their envelope (createdAt, createdBy, rev, …).
   * Used ONLY by migration and backup restore into a fresh database.
   */
  importRows(
    entity: string,
    rows: EntityRow[],
    options?: BulkWriteOptions & { audit?: boolean }
  ): Promise<BulkWriteResult>;
  update<T = EntityRow>(
    entity: string,
    id: string,
    patch: Partial<T>,
    options?: WriteOptions
  ): Promise<T & EntityRow>;
  softDelete(entity: string, id: string, options?: WriteOptions): Promise<void>;
  restore(entity: string, id: string, options?: WriteOptions): Promise<void>;
  query<T = EntityRow>(entity: string, options?: QueryOptions): Promise<QueryPage<T>>;
  count(entity: string, options?: QueryOptions): Promise<number>;
  liveQuery<T = EntityRow>(
    entity: string,
    options: QueryOptions,
    onPage: (page: QueryPage<T>) => void
  ): () => void;
  transaction<T>(
    scope: string[],
    fn: (tx: TransactionContext) => Promise<T>
  ): Promise<T>;
  /** All rows (including soft-deleted) changed since an ISO timestamp. */
  exportChangesSince(
    since: string,
    entities?: string[]
  ): Promise<Record<string, EntityRow[]>>;
  /** Appends an audit entry (used by exports, prints and system actions). */
  writeAudit(
    entry: Omit<AuditEntry, "id" | "timestamp"> & { timestamp?: string }
  ): Promise<AuditEntry>;
  close(): void;
}

// ---------------------------------------------------------------------------
// Implementation
// ---------------------------------------------------------------------------

export interface RepositoryOptions {
  catalog: Catalog;
  driver: StorageDriver;
  /** Entity name that stores audit entries (default: "auditLog"). */
  auditEntity?: string;
  /** Injectable clock (tests). */
  now?: () => string;
}

/** Parses a Dexie index string: "field" or "[a+b]". */
export function indexFields(index: string): string[] {
  const trimmed = index.trim();
  if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
    return trimmed.slice(1, -1).split("+").map((s) => s.trim());
  }
  return [trimmed];
}

export class RepositoryCore implements Repository {
  readonly catalog: Catalog;
  private readonly driver: StorageDriver;
  private readonly auditEntity: string;
  private readonly now: () => string;

  constructor(options: RepositoryOptions) {
    this.catalog = options.catalog;
    this.driver = options.driver;
    this.auditEntity = options.auditEntity ?? "auditLog";
    this.now = options.now ?? (() => new Date().toISOString());
  }

  meta(entity: string): EntityMeta {
    const meta = this.catalog[entity];
    if (!meta) throw new RepositoryError("UNKNOWN_ENTITY", `Unknown entity: ${entity}`);
    return meta;
  }

  // -- reads ---------------------------------------------------------------

  async get<T = EntityRow>(
    entity: string,
    id: string,
    options: { includeDeleted?: boolean } = {}
  ): Promise<T | null> {
    this.meta(entity);
    const row = await this.driver.read(entity, id);
    if (!row) return null;
    if (row.deletedAt && !options.includeDeleted) return null;
    return row as T;
  }

  async getMany<T = EntityRow>(
    entity: string,
    ids: string[],
    options: { includeDeleted?: boolean } = {}
  ): Promise<T[]> {
    this.meta(entity);
    const rows = await this.driver.readMany(entity, ids);
    return rows.filter((r) => options.includeDeleted || !r.deletedAt) as T[];
  }

  async query<T = EntityRow>(
    entity: string,
    options: QueryOptions = {}
  ): Promise<QueryPage<T>> {
    const meta = this.meta(entity);
    const plan = compileQuery(options);
    const result = await this.driver.query(entity, plan, meta);
    const nextOffset = plan.offset + result.rows.length;
    return {
      rows: result.rows as T[],
      total: result.total,
      nextCursor: nextOffset < result.total ? encodeCursor(nextOffset) : null,
    };
  }

  async count(entity: string, options: QueryOptions = {}): Promise<number> {
    const meta = this.meta(entity);
    return this.driver.count(entity, compileQuery({ ...options, limit: 0 }), meta);
  }

  liveQuery<T = EntityRow>(
    entity: string,
    options: QueryOptions,
    onPage: (page: QueryPage<T>) => void
  ): () => void {
    this.meta(entity);
    return this.driver.liveValue(
      () => this.query<T>(entity, options),
      onPage
    );
  }

  // -- writes --------------------------------------------------------------

  async put<T = EntityRow>(
    entity: string,
    input: Partial<T> & EnvelopeDraft,
    options: WriteOptions = {}
  ): Promise<T & EntityRow> {
    const meta = this.meta(entity);
    const scope = this.scope([entity]);
    return this.driver.transaction(scope, async () => {
      const row = await this.writeOne(meta, input as Record<string, unknown>, options);
      return row as T & EntityRow;
    });
  }

  async update<T = EntityRow>(
    entity: string,
    id: string,
    patch: Partial<T>,
    options: WriteOptions = {}
  ): Promise<T & EntityRow> {
    const meta = this.meta(entity);
    const scope = this.scope([entity]);
    return this.driver.transaction(scope, async () => {
      const existing = await this.driver.read(entity, id);
      if (!existing || existing.deletedAt) throw new NotFoundError(entity, id);
      if (
        options.expectedRev !== undefined &&
        existing.rev !== options.expectedRev
      ) {
        throw new ConflictError(entity, id, options.expectedRev, existing.rev, existing);
      }
      const merged = {
        ...existing,
        ...(patch as Record<string, unknown>),
        id: existing.id,
        rev: existing.rev,
      };
      const row = await this.writeOne(meta, merged, {
        ...options,
        expectedRev: existing.rev,
      });
      return row as T & EntityRow;
    });
  }

  async softDelete(entity: string, id: string, options: WriteOptions = {}): Promise<void> {
    this.meta(entity);
    await this.driver.transaction(this.scope([entity]), async () => {
      const existing = await this.driver.read(entity, id);
      if (!existing) throw new NotFoundError(entity, id);
      if (existing.deletedAt) return;
      if (options.expectedRev !== undefined && existing.rev !== options.expectedRev) {
        throw new ConflictError(entity, id, options.expectedRev, existing.rev, existing);
      }
      const now = this.now();
      const row: EntityRow = {
        ...existing,
        deletedAt: now,
        updatedAt: now,
        updatedBy: this.actorName(options),
        rev: existing.rev + 1,
      };
      await this.driver.write(entity, [{ id, row }], []);
      await this.writeAudit({
        user: this.actorName(options),
        role: options.actor?.role,
        action: "DELETE",
        entity,
        entityId: id,
        summary: options.audit?.summary ?? `Soft-deleted ${entity} ${id}`,
        before: options.audit?.snapshots === false ? undefined : existing,
        after: options.audit?.snapshots === false ? undefined : row,
      });
    });
  }

  async restore(entity: string, id: string, options: WriteOptions = {}): Promise<void> {
    this.meta(entity);
    await this.driver.transaction(this.scope([entity]), async () => {
      const existing = await this.driver.read(entity, id);
      if (!existing) throw new NotFoundError(entity, id);
      if (!existing.deletedAt) return;
      if (options.expectedRev !== undefined && existing.rev !== options.expectedRev) {
        throw new ConflictError(entity, id, options.expectedRev, existing.rev, existing);
      }
      const now = this.now();
      const row: EntityRow = {
        ...existing,
        deletedAt: null,
        updatedAt: now,
        updatedBy: this.actorName(options),
        rev: existing.rev + 1,
      };
      await this.driver.write(entity, [{ id, row }], []);
      await this.writeAudit({
        user: this.actorName(options),
        role: options.actor?.role,
        action: "RESTORE",
        entity,
        entityId: id,
        summary: options.audit?.summary ?? `Restored ${entity} ${id}`,
        before: existing,
        after: row,
      });
    });
  }

  async bulkPut<T = EntityRow>(
    entity: string,
    rows: Array<Partial<T> & EnvelopeDraft>,
    options: BulkWriteOptions = {}
  ): Promise<BulkWriteResult> {
    const meta = this.meta(entity);
    const chunkSize = Math.max(1, options.chunkSize ?? 500);
    let inserted = 0;
    let updated = 0;

    for (let start = 0; start < rows.length; start += chunkSize) {
      if (options.signal?.aborted) {
        throw new RepositoryError("ABORTED", "Bulk write cancelled");
      }
      const chunk = rows.slice(start, start + chunkSize);
      await this.driver.transaction(this.scope([entity]), async () => {
        for (const input of chunk) {
          const existingId = (input as EnvelopeDraft).id;
          const existing = existingId ? await this.driver.read(entity, existingId) : null;
          await this.writeOne(meta, input as Record<string, unknown>, options, true);
          if (existing) updated++;
          else inserted++;
        }
        await this.writeAudit({
          user: this.actorName(options),
          role: options.actor?.role,
          action: "IMPORT",
          entity,
          summary:
            options.audit?.summary ??
            `Bulk import ${entity}: ${chunk.length} row(s) (chunk ${start / chunkSize + 1})`,
        });
      });
      options.onProgress?.(Math.min(rows.length, start + chunk.length), rows.length);
    }

    return { inserted, updated, total: rows.length };
  }

  async importRows(
    entity: string,
    rows: EntityRow[],
    options: BulkWriteOptions & { audit?: boolean } = {}
  ): Promise<BulkWriteResult> {
    const meta = this.meta(entity);
    const chunkSize = Math.max(1, options.chunkSize ?? 500);
    let inserted = 0;
    let updated = 0;

    for (let start = 0; start < rows.length; start += chunkSize) {
      if (options.signal?.aborted) {
        throw new RepositoryError("ABORTED", "Import cancelled");
      }
      const chunk = rows.slice(start, start + chunkSize);
      await this.driver.transaction(this.scope([entity]), async () => {
        const puts: RawPut[] = [];
        for (const input of chunk) {
          if (!input.id) {
            throw new RepositoryError(
              "VALIDATION",
              `${entity}: imported row has no id`
            );
          }
          this.validatePayload(meta, input);
          const existing = await this.driver.read(entity, input.id);
          const now = this.now();
          const row: EntityRow = {
            ...input,
            createdAt: input.createdAt ?? now,
            createdBy: input.createdBy ?? "migration",
            updatedAt: input.updatedAt ?? now,
            updatedBy: input.updatedBy ?? "migration",
            rev: input.rev ?? 1,
            deletedAt: input.deletedAt ?? null,
            extra: input.extra ?? {},
          };
          puts.push({ id: row.id, row });
          if (existing) updated++;
          else inserted++;
        }
        await this.driver.write(entity, puts, []);
        if (options.audit !== false) {
          await this.writeAudit({
            user: this.actorName(options),
            role: options.actor?.role,
            action: "MIGRATE",
            entity,
            summary: `Imported ${chunk.length} preserved row(s) into ${entity}`,
          });
        }
      });
      options.onProgress?.(Math.min(rows.length, start + chunk.length), rows.length);
    }

    return { inserted, updated, total: rows.length };
  }

  async transaction<T>(
    scope: string[],
    fn: (tx: TransactionContext) => Promise<T>
  ): Promise<T> {
    for (const entity of scope) this.meta(entity);
    return this.driver.transaction(this.scope(scope), async () => fn(this.txContext()));
  }

  async exportChangesSince(
    since: string,
    entities: string[] = Object.keys(this.catalog)
  ): Promise<Record<string, EntityRow[]>> {
    const out: Record<string, EntityRow[]> = {};
    for (const entity of entities) {
      if (!this.catalog[entity]) continue;
      const page = await this.query(entity, {
        filters: [{ field: "updatedAt", op: "gt", value: since }],
        includeDeleted: true,
        limit: MAX_LIMIT,
      });
      if (page.rows.length) out[entity] = page.rows;
    }
    return out;
  }

  close(): void {
    this.driver.close?.();
  }

  // -- internals -----------------------------------------------------------

  private txContext(): TransactionContext {
    const repo = this;
    return {
      get: (entity, id) => repo.get(entity, id),
      put: (entity, row, options) => repo.put(entity, row, options),
      update: (entity, id, patch, options) =>
        repo.update(entity, id, patch, options),
      softDelete: (entity, id, options) => repo.softDelete(entity, id, options),
      restore: (entity, id, options) => repo.restore(entity, id, options),
      writeAudit: (entry) => repo.writeAudit(entry),
    };
  }

  private scope(entities: string[]): string[] {
    const set = new Set(entities);
    if (this.catalog[this.auditEntity]) set.add(this.auditEntity);
    return [...set];
  }

  private actorName(options: WriteOptions): string {
    return options.actor?.name ?? SYSTEM_ACTOR.name;
  }

  private validatePayload(meta: EntityMeta, row: Record<string, unknown>): Record<string, unknown> {
    // `id` is shared by the envelope and the domain schema (many domain
    // schemas declare it), so it is kept for validation. Every other
    // envelope field is stripped.
    const payload = { ...row };
    for (const key of ENVELOPE_KEYS) {
      if (key !== "id") delete payload[key];
    }
    const parsed = meta.schema.safeParse(payload);
    if (!parsed.success) throw new ValidationError(meta.name, parsed.error.issues);
    return parsed.data as Record<string, unknown>;
  }

  private async writeOne(
    meta: EntityMeta,
    input: Record<string, unknown>,
    options: WriteOptions,
    bulk = false
  ): Promise<EntityRow> {
    const now = this.now();
    const actor = this.actorName(options);
    const inputId = typeof input.id === "string" && input.id ? input.id : undefined;
    const id = inputId ?? ulid();
    const existing = inputId ? await this.driver.read(meta.name, inputId) : null;

    if (existing && existing.deletedAt && !options.allowDeleted) {
      throw new RepositoryError(
        "CONFLICT",
        `${meta.name} ${existing.id} is in the recycle bin; restore it first`
      );
    }
    if (
      existing &&
      options.expectedRev !== undefined &&
      existing.rev !== options.expectedRev
    ) {
      throw new ConflictError(meta.name, existing.id, options.expectedRev, existing.rev, existing);
    }

    const payload = this.validatePayload(meta, { ...input, id });
    const inputExtra = (input.extra as Record<string, unknown> | undefined) ?? {};
    const sessionId =
      options.sessionId !== undefined
        ? options.sessionId
        : (input.sessionId as string | null | undefined) ?? existing?.sessionId ?? null;

    const row: EntityRow = existing
      ? {
          ...existing,
          ...payload,
          id: existing.id,
          createdAt: existing.createdAt,
          createdBy: existing.createdBy,
          updatedAt: now,
          updatedBy: actor,
          rev: existing.rev + 1,
          deletedAt: existing.deletedAt ?? null,
          sessionId: meta.sessionScoped ? sessionId ?? null : sessionId,
          extra: { ...(existing.extra ?? {}), ...inputExtra },
        }
      : {
          ...payload,
          id,
          createdAt: now,
          createdBy: actor,
          updatedAt: now,
          updatedBy: actor,
          rev: 1,
          deletedAt: null,
          ...(meta.sessionScoped || sessionId ? { sessionId: sessionId ?? null } : {}),
          extra: { ...inputExtra },
        };

    await this.checkUnique(meta, row);
    await this.driver.write(meta.name, [{ id: row.id, row }], []);

    if (!bulk || options.audit) {
      await this.writeAudit({
        user: actor,
        role: options.actor?.role,
        action:
          options.audit?.action ??
          (existing ? "UPDATE" : "CREATE"),
        entity: meta.name,
        entityId: row.id,
        summary:
          options.audit?.summary ??
          `${existing ? "Updated" : "Created"} ${meta.name} ${row.id}`,
        before:
          options.audit?.snapshots === false || bulk
            ? undefined
            : existing ?? undefined,
        after: options.audit?.snapshots === false || bulk ? undefined : row,
      });
    }
    return row;
  }

  private async checkUnique(meta: EntityMeta, row: EntityRow): Promise<void> {
    for (const group of meta.uniqueKeys ?? []) {
      const values = group.map((field) => row[field]);
      // Partial keys are allowed to repeat (e.g. optional PAN).
      if (values.some((v) => v === undefined || v === null || String(v).trim() === "")) {
        continue;
      }
      const page = await this.driver.query(
        meta.name,
        {
          filters: group.map((field, i) => ({
            field,
            op: "eq" as const,
            value: values[i],
          })),
          offset: 0,
          limit: 2,
          includeDeleted: true,
        },
        meta
      );
      const clash = page.rows.find((r) => r.id !== row.id);
      if (clash) throw new DuplicateKeyError(meta.name, group, values.join("|"));
    }
  }

  async writeAudit(
    entry: Omit<AuditEntry, "id" | "timestamp"> & { timestamp?: string }
  ): Promise<AuditEntry> {
    const row: AuditEntry = {
      ...entry,
      id: ulid(),
      timestamp: entry.timestamp ?? this.now(),
    };
    if (!this.catalog[this.auditEntity]) return row;
    await this.driver.write(
      this.auditEntity,
      [{ id: row.id, row: row as unknown as EntityRow }],
      []
    );
    return row;
  }
}
