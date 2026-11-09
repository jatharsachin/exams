// tests/keyboard-shortcuts.test.ts
/**
 * Keyboard shortcuts: the guide list must cover every key the app handles.
 */
import { describe, it, expect } from "vitest";
import { SHORTCUTS } from "@/lib/keyboard-shortcuts";

describe("keyboard shortcuts definition", () => {
  it("covers search, seat finder, save, guide and escape", () => {
    const keys = SHORTCUTS.map((s) => s.keys);
    expect(keys).toContain("Ctrl + K");
    expect(keys).toContain("Ctrl + /");
    expect(keys).toContain("Ctrl + S");
    expect(keys).toContain("?");
    expect(keys).toContain("Esc");
  });

  it("has unique key combos and non-empty descriptions", () => {
    const keys = SHORTCUTS.map((s) => s.keys);
    expect(new Set(keys).size).toBe(keys.length);
    for (const s of SHORTCUTS) {
      expect(s.action.trim().length).toBeGreaterThan(0);
    }
  });
});
