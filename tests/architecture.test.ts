// tests/architecture.test.ts
/**
 * Architecture boundary guard.
 *
 * The repository layer (`src/data`) is the only code allowed to talk to the
 * storage engine. These tests fail the build when a UI module reaches around
 * it to Dexie, IndexedDB or localStorage, and when a sidebar entry points at a
 * screen the app shell does not render.
 */

import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { NAV_GROUPS } from "@/lib/navigation";

const ROOT = process.cwd();
const SRC = join(ROOT, "src");

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else if (/\.(ts|tsx)$/.test(entry)) out.push(full);
  }
  return out;
}

const files = walk(SRC).map((file) => ({
  path: relative(ROOT, file).replace(/\\/g, "/"),
  text: readFileSync(file, "utf8"),
}));

/** src/data owns the engine; the legacy driver and backup helpers are exempt. */
const STORAGE_OWNERS = [
  "src/data/",
  "src/lib/db/",
  "src/lib/backup.ts",
  // Local PIN lock: accounts/session live in browser storage by design; it is
  // not exam data and never goes through the repository.
  "src/lib/auth.ts",
];

function isStorageOwner(path: string): boolean {
  return STORAGE_OWNERS.some((prefix) =>
    prefix.endsWith("/") ? path.startsWith(prefix) : path === prefix
  );
}

function offenders(pattern: RegExp, allowed: (path: string) => boolean) {
  return files
    .filter((file) => !allowed(file.path))
    .filter((file) => pattern.test(file.text))
    .map((file) => file.path);
}

describe("architecture boundary", () => {
  it("only the data layer imports Dexie", () => {
    expect(
      offenders(/from\s+["']dexie(-react-hooks)?["']/, (p) => p.startsWith("src/data/"))
    ).toEqual([]);
  });

  it("only storage owners touch IndexedDB", () => {
    expect(
      offenders(/(window\.)?indexedDB\.|typeof indexedDB/, isStorageOwner)
    ).toEqual([]);
  });

  it("only storage owners touch localStorage", () => {
    expect(
      offenders(/(window\.)?localStorage\.(getItem|setItem|removeItem|clear)/, isStorageOwner)
    ).toEqual([]);
  });

  it("app modules never import the legacy persistence engine directly", () => {
    expect(
      offenders(
        /from\s+["'](?:@\/lib\/db|\.\.?\/.*lib\/db)/,
        (p) =>
          p.startsWith("src/data/") ||
          p.startsWith("src/lib/db/") ||
          p === "src/lib/storage-utils.ts" ||
          p === "src/lib/backup.ts"
      )
    ).toEqual([]);
  });

  it("every sidebar entry is rendered by the app shell", () => {
    const page = readFileSync(join(SRC, "app", "page.tsx"), "utf8");
    const keys = new Set<string>();
    for (const group of NAV_GROUPS) {
      for (const item of group.items) {
        if (!item.isExternal) keys.add(item.key);
      }
    }
    const missing = [...keys].filter(
      (key) => key !== "masters" && !page.includes(`activeNavKey === "${key}"`)
    );
    expect(missing).toEqual([]);
  });
});
