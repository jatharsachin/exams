// tests/auth-pin.test.ts
import { describe, expect, it } from "vitest";
import { defaultUsers, hashPin, msUntilUnlock } from "@/lib/auth";

describe("PIN hardening", () => {
  it("ships no default PIN and a random salt per account", () => {
    const users = defaultUsers();
    expect(users.length).toBeGreaterThan(0);
    for (const user of users) {
      expect(user.pinHash).toBe("");
      expect(user.salt.length).toBeGreaterThanOrEqual(16);
      expect(user.mustChangePin).toBe(true);
    }
    expect(new Set(users.map((u) => u.salt)).size).toBe(users.length);
  });

  it("hashes the same PIN differently under different salts", async () => {
    const a = await hashPin("2468", "salt-a");
    const b = await hashPin("2468", "salt-b");
    expect(a.hash).not.toBe(b.hash);
    // Deterministic for the same salt (needed to verify a stored hash).
    expect((await hashPin("2468", "salt-a")).hash).toBe(a.hash);
    // Never stores the PIN itself.
    expect(a.hash).not.toContain("2468");
  });

  it("reports no lockout when no failed attempts are stored", () => {
    expect(msUntilUnlock("admin")).toBe(0);
  });
});
