import { describe, expect, it } from "vitest";
import {
  ACTIVE_DB_KEY,
  DEFAULT_DB_NAME,
  DEMO_DB_NAME,
  TRAINING_KEY,
  TRAINING_PREV_MODE_KEY,
  enterTrainingMode,
  exitTrainingMode,
  isTrainingMode,
  resolveActiveDatabase,
  type NameStorage,
} from "@/data/database-name";

function fakeStorage(initial: Record<string, string> = {}): NameStorage & {
  map: Map<string, string>;
} {
  const map = new Map(Object.entries(initial));
  return {
    map,
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => map.set(key, value),
    removeItem: (key) => map.delete(key),
  };
}

describe("training mode database", () => {
  it("resolves training first, then a restore pointer, then the default", () => {
    expect(resolveActiveDatabase({})).toBe(DEFAULT_DB_NAME);
    expect(resolveActiveDatabase({ pointer: "SPPU_EMS_V2_restore_1" })).toBe(
      "SPPU_EMS_V2_restore_1"
    );
    expect(
      resolveActiveDatabase({ training: true, pointer: "SPPU_EMS_V2_restore_1" })
    ).toBe(DEMO_DB_NAME);
  });

  it("enters training without losing the live pointer or the previous mode", () => {
    const storage = fakeStorage({
      ems_mode: "live",
      [ACTIVE_DB_KEY]: "SPPU_EMS_V2_restore_1",
    });
    enterTrainingMode(storage);
    expect(isTrainingMode(storage)).toBe(true);
    expect(storage.getItem("ems_mode")).toBe("demo");
    expect(storage.getItem(TRAINING_PREV_MODE_KEY)).toBe("live");
    // The pointer to the live database is kept for when training ends.
    expect(storage.getItem(ACTIVE_DB_KEY)).toBe("SPPU_EMS_V2_restore_1");
    expect(storage.getItem(TRAINING_KEY)).toBe("1");
  });

  it("does not overwrite the saved mode when entering twice", () => {
    const storage = fakeStorage({ ems_mode: "live" });
    enterTrainingMode(storage);
    enterTrainingMode(storage);
    expect(storage.getItem(TRAINING_PREV_MODE_KEY)).toBe("live");
  });

  it("exits training and restores the previous mode", () => {
    const storage = fakeStorage({
      ems_mode: "live",
      [ACTIVE_DB_KEY]: "SPPU_EMS_V2_restore_1",
    });
    enterTrainingMode(storage);
    exitTrainingMode(storage);
    expect(isTrainingMode(storage)).toBe(false);
    expect(storage.getItem("ems_mode")).toBe("live");
    expect(storage.getItem(TRAINING_PREV_MODE_KEY)).toBeNull();
    expect(storage.getItem(ACTIVE_DB_KEY)).toBe("SPPU_EMS_V2_restore_1");
  });
});
