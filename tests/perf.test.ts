import { describe, expect, it } from "vitest";
import { PERF_BUDGETS, runPerfSuite } from "../scripts/perf";

/**
 * D7 performance budget test.
 *
 * Always checks the 10 000-student budget (first screen < 2 s, PRN lookup
 * < 100 ms). Set PERF_FULL=1 to also run 25 000 / 50 000 and rewrite
 * docs/PERF.md:
 *   node scripts/run-perf.mjs
 */
const FULL = process.env.PERF_FULL === "1";

describe("performance budgets", () => {
  it(
    "10k: first screen and PRN lookup within budget",
    { timeout: 900_000 },
    async () => {
      const result = await runPerfSuite({
        sizes: FULL ? [10_000, 25_000, 50_000] : [10_000],
        writeDocs: FULL,
      });
      // eslint-disable-next-line no-console
      if (FULL) console.log(result.markdown);
      expect(result.budgets.failures).toEqual([]);
      expect(result.budgets.firstScreenMs).toBeLessThanOrEqual(PERF_BUDGETS.firstScreenMs);
      expect(result.budgets.lookupMs).toBeLessThanOrEqual(PERF_BUDGETS.lookupMs);
    }
  );
});
