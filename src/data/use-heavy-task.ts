// src/data/use-heavy-task.ts
"use client";

/**
 * Runs one of the heavy computations in a Web Worker (D7) with progress and
 * cancel. Used for seating at scale; the same hook serves remuneration and
 * stock reconciliation in later modules.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import type {
  ComputeRequest,
  ComputeResponse,
  ComputeTask,
} from "@/workers/compute.worker";

export interface HeavyTaskState<T> {
  status: "idle" | "running" | "done" | "error";
  progress: number;
  message?: string;
  result?: T;
  error?: string;
}

const IDLE = { status: "idle" as const, progress: 0 };

export function useHeavyTask<T>() {
  const [state, setState] = useState<HeavyTaskState<T>>(IDLE);
  const workerRef = useRef<Worker | null>(null);
  const requestRef = useRef(0);

  useEffect(
    () => () => {
      workerRef.current?.terminate();
      workerRef.current = null;
    },
    []
  );

  const cancel = useCallback(() => {
    requestRef.current++;
    workerRef.current?.terminate();
    workerRef.current = null;
    setState(IDLE);
  }, []);

  const run = useCallback((task: ComputeTask, payload: unknown) => {
    workerRef.current?.terminate();
    if (typeof Worker === "undefined") {
      setState({ status: "error", progress: 0, error: "Web Workers unavailable" });
      return;
    }
    const id = String(++requestRef.current);
    setState({ status: "running", progress: 0 });
    const worker = new Worker(
      new URL("../workers/compute.worker.ts", import.meta.url),
      { type: "module" }
    );
    workerRef.current = worker;
    worker.onmessage = (event: MessageEvent<ComputeResponse>) => {
      const message = event.data;
      if (message.id !== id) return;
      if (message.type === "progress") {
        setState((prev) => ({
          ...prev,
          progress: message.progress,
          message: message.message,
        }));
      } else if (message.type === "done") {
        setState({ status: "done", progress: 100, result: message.result as T });
        worker.terminate();
        workerRef.current = null;
      } else {
        setState({ status: "error", progress: 0, error: message.message });
        worker.terminate();
        workerRef.current = null;
      }
    };
    worker.onerror = (event) => {
      if (requestRef.current !== Number(id)) return;
      setState({ status: "error", progress: 0, error: event.message });
      worker.terminate();
      workerRef.current = null;
    };
    const request: ComputeRequest = { id, task, payload };
    worker.postMessage(request);
  }, []);

  return { ...state, run, cancel };
}
