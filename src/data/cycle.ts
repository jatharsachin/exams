// src/data/cycle.ts
/**
 * Exam-cycle lifecycle through the repository (C5).
 *
 * The pure state machine lives in `src/domain/exam-cycle.ts`. This module is
 * the persistence + policy layer around it:
 *
 *   - the plan (stage, checklist, history) is stored as one `appSetting` value
 *     per exam session, validated by ExamCyclePlanSchema on every read,
 *   - every mutation goes through the repository, so it is audited and
 *     revision-checked,
 *   - advancing a stage is gated by the master-data completeness check and by
 *     the stage's required checklist items,
 *   - closing is only possible when every required item is done or waived and
 *     makes the session a read-only archive (`examSession.stage = CLOSED`).
 */

import {
  advanceStage,
  closeCycle,
  createCyclePlan,
  ExamCyclePlanSchema,
  setChecklistItemDone,
  waiveChecklistItem,
  type ExamCyclePlan,
} from "@/domain/exam-cycle";
import type { ExamSession } from "@/domain/academic";
import { todayIST } from "@/lib/date-utils";
import { sessionCompleteness } from "./masters";
import type { Actor, EntityRow, Repository } from "./repository";

export const CYCLE_SETTING_PREFIX = "examCycle:";

export function cycleSettingKey(sessionId: string): string {
  return `${CYCLE_SETTING_PREFIX}${sessionId}`;
}

interface SettingRow extends EntityRow {
  key: string;
  value?: unknown;
}

/** Reads and validates the stored plan (null when none exists / corrupted). */
export async function loadCyclePlan(
  repo: Repository,
  sessionId: string
): Promise<ExamCyclePlan | null> {
  const row = await repo.get<SettingRow>("appSetting", cycleSettingKey(sessionId));
  if (!row) return null;
  const parsed = ExamCyclePlanSchema.safeParse(row.value);
  return parsed.success ? parsed.data : null;
}

async function saveCyclePlan(
  repo: Repository,
  plan: ExamCyclePlan,
  actor: Actor,
  summary: string
): Promise<ExamCyclePlan> {
  const valid = ExamCyclePlanSchema.parse(plan);
  const key = cycleSettingKey(valid.sessionId);
  const existing = await repo.get<SettingRow>("appSetting", key);
  await repo.put(
    "appSetting",
    { id: key, key, value: valid },
    {
      actor,
      expectedRev: existing?.rev,
      audit: { action: "UPDATE", summary },
    }
  );
  return valid;
}

/** Returns the stored plan, creating it from the template when absent. */
export async function ensureCyclePlan(
  repo: Repository,
  session: Pick<ExamSession, "id" | "startDate">,
  actor: Actor
): Promise<ExamCyclePlan> {
  const existing = await loadCyclePlan(repo, session.id);
  if (existing) return existing;
  const plan = createCyclePlan(session);
  return saveCyclePlan(repo, plan, actor, `Created exam cycle plan for ${session.id}`);
}

export async function toggleCycleItem(
  repo: Repository,
  plan: ExamCyclePlan,
  itemId: string,
  done: boolean,
  actor: Actor
): Promise<ExamCyclePlan> {
  if (plan.stage === "CLOSED") throw new Error("Session is closed (read-only archive).");
  const next = setChecklistItemDone(plan, itemId, done, actor.name);
  const item = plan.checklist.find((i) => i.id === itemId);
  return saveCyclePlan(
    repo,
    next,
    actor,
    `${done ? "Completed" : "Reopened"} checklist item: ${item?.title ?? itemId}`
  );
}

export async function waiveCycleItem(
  repo: Repository,
  plan: ExamCyclePlan,
  itemId: string,
  reason: string,
  actor: Actor
): Promise<ExamCyclePlan> {
  if (plan.stage === "CLOSED") throw new Error("Session is closed (read-only archive).");
  if (!reason.trim()) throw new Error("A waiver needs a written reason.");
  const next = waiveChecklistItem(plan, itemId, reason);
  const item = plan.checklist.find((i) => i.id === itemId);
  return saveCyclePlan(
    repo,
    next,
    actor,
    `Waived checklist item: ${item?.title ?? itemId} (${reason.trim()})`
  );
}

export interface AdvanceResult {
  plan: ExamCyclePlan;
  error?: string;
}

/**
 * Advances one stage. Refuses while a required item is open or a master is
 * missing; keeps the exam session row's stage in step with the plan.
 */
export async function advanceCycle(
  repo: Repository,
  plan: ExamCyclePlan,
  actor: Actor
): Promise<AdvanceResult> {
  if (plan.stage === "CLOSED") {
    return { plan, error: "Session is closed (read-only archive)." };
  }
  const completeness = await sessionCompleteness(repo, plan.sessionId);
  if (!completeness.ok) {
    return {
      plan,
      error: `Masters incomplete: ${completeness.missing
        .map((m) => m.labelEn)
        .join("; ")}`,
    };
  }
  const result = advanceStage(plan, actor.name);
  if (result.error) return { plan, error: result.error };
  const saved = await saveCyclePlan(
    repo,
    result.plan,
    actor,
    `Advanced exam cycle ${plan.stage} → ${result.plan.stage}`
  );
  await repo.update(
    "examSession",
    saved.sessionId,
    { stage: saved.stage },
    { actor, audit: { summary: `Exam session stage set to ${saved.stage}` } }
  );
  return { plan: saved };
}

/** Closes the session: all required items done/waived → read-only archive. */
export async function closeAndArchiveCycle(
  repo: Repository,
  plan: ExamCyclePlan,
  actor: Actor
): Promise<AdvanceResult> {
  const result = closeCycle(plan, actor.name);
  if (result.error) return { plan, error: result.error };
  const saved = await saveCyclePlan(
    repo,
    result.plan,
    actor,
    "Closed the exam session (read-only archive)"
  );
  await repo.update(
    "examSession",
    saved.sessionId,
    { stage: "CLOSED", closedAt: todayIST() },
    { actor, audit: { summary: "Exam session closed and archived" } }
  );
  return { plan: saved };
}
