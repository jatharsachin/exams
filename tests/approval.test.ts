// tests/approval.test.ts
import { describe, expect, it } from "vitest";
import {
  ApprovalRecordSchema,
  approveRecord,
  canPerform,
  enterRecord,
  isEditable,
  lockRecord,
  unlockRecord,
  verifyByHod,
} from "@/domain";

const base = () =>
  ApprovalRecordSchema.parse({
    id: "ap-1",
    entity: "internalMarks",
    entityId: "1202100450|CS-351",
  });

describe("maker-checker workflow", () => {
  it("runs teacher → HOD → CEO/Principal → locked", () => {
    let record = base();
    record = enterRecord(record, "Teacher One").record;
    expect(record.stage).toBe("ENTERED");

    const verified = verifyByHod(record, "HOD One", "HOD");
    expect(verified.error).toBeUndefined();
    record = verified.record;
    expect(record.stage).toBe("HOD_VERIFIED");

    const approved = approveRecord(record, "CEO One", "CEO");
    expect(approved.error).toBeUndefined();
    record = approved.record;
    expect(record.stage).toBe("APPROVED");

    record = lockRecord(record).record;
    expect(record.stage).toBe("LOCKED");
    expect(isEditable(record)).toBe(false);
  });

  it("refuses wrong roles and out-of-order actions", () => {
    let record = base();
    // Cannot verify before entry.
    expect(verifyByHod(record, "HOD One", "HOD").error).toBeTruthy();
    record = enterRecord(record, "Teacher One").record;
    expect(verifyByHod(record, "Teacher One", "TEACHER").error).toBeTruthy();
    expect(approveRecord(record, "CEO One", "CEO").error).toBeTruthy();
    expect(canPerform(record, "verify", "HOD")).toBe(true);
    expect(canPerform(record, "approve", "HOD")).toBe(false);
  });

  it("requires separate maker and checker users", () => {
    let record = enterRecord(base(), "Same Person").record;
    expect(verifyByHod(record, "Same Person", "HOD").error).toBe(
      "Maker and verifier must be different users"
    );
    record = verifyByHod(record, "HOD One", "HOD").record;
    expect(approveRecord(record, "HOD One", "CEO").error).toBe(
      "Verifier and approver must be different users"
    );
  });

  it("unlocks only with a reason and keeps the history", () => {
    let record = lockRecord(
      approveRecord(
        verifyByHod(enterRecord(base(), "T1").record, "H1", "HOD").record,
        "C1",
        "CEO"
      ).record
    ).record;

    expect(unlockRecord(record, "P1", "PRINCIPAL", "  ").error).toBeTruthy();
    expect(unlockRecord(record, "P1", "TEACHER", "typo").error).toBeTruthy();

    const unlocked = unlockRecord(record, "P1", "PRINCIPAL", "Wrong batch total");
    expect(unlocked.error).toBeUndefined();
    record = unlocked.record;
    expect(record.stage).toBe("ENTERED");
    expect(record.unlocks).toHaveLength(1);
    expect(record.unlocks[0].reason).toBe("Wrong batch total");
    expect(record.approvedBy).toBeUndefined();
  });
});
