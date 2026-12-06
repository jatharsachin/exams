import { describe, expect, it } from "vitest";
import {
  ERROR_LOG_LIMIT,
  clearErrorLog,
  errorDiagnostics,
  installErrorLogging,
  readErrorLog,
  recordError,
  type ErrorEventTarget,
  type LogStorage,
} from "@/data/error-log";

function fakeStorage(): LogStorage {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => map.set(key, value),
    removeItem: (key) => map.delete(key),
  };
}

function fakeTarget(): ErrorEventTarget & { fire: (type: string, event: unknown) => void } {
  const listeners = new Map<string, Array<(event: unknown) => void>>();
  return {
    addEventListener: (type, listener) => {
      listeners.set(type, [...(listeners.get(type) ?? []), listener]);
    },
    removeEventListener: (type, listener) => {
      listeners.set(
        type,
        (listeners.get(type) ?? []).filter((l) => l !== listener)
      );
    },
    fire: (type, event) => (listeners.get(type) ?? []).forEach((l) => l(event)),
  };
}

describe("error log", () => {
  it("records newest first and trims to the ring-buffer limit", () => {
    const storage = fakeStorage();
    for (let i = 0; i < ERROR_LOG_LIMIT + 5; i++) {
      recordError({ message: `error ${i}`, storage });
    }
    const entries = readErrorLog(storage);
    expect(entries).toHaveLength(ERROR_LOG_LIMIT);
    expect(entries[0].message).toBe(`error ${ERROR_LOG_LIMIT + 4}`);
  });

  it("captures window errors and unhandled rejections, then uninstalls", () => {
    const storage = fakeStorage();
    const target = fakeTarget();
    const uninstall = installErrorLogging({ storage, target });

    target.fire("error", {
      message: "boom",
      filename: "app.js",
      lineno: 3,
      colno: 7,
      error: new Error("boom"),
    });
    target.fire("unhandledrejection", { reason: new Error("promise failed") });

    const entries = readErrorLog(storage);
    expect(entries.map((e) => e.kind)).toEqual(["unhandledrejection", "error"]);
    expect(entries[1].source).toBe("app.js:3:7");
    expect(entries[0].message).toBe("promise failed");

    uninstall();
    target.fire("error", { message: "after uninstall" });
    expect(readErrorLog(storage)).toHaveLength(2);
  });

  it("builds one copyable diagnostics block", () => {
    const storage = fakeStorage();
    recordError({
      message: "ConflictError: stale edit",
      stack: "Error: x\n  at save (app.js:10)",
      storage,
      userAgent: "TestAgent/1.0",
      at: "2026-12-06T10:00:00.000Z",
    });
    const text = errorDiagnostics(readErrorLog(storage), {
      appVersion: "0.1.0",
      schemaVersion: 1,
      activeDatabase: "SPPU_EMS_V2",
      role: "Exam Clerk",
    });
    expect(text).toContain("SPPU EMS diagnostics");
    expect(text).toContain("ConflictError: stale edit");
    expect(text).toContain("Browser: TestAgent/1.0");
    expect(text).toContain("Database: SPPU_EMS_V2");
    expect(text).toContain("at save (app.js:10)");
  });

  it("clears on request", () => {
    const storage = fakeStorage();
    recordError({ message: "x", storage });
    clearErrorLog(storage);
    expect(readErrorLog(storage)).toEqual([]);
  });
});
