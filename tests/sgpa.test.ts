// tests/sgpa.test.ts
/**
 * SGPA is credit-weighted and uses the effective SGPA_GRADE master table,
 * never a hardcoded grade ladder.
 */

import { describe, expect, it } from "vitest";
import {
  computeSgpa,
  gradeBandsFromRules,
  gradePointFor,
  type GradeRuleRow,
} from "@/lib/sgpa";

const rows: GradeRuleRow[] = [
  { code: "O", value: 10, payload: { minPercent: 90 } },
  { code: "A+", value: 9, payload: { minPercent: 80 } },
  { code: "A", value: 8, payload: { minPercent: 70 } },
  { code: "B+", value: 7, payload: { minPercent: 60 } },
  { code: "B", value: 6, payload: { minPercent: 50 } },
  { code: "F", value: 0, payload: { minPercent: 0 } },
  { code: "OLD", value: 5, payload: { minPercent: 40 }, status: "INACTIVE" },
];

describe("SGPA", () => {
  it("builds bands from the master rows, highest percentage first", () => {
    const bands = gradeBandsFromRules(rows);
    expect(bands.map((b) => b.grade)).toEqual(["O", "A+", "A", "B+", "B", "F"]);
    expect(bands[0]).toEqual({ grade: "O", minPercent: 90, gradePoint: 10 });
  });

  it("looks up boundaries inclusively", () => {
    const bands = gradeBandsFromRules(rows);
    expect(gradePointFor(bands, 90)).toBe(10);
    expect(gradePointFor(bands, 89.9)).toBe(9);
    expect(gradePointFor(bands, 49)).toBe(0);
  });

  it("weights by credits, not by course count", () => {
    const result = computeSgpa(
      [
        { credits: 4, percent: 92 }, // 10
        { credits: 2, percent: 72 }, // 8
      ],
      gradeBandsFromRules(rows)
    );
    // (4*10 + 2*8) / 6 = 9.33
    expect(result?.sgpa).toBe(9.33);
    expect(result?.credits).toBe(6);
  });

  it("ignores zero-credit courses and accepts explicit grade points", () => {
    const result = computeSgpa([
      { credits: 0, gradePoint: 10 },
      { credits: 3, gradePoint: 7.5 },
    ]);
    expect(result?.credits).toBe(3);
    expect(result?.sgpa).toBe(7.5);
  });

  it("returns undefined when nothing can be averaged", () => {
    expect(computeSgpa([])).toBeUndefined();
    expect(computeSgpa([{ credits: 4, percent: 92 }])).toBeUndefined(); // no bands
    expect(computeSgpa([{ credits: 4, percent: 92 }], gradeBandsFromRules(rows))).toBeDefined();
  });
});
