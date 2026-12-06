// scripts/run-perf.mjs
// Runs the full 10k/25k/50k performance suite and rewrites docs/PERF.md.
//
// The local Vitest entry point is spawned with the current Node binary:
// spawning `npx.cmd` fails on modern Windows Node without a shell, which made
// `npm run perf` exit 1 with no output.
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const vitest = join(root, "node_modules", "vitest", "vitest.mjs");

const result = spawnSync(
  process.execPath,
  [vitest, "run", "tests/perf.test.ts", "--reporter", "verbose"],
  { stdio: "inherit", cwd: root, env: { ...process.env, PERF_FULL: "1" } }
);

if (result.error) {
  console.error(result.error);
  process.exit(1);
}
process.exit(result.status ?? 1);
