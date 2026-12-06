// src/components/ui/useVirtualRows.ts
"use client";

/**
 * Minimal virtual window for long tables (D7).
 *
 * Only the rows visible in the scroll viewport (plus overscan) are rendered,
 * so a 10k-row list never creates 10k DOM nodes. Used by the generic DataTable.
 */

import { useCallback, useMemo, useState } from "react";

export interface VirtualRowsOptions {
  count: number;
  rowHeight: number;
  viewportHeight: number;
  overscan?: number;
}

export interface VirtualRows {
  start: number;
  end: number;
  topPad: number;
  bottomPad: number;
  totalHeight: number;
  onScroll: (event: { currentTarget: { scrollTop: number } }) => void;
}

export function useVirtualRows({
  count,
  rowHeight,
  viewportHeight,
  overscan = 8,
}: VirtualRowsOptions): VirtualRows {
  const [scrollTop, setScrollTop] = useState(0);

  const onScroll = useCallback(
    (event: { currentTarget: { scrollTop: number } }) =>
      setScrollTop(event.currentTarget.scrollTop),
    []
  );

  return useMemo(() => {
    const visible = Math.ceil(viewportHeight / rowHeight);
    const start = Math.max(0, Math.floor(scrollTop / rowHeight) - overscan);
    const end = Math.min(count, start + visible + overscan * 2);
    return {
      start,
      end,
      topPad: start * rowHeight,
      bottomPad: Math.max(0, (count - end) * rowHeight),
      totalHeight: count * rowHeight,
      onScroll,
    };
  }, [count, rowHeight, viewportHeight, overscan, scrollTop, onScroll]);
}
