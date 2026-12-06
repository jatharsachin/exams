// src/data/hooks.ts
"use client";

/**
 * React hooks over the repository live query (D1/D7).
 *
 * Components subscribe to a query, never to a whole collection: the hook
 * returns one page and re-renders only when the underlying IndexedDB data
 * changes. Zustand stays reserved for UI / working-set state.
 */

import { useLiveQuery } from "dexie-react-hooks";
import { useMemo } from "react";
import { getRepository } from "./index";
import type { EntityRow, QueryOptions, QueryPage } from "./repository";

function stableKey(value: unknown): string {
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

export function useRepositoryQuery<T = EntityRow>(
  entity: string,
  options: QueryOptions = {}
): QueryPage<T> | undefined {
  const key = stableKey(options);
  return useLiveQuery(
    () => getRepository().query<T>(entity, JSON.parse(key) as QueryOptions),
    [entity, key]
  );
}

export function useRepositoryRecord<T = EntityRow>(
  entity: string,
  id: string | null | undefined
): T | null | undefined {
  return useLiveQuery(
    () => (id ? getRepository().get<T>(entity, id) : Promise.resolve(null)),
    [entity, id]
  );
}

export function useRepositoryCount(
  entity: string,
  options: QueryOptions = {}
): number | undefined {
  const key = stableKey(options);
  return useLiveQuery(
    () => getRepository().count(entity, JSON.parse(key) as QueryOptions),
    [entity, key]
  );
}

/** Live list of active custom fields for one entity. */
export function useCustomFields(entity: string) {
  const page = useRepositoryQuery("customField", {
    filters: [{ field: "entity", op: "eq", value: entity }],
    limit: 500,
  });
  return useMemo(() => (page?.rows ?? []) as EntityRow[], [page]);
}
