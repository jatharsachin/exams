// scripts/perf.ts
/**
 * Performance harness (D7).
 *
 * Generates synthetic students with 6 subjects each (≈300k mark rows at 50k
 * students) and measures: import, PRN lookup, name search, first screen,
 * seating generation, attendance bulk update, result analysis, backup export
 * and restore.
 *
 * Run through Vitest (path aliases + fast transform):
 *   npx vitest run tests/perf.test.ts          # 10k budget check
 *   node scripts/run-perf.mjs                  # 10k/25k/50k full run
 *
 * Budgets enforced at 10k: first screen < 2 000 ms, PRN lookup < 100 ms.
 */

import { writeFileSync } from "node:fs";
import { z } from "zod";
import {
  RepositoryCore,
  type Catalog,
  type EntityRow,
  type QueryPage,
  type Repository,
} from "../src/data/repository";
import { MemoryDriver } from "../src/data/memory-driver";
import {
  generateSeatingArrangement,
  type ClassroomCapacity,
  type StudentCandidate,
} from "../src/lib/seating-engine";

export const PERF_BUDGETS = {
  firstScreenMs: 2_000,
  lookupMs: 100,
};

export interface PerfRow {
  size: number;
  studentRows: number;
  markRows: number;
  timings: Record<string, number>;
}

export interface PerfResult {
  rows: PerfRow[];
  markdown: string;
  budgets: {
    ok: boolean;
    firstScreenMs: number;
    lookupMs: number;
    failures: string[];
  };
}

const catalog: Catalog = {
  student: {
    name: "student",
    schema: z.object({
      prn: z.string(),
      name: z.string(),
      programme: z.string(),
      attendance: z.string().default("NOT_MARKED"),
    }),
    indexes: ["prn", "name", "programme"],
  },
  mark: {
    name: "mark",
    schema: z.object({
      prn: z.string(),
      subject: z.string(),
      marks: z.number(),
      result: z.string(),
    }),
    indexes: ["prn", "subject", "result"],
  },
  auditLog: { name: "auditLog", schema: z.looseObject({}), indexes: ["entity"] },
};

function makeRepo(): Repository {
  return new RepositoryCore({ catalog, driver: new MemoryDriver() });
}

/** Deterministic PRNG so timings are comparable between runs. */
function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SURNAMES = ["Patil", "Shinde", "Jadhav", "Gaikwad", "Kale", "Pawar", "Deshmukh", "More"];

function generate(size: number) {
  const rand = mulberry32(20261206);
  const students = Array.from({ length: size }, (_, i) => ({
    prn: String(1_202_100_000 + i),
    name: `Student ${String(i).padStart(6, "0")} ${SURNAMES[i % SURNAMES.length]}`,
    programme: ["BSC", "BCOM", "BA", "BCA"][i % 4],
    attendance: "NOT_MARKED",
  }));
  const marks = students.flatMap((student) =>
    Array.from({ length: 6 }, (_, j) => {
      const value = Math.floor(rand() * 100);
      return {
        prn: student.prn,
        subject: `SUB-${j}`,
        marks: value,
        result: value >= 40 ? "PASS" : "FAIL",
      };
    })
  );
  return { students, marks };
}

function seats(size: number, students: ReturnType<typeof generate>["students"]): {
  candidates: StudentCandidate[];
  rooms: ClassroomCapacity[];
} {
  const candidates: StudentCandidate[] = students.map((student, i) => ({
    registrationId: `REG-${i}`,
    seatNumber: String(100_000 + i),
    prnNumber: student.prn,
    studentName: student.name,
    courseCode: student.programme,
    classCode: `${i % 4}`,
    subjectCode: `SUB-${i % 6}`,
    subjectName: `Subject ${i % 6}`,
  }));
  const benches = 30;
  const roomCount = Math.max(1, Math.ceil(size / (benches * 2)));
  const rooms: ClassroomCapacity[] = Array.from({ length: roomCount }, (_, i) => ({
    id: `room-${i}`,
    roomNumber: String(101 + i),
    benchCount: benches,
    studentsPerBench: 2,
  }));
  return { candidates, rooms };
}

async function readAll(repo: Repository, entity: string): Promise<EntityRow[]> {
  const out: EntityRow[] = [];
  let cursor: string | null = null;
  do {
    const page: QueryPage<EntityRow> = await repo.query(entity, { limit: 5000, cursor });
    out.push(...page.rows);
    cursor = page.nextCursor;
  } while (cursor);
  return out;
}

async function measure(fn: () => Promise<unknown> | unknown): Promise<number> {
  const started = performance.now();
  await fn();
  return Math.round((performance.now() - started) * 10) / 10;
}

async function runOne(size: number): Promise<PerfRow> {
  const { students, marks } = generate(size);
  const timings: Record<string, number> = {};

  const importRepo = makeRepo();
  timings.import = await measure(async () => {
    await importRepo.bulkPut("student", students, { chunkSize: 500 });
    await importRepo.bulkPut("mark", marks, { chunkSize: 500 });
  });

  timings.prnLookup = await measure(async () => {
    const prn = students[Math.floor(size / 2)].prn;
    const page = await importRepo.query("student", {
      filters: [{ field: "prn", op: "eq", value: prn }],
      limit: 1,
    });
    if (page.rows.length !== 1) throw new Error("PRN lookup failed");
  });

  timings.nameSearch = await measure(async () => {
    const page = await importRepo.query("student", {
      search: { fields: ["name"], term: "Student 0001", mode: "prefix" },
      limit: 20,
    });
    if (page.rows.length === 0) throw new Error("name search found nothing");
  });

  timings.firstScreen = await measure(async () => {
    const page = await importRepo.query("student", {
      sort: { field: "updatedAt", direction: "desc" },
      limit: 50,
    });
    if (page.rows.length !== 50) throw new Error("first screen short");
  });

  const { candidates, rooms } = seats(size, students);
  timings.seating = await measure(() => {
    const result = generateSeatingArrangement(candidates, rooms, 1, {
      maxCandidatesPerBlock: 30,
    });
    if (result.blocks.length === 0) throw new Error("no seating blocks");
  });

  timings.attendanceBulk = await measure(async () => {
    const page = await importRepo.query("student", { limit: 1000 });
    await importRepo.bulkPut(
      "student",
      page.rows.map((row) => ({ ...row, attendance: "PRESENT" })),
      { chunkSize: 500 }
    );
  });

  timings.resultAnalysis = await measure(async () => {
    let pass = 0;
    let fail = 0;
    let sum = 0;
    let cursor: string | null = null;
    do {
      const page: QueryPage<EntityRow> = await importRepo.query("mark", { limit: 5000, cursor });
      for (const row of page.rows) {
        if (row.result === "PASS") pass++;
        else fail++;
        sum += Number(row.marks);
      }
      cursor = page.nextCursor;
    } while (cursor);
    if (pass + fail !== marks.length) throw new Error("analysis lost rows");
    if (sum <= 0) throw new Error("analysis sum");
  });

  const tables = ["student", "mark"];
  let exported = 0;
  timings.backupExport = await measure(async () => {
    for (const table of tables) {
      const rows = await readAll(importRepo, table);
      exported += rows.length;
      // NDJSON per table, exactly what the zip backup stores.
      const ndjson = rows.map((row) => JSON.stringify(row)).join("\n");
      if (!ndjson.length) throw new Error("empty backup");
    }
  });

  timings.backupRestore = await measure(async () => {
    const restored = makeRepo();
    let restoredRows = 0;
    for (const table of tables) {
      const rows = await readAll(importRepo, table);
      await restored.importRows(table, rows, {
        chunkSize: 500,
        audit: false,
      });
      restoredRows += rows.length;
    }
    if (restoredRows !== exported) throw new Error("restore lost rows");
  });

  return {
    size,
    studentRows: students.length,
    markRows: marks.length,
    timings,
  };
}

const LABELS: Record<string, string> = {
  import: "Import (students + marks)",
  prnLookup: "PRN lookup",
  nameSearch: "Name search",
  firstScreen: "First screen (50 rows)",
  seating: "Seating generation",
  attendanceBulk: "Attendance bulk update",
  resultAnalysis: "Result analysis",
  backupExport: "Backup export (NDJSON)",
  backupRestore: "Restore into new DB",
};

export function renderMarkdown(rows: PerfRow[]): string {
  const operations = Object.keys(LABELS);
  const lines: string[] = [];
  lines.push("# Performance results");
  lines.push("");
  lines.push(
    "Generated by `scripts/perf.ts` (Vitest, in-memory driver). Send this file with every release."
  );
  lines.push("");
  lines.push(
    `Budgets enforced at 10 000 students: first screen < ${PERF_BUDGETS.firstScreenMs} ms, PRN lookup < ${PERF_BUDGETS.lookupMs} ms.`
  );
  lines.push("");
  lines.push(`| Operation | ${rows.map((r) => `${r.size.toLocaleString("en-IN")} students`).join(" | ")} |`);
  lines.push(`|---|${rows.map(() => "---:").join("|")}|`);
  for (const operation of operations) {
    lines.push(
      `| ${LABELS[operation]} | ${rows.map((r) => `${r.timings[operation]} ms`).join(" | ")} |`
    );
  }
  lines.push(
    `| Rows (students / marks) | ${rows.map((r) => `${r.studentRows.toLocaleString("en-IN")} / ${r.markRows.toLocaleString("en-IN")}`).join(" | ")} |`
  );
  lines.push("");
  lines.push(
    "The in-memory driver is the worst case for indexed queries (it scans); IndexedDB uses the registry indexes, so PRN lookups and prefix searches are faster in the browser. Seating, analysis and backup are pure computation and match the browser."
  );
  lines.push("");
  return lines.join("\n");
}

export async function runPerfSuite(options: {
  sizes?: number[];
  writeDocs?: boolean;
} = {}): Promise<PerfResult> {
  const sizes = options.sizes ?? [10_000];
  const rows: PerfRow[] = [];
  for (const size of sizes) rows.push(await runOne(size));

  const base = rows.find((row) => row.size === 10_000) ?? rows[0];
  const failures: string[] = [];
  if (base.timings.firstScreen > PERF_BUDGETS.firstScreenMs) {
    failures.push(
      `first screen ${base.timings.firstScreen} ms > ${PERF_BUDGETS.firstScreenMs} ms`
    );
  }
  if (base.timings.prnLookup > PERF_BUDGETS.lookupMs) {
    failures.push(
      `PRN lookup ${base.timings.prnLookup} ms > ${PERF_BUDGETS.lookupMs} ms`
    );
  }

  const markdown = renderMarkdown(rows);
  if (options.writeDocs) {
    writeFileSync("docs/PERF.md", markdown, "utf8");
  }
  return {
    rows,
    markdown,
    budgets: {
      ok: failures.length === 0,
      firstScreenMs: base.timings.firstScreen,
      lookupMs: base.timings.prnLookup,
      failures,
    },
  };
}
