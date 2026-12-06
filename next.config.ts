import type { NextConfig } from "next";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// Build stamp for the service worker cache: package version + build time.
// It is inlined into the client bundle, which registers /sw.js?v=<stamp>.
const pkg = JSON.parse(
  readFileSync(join(process.cwd(), "package.json"), "utf8")
) as { version?: string };
const buildId = `${pkg.version ?? "0.0.0"}-${Date.now()}`;

const nextConfig: NextConfig = {
  env: {
    NEXT_PUBLIC_BUILD_ID: buildId,
  },
};

export default nextConfig;
