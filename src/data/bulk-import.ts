// src/data/bulk-import.ts
/**
 * Chunked bulk import (D7).
 *
 * Rows are validated with the registry's zod schema in chunks of 500, then
 * written in the same chunk size. Progress is reported per chunk; an abort
 * signal cancels between chunks and keeps the already committed chunks. Every
 * invalid row lands in an error report (Excel-ready) instead of blocking the
 * rest of the file.
 */

import type { Actor, EntityMeta, EntityRow, Repository } from "./repository";

export const IMPORT_CHUNK_SIZE = 500;

export interface ImportRowError {
  rowNumber: number;
  message: string;
  raw: Record<string, unknown>;
}

export interface ChunkValidation {
  valid: Array<{ rowNumber: number; payload: Record<string, unknown> }>;
  errors: ImportRowError[];
}

/** Validates one chunk with the entity schema (id placeholder for required id). */
export function validateRowsChunk(
  rows: Array<Record<string, unknown>>,
  meta: EntityMeta,
  startRowNumber = 1
): ChunkValidation {
  const valid: ChunkValidation["valid"] = [];
  const errors: ImportRowError[] = [];
  rows.forEach((raw, i) => {
    const rowNumber = startRowNumber + i;
    const parsed = meta.schema.safeParse({
      ...raw,
      id: raw.id ?? "PENDING_ID",
    });
    if (parsed.success) {
      valid.push({
        rowNumber,
        payload: parsed.data as Record<string, unknown>,
      });
    } else {
      errors.push({
        rowNumber,
        message: parsed.error.issues
          .map((issue) => `${issue.path.join(".") || "row"}: ${issue.message}`)
          .join("; "),
        raw,
      });
    }
  });
  return { valid, errors };
}

export interface BulkImportProgress {
  done: number;
  total: number;
  valid: number;
  invalid: number;
}

export interface BulkImportReport {
  total: number;
  imported: number;
  invalid: number;
  errors: ImportRowError[];
  cancelled: boolean;
  durationMs: number;
}

export interface BulkImportOptions {
  meta: EntityMeta;
  chunkSize?: number;
  actor?: Actor;
  signal?: AbortSignal;
  onProgress?: (progress: BulkImportProgress) => void;
}

/**
 * Validates + writes rows in chunks. Returns the error report; the caller can
 * export it to Excel. A cancelled import keeps the committed chunks.
 */
export async function importRowsWithValidation(
  repo: Repository,
  entity: string,
  rows: Array<Record<string, unknown>>,
  options: BulkImportOptions
): Promise<BulkImportReport> {
  const { meta, chunkSize = IMPORT_CHUNK_SIZE, actor, signal, onProgress } = options;
  const started = Date.now();
  const errors: ImportRowError[] = [];
  let imported = 0;
  let validCount = 0;
  let cancelled = false;

  for (let start = 0; start < rows.length; start += chunkSize) {
    if (signal?.aborted) {
      cancelled = true;
      break;
    }
    const chunk = rows.slice(start, start + chunkSize);
    const validation = validateRowsChunk(chunk, meta, start + 1);
    errors.push(...validation.errors);
    validCount += validation.valid.length;

    if (validation.valid.length > 0) {
      const result = await repo.bulkPut(
        entity,
        validation.valid.map((v) => v.payload),
        {
          chunkSize: validation.valid.length,
          actor,
          signal,
          audit: { summary: `Bulk import ${entity}: ${validation.valid.length} row(s)` },
        }
      );
      imported += result.total;
    }

    onProgress?.({
      done: Math.min(rows.length, start + chunk.length),
      total: rows.length,
      valid: validCount,
      invalid: errors.length,
    });
    // Let the UI paint between chunks.
    await Promise.resolve();
  }

  return {
    total: rows.length,
    imported,
    invalid: errors.length,
    errors,
    cancelled,
    durationMs: Date.now() - started,
  };
}

/** Flattens the error report into Excel-friendly rows. */
export function errorReportRows(
  errors: ImportRowError[]
): Array<Record<string, string | number>> {
  return errors.map((error) => {
    const flat: Record<string, string | number> = {
      Row: error.rowNumber,
      Error: error.message,
    };
    for (const [key, value] of Object.entries(error.raw)) {
      if (value === undefined || value === null) continue;
      flat[key] =
        typeof value === "object" ? JSON.stringify(value).slice(0, 500) : String(value);
    }
    return flat;
  });
}
