import { beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";
import { MemoryDriver } from "@/data/memory-driver";
import {
  ConflictError,
  DuplicateKeyError,
  RepositoryCore,
  ValidationError,
  type Catalog,
  type EntityRow,
  type Repository,
} from "@/data/repository";

const catalog: Catalog = {
  student: {
    name: "student",
    schema: z.object({
      prn: z.string().min(6),
      name: z.string().min(1),
      programme: z.string().default("BSC"),
      marks: z.number().default(0),
    }),
    indexes: ["prn", "name", "programme", "sessionId", "[sessionId+prn]"],
    uniqueKeys: [["prn"]],
    sessionScoped: true,
  },
  office: {
    name: "office",
    schema: z.object({ code: z.string(), name: z.string() }),
    indexes: ["code"],
    uniqueKeys: [["code"]],
  },
  stock: {
    name: "stock",
    schema: z.object({ item: z.string(), qty: z.number() }),
    indexes: ["item"],
  },
  auditLog: {
    name: "auditLog",
    schema: z.looseObject({ id: z.string() }),
    indexes: ["entity", "action", "timestamp"],
  },
};

interface Student extends EntityRow {
  prn: string;
  name: string;
  programme: string;
  marks: number;
}

let driver: MemoryDriver;
let repo: Repository;

beforeEach(() => {
  driver = new MemoryDriver();
  repo = new RepositoryCore({
    catalog,
    driver,
    now: () => "2026-12-06T10:00:00.000Z",
  });
});

const actor = { name: "Clerk", role: "Exam Clerk" };

describe("repository envelope", () => {
  it("stamps id, timestamps and rev on create", async () => {
    const row = await repo.put<Student>("student", {
      prn: "1202100450",
      name: "Patil Aditya",
    });
    expect(row.id).toMatch(/^[0-9A-HJKMNP-TV-Z]{26}$/);
    expect(row.rev).toBe(1);
    expect(row.createdAt).toBe("2026-12-06T10:00:00.000Z");
    expect(row.updatedBy).toBe("system");
    expect(row.extra).toEqual({});
  });

  it("carries the session on session-scoped rows and filters by it", async () => {
    const s1 = "session-2026";
    const s2 = "session-2027";
    await repo.put("student", { prn: "1202100450", name: "A" }, { sessionId: s1 });
    await repo.put("student", { prn: "1202100451", name: "B" }, { sessionId: s2 });
    const page = await repo.query<Student>("student", {
      filters: [{ field: "sessionId", value: s1 }],
    });
    expect(page.rows.map((r) => r.prn)).toEqual(["1202100450"]);
  });

  it("merges admin custom fields into extra without a migration", async () => {
    const row = await repo.put<Student>("student", {
      prn: "1202100450",
      name: "A",
      extra: { bloodGroup: "O+" },
    });
    expect(row.extra).toEqual({ bloodGroup: "O+" });
  });
});

describe("repository invariants", () => {
  it("rejects a duplicate unique key", async () => {
    await repo.put("student", { prn: "1202100450", name: "A" });
    await expect(
      repo.put("student", { prn: "1202100450", name: "B" })
    ).rejects.toBeInstanceOf(DuplicateKeyError);
  });

  it("allows a missing optional unique value", async () => {
    await repo.put("student", { prn: "1202100450", name: "A" });
    await repo.put("student", { prn: "1202100451", name: "B" });
    expect(await repo.count("student")).toBe(2);
  });

  it("rejects invalid records with a validation error", async () => {
    await expect(repo.put("student", { prn: "123", name: "A" })).rejects.toBeInstanceOf(
      ValidationError
    );
  });

  it("rejects a stale update (optimistic rev check)", async () => {
    const row = await repo.put<Student>("student", { prn: "1202100450", name: "A" });
    const first = await repo.update<Student>("student", row.id, { marks: 10 }, { expectedRev: 1 });
    expect(first.rev).toBe(2);
    await expect(
      repo.update("student", row.id, { marks: 20 }, { expectedRev: 1 })
    ).rejects.toBeInstanceOf(ConflictError);
    const current = await repo.get<Student>("student", row.id);
    expect(current?.marks).toBe(10);
  });

  it("preserves id and createdAt across updates and bumps rev", async () => {
    const row = await repo.put<Student>("student", { prn: "1202100450", name: "A" });
    const updated = await repo.update<Student>("student", row.id, { name: "B" });
    expect(updated.id).toBe(row.id);
    expect(updated.createdAt).toBe(row.createdAt);
    expect(updated.rev).toBe(2);
    expect(updated.name).toBe("B");
  });
});

describe("soft delete and restore", () => {
  it("hides deleted rows from normal reads but keeps them for the recycle bin", async () => {
    const row = await repo.put<Student>("student", { prn: "1202100450", name: "A" });
    await repo.softDelete("student", row.id, { actor });

    expect(await repo.get("student", row.id)).toBeNull();
    expect((await repo.get("student", row.id, { includeDeleted: true }))?.deletedAt).toBeTruthy();
    expect((await repo.query("student")).rows).toHaveLength(0);
    expect((await repo.query("student", { includeDeleted: true })).rows).toHaveLength(1);
    const bin = await repo.query("student", {
      includeDeleted: true,
      filters: [{ field: "deletedAt", op: "exists" }],
    });
    expect(bin.rows.map((r) => r.id)).toEqual([row.id]);

    const deleted = await repo.get<Student>("student", row.id, { includeDeleted: true });
    expect(deleted?.rev).toBe(2);
    await repo.restore("student", row.id, { actor });
    expect(await repo.get("student", row.id)).not.toBeNull();
  });

  it("refuses to upsert over a recycled row", async () => {
    const row = await repo.put<Student>("student", { prn: "1202100450", name: "A" });
    await repo.softDelete("student", row.id);
    await expect(
      repo.put("student", { id: row.id, prn: "1202100450", name: "B" })
    ).rejects.toThrow(/recycle bin/);
  });
});

describe("global audit", () => {
  it("writes an audit row in the same transaction as the change", async () => {
    const row = await repo.put<Student>("student", { prn: "1202100450", name: "A" }, { actor });
    const audits = await repo.query("auditLog");
    expect(audits.total).toBe(1);
    expect(audits.rows[0]).toMatchObject({
      action: "CREATE",
      entity: "student",
      entityId: row.id,
      user: "Clerk",
      role: "Exam Clerk",
    });

    await repo.update("student", row.id, { name: "B" }, { actor });
    const after = await repo.query("auditLog", { sort: { field: "timestamp" } });
    expect(after.total).toBe(2);
    expect(after.rows.some((r) => r.action === "UPDATE" && r.before && r.after)).toBe(true);
  });

  it("rolls the data AND the audit back when a transaction fails", async () => {
    await expect(
      repo.transaction(["student"], async (tx) => {
        await tx.put("student", { prn: "1202100450", name: "A" });
        throw new Error("boom");
      })
    ).rejects.toThrow("boom");
    expect(await repo.count("student")).toBe(0);
    expect(await repo.count("auditLog")).toBe(0);
  });

  it("commits or rolls back multi-table operations together", async () => {
    const row = await repo.put<Student>("student", { prn: "1202100450", name: "A" });

    await repo.transaction(["student", "stock"], async (tx) => {
      await tx.update("student", row.id, { marks: 1 });
      await tx.put("stock", { item: "AB-100", qty: 5 });
    });
    expect(await repo.count("stock")).toBe(1);

    await expect(
      repo.transaction(["student", "stock"], async (tx) => {
        await tx.update("student", row.id, { marks: 2 });
        await tx.put("stock", { item: "AB-101", qty: 5 });
        throw new Error("stock mismatch");
      })
    ).rejects.toThrow("stock mismatch");

    // Neither table kept the failed transaction.
    expect(await repo.count("stock")).toBe(1);
    expect((await repo.get<Student>("student", row.id))?.marks).toBe(1);
  });
});

describe("queries", () => {
  beforeEach(async () => {
    for (let i = 0; i < 25; i++) {
      await repo.put("student", {
        prn: `12021004${String(i).padStart(2, "0")}`,
        name: `Student ${String(i).padStart(2, "0")}`,
        programme: i % 2 ? "BCOM" : "BSC",
        marks: i,
      });
    }
  });

  it("filters, sorts and pages with a cursor", async () => {
    const first = await repo.query<Student>("student", {
      filters: [{ field: "programme", value: "BSC" }],
      sort: { field: "marks", direction: "desc" },
      limit: 5,
    });
    expect(first.total).toBe(13);
    expect(first.rows).toHaveLength(5);
    expect(first.rows[0].marks).toBe(24);
    expect(first.nextCursor).toBeTruthy();

    const second = await repo.query<Student>("student", {
      filters: [{ field: "programme", value: "BSC" }],
      sort: { field: "marks", direction: "desc" },
      limit: 5,
      cursor: first.nextCursor,
    });
    expect(second.rows[0].marks).toBe(14);
  });

  it("supports prefix search", async () => {
    const page = await repo.query<Student>("student", {
      search: { fields: ["name"], term: "student 1", mode: "prefix" },
    });
    expect(page.total).toBe(10); // 10..19
  });

  it("counts with filters", async () => {
    expect(
      await repo.count("student", { filters: [{ field: "programme", value: "BCOM" }] })
    ).toBe(12);
  });
});

describe("bulk import", () => {
  it("writes in chunks of 500 and reports progress", async () => {
    const rows = Array.from({ length: 1200 }, (_, i) => ({
      prn: `1202100${String(i).padStart(3, "0")}`,
      name: `S ${i}`,
    }));
    const progress: number[] = [];
    const result = await repo.bulkPut("student", rows, {
      chunkSize: 500,
      onProgress: (done) => progress.push(done),
    });
    expect(result.inserted).toBe(1200);
    expect(progress).toEqual([500, 1000, 1200]);
    expect(await repo.count("student")).toBe(1200);
  });

  it("rolls back a failing chunk (data + audit) and keeps earlier chunks", async () => {
    const rows = [
      { prn: "1202100001", name: "ok" },
      { prn: "1202100002", name: "ok" },
      { prn: "bad", name: "invalid" },
    ];
    let progress = 0;
    await expect(
      repo.bulkPut("student", rows, {
        chunkSize: 2,
        onProgress: (done) => (progress = done),
      })
    ).rejects.toBeInstanceOf(ValidationError);
    // first chunk committed, second rolled back entirely
    expect(progress).toBe(2);
    expect(await repo.count("student")).toBe(2);
    expect(await repo.count("auditLog")).toBe(1);
  });

  it("stops when aborted", async () => {
    const controller = new AbortController();
    const rows = Array.from({ length: 600 }, (_, i) => ({
      prn: `1202101${String(i).padStart(3, "0")}`,
      name: `S ${i}`,
    }));
    await expect(
      repo.bulkPut("student", rows, {
        chunkSize: 100,
        signal: controller.signal,
        onProgress: () => controller.abort(),
      })
    ).rejects.toThrow(/cancelled/);
    expect(await repo.count("student")).toBe(100);
  });
});

describe("change export (multi-PC base)", () => {
  it("exports rows changed since a timestamp including deletions", async () => {
    const row = await repo.put("student", { prn: "1202100450", name: "A" });
    await repo.softDelete("student", row.id);
    const changes = await repo.exportChangesSince("2026-01-01T00:00:00.000Z", [
      "student",
    ]);
    expect(changes.student).toHaveLength(1);
    expect(changes.student[0].deletedAt).toBeTruthy();
  });
});
