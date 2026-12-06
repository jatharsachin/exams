import { beforeEach, describe, expect, it } from "vitest";
import { MemoryDriver } from "@/data/memory-driver";
import { RepositoryCore, type EntityRow, type Repository } from "@/data/repository";
import { registryCatalog } from "@/data/registry";
import {
  applyMergePlan,
  buildChangePack,
  classifyMergeRow,
  planMerge,
  planMergeFromRepository,
  validateChangePack,
} from "@/data/merge-changes";

const row = (id: string, rev: number, updatedAt: string, name: string, deletedAt?: string): EntityRow => ({
  id,
  createdAt: "2026-01-01T00:00:00.000Z",
  createdBy: "Clerk",
  updatedAt,
  updatedBy: "Clerk",
  rev,
  deletedAt: deletedAt ?? null,
  name,
});

const local = row("1", 2, "2026-11-01T10:00:00.000Z", "Local name");

describe("change packs", () => {
  it("drops empty tables and validates the checksum", () => {
    const pack = buildChangePack(
      { student: [local], staff: [] },
      { since: "2026-10-01T00:00:00.000Z", exportedAt: "2026-11-02T00:00:00.000Z" }
    );
    expect(Object.keys(pack.tables)).toEqual(["student"]);
    expect(pack.totalRows).toBe(1);
    expect(validateChangePack(JSON.parse(JSON.stringify(pack))).ok).toBe(true);

    const tampered = JSON.parse(JSON.stringify(pack));
    tampered.tables.student[0].name = "Edited";
    expect(validateChangePack(tampered)).toEqual({
      ok: false,
      errors: ["Checksum mismatch — the file was edited or corrupted"],
    });
  });
});

describe("merge classification", () => {
  it("adds new records and applies newer-rev updates", () => {
    expect(classifyMergeRow("student", row("9", 1, "2026-11-01T00:00:00Z", "New"), null).decision).toBe("add");
    expect(
      classifyMergeRow("student", row("1", 3, "2026-11-02T00:00:00Z", "Other"), local).decision
    ).toBe("update");
  });

  it("flags concurrent edits as conflicts instead of overwriting", () => {
    expect(
      classifyMergeRow("student", row("1", 2, "2026-11-02T00:00:00Z", "Other"), local).decision
    ).toBe("conflict");
    expect(
      classifyMergeRow("student", row("1", 3, "2026-10-01T00:00:00Z", "Other"), local).decision
    ).toBe("conflict");
  });

  it("keeps the local row when it is newer, identical or deleted", () => {
    expect(
      classifyMergeRow("student", row("1", 1, "2026-10-01T00:00:00Z", "Old"), local).decision
    ).toBe("local-newer");
    expect(classifyMergeRow("student", local, local).decision).toBe("identical");
    expect(
      classifyMergeRow("student", row("1", 3, "2026-11-03T00:00:00Z", "X", "2026-11-03T00:00:00Z"), local)
        .decision
    ).toBe("ignored-delete");
  });

  it("counts decisions in a plan", () => {
    const pack = buildChangePack(
      {
        student: [
          row("9", 1, "2026-11-01T00:00:00Z", "New"),
          row("1", 2, "2026-11-02T00:00:00Z", "Conflict"),
        ],
      },
      { since: "2026-10-01T00:00:00Z" }
    );
    const plan = planMerge(pack, { "student:1": local });
    expect(plan.counts.add).toBe(1);
    expect(plan.counts.conflict).toBe(1);
    expect(plan.conflicts).toHaveLength(1);
  });
});

describe("merge apply", () => {
  let repo: Repository;

  beforeEach(async () => {
    repo = new RepositoryCore({ catalog: registryCatalog(), driver: new MemoryDriver() });
    await repo.importRows("student", [
      {
        ...local,
        prnNumber: "1202100450",
        studentName: "Local name",
      },
    ]);
    await repo.put("student", {
      id: "keep-me",
      prnNumber: "1202100451",
      studentName: "Untouched",
    });
  });

  it("adds, updates and never deletes local records", async () => {
    const pack = buildChangePack(
      {
        student: [
          {
            ...row("1", 3, "2026-11-05T00:00:00Z", "Merged name"),
            prnNumber: "1202100450",
            studentName: "Merged name",
          },
          { ...row("new", 1, "2026-11-05T00:00:00Z", "Added"), prnNumber: "1202100452", studentName: "Added" },
          { ...row("keep-me", 2, "2026-11-05T00:00:00Z", "Deleted", "2026-11-05T00:00:00Z") },
        ],
      },
      { since: "2026-10-01T00:00:00Z" }
    );
    const plan = await planMergeFromRepository(repo, pack);
    expect(plan.counts.update).toBe(1);
    expect(plan.counts.add).toBe(1);
    expect(plan.counts["ignored-delete"]).toBe(1);

    const result = await applyMergePlan(repo, plan, { actor: { name: "Clerk" } });
    expect(result.applied).toBe(2);
    expect((await repo.get<EntityRow>("student", "1"))?.studentName).toBe("Merged name");
    expect(await repo.get("student", "new")).toBeTruthy();
    // The incoming deletion was ignored.
    expect(await repo.get("student", "keep-me")).toBeTruthy();
  });

  it("applies a conflict only when the operator resolves it to incoming", async () => {
    const pack = buildChangePack(
      {
        student: [
          {
            ...local,
            prnNumber: "1202100450",
            studentName: "Other PC name",
          },
        ],
      },
      { since: "2026-10-01T00:00:00Z" }
    );
    const plan = await planMergeFromRepository(repo, pack);
    expect(plan.counts.conflict).toBe(1);
    const key = plan.conflicts[0].key;

    const skipped = await applyMergePlan(repo, plan, { actor: { name: "Clerk" } });
    expect(skipped.unresolvedConflicts).toBe(1);
    expect((await repo.get<EntityRow>("student", "1"))?.studentName).toBe("Local name");

    const resolved = await applyMergePlan(repo, plan, {
      actor: { name: "Clerk" },
      resolutions: { [key]: "incoming" },
    });
    expect(resolved.applied).toBe(1);
    expect((await repo.get<EntityRow>("student", "1"))?.studentName).toBe("Other PC name");
  });
});
