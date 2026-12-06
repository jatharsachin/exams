// src/data/use-excel-import.ts
"use client";

/**
 * Runs the Excel import worker (D7) with progress + cancel.
 * Falls back to a clear error if Web Workers are unavailable.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import type {
  ImportWorkerRequest,
  ImportWorkerResponse,
} from "@/workers/import.worker";

export interface ExcelImportState {
  token: number;
  status: "idle" | "working" | "done" | "error" | "cancelled";
  phase?: "parse" | "validate";
  done: number;
  total: number;
  entity?: string;
  fileName?: string;
  payloads?: Array<Record<string, unknown>>;
  unknownHeaders?: string[];
  headers?: string[];
  errors?: Array<{ rowNumber: number; message: string }>;
  message?: string;
}

const IDLE: ExcelImportState = { token: 0, status: "idle", done: 0, total: 0 };

export function useExcelImport() {
  const [state, setState] = useState<ExcelImportState>(IDLE);
  const workerRef = useRef<Worker | null>(null);
  const tokenRef = useRef(0);

  useEffect(
    () => () => {
      workerRef.current?.terminate();
      workerRef.current = null;
    },
    []
  );

  const cancel = useCallback(() => {
    workerRef.current?.terminate();
    workerRef.current = null;
    setState((prev) => ({ ...prev, status: "cancelled" }));
  }, []);

  const start = useCallback((file: File, entity: string) => {
    workerRef.current?.terminate();
    const token = ++tokenRef.current;
    setState({
      token,
      status: "working",
      entity,
      fileName: file.name,
      phase: "parse",
      done: 0,
      total: 0,
    });

    if (typeof Worker === "undefined") {
      setState((prev) => ({
        ...prev,
        status: "error",
        message: "Web Workers are not available in this browser.",
      }));
      return;
    }

    const worker = new Worker(
      new URL("../workers/import.worker.ts", import.meta.url),
      { type: "module" }
    );
    workerRef.current = worker;

    worker.onmessage = (event: MessageEvent<ImportWorkerResponse>) => {
      const message = event.data;
      if (token !== tokenRef.current) return;
      if (message.type === "progress") {
        setState((prev) => ({
          ...prev,
          phase: message.phase,
          done: message.done,
          total: message.total,
        }));
      } else if (message.type === "done") {
        setState((prev) => ({
          ...prev,
          status: "done",
          entity: message.entity,
          fileName: message.fileName,
          payloads: message.payloads,
          unknownHeaders: message.unknownHeaders,
          headers: message.headers,
          errors: message.errors,
          done: message.total,
          total: message.total,
        }));
        worker.terminate();
        workerRef.current = null;
      } else {
        setState((prev) => ({
          ...prev,
          status: "error",
          message: message.message,
        }));
        worker.terminate();
        workerRef.current = null;
      }
    };
    worker.onerror = (event) => {
      if (token !== tokenRef.current) return;
      setState((prev) => ({
        ...prev,
        status: "error",
        message: event.message || "Excel worker failed",
      }));
      worker.terminate();
      workerRef.current = null;
    };

    void file.arrayBuffer().then((buffer) => {
      if (token !== tokenRef.current) return;
      const request: ImportWorkerRequest = {
        type: "excel",
        entity,
        fileName: file.name,
        buffer,
      };
      worker.postMessage(request, [buffer]);
    });
  }, []);

  const reset = useCallback(() => setState(IDLE), []);

  return { state, start, cancel, reset };
}
