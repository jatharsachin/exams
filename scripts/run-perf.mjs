// scripts/run-perf.mjs
// Runs the full 10k/25k/50k performance suite and rewrites docs/PERF.md.
import { spawnSync } from "node:child_process";

const result = spawnSync(
  process.platform === "win32" ? "npx.cmd" : "npx",
  ["vitest", "run", "tests/perf.test.ts", "--reporter", "verbose"],
  { stdio: "inherit", env: { ...process.env, PERF_FULL: "1" } }
);
process.exit(result.status ?? 1);
