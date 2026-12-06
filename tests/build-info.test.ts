// tests/build-info.test.ts
import { describe, expect, it } from "vitest";
import { serviceWorkerUrl } from "@/lib/build-info";

describe("service worker build stamp", () => {
  it("puts the build id in the registration URL", () => {
    expect(serviceWorkerUrl("0.1.0-123456")).toBe("/sw.js?v=0.1.0-123456");
  });

  it("encodes unsafe characters", () => {
    expect(serviceWorkerUrl("a b/c")).toBe("/sw.js?v=a%20b%2Fc");
  });
});
