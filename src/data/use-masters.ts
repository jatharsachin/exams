// src/data/use-masters.ts
"use client";

/**
 * React hook for the master completeness gate (D6).
 * Re-evaluates when `refreshKey` changes (after a master is saved/deleted).
 */

import { useEffect, useState } from "react";
import { getRepository } from "./index";
import { sessionCompleteness, type CompletenessResult } from "./masters";

export function useSessionCompleteness(
  refreshKey = 0
): CompletenessResult | undefined {
  const [result, setResult] = useState<CompletenessResult | undefined>();
  useEffect(() => {
    let cancelled = false;
    void sessionCompleteness(getRepository())
      .then((next) => {
        if (!cancelled) setResult(next);
      })
      .catch(() => {
        if (!cancelled) setResult(undefined);
      });
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);
  return result;
}
