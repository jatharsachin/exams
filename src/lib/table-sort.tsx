// src/lib/table-sort.tsx
"use client";

import React, { useState, useMemo } from "react";

export type SortDirection = "asc" | "desc" | null;

export interface SortConfig<T> {
  key: keyof T | "";
  direction: SortDirection;
}

export function useTableSort<T>(
  items: T[],
  initialKey: keyof T | "" = "",
  initialDirection: SortDirection = null
) {
  const [sortKey, setSortKey] = useState<keyof T | "">(initialKey);
  const [sortDirection, setSortDirection] = useState<SortDirection>(initialDirection);

  const toggleSort = (key: keyof T) => {
    if (sortKey !== key) {
      setSortKey(key);
      setSortDirection("asc");
    } else if (sortDirection === "asc") {
      setSortDirection("desc");
    } else {
      setSortKey("");
      setSortDirection(null);
    }
  };

  const sortedItems = useMemo(() => {
    if (!sortKey || !sortDirection) return items;

    return [...items].sort((a, b) => {
      const valA = a[sortKey];
      const valB = b[sortKey];

      if (valA === valB) return 0;
      if (valA === undefined || valA === null) return 1;
      if (valB === undefined || valB === null) return -1;

      let comparison = 0;
      if (typeof valA === "number" && typeof valB === "number") {
        comparison = valA - valB;
      } else {
        comparison = String(valA).localeCompare(String(valB), undefined, { numeric: true });
      }

      return sortDirection === "asc" ? comparison : -comparison;
    });
  }, [items, sortKey, sortDirection]);

  return { sortedItems, sortKey, sortDirection, toggleSort };
}

/**
 * Clean UI indicator component for sorted column headers
 */
export function SortIndicator({
  active,
  direction,
}: {
  active: boolean;
  direction: SortDirection;
}) {
  if (!active || !direction) {
    return <span className="opacity-30 ml-1 text-[10px]">⇅</span>;
  }
  return (
    <span className="text-brand-700 ml-1 font-bold text-[11px]">
      {direction === "asc" ? "▲" : "▼"}
    </span>
  );
}
