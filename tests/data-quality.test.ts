import { beforeEach, describe, expect, it } from "vitest";
import { MemoryDriver } from "@/data/memory-driver";
import { RepositoryCore, type EntityRow, type Repository } from "@/data/repository";
import { registryCatalog } from "@/data/registry";
import { runDataQuality } from "@/data/data-quality";

let repo: Repository;
let driver: MemoryDriver;

beforeEach(() => {
  driver = new MemoryDriver();
  repo = new RepositoryCore({ catalog: registryCatalog(), driver });
});

const envelope = (id: string) => ({
  id,
  createdAt: "2026-01-01T00:00:00.000Z",
  createdBy: "Clerk",
  updatedAt: "2026-01-01T00:00:00.000Z",
  updatedBy: "Clerk",
  rev: 1,
});

describe("data quality dashboard", () => {
  it("is clean on an empty database", async () => {
    const report = await runDataQuality(repo);
    expect(report.totalIssues).toBe(0);
    expect(report.ok).toBe(true);
    expect(report.checks).toHaveLength(5);
  });

  it("detects missing mobile, duplicate names, invalid PRN, missing subject and staff bank", async () => {
    await repo.put("student", {
      prnNumber: "1202100450",
      studentName: "Patil Aditya",
      mobile: "9999999999",
      subjectCode: "CS-351",
    });
    await repo.put("student", {
      prnNumber: "1202100451",
      studentName: "Patil Aditya",
      subjectCode: "CS-351",
    });
    await repo.put("student", {
      prnNumber: "1202100452",
      studentName: "Shinde Meera",
      mobile: "8888888888",
    });
    await repo.put("staff", {
      employeeCode: "EMP-1",
      fullName: "Demo Staff",
      designation: "Clerk",
      category: "NON_TEACHING",
    });

    // Corrupted rows bypass the repository (as imported/edited files would).
    driver.seed("student", {
      ...envelope("bad-prn"),
      prnNumber: "ABC-12",
      studentName: "Bad PRN",
      subjectCode: "CS-351",
    } as EntityRow);

    const report = await runDataQuality(repo);
    const byKey = Object.fromEntries(report.checks.map((check) => [check.key, check]));
    expect(byKey["student.mobile"].count).toBe(2);
    expect(byKey["student.duplicateName"].count).toBe(1);
    expect(byKey["student.prnFormat"].count).toBe(1);
    expect(byKey["student.subjectMapping"].count).toBe(1);
    expect(byKey["staff.bank"].count).toBe(1);
    expect(report.ok).toBe(false);
    expect(byKey["student.prnFormat"].examples[0]).toContain("ABC-12");
    // Nothing was changed.
    expect(await repo.count("student")).toBe(4);
  });
});
