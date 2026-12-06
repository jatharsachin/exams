// tests/cycle.test.ts
/**
 * Exam-session lifecycle through the repository: plan creation, checklist
 * persistence, master-completeness gate, stage advance and close/archive.
 */

import { beforeEach, describe, expect, it } from "vitest";
import { MemoryDriver } from "@/data/memory-driver";
import { RepositoryCore, type Repository } from "@/data/repository";
import { registryCatalog } from "@/data/registry";
import {
  advanceCycle,
  closeAndArchiveCycle,
  ensureCyclePlan,
  loadCyclePlan,
  toggleCycleItem,
  waiveCycleItem,
} from "@/data/cycle";
import { stageItems } from "@/domain/exam-cycle";

let repo: Repository;

const actor = { name: "Clerk", role: "Exam Clerk" };
const sessionInput = { id: "ses-1", startDate: "2026-12-06" };

beforeEach(async () => {
  repo = new RepositoryCore({
    catalog: registryCatalog(),
    driver: new MemoryDriver(),
  });
  await repo.put("examSession", {
    id: "ses-1",
    academicYear: "2026-2027",
    term: "ODD",
    label: "Oct/Nov 2026",
    startDate: "2026-12-06",
  });
});

/** Every master the completeness gate checks, filled and verified. */
async function seedCompleteMasters(): Promise<void> {
  await repo.put("institution", {
    name: "Test College",
    letterhead: { text: "Savitribai Phule Pune University" },
  });
  await repo.put("programme", {
    code: "BSC",
    name: "B.Sc.",
    level: "UG",
    degree: "Bachelor",
    durationYears: 3,
  });
  await repo.put("programmeSubject", {
    programmeCode: "BSC",
    subjectCode: "CS-301",
    patternCode: "NEP-2024",
  });
  await repo.put("lookup", { list: "Category", code: "OPEN", labelEn: "Open" });
  await repo.put("staff", {
    employeeCode: "EMP-1",
    fullName: "Test Teacher",
    designation: "Assistant Professor",
    category: "TEACHING",
  });
  await repo.put("room", { roomNumber: "101", benchCount: 10, capacity: 20 });
  await repo.put("rateCard", {
    dutyType: "Junior Supervisor",
    unit: "PER_SESSION",
    amount: 500,
    effectiveFrom: "2026-06-01",
    verified: true,
    status: "ACTIVE",
  });
  await repo.put("template", { kind: "ORDER", name: "Duty order" });
}

async function completeCurrentStage(): Promise<void> {
  const plan = (await loadCyclePlan(repo, "ses-1"))!;
  for (const item of stageItems(plan)) {
    if (item.required && !item.done && !item.waived) {
      await toggleCycleItem(repo, (await loadCyclePlan(repo, "ses-1"))!, item.id, true, actor);
    }
  }
}

describe("exam cycle lifecycle", () => {
  it("creates the template plan once and persists it", async () => {
    const first = await ensureCyclePlan(repo, sessionInput, actor);
    expect(first.stage).toBe("PLANNING");
    expect(first.checklist.length).toBeGreaterThan(20);

    const again = await ensureCyclePlan(repo, sessionInput, actor);
    expect(again.checklist.length).toBe(first.checklist.length);
    expect((await loadCyclePlan(repo, "ses-1"))?.stage).toBe("PLANNING");
  });

  it("persists a checklist tick with who did it", async () => {
    const plan = await ensureCyclePlan(repo, sessionInput, actor);
    const item = stageItems(plan)[0];
    await toggleCycleItem(repo, plan, item.id, true, actor);

    const reloaded = (await loadCyclePlan(repo, "ses-1"))!;
    const saved = reloaded.checklist.find((i) => i.id === item.id)!;
    expect(saved.done).toBe(true);
    expect(saved.doneBy).toBe("Clerk");
  });

  it("refuses to advance while masters are incomplete", async () => {
    const plan = await ensureCyclePlan(repo, sessionInput, actor);
    await completeCurrentStage();
    const result = await advanceCycle(repo, (await loadCyclePlan(repo, "ses-1"))!, actor);
    expect(result.error).toMatch(/Masters incomplete/);
    expect(result.plan.stage).toBe("PLANNING");
  });

  it("refuses to advance while a required checklist item is open", async () => {
    await seedCompleteMasters();
    const plan = await ensureCyclePlan(repo, sessionInput, actor);
    const result = await advanceCycle(repo, plan, actor);
    expect(result.error).toMatch(/Complete required items first/);
  });

  it("advances the stage and mirrors it on the exam session", async () => {
    await seedCompleteMasters();
    await ensureCyclePlan(repo, sessionInput, actor);
    await completeCurrentStage();

    const result = await advanceCycle(repo, (await loadCyclePlan(repo, "ses-1"))!, actor);
    expect(result.error).toBeUndefined();
    expect(result.plan.stage).toBe("INTERNAL_EVALUATION");

    const session = await repo.get<Record<string, unknown>>("examSession", "ses-1");
    expect(session?.stage).toBe("INTERNAL_EVALUATION");
  });

  it("closes into a read-only archive only after every required item is settled", async () => {
    await seedCompleteMasters();
    await ensureCyclePlan(repo, sessionInput, actor);

    const early = await closeAndArchiveCycle(
      repo,
      (await loadCyclePlan(repo, "ses-1"))!,
      actor
    );
    expect(early.error).toMatch(/Cannot close/);

    let plan = (await loadCyclePlan(repo, "ses-1"))!;
    for (const item of plan.checklist.filter((i) => i.required)) {
      plan = await toggleCycleItem(repo, plan, item.id, true, actor);
    }

    const closed = await closeAndArchiveCycle(repo, plan, actor);
    expect(closed.error).toBeUndefined();
    expect(closed.plan.stage).toBe("CLOSED");

    const session = await repo.get<Record<string, unknown>>("examSession", "ses-1");
    expect(session?.stage).toBe("CLOSED");
    expect(session?.closedAt).toBeTruthy();

    const item = closed.plan.checklist[0];
    await expect(toggleCycleItem(repo, closed.plan, item.id, false, actor)).rejects.toThrow(
      /read-only/
    );
  });

  it("keeps a waiver only with a written reason", async () => {
    const plan = await ensureCyclePlan(repo, sessionInput, actor);
    const item = stageItems(plan)[0];
    await expect(waiveCycleItem(repo, plan, item.id, "   ", actor)).rejects.toThrow(/reason/);
    const waived = await waiveCycleItem(repo, plan, item.id, "SPPU circular exemption", actor);
    expect(waived.checklist.find((i) => i.id === item.id)?.waived).toBe(true);
  });
});
