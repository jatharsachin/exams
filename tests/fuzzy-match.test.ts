import { describe, expect, it } from "vitest";
import {
  levenshtein,
  nameSimilarity,
  normaliseName,
  normalisePrn,
  reconcile,
  type MatchRow,
} from "@/data/fuzzy-match";

const row = (id: string, prn: string, name: string): MatchRow => ({ id, prn, name });

describe("name normalisation and similarity", () => {
  it("normalises case, punctuation and honorifics", () => {
    expect(normaliseName("  Mr. Patil, Aditya  Ramesh ")).toBe("PATIL ADITYA RAMESH");
    expect(normaliseName("शिंदे मीरा")).toBe("शिंदे मीरा");
    expect(normalisePrn("PRN-1202 100 450")).toBe("1202100450");
  });

  it("computes edit distance with early exit", () => {
    expect(levenshtein("kitten", "sitting")).toBe(3);
    expect(levenshtein("abc", "abc")).toBe(0);
    expect(levenshtein("abcdef", "uvwxyz", 2)).toBeGreaterThan(2);
  });

  it("scores reordered and misspelled names highly, unrelated names low", () => {
    expect(nameSimilarity("Patil Aditya", "ADITYA PATIL")).toBe(1);
    expect(nameSimilarity("Patil Aditya", "Patil Adity")).toBeGreaterThan(0.8);
    expect(nameSimilarity("Patil Aditya", "Shinde Meera")).toBeLessThan(0.5);
  });
});

describe("reconciliation", () => {
  it("matches exact PRN first, then unique PRN suffix", () => {
    const result = reconcile(
      [row("L1", "1202100450", "Patil Aditya"), row("L2", "2100451", "Shinde Meera")],
      [
        row("R1", "1202100450", "Wrong Name"),
        row("R2", "1202100451", "Shinde Meera"),
      ]
    );
    expect(result.matched.map((m) => m.method)).toEqual(["prn-exact", "prn-suffix"]);
    expect(result.unmatchedLeft).toEqual([]);
    expect(result.unmatchedRight).toEqual([]);
  });

  it("flags an ambiguous PRN suffix instead of guessing", () => {
    const result = reconcile(
      [row("L1", "2100450", "A")],
      [row("R1", "1202100450", "A"), row("R2", "2202100450", "A")]
    );
    expect(result.matched).toEqual([]);
    expect(result.ambiguous).toHaveLength(1);
    expect(result.ambiguous[0].candidates).toHaveLength(2);
  });

  it("matches unique exact names and fuzzy typos", () => {
    const exact = reconcile(
      [row("L1", "", "Patil Aditya")],
      [row("R1", "", "ADITYA PATIL")] // token order differs -> exact normalised? no: sorted similarity 1
    );
    expect(exact.matched[0].method).toBe("name-fuzzy");
    expect(exact.matched[0].score).toBe(1);

    const uniqueExact = reconcile(
      [row("L1", "", "Patil Aditya")],
      [row("R1", "", "Patil Aditya")]
    );
    expect(uniqueExact.matched[0].method).toBe("name-exact");

    const typo = reconcile(
      [row("L1", "", "Patil Aditya Ramesh")],
      [row("R1", "", "Patil Aditya Rames")]
    );
    expect(typo.matched[0].method).toBe("name-fuzzy");
    expect(typo.matched[0].score).toBeGreaterThanOrEqual(0.82);
  });

  it("rejects names below the threshold", () => {
    const result = reconcile(
      [row("L1", "", "Patil Aditya")],
      [row("R1", "", "Shinde Meera")]
    );
    expect(result.matched).toEqual([]);
    expect(result.unmatchedLeft).toHaveLength(1);
    expect(result.unmatchedRight).toHaveLength(1);
  });

  it("is one-to-one: a right row is never matched twice", () => {
    const result = reconcile(
      [row("L1", "", "Patil Aditya"), row("L2", "", "Patil Aditya")],
      [row("R1", "", "Patil Aditya")]
    );
    expect(result.matched).toHaveLength(1);
    expect(result.matched[0].left.id).toBe("L1");
    // The second left row is ambiguous or unmatched, never double-matched.
    expect(
      result.ambiguous.some((a) => a.left.id === "L2") ||
        result.unmatchedLeft.some((l) => l.id === "L2")
    ).toBe(true);
  });

  it("handles 2 000 exact-PRN rows quickly", () => {
    const left = Array.from({ length: 2000 }, (_, i) => row(`L${i}`, String(1_202_100_000 + i), `Student ${i}`));
    const right = Array.from({ length: 2000 }, (_, i) => row(`R${i}`, String(1_202_100_000 + i), `Student ${i}`));
    const started = performance.now();
    const result = reconcile(left, right);
    expect(result.matched).toHaveLength(2000);
    expect(performance.now() - started).toBeLessThan(2000);
  });
});
