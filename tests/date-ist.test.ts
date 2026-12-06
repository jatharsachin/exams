// tests/date-ist.test.ts
import { describe, expect, it } from "vitest";
import { todayIST } from "@/lib/date-utils";

describe("todayIST", () => {
  it("00:30 IST returns the IST date, not the previous UTC day", () => {
    // 2026-12-05T19:00:00Z === 2026-12-06 00:30 IST
    expect(todayIST(new Date("2026-12-05T19:00:00Z"))).toBe("2026-12-06");
  });

  it("23:30 IST is still the same IST day", () => {
    // 2026-12-06T18:00:00Z === 2026-12-06 23:30 IST
    expect(todayIST(new Date("2026-12-06T18:00:00Z"))).toBe("2026-12-06");
  });

  it("formats as YYYY-MM-DD", () => {
    expect(todayIST(new Date("2026-01-02T06:00:00Z"))).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
