/// <reference lib="webworker" />
// src/workers/import.worker.ts
/**
 * Excel import worker (D7).
 *
 * The workbook is parsed OFF the main thread, headers are mapped through the
 * registry aliases, and rows are validated with zod in chunks of 500 while
 * progress is posted back. The UI can terminate the worker to cancel.
 */

import * as XLSX from "xlsx";
import { REGISTRY } from "@/data/registry";
import { excelRowsToPayloads } from "@/data/master-pack";
import { IMPORT_CHUNK_SIZE } from "@/data/bulk-import";

export interface ImportWorkerRequest {
  type: "excel";
  entity: string;
  fileName: string;
  buffer: ArrayBuffer;
}

export type ImportWorkerResponse =
  | { type: "progress"; phase: "parse" | "validate"; done: number; total: number }
  | {
      type: "done";
      entity: string;
      fileName: string;
      payloads: Array<Record<string, unknown>>;
      unknownHeaders: string[];
      headers: string[];
      errors: Array<{ rowNumber: number; message: string }>;
      total: number;
    }
  | { type: "error"; message: string };

const post = (message: ImportWorkerResponse) => self.postMessage(message);

self.onmessage = (event: MessageEvent<ImportWorkerRequest>) => {
  void (async () => {
    const request = event.data;
    if (request.type !== "excel") return;
    try {
      post({ type: "progress", phase: "parse", done: 0, total: 1 });
      const workbook = XLSX.read(new Uint8Array(request.buffer), { type: "array" });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
        defval: undefined,
      });
      post({ type: "progress", phase: "parse", done: 1, total: 1 });

      const entity = REGISTRY[request.entity];
      if (!entity) throw new Error(`Unknown entity ${request.entity}`);
      const headers = [...new Set(rows.flatMap((row) => Object.keys(row)))];
      const { payloads, unknownHeaders } = excelRowsToPayloads(rows, entity);

      const valid: Array<Record<string, unknown>> = [];
      const errors: Array<{ rowNumber: number; message: string }> = [];
      for (let start = 0; start < payloads.length; start += IMPORT_CHUNK_SIZE) {
        const chunk = payloads.slice(start, start + IMPORT_CHUNK_SIZE);
        chunk.forEach((payload, i) => {
          const parsed = entity.schema.safeParse({
            ...payload,
            id: payload.id ?? "PENDING_ID",
          });
          if (parsed.success) valid.push(payload);
          else {
            errors.push({
              rowNumber: start + i + 1,
              message: parsed.error.issues
                .map((issue) => `${issue.path.join(".") || "row"}: ${issue.message}`)
                .join("; "),
            });
          }
        });
        post({
          type: "progress",
          phase: "validate",
          done: Math.min(payloads.length, start + chunk.length),
          total: payloads.length,
        });
      }

      post({
        type: "done",
        entity: request.entity,
        fileName: request.fileName,
        payloads: valid,
        unknownHeaders,
        headers,
        errors,
        total: payloads.length,
      });
    } catch (error) {
      post({
        type: "error",
        message: error instanceof Error ? error.message : String(error),
      });
    }
  })();
};
