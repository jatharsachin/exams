// src/domain/approval.ts
/**
 * Maker-checker workflow shared by every record that must be verified before
 * it is used officially:
 *
 *   TEACHER enters → HOD verifies → CEO/Principal approves → LOCKED
 *
 * A locked record can only be unlocked with a written reason, and the unlock
 * is appended to the record's own history (and to the global audit log by the
 * caller).
 */

import { z } from "zod";
import { IdSchema, IsoTimestampSchema, TextSchema } from "./common";

export const ApprovalStageSchema = z.enum([
  "DRAFT",
  "ENTERED",
  "HOD_VERIFIED",
  "APPROVED",
  "LOCKED",
]);
export type ApprovalStage = z.infer<typeof ApprovalStageSchema>;

export const APPROVAL_STAGE_LABELS: Record<ApprovalStage, string> = {
  DRAFT: "Draft",
  ENTERED: "Entered (teacher)",
  HOD_VERIFIED: "Verified (HOD)",
  APPROVED: "Approved (CEO / Principal)",
  LOCKED: "Locked",
};

export const UnlockEntrySchema = z.object({
  at: IsoTimestampSchema,
  by: TextSchema,
  reason: TextSchema,
});
export type UnlockEntry = z.infer<typeof UnlockEntrySchema>;

export const ApprovalRecordSchema = z.object({
  id: IdSchema,
  /** Collection this approval belongs to, e.g. "internalMarks". */
  entity: TextSchema,
  /** Row key inside that collection (PRN + paper, bill no, ...). */
  entityId: TextSchema,
  stage: ApprovalStageSchema.default("DRAFT"),
  enteredBy: z.string().trim().optional(),
  enteredAt: IsoTimestampSchema.optional(),
  verifiedBy: z.string().trim().optional(),
  verifiedAt: IsoTimestampSchema.optional(),
  approvedBy: z.string().trim().optional(),
  approvedAt: IsoTimestampSchema.optional(),
  lockedAt: IsoTimestampSchema.optional(),
  unlocks: z.array(UnlockEntrySchema).default([]),
});
export type ApprovalRecord = z.infer<typeof ApprovalRecordSchema>;

/** Role gates for each checker action (legacy ADMIN keeps full access). */
export const APPROVAL_ROLES = {
  verify: ["HOD", "PRINCIPAL", "CEO", "ADMIN"],
  approve: ["PRINCIPAL", "CEO", "ADMIN"],
  unlock: ["PRINCIPAL", "CEO", "ADMIN"],
} as const;

export type ApprovalAction = "enter" | "verify" | "approve" | "lock" | "unlock";

/** Which actions are legal at a stage. */
export const APPROVAL_TRANSITIONS: Record<ApprovalStage, ApprovalAction[]> = {
  DRAFT: ["enter"],
  ENTERED: ["verify"],
  HOD_VERIFIED: ["approve"],
  APPROVED: ["lock", "unlock"],
  LOCKED: ["unlock"],
};

export function canPerform(
  record: ApprovalRecord,
  action: ApprovalAction,
  role: string
): boolean {
  if (!APPROVAL_TRANSITIONS[record.stage].includes(action)) return false;
  if (action === "verify") {
    return (APPROVAL_ROLES.verify as readonly string[]).includes(role);
  }
  if (action === "approve") {
    return (APPROVAL_ROLES.approve as readonly string[]).includes(role);
  }
  if (action === "unlock") {
    return (APPROVAL_ROLES.unlock as readonly string[]).includes(role);
  }
  return true;
}

/** A record is editable while it is not locked. */
export function isEditable(record: ApprovalRecord): boolean {
  return record.stage !== "LOCKED";
}

type Mutation = { record: ApprovalRecord; error?: string };

export function enterRecord(
  record: ApprovalRecord,
  by: string,
  now: Date = new Date()
): Mutation {
  if (record.stage !== "DRAFT") {
    return { record, error: `Cannot enter from stage ${record.stage}` };
  }
  return {
    record: {
      ...record,
      stage: "ENTERED",
      enteredBy: by,
      enteredAt: now.toISOString(),
    },
  };
}

export function verifyByHod(
  record: ApprovalRecord,
  by: string,
  role: string,
  now: Date = new Date()
): Mutation {
  if (!canPerform(record, "verify", role)) {
    return { record, error: "Only HOD / Principal / CEO can verify" };
  }
  if (record.enteredBy && record.enteredBy === by) {
    return { record, error: "Maker and verifier must be different users" };
  }
  return {
    record: {
      ...record,
      stage: "HOD_VERIFIED",
      verifiedBy: by,
      verifiedAt: now.toISOString(),
    },
  };
}

export function approveRecord(
  record: ApprovalRecord,
  by: string,
  role: string,
  now: Date = new Date()
): Mutation {
  if (!canPerform(record, "approve", role)) {
    return { record, error: "Only Principal / CEO can approve" };
  }
  if (record.verifiedBy && record.verifiedBy === by) {
    return { record, error: "Verifier and approver must be different users" };
  }
  return {
    record: {
      ...record,
      stage: "APPROVED",
      approvedBy: by,
      approvedAt: now.toISOString(),
    },
  };
}

export function lockRecord(
  record: ApprovalRecord,
  now: Date = new Date()
): Mutation {
  if (record.stage !== "APPROVED") {
    return { record, error: "Only an approved record can be locked" };
  }
  return { record: { ...record, stage: "LOCKED", lockedAt: now.toISOString() } };
}

/** Unlock goes back to ENTERED so the maker can correct the data. */
export function unlockRecord(
  record: ApprovalRecord,
  by: string,
  role: string,
  reason: string,
  now: Date = new Date()
): Mutation {
  if (!canPerform(record, "unlock", role)) {
    return { record, error: "Only Principal / CEO can unlock" };
  }
  if (!reason.trim()) {
    return { record, error: "An unlock reason is required" };
  }
  return {
    record: {
      ...record,
      stage: "ENTERED",
      verifiedBy: undefined,
      verifiedAt: undefined,
      approvedBy: undefined,
      approvedAt: undefined,
      lockedAt: undefined,
      unlocks: [
        ...record.unlocks,
        { at: now.toISOString(), by, reason: reason.trim() },
      ],
    },
  };
}
