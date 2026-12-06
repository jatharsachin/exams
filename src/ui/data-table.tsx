// src/ui/data-table.tsx
"use client";

/**
 * DataTable v2 (UI5).
 *
 * One table for every list screen:
 *   - virtualised rows (only the visible window is rendered) + sticky header,
 *   - sticky key column (PRN / name),
 *   - column chooser, reorder and resize, density toggle,
 *   - saved views per entity in browser storage (through the data layer),
 *   - bulk select with an action bar,
 *   - export of the current view to Excel,
 *   - row click opens a side Drawer (when a renderer is supplied),
 *   - cards under 768px, skeleton rows while loading, EmptyState otherwise.
 */

import React, { useEffect, useMemo, useRef, useState } from "react";
import * as XLSX from "xlsx";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Download,
  Rows3,
} from "lucide-react";
import { browserStorage } from "@/data";
import {
  EMPTY_TABLE_PREFS,
  loadTablePrefs,
  moveColumn,
  orderedColumns,
  saveTablePrefs,
  toggleColumn,
  visibleColumns,
  type TablePrefs,
} from "@/lib/table-prefs";
import { useVirtualRows } from "./use-virtual-rows";
import { Badge, Button, Skeleton, cn } from "./primitives";
import { Drawer } from "./overlays";
import { EmptyState } from "./layout";

export interface DataTableColumn<T> {
  key: string;
  header: React.ReactNode;
  render?: (row: T) => React.ReactNode;
  /** Raw value for sorting / export (defaults to row[key]). */
  value?: (row: T) => string | number | boolean | null | undefined;
  width?: number;
  /** Keep the column pinned while scrolling horizontally (PRN / name). */
  sticky?: boolean;
  sortable?: boolean;
}

export interface DataTablePage {
  index: number;
  hasNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  label?: string;
}

export interface DataTableProps<T> {
  /** Storage namespace for saved views (usually the entity name). */
  entityKey: string;
  columns: DataTableColumn<T>[];
  rows: T[];
  rowKey?: (row: T) => string;
  loading?: boolean;
  total?: number;
  empty?: React.ReactNode;
  onRowClick?: (row: T) => void;
  drawerTitle?: (row: T) => React.ReactNode;
  drawer?: (row: T) => React.ReactNode;
  selected?: Set<string>;
  onSelectedChange?: (ids: Set<string>) => void;
  bulkActions?: React.ReactNode;
  page?: DataTablePage;
  height?: number;
  exportFileName?: string;
  toolbar?: React.ReactNode;
  sort?: { field: string; direction: "asc" | "desc" } | null;
  onSortChange?: (sort: { field: string; direction: "asc" | "desc" } | null) => void;
}

const COMPACT_HEIGHT = 36;
const COMFORTABLE_HEIGHT = 44;

export function DataTable<T>({
  entityKey,
  columns,
  rows,
  rowKey = (row) => String((row as { id?: unknown }).id ?? JSON.stringify(row)),
  loading = false,
  total,
  empty,
  onRowClick,
  drawerTitle,
  drawer,
  selected,
  onSelectedChange,
  bulkActions,
  page,
  height = 460,
  exportFileName,
  toolbar,
  sort,
  onSortChange,
}: DataTableProps<T>) {
  const [prefs, setPrefs] = useState<TablePrefs>(EMPTY_TABLE_PREFS);
  const [columnMenuOpen, setColumnMenuOpen] = useState(false);
  const [localSort, setLocalSort] = useState<{ field: string; direction: "asc" | "desc" } | null>(null);
  const [drawerRow, setDrawerRow] = useState<T | null>(null);
  const [widths, setWidths] = useState<Record<string, number>>({});
  const resizeRef = useRef<{ key: string; startX: number; startWidth: number } | null>(null);

  useEffect(() => {
    const storage = browserStorage();
    setPrefs(storage ? loadTablePrefs(storage, entityKey) : EMPTY_TABLE_PREFS);
  }, [entityKey]);

  const updatePrefs = (next: TablePrefs) => {
    setPrefs(next);
    const storage = browserStorage();
    if (storage) saveTablePrefs(storage, entityKey, next);
  };

  const activeSort = sort !== undefined ? sort : localSort;
  const wanted = useMemo(() => orderedColumns(columns, prefs), [columns, prefs]);
  const shown = useMemo(() => visibleColumns(wanted, prefs), [wanted, prefs]);

  const sortedRows = useMemo(() => {
    if (!activeSort) return rows;
    const column = shown.find((c) => c.key === activeSort.field);
    if (!column) return rows;
    const value = (row: T) =>
      column.value ? column.value(row) : ((row as Record<string, unknown>)[column.key] as unknown);
    return [...rows].sort((a, b) => {
      const va = value(a);
      const vb = value(b);
      const na = typeof va === "number" ? va : Number(va);
      const nb = typeof vb === "number" ? vb : Number(vb);
      const cmp =
        Number.isFinite(na) && Number.isFinite(nb) && va !== "" && vb !== ""
          ? na - nb
          : String(va ?? "").localeCompare(String(vb ?? ""), undefined, { numeric: true });
      return activeSort.direction === "asc" ? cmp : -cmp;
    });
  }, [rows, shown, activeSort]);

  const rowHeight = prefs.density === "comfortable" ? COMFORTABLE_HEIGHT : COMPACT_HEIGHT;
  const virtual = useVirtualRows({
    count: sortedRows.length,
    rowHeight,
    viewportHeight: height,
  });

  const keyOf = rowKey;
  const selectedIds = selected ?? new Set<string>();
  const allSelected =
    sortedRows.length > 0 && sortedRows.every((row) => selectedIds.has(keyOf(row)));

  const toggleAll = () => {
    if (!onSelectedChange) return;
    const next = new Set(selectedIds);
    if (allSelected) for (const row of sortedRows) next.delete(keyOf(row));
    else for (const row of sortedRows) next.add(keyOf(row));
    onSelectedChange(next);
  };

  const toggleRow = (row: T) => {
    if (!onSelectedChange) return;
    const next = new Set(selectedIds);
    const key = keyOf(row);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    onSelectedChange(next);
  };

  const changeSort = (column: DataTableColumn<T>) => {
    if (column.sortable === false) return;
    const current = activeSort?.field === column.key ? activeSort : null;
    const next =
      current === null
        ? { field: column.key, direction: "asc" as const }
        : current.direction === "asc"
          ? { field: column.key, direction: "desc" as const }
          : null;
    if (onSortChange) onSortChange(next);
    else setLocalSort(next);
  };

  const exportExcel = () => {
    const chosen = selectedIds.size > 0 ? sortedRows.filter((row) => selectedIds.has(keyOf(row))) : sortedRows;
    const data = chosen.map((row) => {
      const record: Record<string, unknown> = {};
      for (const column of shown) {
        record[String(column.header)] = column.value
          ? column.value(row)
          : (row as Record<string, unknown>)[column.key];
      }
      return record;
    });
    const sheet = XLSX.utils.json_to_sheet(data);
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, entityKey.slice(0, 31) || "Sheet1");
    XLSX.writeFile(book, `${exportFileName ?? entityKey}-${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  // Column resize (local to this view; widths are not persisted).
  useEffect(() => {
    const onMove = (event: MouseEvent) => {
      const start = resizeRef.current;
      if (!start) return;
      setWidths((prev) => ({
        ...prev,
        [start.key]: Math.max(60, start.startWidth + event.clientX - start.startX),
      }));
    };
    const onUp = () => {
      resizeRef.current = null;
      document.body.style.cursor = "";
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, []);

  const openRow = (row: T) => {
    onRowClick?.(row);
    if (drawer) setDrawerRow(row);
  };

  const colSpan = shown.length + (onSelectedChange ? 1 : 0);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[11px] font-bold text-slate-500">
          {typeof total === "number" ? `${total.toLocaleString("en-IN")} record(s)` : `${rows.length} row(s)`}
          {selectedIds.size > 0 && <Badge tone="brand">{selectedIds.size} selected</Badge>}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {toolbar}
          <Button
            variant="secondary"
            size="sm"
            onClick={() =>
              updatePrefs({
                ...prefs,
                density: prefs.density === "comfortable" ? "compact" : "comfortable",
              })
            }
            title="Toggle row density"
          >
            <Rows3 size={12} /> {prefs.density === "comfortable" ? "Comfortable" : "Compact"}
          </Button>
          <Button variant="secondary" size="sm" onClick={exportExcel} title="Export the current view to Excel">
            <Download size={12} /> Excel
          </Button>
          <div className="relative">
            <Button variant="secondary" size="sm" onClick={() => setColumnMenuOpen((o) => !o)}>
              <Columns3 size={12} /> Columns
            </Button>
            {columnMenuOpen && (
              <div className="absolute right-0 top-full z-40 mt-1 w-64 rounded-lg border border-slate-200 bg-white p-2 shadow-xl">
                <p className="px-1 text-[9px] font-black uppercase tracking-wider text-slate-400">
                  Columns · order · visibility
                </p>
                <ul className="mt-1 max-h-64 space-y-0.5 overflow-y-auto">
                  {wanted.map((column, index) => (
                    <li key={column.key} className="flex items-center gap-1 rounded px-1 hover:bg-slate-50">
                      <input
                        type="checkbox"
                        checked={!prefs.hiddenColumns.includes(column.key)}
                        onChange={() => updatePrefs(toggleColumn(prefs, column.key))}
                        aria-label={`Show ${String(column.header)}`}
                      />
                      <span className="min-w-0 flex-1 truncate text-[11px]">{column.header}</span>
                      <button
                        type="button"
                        aria-label="Move column left"
                        disabled={index === 0}
                        onClick={() => updatePrefs(moveColumn(prefs, column.key, -1, wanted.map((c) => c.key)))}
                        className="p-0.5 text-slate-400 disabled:opacity-20"
                      >
                        <ChevronLeft size={11} />
                      </button>
                      <button
                        type="button"
                        aria-label="Move column right"
                        disabled={index === wanted.length - 1}
                        onClick={() => updatePrefs(moveColumn(prefs, column.key, 1, wanted.map((c) => c.key)))}
                        className="p-0.5 text-slate-400 disabled:opacity-20"
                      >
                        <ChevronRight size={11} />
                      </button>
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  onClick={() =>
                    updatePrefs({
                      ...prefs,
                      hiddenColumns: [],
                      columnOrder: undefined,
                      density: undefined,
                      sort: null,
                    })
                  }
                  className="mt-1 w-full rounded px-1 py-0.5 text-left text-[10px] font-bold text-brand-700 hover:bg-brand-50"
                >
                  Reset view
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {selectedIds.size > 0 && bulkActions && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-brand-200 bg-brand-50 px-3 py-1.5">
          <span className="text-[11px] font-black text-brand-800">{selectedIds.size} selected</span>
          <div className="ml-auto flex items-center gap-1.5">{bulkActions}</div>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        {/* Desktop table */}
        <div
          className="hidden overflow-auto md:block"
          style={{ maxHeight: height + 40 }}
          onScroll={virtual.onScroll}
        >
          <table className="w-full border-collapse text-left">
            <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50">
              <tr>
                {onSelectedChange && (
                  <th className="w-8 px-2 py-2">
                    <input
                      type="checkbox"
                      aria-label="Select all rows"
                      checked={allSelected}
                      onChange={toggleAll}
                    />
                  </th>
                )}
                {shown.map((column) => {
                  const sorted = activeSort?.field === column.key ? activeSort.direction : null;
                  return (
                    <th
                      key={column.key}
                      style={{ width: widths[column.key] ?? column.width }}
                      className={cn(
                        "relative px-2 py-2 text-[10px] font-black uppercase tracking-wide text-slate-500",
                        column.sticky && "sticky left-0 z-20 bg-slate-50"
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => changeSort(column)}
                        className="flex items-center gap-1 truncate text-left"
                      >
                        {column.header}
                        {sorted === "asc" ? (
                          <ArrowUp size={10} />
                        ) : sorted === "desc" ? (
                          <ArrowDown size={10} />
                        ) : (
                          <ArrowUpDown size={10} className="text-slate-300" />
                        )}
                      </button>
                      <span
                        role="separator"
                        aria-label="Resize column"
                        onMouseDown={(event) => {
                          resizeRef.current = {
                            key: column.key,
                            startX: event.clientX,
                            startWidth: widths[column.key] ?? column.width ?? 140,
                          };
                          document.body.style.cursor = "col-resize";
                        }}
                        className="absolute right-0 top-0 h-full w-1 cursor-col-resize bg-transparent hover:bg-brand-300"
                      />
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {loading &&
                Array.from({ length: 8 }).map((_, index) => (
                  <tr key={`skeleton-${index}`}>
                    <td colSpan={colSpan} className="px-2 py-1.5">
                      <Skeleton className="h-4 w-full" />
                    </td>
                  </tr>
                ))}
              {!loading && sortedRows.length === 0 && (
                <tr>
                  <td colSpan={colSpan} className="px-3 py-10">
                    {empty ?? (
                      <EmptyState message="No records match this view." />
                    )}
                  </td>
                </tr>
              )}
              {!loading && virtual.topPad > 0 && (
                <tr style={{ height: virtual.topPad }} aria-hidden>
                  <td colSpan={colSpan} />
                </tr>
              )}
              {!loading &&
                sortedRows.slice(virtual.start, virtual.end).map((row) => {
                  const key = keyOf(row);
                  return (
                    <tr
                      key={key}
                      style={{ height: rowHeight }}
                      onClick={() => openRow(row)}
                      className={cn(
                        "border-b border-slate-50 hover:bg-slate-50/70",
                        (drawer || onRowClick) && "cursor-pointer",
                        selectedIds.has(key) && "bg-brand-50/50"
                      )}
                    >
                      {onSelectedChange && (
                        <td className="px-2" onClick={(event) => event.stopPropagation()}>
                          <input
                            type="checkbox"
                            aria-label={`Select row ${key}`}
                            checked={selectedIds.has(key)}
                            onChange={() => toggleRow(row)}
                          />
                        </td>
                      )}
                      {shown.map((column) => (
                        <td
                          key={column.key}
                          style={{ width: widths[column.key] ?? column.width }}
                          className={cn(
                            "max-w-[280px] truncate px-2 py-1.5 text-[11px] text-slate-700",
                            column.sticky && "sticky left-0 z-10 bg-white font-semibold"
                          )}
                        >
                          {column.render
                            ? column.render(row)
                            : String((row as Record<string, unknown>)[column.key] ?? "—")}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              {!loading && virtual.bottomPad > 0 && (
                <tr style={{ height: virtual.bottomPad }} aria-hidden>
                  <td colSpan={colSpan} />
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile cards */}
        <div className="divide-y divide-slate-100 md:hidden">
          {loading && <Skeleton className="m-3 h-16" />}
          {!loading && sortedRows.length === 0 && (
            <div className="p-4">
              {empty ?? <EmptyState message="No records match this view." />}
            </div>
          )}
          {!loading &&
            sortedRows.slice(0, 100).map((row) => {
              const key = keyOf(row);
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => openRow(row)}
                  className="block w-full space-y-1 p-3 text-left hover:bg-slate-50"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-black text-navy-900">
                      {String(
                        columnValue(shown[0], row) ??
                          (row as Record<string, unknown>)[shown[0]?.key ?? ""] ??
                          key
                      )}
                    </span>
                    {onSelectedChange && (
                      <input
                        type="checkbox"
                        checked={selectedIds.has(key)}
                        onClick={(event) => event.stopPropagation()}
                        onChange={() => toggleRow(row)}
                        aria-label={`Select row ${key}`}
                      />
                    )}
                  </div>
                  <dl className="grid grid-cols-2 gap-x-3 gap-y-0.5">
                    {shown.slice(1).map((column) => (
                      <div key={column.key} className="min-w-0">
                        <dt className="truncate text-[9px] font-bold uppercase tracking-wider text-slate-400">
                          {column.header}
                        </dt>
                        <dd className="truncate text-[11px] text-slate-700">
                          {column.render
                            ? column.render(row)
                            : String((row as Record<string, unknown>)[column.key] ?? "—")}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </button>
              );
            })}
        </div>

        {page && (
          <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-3 py-2 text-[10px] text-slate-500">
            <span>{page.label ?? `Page ${page.index + 1}`}</span>
            <div className="flex items-center gap-1">
              <Button variant="secondary" size="sm" disabled={page.index === 0} onClick={page.onPrev}>
                <ChevronLeft size={11} /> Prev
              </Button>
              <Button variant="secondary" size="sm" disabled={!page.hasNext} onClick={page.onNext}>
                Next <ChevronRight size={11} />
              </Button>
            </div>
          </div>
        )}
      </div>

      {drawer && (
        <Drawer
          open={drawerRow !== null}
          onClose={() => setDrawerRow(null)}
          title={drawerRow !== null ? drawerTitle?.(drawerRow) ?? "Details" : "Details"}
        >
          {drawerRow !== null && drawer(drawerRow)}
        </Drawer>
      )}
    </div>
  );
}

function columnValue<T>(column: DataTableColumn<T> | undefined, row: T): unknown {
  if (!column) return undefined;
  return column.value ? column.value(row) : (row as Record<string, unknown>)[column.key];
}
