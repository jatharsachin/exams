// tests/exam-cycle.test.ts
import { describe, expect, it } from "vitest";
import {
  ExamSessionSchema,
  advanceStage,
  canAdvance,
  closeCycle,
  createCyclePlan,
  isSessionReadOnly,
  setChecklistItemDone,
  stageBlockers,
  stageCompletion,
  waiveChecklistItem,
} from "@/domain";

const session = ExamSessionSchema.parse({
  id: "es-1",
  academicYear: "2026-2027",
  term: "ODD",
  label: "Oct/Nov 2026",
  startDate: "2026-10-01",
  endDate: "2026-11-30",
});

describe("exam cycle state machine", () => {
  it("starts at PLANNING with a checklist and history", () => {
    const plan = createCyclePlan(session, new Date("2026-08-01T00:00:00Z"));
    expect(plan.stage).toBe("PLANNING");
    expect(plan.checklist.length).toBeGreaterThan(0);
    expect(plan.history).toHaveLength(1);
    expect(plan.checklist.every((i) => i.dueDate)).toBe(true);
  });

  it("blocks advancement until required items are done", () => {
    let plan = createCyclePlan(session);
    expect(canAdvance(plan).ok).toBe(false);
    expect(stageBlockers(plan).length).toBeGreaterThan(0);

    // Refused advance keeps the plan unchanged.
    const refused = advanceStage(plan);
    expect(refused.error).toBeTruthy();
    expect(refused.plan.stage).toBe("PLANNING");

    for (const item of plan.checklist.filter((i) => i.stage === "PLANNING")) {
      plan = setChecklistItemDone(plan, item.id, true, "Demo CEO");
    }
    expect(stageCompletion(plan)).toBe(100);
    expect(canAdvance(plan).ok).toBe(true);

    const advanced = advanceStage(plan, "Demo CEO");
    expect(advanced.error).toBeUndefined();
    expect(advanced.plan.stage).toBe("INTERNAL_EVALUATION");
    expect(advanced.plan.history).toHaveLength(2);
    expect(advanced.plan.history[0].exitedAt).toBeTruthy();
  });

  it("never mutates the input plan", () => {
    const plan = createCyclePlan(session);
    const item = plan.checklist[0];
    const before = JSON.stringify(plan.checklist[0]);
    const next = setChecklistItemDone(plan, item.id, true, "Demo");
    expect(plan.checklist[0].done).toBe(false);
    expect(JSON.stringify(plan.checklist[0])).toBe(before);
    expect(next.checklist[0].done).toBe(true);
  });

  it("waives a required item only with a reason", () => {
    const plan = createCyclePlan(session);
    const item = plan.checklist[0];
    expect(waiveChecklistItem(plan, item.id, "  ").checklist[0].waived).toBe(false);
    const waived = waiveChecklistItem(plan, item.id, "Not applicable this session");
    expect(waived.checklist[0].waived).toBe(true);
    expect(waived.checklist[0].note).toBe("Not applicable this session");
  });

  it("closes only when everything is complete, then becomes read-only", () => {
    let plan = createCyclePlan(session);
    expect(closeCycle(plan).error).toBeTruthy();

    for (const item of plan.checklist) {
      plan = setChecklistItemDone(plan, item.id, true, "Demo CEO");
    }
    const closed = closeCycle(plan, "Demo CEO");
    expect(closed.error).toBeUndefined();
    expect(closed.plan.stage).toBe("CLOSED");
    expect(closed.plan.closedAt).toBeTruthy();
    expect(isSessionReadOnly({ stage: closed.plan.stage })).toBe(true);
    // No further advancement out of CLOSED.
    expect(advanceStage(closed.plan).error).toBeTruthy();
  });
});
