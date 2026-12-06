import { beforeEach, describe, expect, it } from "vitest";
import { MemoryDriver } from "@/data/memory-driver";
import { RepositoryCore, type EntityRow, type Repository } from "@/data/repository";
import { registryCatalog } from "@/data/registry";
import { integrityReportText, runIntegrityCheck } from "@/data/integrity";

let repo: Repository;
let driver: MemoryDriver;

beforeEach(() => {
  driver = new MemoryDriver();
  repo = new RepositoryCore({ catalog: registryCatalog(), driver });
});

describe("integrity checker", () => {
  it("is read-only and reports missing masters on an empty database", async () => {
    const report = await runIntegrityCheck(repo);
    expect(report.ok).toBe(true); // warnings only
    const missing = report.issues.filter((i) => i.kind === "MISSING_MASTER");
    expect(missing.map((i) => i.entity)).toEqual(
      expect.arrayContaining(["institution", "programme", "pattern", "examSession", "rateCard"])
    );
    expect(await repo.count("student")).toBe(0);
    expect(integrityReportText(report)).toContain("This report is read-only");
  });

  it("detects orphan references from registry relations", async () => {
    await repo.put("student", {
      prnNumber: "1202100450",
      studentName: "A",
      programmeCode: "NOPE",
      classCode: "NOPE-CLASS",
    });
    const report = await runIntegrityCheck(repo);
    const orphans = report.issues.filter((i) => i.kind === "ORPHAN_REFERENCE");
    expect(orphans.map((i) => i.entity)).toEqual(
      expect.arrayContaining(["student.programmeCode", "student.classCode"])
    );
    expect(orphans[0].count).toBeGreaterThan(0);
    expect(report.ok).toBe(false);
  });

  it("detects duplicate PRN and broken envelopes even if seeded around the repository", async () => {
    await repo.put("student", { prnNumber: "1202100450", studentName: "A" });
    const existing = (await repo.query("student")).rows[0];
    driver.seed("student", {
      ...(existing as EntityRow),
      id: "duplicate-row",
      prnNumber: "1202100450",
      rev: 0,
      createdAt: "",
    });
    const report = await runIntegrityCheck(repo);
    expect(report.issues.find((i) => i.kind === "DUPLICATE_PRN")?.count).toBe(1);
    expect(report.issues.find((i) => i.kind === "INVALID_ENVELOPE")?.count).toBe(1);
    // The duplicate was not deleted or repaired.
    expect(await repo.count("student")).toBe(2);
  });

  it("flags revision gaps as info", async () => {
    await repo.importRows("student", [
      {
        id: "rev-gap-row",
        createdAt: "2026-01-01T00:00:00.000Z",
        createdBy: "import",
        updatedAt: "2026-01-01T00:00:00.000Z",
        updatedBy: "import",
        rev: 5,
        prnNumber: "1202100451",
        studentName: "Imported",
      } as EntityRow,
    ]);
    await repo.put("auditLog", {
      timestamp: "2026-01-01T00:00:00.000Z",
      user: "Clerk",
      action: "UPDATE",
      entity: "student",
      entityId: "rev-gap-row",
      summary: "one audit row",
      after: { id: "rev-gap-row", rev: 2 },
    });
    const report = await runIntegrityCheck(repo);
    const gap = report.issues.find((i) => i.kind === "REV_GAP" && i.entity === "student");
    expect(gap?.severity).toBe("info");
    expect(gap?.count).toBe(1);
  });
});
