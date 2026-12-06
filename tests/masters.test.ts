import { beforeEach, describe, expect, it } from "vitest";
import { MemoryDriver } from "@/data/memory-driver";
import { RepositoryCore, type EntityRow, type Repository } from "@/data/repository";
import { registryCatalog } from "@/data/registry";
import {
  assertRatesVerified,
  canDeleteMaster,
  deactivateMaster,
  effectiveMaster,
  effectiveOn,
  masterHistory,
  renderTemplate,
  restoreMasterVersion,
  rolloverAcademicYear,
  sessionCompleteness,
  snapshotValue,
  takeSnapshot,
  templateVariables,
  whereUsed,
} from "@/data/masters";

let repo: Repository;

beforeEach(() => {
  repo = new RepositoryCore({
    catalog: registryCatalog(),
    driver: new MemoryDriver(),
  });
});

const actor = { name: "Clerk", role: "Exam Clerk" };

async function seedProgramme(code = "BSC"): Promise<EntityRow> {
  return repo.put("programme", {
    id: `prog-${code}`,
    code,
    name: `Programme ${code}`,
    level: "UG",
    degree: "Bachelor",
    durationYears: 3,
  });
}

describe("effective dating", () => {
  const versions = [
    { effectiveFrom: "2024-04-01", amount: 100 },
    { effectiveFrom: "2025-06-01", amount: 120 },
    { effectiveFrom: "2026-06-01", amount: 150 },
    { effectiveFrom: "2026-01-01", effectiveTo: "2026-05-31", amount: 130 },
  ];

  it("returns the version in force on a date", () => {
    expect(effectiveOn(versions, "2024-05-01")?.amount).toBe(100);
    expect(effectiveOn(versions, "2025-07-01")?.amount).toBe(120);
    expect(effectiveOn(versions, "2026-02-01")?.amount).toBe(130);
    expect(effectiveOn(versions, "2026-07-01")?.amount).toBe(150);
    expect(effectiveOn(versions, "2023-01-01")).toBeUndefined();
  });

  it("reads the effective master from the repository", async () => {
    await repo.put("rateCard", {
      dutyType: "Supervisor",
      unit: "PER_SESSION",
      amount: 100,
      effectiveFrom: "2024-04-01",
      verified: true,
    });
    await repo.put("rateCard", {
      dutyType: "Supervisor",
      unit: "PER_SESSION",
      amount: 200,
      effectiveFrom: "2026-01-01",
      verified: true,
    });
    const row = await effectiveMaster(repo, "rateCard", "2026-06-01", {
      field: "dutyType",
      value: "Supervisor",
    });
    expect(row?.amount).toBe(200);
  });
});

describe("master snapshots", () => {
  it("keeps a reprint identical after the master changes", async () => {
    const rate = await repo.put("rateCard", {
      dutyType: "Supervisor",
      unit: "PER_SESSION",
      amount: 100,
      effectiveFrom: "2026-01-01",
    });
    const snapshot = takeSnapshot("rateCard", rate);
    await repo.update("rateCard", rate.id, { amount: 999 });
    expect(snapshotValue(snapshot, "amount", 0)).toBe(100);
    expect(snapshot.rev).toBe(1);
  });
});

describe("templates", () => {
  it("renders variables and reports missing ones", () => {
    const body =
      "To, {{institution.name}}\nSub: duty on {{exam.date}} for {{staff.name}}";
    const vars = {
      institution: { name: "B.J. College" },
      exam: { date: "10/11/2026" },
    };
    const rendered = renderTemplate(body, vars);
    expect(rendered.text).toContain("B.J. College");
    expect(rendered.text).toContain("10/11/2026");
    expect(rendered.missing).toEqual(["staff.name"]);
    expect(templateVariables(body)).toEqual([
      "institution.name",
      "exam.date",
      "staff.name",
    ]);
  });
});

describe("where-used protection", () => {
  it("lists referencing rows and blocks hard delete", async () => {
    const programme = await seedProgramme();
    await repo.put("subject", {
      code: "CS-351",
      title: "Data Structures",
      programmeCodes: ["BSC"],
      semester: 3,
      patternCode: "NEP",
    });

    const used = await whereUsed(repo, "programme", programme.id);
    expect(used).toEqual([
      expect.objectContaining({ entity: "subject", field: "programmeCodes", count: 1 }),
    ]);

    const check = await canDeleteMaster(repo, "programme", programme.id);
    expect(check.ok).toBe(false);
    expect(check.used[0].count).toBe(1);
  });

  it("deactivates instead of deleting and allows delete when unused", async () => {
    const programme = await seedProgramme("BCOM");
    const deactivated = await deactivateMaster(repo, "programme", programme.id, actor);
    expect(deactivated.status).toBe("INACTIVE");
    const check = await canDeleteMaster(repo, "programme", programme.id);
    expect(check.ok).toBe(true);
  });
});

describe("change history and restore", () => {
  it("restores a previous version as a NEW revision", async () => {
    const created = await repo.put(
      "programme",
      {
        code: "BSC",
        name: "Original name",
        level: "UG",
        degree: "Bachelor",
        durationYears: 3,
      },
      { actor }
    );
    await repo.update("programme", created.id, { name: "Changed name" }, { actor });

    const history = await masterHistory(repo, "programme", created.id);
    expect(history.length).toBeGreaterThanOrEqual(2);
    const createEntry = history.find((entry) => entry.rev === 1)!;
    expect((createEntry.after as EntityRow).name).toBe("Original name");

    const restored = await restoreMasterVersion(repo, createEntry.auditId, actor);
    expect(restored.name).toBe("Original name");
    expect(restored.rev).toBe(3);
  });
});

describe("completeness gate", () => {
  it("lists every missing item on an empty database", async () => {
    const result = await sessionCompleteness(repo);
    expect(result.ok).toBe(false);
    expect(result.missing.map((i) => i.key)).toEqual(
      expect.arrayContaining(["institution", "rates", "staff", "rooms", "templates"])
    );
    for (const item of result.missing) expect(item.fixTab).toBeTruthy();
  });

  it("turns green when every master exists", async () => {
    await repo.put("institution", {
      id: "institution",
      name: "B.J. College",
      letterhead: { text: "Header", logoDataUrl: "", footer: "" },
    });
    await seedProgramme();
    await repo.put("pattern", {
      code: "NEP",
      name: "NEP 2024",
      effectiveFrom: "2026-06-01",
    });
    await repo.put("programmeSubject", {
      programmeCode: "BSC",
      subjectCode: "CS-351",
      patternCode: "NEP",
      semester: 3,
    });
    await repo.put("lookup", { list: "Category", code: "OPEN", labelEn: "Open" });
    await repo.put("staff", {
      employeeCode: "EMP-1",
      fullName: "Demo Staff",
      designation: "Clerk",
      category: "NON_TEACHING",
    });
    await repo.put("room", { roomNumber: "101", benchCount: 20, studentsPerBench: 2 });
    await repo.put("rateCard", {
      dutyType: "Supervisor",
      unit: "PER_SESSION",
      amount: 100,
      effectiveFrom: "2026-01-01",
      verified: true,
    });
    await repo.put("template", { kind: "DUTY_ORDER", name: "Duty order", body: "…" });

    const result = await sessionCompleteness(repo);
    expect(result.missing).toEqual([]);
    expect(result.ok).toBe(true);
  });
});

describe("bill printing gate", () => {
  it("blocks when there is no rate or the rate is unverified", async () => {
    await expect(assertRatesVerified(repo, "2026-12-06")).rejects.toThrow(/No remuneration rate/);
    const rate = await repo.put("rateCard", {
      dutyType: "Supervisor",
      unit: "PER_SESSION",
      amount: 100,
      effectiveFrom: "2026-01-01",
      verified: false,
    });
    await expect(assertRatesVerified(repo, "2026-12-06")).rejects.toThrow(/UNVERIFIED/);
    await repo.update("rateCard", rate.id, { verified: true });
    await expect(assertRatesVerified(repo, "2026-12-06")).resolves.toBeUndefined();
  });
});

describe("academic-year rollover", () => {
  it("previews first, then clones masters and promotes students without touching the old year", async () => {
    await repo.put("examSession", {
      id: "sess-26",
      academicYear: "2026-2027",
      term: "ODD",
      label: "Winter Session (Oct/Nov 2026)",
      startDate: "2026-10-01",
    });
    await repo.put("rateCard", {
      dutyType: "Supervisor",
      unit: "PER_SESSION",
      amount: 100,
      effectiveFrom: "2026-07-01",
    });
    const student = await repo.put("student", {
      prnNumber: "1202100450",
      studentName: "Patil A",
      academicYear: "2026-2027",
      classCode: "FY-BSC",
    });

    const preview = await rolloverAcademicYear(repo, {
      fromYear: "2026-2027",
      toYear: "2027-2028",
      classPromotion: { "FY-BSC": "SY-BSC" },
      graduateClasses: ["TY-BSC"],
    });
    expect(preview.entities.find((e) => e.entity === "examSession")?.toClone).toBe(1);
    expect(preview.entities.find((e) => e.entity === "rateCard")?.toClone).toBe(1);
    expect(preview.studentsToPromote).toBe(1);
    // Dry run wrote nothing.
    expect(await repo.count("examSession")).toBe(1);
    expect((await repo.get<EntityRow>("student", student.id))?.classCode).toBe("FY-BSC");

    const applied = await rolloverAcademicYear(repo, {
      fromYear: "2026-2027",
      toYear: "2027-2028",
      classPromotion: { "FY-BSC": "SY-BSC" },
      graduateClasses: ["TY-BSC"],
      dryRun: false,
      actor,
    });
    expect(applied.problems).toEqual([]);
    expect(await repo.count("examSession")).toBe(2);
    expect(await repo.count("rateCard")).toBe(2);
    const promoted = await repo.get<EntityRow>("student", student.id);
    expect(promoted?.classCode).toBe("SY-BSC");
    expect(promoted?.academicYear).toBe("2027-2028");
    // Old session is untouched.
    expect((await repo.get<EntityRow>("examSession", "sess-26"))?.academicYear).toBe(
      "2026-2027"
    );

    // Re-running is idempotent: nothing new to clone.
    const again = await rolloverAcademicYear(repo, {
      fromYear: "2026-2027",
      toYear: "2027-2028",
      classPromotion: { "FY-BSC": "SY-BSC" },
    });
    expect(again.entities.every((e) => e.toClone === 0)).toBe(true);
  });

  it("flags graduates and rejects non-consecutive years", async () => {
    await repo.put("student", {
      prnNumber: "1202100451",
      studentName: "Graduate",
      academicYear: "2026-2027",
      classCode: "TY-BSC",
    });
    const plan = await rolloverAcademicYear(repo, {
      fromYear: "2026-2027",
      toYear: "2027-2028",
      graduateClasses: ["TY-BSC"],
    });
    expect(plan.studentsGraduating).toBe(1);

    const bad = await rolloverAcademicYear(repo, {
      fromYear: "2026-2027",
      toYear: "2029-2030",
    });
    expect(bad.problems[0]).toMatch(/consecutive/);
  });
});
