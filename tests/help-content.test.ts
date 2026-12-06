// tests/help-content.test.ts
/**
 * X6: every sidebar screen has a Marathi + English help entry, and unknown
 * screens get a safe generic explanation (never a blank dialog).
 */

import { describe, expect, it } from "vitest";
import { NAV_GROUPS } from "@/lib/navigation";
import { HELP_CONTENT, helpFor } from "@/lib/help-content";

describe("in-app help", () => {
  it("documents every internal sidebar screen", () => {
    const keys = new Set<string>();
    for (const group of NAV_GROUPS) {
      for (const item of group.items) {
        if (!item.isExternal) keys.add(item.key);
      }
    }
    const missing = [...keys].filter((key) => !HELP_CONTENT[key]);
    expect(missing).toEqual([]);
  });

  it("has both languages for every entry", () => {
    for (const [key, entry] of Object.entries(HELP_CONTENT)) {
      expect(entry.title, key).toBeTruthy();
      expect(entry.stage, key).toBeTruthy();
      expect(entry.mr.length, key).toBeGreaterThan(20);
      expect(entry.en.length, key).toBeGreaterThan(20);
    }
  });

  it("falls back to a generic cycle explanation for unknown screens", () => {
    const entry = helpFor("something-new");
    expect(entry.title).toBe("Exam Management");
    expect(entry.mr).toMatch(/SPPU/);
    expect(entry.en).toMatch(/SPPU/);
  });
});
