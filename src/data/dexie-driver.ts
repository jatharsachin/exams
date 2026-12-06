// src/data/dexie-driver.ts
/**
 * IndexedDB StorageDriver implemented on Dexie.
 *
 * The repository layer only knows the StorageDriver contract, so the engine
 * can be swapped (Dexie here, anything else later) without touching modules.
 * Table schemas are generated from the entity registry: every declared index
 * (single or compound) becomes a Dexie index.
 */

import Dexie, { liveQuery, type Collection, type Table } from "dexie";
import type {
  Catalog,
  EntityMeta,
  EntityRow,
  QueryPlan,
  QueryResult,
  RawPut,
  StorageDriver,
} from "./repository";
import { indexFields, matchesPlan } from "./repository";

export const NEW_DB_NAME = "SPPU_EMS_V2";

export function isIndexedDbAvailable(): boolean {
  return typeof indexedDB !== "undefined";
}

export class EmsDexie extends Dexie {
  constructor(name: string, catalog: Catalog) {
    super(name);
    const schema: Record<string, string> = {};
    for (const meta of Object.values(catalog)) {
      const fields = new Set<string>([
        "id",
        ...meta.indexes,
        "deletedAt",
        "updatedAt",
        "sessionId",
      ]);
      schema[meta.name] = [...fields].join(",");
    }
    this.version(1).stores(schema);
  }

  tableFor(name: string): Table<EntityRow, string> {
    return this.table(name) as Table<EntityRow, string>;
  }
}

export class DexieDriver implements StorageDriver {
  readonly db: EmsDexie;

  constructor(dbName: string, catalog: Catalog, db?: EmsDexie) {
    this.db = db ?? new EmsDexie(dbName, catalog);
  }

  async read(entity: string, id: string): Promise<EntityRow | null> {
    const row = await this.db.tableFor(entity).get(id);
    return row ?? null;
  }

  async readMany(entity: string, ids: string[]): Promise<EntityRow[]> {
    const rows = await this.db.tableFor(entity).bulkGet(ids);
    return rows.filter((row): row is EntityRow => !!row);
  }

  async write(entity: string, puts: RawPut[], deletes: string[]): Promise<void> {
    const table = this.db.tableFor(entity);
    if (puts.length) await table.bulkPut(puts.map((p) => p.row));
    if (deletes.length) await table.bulkDelete(deletes);
  }

  /** Picks the most selective index available for the plan. */
  private baseCollection(
    table: Table<EntityRow, string>,
    plan: QueryPlan,
    meta: EntityMeta
  ): Collection<EntityRow, string> {
    const equals = new Map<string, unknown>();
    for (const filter of plan.filters) {
      if ((filter.op ?? "eq") === "eq") equals.set(filter.field, filter.value);
    }
    if (plan.search?.mode === "prefix") {
      for (const field of plan.search.fields) {
        if (!equals.has(field)) equals.set(field, plan.search.term);
      }
    }

    let best: { fields: string[]; values: unknown[] } | null = null;
    for (const index of meta.indexes) {
      const fields = indexFields(index);
      if (!fields.every((field) => equals.has(field))) continue;
      if (!best || fields.length > best.fields.length) {
        best = { fields, values: fields.map((field) => equals.get(field)) };
      }
    }

    if (best) {
      if (best.fields.length === 1) {
        return table.where(best.fields[0]).equals(best.values[0] as never);
      }
      return table
        .where(`[${best.fields.join("+")}]`)
        .equals(best.values as never);
    }

    if (plan.search?.mode === "prefix") {
      const field = plan.search.fields.find(
        (f) => meta.indexes.includes(f) || indexFields(meta.indexes[0] ?? "").includes(f)
      );
      if (field) return table.where(field).startsWith(plan.search.term);
    }

    if (plan.sort && meta.indexes.includes(plan.sort.field)) {
      return table.orderBy(plan.sort.field);
    }
    return table.toCollection();
  }

  async query(entity: string, plan: QueryPlan, meta: EntityMeta): Promise<QueryResult> {
    const table = this.db.tableFor(entity);
    const filtered = this.baseCollection(table, plan, meta).filter((row) =>
      matchesPlan(row, plan)
    );
    const total = await filtered.count();
    if (plan.limit === 0) return { rows: [], total };

    let rows: EntityRow[];
    if (plan.sort) {
      rows = await filtered.sortBy(plan.sort.field);
      if (plan.sort.direction === "desc") rows.reverse();
      rows = rows.slice(plan.offset, plan.offset + plan.limit);
    } else {
      rows = await filtered.offset(plan.offset).limit(plan.limit).toArray();
    }
    return { rows, total };
  }

  async count(entity: string, plan: QueryPlan, meta: EntityMeta): Promise<number> {
    const table = this.db.tableFor(entity);
    return this.baseCollection(table, plan, meta)
      .filter((row) => matchesPlan(row, plan))
      .count();
  }

  async transaction<T>(scope: string[], fn: () => Promise<T>): Promise<T> {
    const tables = scope.map((name) => this.db.tableFor(name));
    return this.db.transaction("rw", tables, fn) as Promise<T>;
  }

  live(entity: string, onChange: () => void): () => void {
    const subscription = liveQuery(() =>
      this.db.tableFor(entity).count()
    ).subscribe({ next: () => onChange() });
    return () => subscription.unsubscribe();
  }

  liveValue<T>(fn: () => Promise<T>, onValue: (value: T) => void): () => void {
    const subscription = liveQuery(fn).subscribe({ next: onValue });
    return () => subscription.unsubscribe();
  }

  close(): void {
    this.db.close();
  }
}
