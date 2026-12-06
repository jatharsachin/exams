// tests/save-failure.test.ts
import { describe, expect, it } from "vitest";
import {
  LOCAL_STORAGE_LIMIT_BYTES,
  payloadByteLength,
  payloadFitsLocalStorage,
} from "@/lib/db/persist";

describe("localStorage fallback guard", () => {
  it("allows small payloads and refuses anything above 4 MB", () => {
    expect(payloadFitsLocalStorage(JSON.stringify({ students: [] }))).toBe(true);
    expect(payloadFitsLocalStorage("x".repeat(LOCAL_STORAGE_LIMIT_BYTES))).toBe(true);
    expect(payloadFitsLocalStorage("x".repeat(LOCAL_STORAGE_LIMIT_BYTES + 1))).toBe(false);
  });

  it("measures UTF-8 bytes, not characters", () => {
    expect(payloadByteLength("abc")).toBe(3);
    expect(payloadByteLength("₹")).toBeGreaterThan(1);
  });
});
