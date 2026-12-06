// tests/qp-ab-balance.test.ts
/**
 * Strong-room reconciliation for one paper: every QP and every answer book
 * must be accounted for (opened/used/returned/spare/spoiled).
 */

import { describe, expect, it } from "vitest";
import { balanceSessionKit, type SessionKitCounts } from "@/lib/qp-ab-balance";

function kit(overrides: Partial<SessionKitCounts> = {}): SessionKitCounts {
  return {
    subjectCode: "CS-351",
    candidates: 30,
    qpReceived: 35,
    qpOpened: 30,
    qpReturned: 3,
    qpSpare: 2,
    abIssued: 32,
    abUsed: 30,
    abSpoiled: 1,
    abReturned: 1,
    ...overrides,
  };
}

describe("QP / AB balancing", () => {
  it("balances a normal session", () => {
    const result = balanceSessionKit(kit());
    expect(result.ok).toBe(true);
    expect(result.qpVariance).toBe(0);
    expect(result.abVariance).toBe(0);
    expect(result.findings).toEqual([]);
  });

  it("flags a missing answer book", () => {
    const result = balanceSessionKit(kit({ abReturned: 0 }));
    expect(result.ok).toBe(false);
    expect(result.abVariance).toBe(1);
    expect(result.findings.join(" ")).toMatch(/issued but not collected/);
  });

  it("flags unaccounted question papers", () => {
    const result = balanceSessionKit(kit({ qpSpare: 0 }));
    expect(result.qpVariance).toBe(2);
    expect(result.findings.join(" ")).toMatch(/not accounted/);
  });

  it("flags more QPs opened than candidates", () => {
    const result = balanceSessionKit(kit({ qpOpened: 31, qpReturned: 2 }));
    expect(result.ok).toBe(false);
    expect(result.findings.join(" ")).toMatch(/QP opened 31 ≠ candidates 30/);
  });

  it("refuses negative counts", () => {
    const result = balanceSessionKit(kit({ abSpoiled: -1, abReturned: 2 }));
    expect(result.ok).toBe(false);
    expect(result.findings.join(" ")).toMatch(/cannot be negative/);
  });

  it("never mutates the input", () => {
    const input = kit();
    const copy = { ...input };
    balanceSessionKit(input);
    expect(input).toEqual(copy);
  });
});
