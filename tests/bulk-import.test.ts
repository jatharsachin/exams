import { describe, expect, it } from "vitest";
import { z } from "zod";
import { MemoryDriver } from "@/data/memory-driver";
import {
  RepositoryCore,
  type Catalog,
  type Repository,
} from "@/data/repository";
import {
  errorReportRows,
  importRowsWithValidation,
  validateRowsChunk,
} from "@/data/bulk-import";

const catalog: Catalog = {
  item: {
    name: "item",
    schema: z.object({
      code: z.string().min(3),
      qty: z.number().int().nonnegative(),
    }),
    indexes: ["code"],
  },
  auditLog: { name: "auditLog", schema: z.looseObject({}), indexes: ["entity"] },
};

function rows(count: number, invalidEvery = 0) {
  return Array.from({ length: count }, (_, i) => ({
    code: invalidEvery && i % invalidEvery === 0 ? "x" : `CODE-${i}`,
    qty: i,
  }));
}

describe("chunk validation", () => {
  it("separates valid rows from errors with row numbers", () => {
    const result = validateRowsChunk(
      [
        { code: "OK-1", qty: 1 },
        { code: "x", qty: -1 },
        { code: "OK-2", qty: 2 },
      ],
      catalog.item
    );
    expect(result.valid.map((v) => v.rowNumber)).toEqual([1, 3]);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].rowNumber).toBe(2);
    expect(result.errors[0].message).toMatch(/code|qty/);
  });

  it("keeps row numbers absolute across chunks", () => {
    const result = validateRowsChunk([{ code: "x", qty: 1 }], catalog.item, 501);
    expect(result.errors[0].rowNumber).toBe(501);
  });
});

describe("bulk import", () => {
  it("imports 10 000 rows in chunks with progress, under 30 s", async () => {
    const repo: Repository = new RepositoryCore({
      catalog,
      driver: new MemoryDriver(),
    });
    const progress: number[] = [];
    const report = await importRowsWithValidation(repo, "item", rows(10_000, 10), {
      meta: catalog.item,
      onProgress: (p) => progress.push(p.done),
    });
    expect(report.total).toBe(10_000);
    expect(report.invalid).toBe(1000);
    expect(report.imported).toBe(9000);
    expect(report.cancelled).toBe(false);
    expect(report.durationMs).toBeLessThan(30_000);
    expect(progress[progress.length - 1]).toBe(10_000);
    expect(await repo.count("item")).toBe(9000);
  });

  it("cancels between chunks and keeps committed chunks", async () => {
    const repo: Repository = new RepositoryCore({
      catalog,
      driver: new MemoryDriver(),
    });
    const controller = new AbortController();
    const report = await importRowsWithValidation(repo, "item", rows(1200), {
      meta: catalog.item,
      chunkSize: 500,
      signal: controller.signal,
      onProgress: () => controller.abort(),
    });
    expect(report.cancelled).toBe(true);
    expect(await repo.count("item")).toBe(500);
  });

  it("builds an Excel-ready error report", () => {
    const sheet = errorReportRows([
      { rowNumber: 7, message: "code: too short", raw: { code: "x", qty: -1 } },
    ]);
    expect(sheet[0]).toMatchObject({ Row: 7, Error: "code: too short", code: "x" });
  });
});
