// src/domain/exam-cycle.ts
/**
 * Exam-cycle state machine for one exam session.
 *
 * Stages advance strictly in order. Each stage carries a checklist (owner,
 * due date, done flag, blocker). A stage can only be left when every required
 * item is done; CLOSED makes the session a read-only archive.
 */

import { z } from "zod";
import { addDaysLocal } from "../lib/date-utils";
import { ExamSession, ExamStage, ExamStageSchema } from "./academic";
import { IdSchema, IsoDateSchema, IsoTimestampSchema } from "./common";

export const EXAM_STAGE_ORDER: ExamStage[] = [
  "PLANNING",
  "INTERNAL_EVALUATION",
  "EXAM_FORMS",
  "UNIVERSITY_MATERIAL",
  "PRACTICAL_ORAL",
  "QP_AND_THEORY_CONDUCT",
  "POST_EXAM_DISPATCH",
  "RESULTS",
  "POST_RESULT",
  "CLOSED",
];

/** Operational roles used by the checklist (see A5 for permissions). */
export const CycleOwnerSchema = z.enum([
  "PRINCIPAL",
  "CEO",
  "EXAM_CLERK",
  "HOD",
  "TEACHER",
  "SUPERVISOR",
  "ACCOUNTS",
]);
export type CycleOwner = z.infer<typeof CycleOwnerSchema>;

export const ChecklistItemSchema = z.object({
  id: IdSchema,
  title: z.string().trim().min(1),
  stage: ExamStageSchema,
  owner: CycleOwnerSchema,
  dueDate: IsoDateSchema.optional(),
  done: z.boolean().default(false),
  doneAt: IsoTimestampSchema.optional(),
  doneBy: z.string().trim().optional(),
  /** A blocker must be resolved (done or explicitly waived) before advancing. */
  required: z.boolean().default(true),
  waived: z.boolean().default(false),
  note: z.string().trim().optional(),
});
export type ChecklistItem = z.infer<typeof ChecklistItemSchema>;

export const StageHistoryEntrySchema = z.object({
  stage: ExamStageSchema,
  enteredAt: IsoTimestampSchema,
  exitedAt: IsoTimestampSchema.optional(),
  by: z.string().trim().optional(),
});
export type StageHistoryEntry = z.infer<typeof StageHistoryEntrySchema>;

export const ExamCyclePlanSchema = z.object({
  sessionId: IdSchema,
  stage: ExamStageSchema,
  checklist: z.array(ChecklistItemSchema),
  history: z.array(StageHistoryEntrySchema),
  closedAt: IsoTimestampSchema.optional(),
});
export type ExamCyclePlan = z.infer<typeof ExamCyclePlanSchema>;

// ---------------------------------------------------------------------------
// Checklist templates (editable defaults, not statutory values)
// ---------------------------------------------------------------------------

interface TemplateItem {
  title: string;
  owner: CycleOwner;
  /** Days from the session start date (negative = before). */
  offsetDays: number;
}

const TEMPLATES: Record<ExamStage, TemplateItem[]> = {
  PLANNING: [
    { title: "Confirm SPPU timetable and exam session dates", owner: "CEO", offsetDays: -45 },
    { title: "Verify programme, subject and head-of-passing masters", owner: "EXAM_CLERK", offsetDays: -40 },
    { title: "Verify rooms, benches and CCTV status", owner: "EXAM_CLERK", offsetDays: -35 },
    { title: "Verify staff roster and bank details", owner: "EXAM_CLERK", offsetDays: -30 },
    { title: "Principal approval of the examination plan", owner: "PRINCIPAL", offsetDays: -25 },
  ],
  INTERNAL_EVALUATION: [
    { title: "Internal exam timetable generated without clashes", owner: "EXAM_CLERK", offsetDays: -20 },
    { title: "CE component weightage configured per subject", owner: "HOD", offsetDays: -18 },
    { title: "Marks entry completed by teachers", owner: "TEACHER", offsetDays: -10 },
    { title: "HOD verification and Principal approval", owner: "PRINCIPAL", offsetDays: -7 },
    { title: "SPPU internal marks export prepared", owner: "EXAM_CLERK", offsetDays: -5 },
  ],
  EXAM_FORMS: [
    { title: "Portal exam-form export imported and inwarded", owner: "EXAM_CLERK", offsetDays: -14 },
    { title: "Pending / unpaid / not-inwarded lists resolved", owner: "EXAM_CLERK", offsetDays: -7 },
    { title: "Divyang / medical concessions recorded", owner: "CEO", offsetDays: -7 },
    { title: "Fee reconciliation summary checked", owner: "ACCOUNTS", offsetDays: -5 },
  ],
  UNIVERSITY_MATERIAL: [
    { title: "Hall tickets received and distributed", owner: "EXAM_CLERK", offsetDays: -5 },
    { title: "Namelist with barcode received and imported", owner: "EXAM_CLERK", offsetDays: -5 },
    { title: "College summary statement reconciled", owner: "CEO", offsetDays: -4 },
    { title: "Correction letter to Scrutiny & Tabulation if needed", owner: "CEO", offsetDays: -3 },
    { title: "SPPU timetable imported and paper calendar checked", owner: "EXAM_CLERK", offsetDays: -3 },
  ],
  PRACTICAL_ORAL: [
    { title: "Batch plan and lab allotment prepared", owner: "EXAM_CLERK", offsetDays: -2 },
    { title: "Internal and external examiners appointed", owner: "CEO", offsetDays: -2 },
    { title: "Attendance and marks entered", owner: "TEACHER", offsetDays: 0 },
    { title: "Marks lists locked and exported", owner: "CEO", offsetDays: 0 },
    { title: "Examiner remuneration forwarded to accounts", owner: "EXAM_CLERK", offsetDays: 0 },
  ],
  QP_AND_THEORY_CONDUCT: [
    { title: "Seating arrangement generated and printed", owner: "EXAM_CLERK", offsetDays: 0 },
    { title: "Duty roster finalised and orders issued", owner: "CEO", offsetDays: 0 },
    { title: "QP received, counted and strong-room register balanced", owner: "CEO", offsetDays: 0 },
    { title: "Block attendance closed for every day", owner: "SUPERVISOR", offsetDays: 0 },
    { title: "Daily centre report submitted to SPPU", owner: "CEO", offsetDays: 0 },
  ],
  POST_EXAM_DISPATCH: [
    { title: "Answer books packed per paper with bundle slips", owner: "EXAM_CLERK", offsetDays: 1 },
    { title: "CAP / scanning dispatch memo prepared", owner: "CEO", offsetDays: 2 },
    { title: "Dispatch register acknowledged", owner: "EXAM_CLERK", offsetDays: 3 },
    { title: "Stationery balance and returns accounted", owner: "EXAM_CLERK", offsetDays: 3 },
  ],
  RESULTS: [
    { title: "SPPU result sheets imported", owner: "EXAM_CLERK", offsetDays: 30 },
    { title: "Pass %, distribution and toppers verified", owner: "CEO", offsetDays: 32 },
    { title: "ATKT / backlog lists prepared", owner: "EXAM_CLERK", offsetDays: 33 },
    { title: "Subject teacher analysis shared", owner: "HOD", offsetDays: 35 },
  ],
  POST_RESULT: [
    { title: "Photocopy / revaluation applications tracked", owner: "EXAM_CLERK", offsetDays: 45 },
    { title: "Marksheets received and distributed", owner: "EXAM_CLERK", offsetDays: 60 },
    { title: "Name / result corrections resolved", owner: "CEO", offsetDays: 60 },
    { title: "Grievances closed within SLA", owner: "EXAM_CLERK", offsetDays: 60 },
    { title: "Consolidated bills and NEFT advice completed", owner: "ACCOUNTS", offsetDays: 65 },
    { title: "Archive backup taken before closing", owner: "CEO", offsetDays: 70 },
  ],
  CLOSED: [],
};

/** Builds the default checklist for a session, due dates offset from start. */
export function createChecklist(
  session: Pick<ExamSession, "id" | "startDate">
): ChecklistItem[] {
  const items: ChecklistItem[] = [];
  for (const stage of EXAM_STAGE_ORDER) {
    for (const [index, template] of TEMPLATES[stage].entries()) {
      items.push({
        id: `${session.id}-${stage}-${index + 1}`,
        title: template.title,
        stage,
        owner: template.owner,
        dueDate: addDaysLocal(session.startDate, template.offsetDays),
        done: false,
        required: true,
        waived: false,
      });
    }
  }
  return items;
}

/** New cycle plan for a session (starts at PLANNING). */
export function createCyclePlan(
  session: Pick<ExamSession, "id" | "startDate">,
  now: Date = new Date()
): ExamCyclePlan {
  const at = now.toISOString();
  return {
    sessionId: session.id,
    stage: "PLANNING",
    checklist: createChecklist(session),
    history: [{ stage: "PLANNING", enteredAt: at }],
  };
}

// ---------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------

export function stageItems(plan: ExamCyclePlan, stage: ExamStage = plan.stage): ChecklistItem[] {
  return plan.checklist.filter((item) => item.stage === stage);
}

/** 0-100 completion of one stage (a waived item counts as done). */
export function stageCompletion(plan: ExamCyclePlan, stage: ExamStage = plan.stage): number {
  const items = stageItems(plan, stage);
  if (items.length === 0) return 100;
  const done = items.filter((i) => i.done || i.waived).length;
  return Math.round((done / items.length) * 100);
}

/** Items that still block leaving this stage. */
export function stageBlockers(
  plan: ExamCyclePlan,
  stage: ExamStage = plan.stage
): ChecklistItem[] {
  return stageItems(plan, stage).filter((i) => i.required && !i.done && !i.waived);
}

export function canAdvance(plan: ExamCyclePlan): { ok: boolean; blockers: string[] } {
  if (plan.stage === "CLOSED") return { ok: false, blockers: ["Session is closed"] };
  const blockers = stageBlockers(plan).map((i) => i.title);
  return { ok: blockers.length === 0, blockers };
}

/** Index of a stage in the lifecycle order. */
export function stageIndex(stage: ExamStage): number {
  return EXAM_STAGE_ORDER.indexOf(stage);
}

// ---------------------------------------------------------------------------
// Mutations (pure: return new plans, never mutate the input)
// ---------------------------------------------------------------------------

export function setChecklistItemDone(
  plan: ExamCyclePlan,
  itemId: string,
  done: boolean,
  by?: string,
  now: Date = new Date()
): ExamCyclePlan {
  return {
    ...plan,
    checklist: plan.checklist.map((item) =>
      item.id === itemId
        ? {
            ...item,
            done,
            doneAt: done ? now.toISOString() : undefined,
            doneBy: done ? by : undefined,
          }
        : item
    ),
  };
}

/** Waiving a required item needs a note (the reason). */
export function waiveChecklistItem(
  plan: ExamCyclePlan,
  itemId: string,
  reason: string
): ExamCyclePlan {
  if (!reason.trim()) return plan;
  return {
    ...plan,
    checklist: plan.checklist.map((item) =>
      item.id === itemId ? { ...item, waived: true, note: reason.trim() } : item
    ),
  };
}

/**
 * Advances one stage when unblocked. Returns { plan, error } so callers can
 * show why it refused.
 */
export function advanceStage(
  plan: ExamCyclePlan,
  by?: string,
  now: Date = new Date()
): { plan: ExamCyclePlan; error?: string } {
  if (plan.stage === "CLOSED") return { plan, error: "Session is already closed" };
  const gate = canAdvance(plan);
  if (!gate.ok) {
    return { plan, error: `Complete required items first: ${gate.blockers.join("; ")}` };
  }
  const next = EXAM_STAGE_ORDER[stageIndex(plan.stage) + 1];
  if (!next) return { plan, error: "No further stage" };
  const at = now.toISOString();
  return {
    plan: {
      ...plan,
      stage: next,
      history: [
        ...plan.history.map((h) =>
          h.stage === plan.stage && !h.exitedAt ? { ...h, exitedAt: at } : h
        ),
        { stage: next, enteredAt: at, by },
      ],
    },
  };
}

/** Closing locks the session (read-only archive). Requires all stages done. */
export function closeCycle(
  plan: ExamCyclePlan,
  by?: string,
  now: Date = new Date()
): { plan: ExamCyclePlan; error?: string } {
  const openItems = plan.checklist.filter((i) => i.required && !i.done && !i.waived);
  if (openItems.length > 0) {
    return {
      plan,
      error: `Cannot close: ${openItems.length} required item(s) incomplete`,
    };
  }
  const at = now.toISOString();
  return {
    plan: {
      ...plan,
      stage: "CLOSED",
      closedAt: at,
      history: [
        ...plan.history.map((h) => (h.exitedAt ? h : { ...h, exitedAt: at })),
        { stage: "CLOSED", enteredAt: at, by },
      ],
    },
  };
}

/** A closed session is read-only: every mutating screen must check this. */
export function isSessionReadOnly(session: Pick<ExamSession, "stage" | "closedAt">): boolean {
  return session.stage === "CLOSED" || !!session.closedAt;
}
