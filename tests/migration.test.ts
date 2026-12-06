import { describe, expect, it } from "vitest";
import { MemoryDriver } from "@/data/memory-driver";
import {
  RepositoryCore,
  type EntityRow,
  type BulkWriteOptions,
  type BulkWriteResult,
  type Repository,
} from "@/data/repository";
import { registryCatalog } from "@/data/registry";
import {
  canonicalJson,
  checksumEntries,
  fromLegacyEnvelope,
  runMigration,
  toLegacyEnvelope,
  verifyCollection,
  type MigrationSource,
  type SourceRow,
} from "@/data/migration";

function makeRepo(): { repo: Repository; driver: MemoryDriver } {
  const driver = new MemoryDriver();
  const repo = new RepositoryCore({ catalog: registryCatalog(), driver });
  return { repo, driver };
}

class ArrayMigrationSource implements MigrationSource {
  name = "old-test-db";
  constructor(
    private readonly data: Record<string, SourceRow[]>,
    private readonly config: Record<string, unknown> = {}
  ) {}

  async stores(): Promise<string[]> {
    return Object.keys(this.data);
  }
  async count(store: string): Promise<number> {
    return this.data[store]?.length ?? 0;
  }
  async readChunk(store: string, offset: number, limit: number): Promise<SourceRow[]> {
    return (this.data[store] ?? [])
      .slice(offset, offset + limit)
      .map((entry) => ({ key: entry.key, row: structuredClone(entry.row) }));
  }
  async readConfig(key: string): Promise<unknown | undefined> {
    return this.config[key];
  }
}

function fingerprint(data: Record<string, SourceRow[]>): string {
  return checksumEntries(
    Object.entries(data).flatMap(([store, rows]) =>
      rows.map((r) => ({ key: `${store}:${r.key}`, row: r.row }))
    )
  );
}

function fixture(studentCount = 10_000): Record<string, SourceRow[]> {
  const students: SourceRow[] = Array.from({ length: studentCount }, (_, i) => ({
    key: String(i),
    row: {
      registrationId: `REG-${i}`,
      seatNumber: String(1000 + i),
      prnNumber: String(1202100000 + i),
      studentName: `Student ${i}`,
      courseCode: i % 2 ? "BCOM" : "BSC",
      classCode: `${i % 4}`,
      subjectCode: `SUB-${i % 6}`,
      subjectName: `Subject ${i % 6}`,
      attendance: "NOT_MARKED",
    },
  }));
  return {
    students,
    rooms: [
      {
        key: "0",
        row: { id: "room-1", roomNumber: "101", benchCount: 20, studentsPerBench: 2 },
      },
    ],
    grievances: [
      {
        key: "0",
        row: {
          id: "grv-1",
          prnNumber: "1202100001",
          studentName: "A",
          category: "MARKS_MISMATCH",
          description: "demo",
          receivedDate: "2026-11-02",
          status: "OPEN",
          faculty: "Commerce",
          year: "SY",
        },
      },
    ],
    examOrders: [
      {
        key: "0",
        row: {
          id: "ord-1",
          orderNo: "BJCA/EX/2026-27/P1/004",
          orderType: "DUTY",
          orderDate: "2026-11-01",
          academicYear: "2026-2027",
          sessionName: "Winter Session (Oct/Nov 2026)",
          subject: "Duty order",
          body: "…",
          issuedBy: "Principal",
          status: "ISSUED",
          createdAt: "2026-11-01T09:00:00.000Z",
        },
      },
    ],
  };
}

describe("migration from the old database", () => {
  it("migrates a 10k-student old-format database with identical counts and checksums", async () => {
    const data = fixture(10_000);
    const before = fingerprint(data);
    const source = new ArrayMigrationSource(data, {
      scalars: { academicYear: "2026-2027", examSession: "WINTER_OCT_NOV" },
      collegeProfile: { collegeName: "Test College", centerCode: "0234" },
    });
    const { repo } = makeRepo();

    const progress: string[] = [];
    const report = await runMigration({
      source,
      repo,
      chunkSize: 500,
      onProgress: (p) => progress.push(`${p.phase}:${p.collection ?? ""}:${p.done}/${p.total}`),
    });

    expect(report.ok).toBe(true);
    expect(report.skipped).toBe(false);

    const students = report.collections.find((c) => c.collection === "students")!;
    expect(students.sourceCount).toBe(10_000);
    expect(students.targetCount).toBe(10_000);
    expect(students.sourceChecksum).toBe(students.targetChecksum);
    expect(students.ok).toBe(true);

    // Config singletons moved across.
    expect(report.config.find((c) => c.key === "scalars")?.ok).toBe(true);
    expect(report.config.find((c) => c.key === "collegeProfile")?.ok).toBe(true);

    // Every row landed, nothing was lost.
    expect(await repo.count("legacyStudents", { includeDeleted: true })).toBe(10_000);
    expect(await repo.count("legacyRooms", { includeDeleted: true })).toBe(1);

    // Report persisted: migration log + audit + versioned migrations table.
    expect(await repo.count("migrationLog")).toBe(1);
    expect(await repo.count("schemaMigration")).toBe(1);
    const audit = await repo.query("auditLog", {
      filters: [{ field: "action", value: "MIGRATE" }],
    });
    expect(audit.total).toBeGreaterThanOrEqual(1);

    // The OLD database is byte-for-byte untouched.
    expect(fingerprint(data)).toBe(before);

    // Progress was reported for every phase.
    expect(progress.some((p) => p.startsWith("copy:students"))).toBe(true);
    expect(progress.some((p) => p.startsWith("verify:students"))).toBe(true);
    expect(progress.some((p) => p.startsWith("finish"))).toBe(true);
  });

  it("skips a fresh install (no old database content)", async () => {
    const { repo } = makeRepo();
    const report = await runMigration({
      source: new ArrayMigrationSource({}),
      repo,
    });
    expect(report.skipped).toBe(true);
    expect(report.ok).toBe(true);
    expect(await repo.count("migrationLog")).toBe(0);
  });

  it("skips when the migration version was already applied", async () => {
    const data = fixture(2);
    const { repo } = makeRepo();
    const first = await runMigration({ source: new ArrayMigrationSource(data), repo });
    expect(first.skipped).toBe(false);
    const second = await runMigration({ source: new ArrayMigrationSource(data), repo });
    expect(second.skipped).toBe(true);
    expect(await repo.count("legacyStudents", { includeDeleted: true })).toBe(2);
  });

  it("re-running the copy is idempotent (deterministic envelope ids)", async () => {
    const data = fixture(50);
    const { repo } = makeRepo();
    await runMigration({ source: new ArrayMigrationSource(data), repo, writeReport: false });
    await runMigration({ source: new ArrayMigrationSource(data), repo, writeReport: false });
    expect(await repo.count("legacyStudents", { includeDeleted: true })).toBe(50);
  });

  it("keeps the old database active when verification fails", async () => {
    const data = fixture(20);
    const before = fingerprint(data);
    const driver = new MemoryDriver();
    const catalog = registryCatalog();

    class CorruptingRepo extends RepositoryCore {
      override async importRows(
        entity: string,
        rows: EntityRow[],
        options?: BulkWriteOptions & { audit?: boolean }
      ): Promise<BulkWriteResult> {
        if (entity === "legacyStudents" && rows.length > 7) {
          rows = rows.map((row, i) =>
            i === 7 ? { ...row, studentName: "CORRUPTED" } : row
          );
        }
        return super.importRows(entity, rows, options);
      }
    }

    const repo = new CorruptingRepo({ catalog, driver });
    const report = await runMigration({
      source: new ArrayMigrationSource(data),
      repo,
    });
    expect(report.ok).toBe(false);
    const failed = report.collections.find((c) => c.collection === "students")!;
    expect(failed.ok).toBe(false);
    expect(failed.sourceChecksum).not.toBe(failed.targetChecksum);
    // No version marker → the app keeps using the old database.
    expect(await repo.count("schemaMigration")).toBe(0);
    expect(fingerprint(data)).toBe(before);
  });

  it("verifies counts and checksums order-independently", () => {
    const rows: SourceRow[] = [
      { key: "2", row: { b: 1, a: 2 } },
      { key: "1", row: { a: 1 } },
    ];
    const shuffled: SourceRow[] = [
      { key: "1", row: { a: 1 } },
      { key: "2", row: { a: 2, b: 1 } },
    ];
    expect(verifyCollection({ sourceEntries: rows, targetEntries: shuffled }).ok).toBe(true);
    expect(
      verifyCollection({
        sourceEntries: rows,
        targetEntries: [{ key: "1", row: { a: 1 } }],
      }).ok
    ).toBe(false);
  });

  it("round-trips old rows without losing envelope-colliding fields", () => {
    const old: SourceRow = {
      key: "17",
      row: {
        id: "legacy-id",
        createdAt: "2019-01-01T00:00:00.000Z",
        name: "A",
        extra: { note: "old extra" },
      },
    };
    const envelope = toLegacyEnvelope("examOrders", old, {
      now: "2026-12-06T00:00:00.000Z",
      actor: "migration",
    });
    expect(envelope.id).toBe("L:examOrders:17");
    expect(envelope.extra).toMatchObject({
      legacyKey: "17",
      legacyStore: "examOrders",
      legacy: {
        id: "legacy-id",
        createdAt: "2019-01-01T00:00:00.000Z",
        extra: { note: "old extra" },
      },
    });
    expect(fromLegacyEnvelope(envelope)).toEqual(old);
  });

  it("canonical JSON ignores key order but keeps values", () => {
    expect(canonicalJson({ b: 1, a: [2, { d: 4, c: 3 }] })).toBe(
      canonicalJson({ a: [2, { c: 3, d: 4 }], b: 1 })
    );
    expect(canonicalJson({ a: 1 })).not.toBe(canonicalJson({ a: 2 }));
  });
});
