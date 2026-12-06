import { describe, expect, it } from "vitest";
import {
  bumpEnvelope,
  envelopeOf,
  newEnvelope,
  restoreEnvelope,
  softDeleteEnvelope,
  unwrapEnvelope,
  withExtra,
} from "@/data/envelope";

describe("record envelope", () => {
  it("creates, unwraps, bumps, soft-deletes and restores", () => {
    const env = newEnvelope({ actor: "Clerk", sessionId: "s1" });
    expect(env.rev).toBe(1);
    expect(env.sessionId).toBe("s1");

    const row = { ...env, prnNumber: "1202100450", studentName: "A" };
    const { envelope, data } = unwrapEnvelope(row);
    expect(envelope.id).toBe(env.id);
    expect(data).toEqual({ prnNumber: "1202100450", studentName: "A" });

    const bumped = bumpEnvelope(envelope, "Clerk 2");
    expect(bumped.rev).toBe(2);
    const deleted = softDeleteEnvelope(bumped, "Clerk 2");
    expect(deleted.deletedAt).toBeTruthy();
    const restored = restoreEnvelope(deleted, "Clerk 2");
    expect(restored.deletedAt).toBeNull();
    expect(restored.rev).toBe(4);
    expect(envelopeOf(row).rev).toBe(1);
  });

  it("merges custom values into extra", () => {
    const env = newEnvelope();
    const row = withExtra(env, { bloodGroup: "O+" });
    expect(row.extra).toEqual({ bloodGroup: "O+" });
  });
});
