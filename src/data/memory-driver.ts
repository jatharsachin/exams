// src/data/memory-driver.ts
/**
 * In-memory StorageDriver.
 *
 * Used by unit tests (IndexedDB is not available under Vitest's node
 * environment) and as a graceful fallback when the browser blocks
 * IndexedDB. It implements exactly the same contract as the Dexie driver.
 */

import type {
  EntityMeta,
  EntityRow,
  QueryPlan,
  QueryResult,
  RawPut,
  StorageDriver,
} from "./repository";
import { compareRows, matchesPlan } from "./repository";

type Listener = () => void;

const clone = <T>(value: T): T =>
  typeof structuredClone === "function"
    ? structuredClone(value)
    : (JSON.parse(JSON.stringify(value)) as T);

export class MemoryDriver implements StorageDriver {
  private readonly tables = new Map<string, Map<string, EntityRow>>();
  private readonly listeners = new Map<string, Set<Listener>>();
  private globalListeners = new Set<Listener>();

  private table(entity: string): Map<string, EntityRow> {
    let table = this.tables.get(entity);
    if (!table) {
      table = new Map();
      this.tables.set(entity, table);
    }
    return table;
  }

  private notify(entity: string): void {
    this.listeners.get(entity)?.forEach((l) => l());
    this.globalListeners.forEach((l) => l());
  }

  async read(entity: string, id: string): Promise<EntityRow | null> {
    const row = this.table(entity).get(id);
    return row ? clone(row) : null;
  }

  async readMany(entity: string, ids: string[]): Promise<EntityRow[]> {
    const table = this.table(entity);
    return ids
      .map((id) => table.get(id))
      .filter((row): row is EntityRow => !!row)
      .map((row) => clone(row));
  }

  async write(entity: string, puts: RawPut[], deletes: string[]): Promise<void> {
    const table = this.table(entity);
    for (const put of puts) table.set(put.id, clone(put.row));
    for (const id of deletes) table.delete(id);
    if (puts.length || deletes.length) this.notify(entity);
  }

  async query(entity: string, plan: QueryPlan, _meta: EntityMeta): Promise<QueryResult> {
    let rows = [...this.table(entity).values()].filter((row) =>
      matchesPlan(row, plan)
    );
    const total = rows.length;
    if (plan.sort) {
      const { field, direction } = plan.sort;
      rows = rows.sort((a, b) => compareRows(a, b, field, direction));
    } else {
      rows = rows.sort((a, b) => a.id.localeCompare(b.id));
    }
    return {
      rows: rows
        .slice(plan.offset, plan.offset + plan.limit)
        .map((row) => clone(row)),
      total,
    };
  }

  async count(entity: string, plan: QueryPlan, _meta: EntityMeta): Promise<number> {
    let n = 0;
    for (const row of this.table(entity).values()) if (matchesPlan(row, plan)) n++;
    return n;
  }

  async transaction<T>(scope: string[], fn: () => Promise<T>): Promise<T> {
    const snapshot = new Map<string, Map<string, EntityRow>>();
    for (const entity of scope) {
      snapshot.set(entity, new Map(this.table(entity)));
    }
    try {
      return await fn();
    } catch (error) {
      for (const [entity, rows] of snapshot) this.tables.set(entity, rows);
      for (const entity of scope) this.notify(entity);
      throw error;
    }
  }

  live(entity: string, onChange: () => void): () => void {
    let set = this.listeners.get(entity);
    if (!set) {
      set = new Set();
      this.listeners.set(entity, set);
    }
    set.add(onChange);
    return () => set!.delete(onChange);
  }

  liveValue<T>(fn: () => Promise<T>, onValue: (value: T) => void): () => void {
    let active = true;
    const run = () => {
      void fn().then((value) => {
        if (active) onValue(value);
      });
    };
    this.globalListeners.add(run);
    run();
    return () => {
      active = false;
      this.globalListeners.delete(run);
    };
  }

  /** Test helper: every row of an entity (including soft-deleted). */
  dump(entity: string): EntityRow[] {
    return [...this.table(entity).values()].map((row) => clone(row));
  }

  /** Test helper: seed a row without going through the repository. */
  seed(entity: string, row: EntityRow): void {
    this.table(entity).set(row.id, clone(row));
    this.notify(entity);
  }
}
