// tests/marks-lock.test.ts
/**
 * Marks lock workflow: rows are keyed by (seat, subject), locked rows refuse
 * edits, and unlocking is explicit.
 */

import { describe, expect, it } from "vitest";
import {
  findMark,
  isMarkLocked,
  markKey,
  patchUnlockedMark,
  toggleMarkLock,
} from "@/lib/marks-lock";

const rows = [
  { seatNo: "1001", subjectCode: "CS-351", isLocked: true, total: 40 },
  { seatNo: "1001", subjectCode: "CS-352", isLocked: false, total: 30 },
  { seatNo: "1002", subjectCode: "CS-351", isLocked: false, total: 20 },
];

describe("marks lock", () => {
  it("keys rows by seat AND subject, not seat alone", () => {
    expect(markKey({ seatNo: "1001", subjectCode: "cs-351" })).toBe("1001|CS-351");
    expect(findMark(rows, "1001", "CS-352")?.total).toBe(30);
  });

  it("refuses a patch on a locked row", () => {
    const result = patchUnlockedMark(rows, "1001", "CS-351", (m) => ({ ...m, total: 99 }));
    expect(result.blocked).toBe(true);
    expect(result.changed).toBe(false);
    expect(result.marks[0].total).toBe(40);
  });

  it("patches an unlocked row of the same candidate", () => {
    const result = patchUnlockedMark(rows, "1001", "CS-352", (m) => ({ ...m, total: 35 }));
    expect(result.changed).toBe(true);
    expect(result.blocked).toBe(false);
    expect(result.marks[1].total).toBe(35);
    // the other paper of the same candidate is untouched
    expect(result.marks[0].total).toBe(40);
  });

  it("toggles only the matching row and reports the new state", () => {
    const locked = toggleMarkLock(rows, "1001", "CS-352");
    expect(locked.found).toBe(true);
    expect(locked.locked).toBe(true);
    expect(locked.marks[1].isLocked).toBe(true);
    expect(locked.marks[2].isLocked).toBe(false);
    expect(isMarkLocked(locked.marks, "1001", "CS-352")).toBe(true);

    const unlocked = toggleMarkLock(locked.marks, "1001", "CS-351");
    expect(unlocked.locked).toBe(false);
  });

  it("ignores an unknown row", () => {
    const result = toggleMarkLock(rows, "9999", "X");
    expect(result.found).toBe(false);
    expect(result.marks).toEqual(rows);
  });
});
