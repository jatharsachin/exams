// tests/ui-prefs.test.ts
/**
 * Table preferences (column chooser / saved filters) and the English–Marathi
 * label toggle. Labels only: codes must never be translated.
 */

import { beforeEach, describe, expect, it } from "vitest";
import {
  EMPTY_TABLE_PREFS,
  addSavedFilter,
  loadTablePrefs,
  moveColumn,
  orderedColumns,
  parseTablePrefs,
  removeSavedFilter,
  saveTablePrefs,
  toggleColumn,
  visibleColumns,
} from "@/lib/table-prefs";
import {
  getLabelLang,
  pickLabel,
  secondaryLabel,
  setLabelLang,
} from "@/lib/label-language";
import type { StorageLike } from "@/lib/app-mode";

function memoryStorage(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}

describe("table preferences", () => {
  it("tolerates missing / corrupted stored values", () => {
    expect(parseTablePrefs(null)).toEqual(EMPTY_TABLE_PREFS);
    expect(parseTablePrefs("{not json")).toEqual(EMPTY_TABLE_PREFS);
    expect(
      parseTablePrefs('{"hiddenColumns":["a",1],"savedFilters":[{"name":"x"}]}')
    ).toEqual({ hiddenColumns: ["a"], savedFilters: [] });
  });

  it("round-trips per entity through storage", () => {
    const storage = memoryStorage();
    const prefs = addSavedFilter(toggleColumn(EMPTY_TABLE_PREFS, "mobile"), "Absentees", "ABSENT");
    saveTablePrefs(storage, "student", prefs);
    expect(loadTablePrefs(storage, "student")).toEqual(prefs);
    expect(loadTablePrefs(storage, "staff")).toEqual(EMPTY_TABLE_PREFS);
  });

  it("hides and shows columns", () => {
    const columns = [{ key: "a" }, { key: "b" }, { key: "c" }];
    const hidden = toggleColumn(EMPTY_TABLE_PREFS, "b");
    expect(visibleColumns(columns, hidden).map((c) => c.key)).toEqual(["a", "c"]);
    expect(visibleColumns(columns, toggleColumn(hidden, "b")).map((c) => c.key)).toEqual([
      "a",
      "b",
      "c",
    ]);
  });

  it("saves, replaces and removes named filters", () => {
    let prefs = addSavedFilter(EMPTY_TABLE_PREFS, " ", "x");
    expect(prefs.savedFilters).toEqual([]);
    prefs = addSavedFilter(EMPTY_TABLE_PREFS, "Pending", "PENDING");
    prefs = addSavedFilter(prefs, "Pending", "UNPAID");
    expect(prefs.savedFilters).toEqual([{ name: "Pending", search: "UNPAID" }]);
    expect(removeSavedFilter(prefs, "Pending").savedFilters).toEqual([]);
  });

  it("keeps the extended view settings (density, sort, order)", () => {
    const parsed = parseTablePrefs(
      '{"hiddenColumns":[],"savedFilters":[],"columnOrder":["b","a"],"density":"comfortable","sort":{"field":"name","direction":"desc"}}'
    );
    expect(parsed.columnOrder).toEqual(["b", "a"]);
    expect(parsed.density).toBe("comfortable");
    expect(parsed.sort).toEqual({ field: "name", direction: "desc" });
    // old saved values stay valid
    expect(parseTablePrefs('{"hiddenColumns":["x"],"savedFilters":[]}')).toEqual({
      hiddenColumns: ["x"],
      savedFilters: [],
    });
  });

  it("orders columns by the saved view and moves one left/right", () => {
    const columns = [{ key: "a" }, { key: "b" }, { key: "c" }];
    const ordered = { ...EMPTY_TABLE_PREFS, columnOrder: ["c", "a", "b"] };
    expect(orderedColumns(columns, ordered).map((c) => c.key)).toEqual(["c", "a", "b"]);

    const moved = moveColumn(ordered, "a", -1, ["a", "b", "c"]);
    expect(moved.columnOrder).toEqual(["a", "c", "b"]);
    // moving past the edge is a no-op
    expect(moveColumn(moved, "a", -1, ["a", "b", "c"]).columnOrder).toEqual(["a", "c", "b"]);
  });
});

describe("label language", () => {
  beforeEach(() => setLabelLang("en"));

  it("switches labels but falls back to English when Marathi is missing", () => {
    const label = { en: "Rate Card", mr: "दर पत्रक" };
    expect(pickLabel(label, "en")).toBe("Rate Card");
    expect(pickLabel(label, "mr")).toBe("दर पत्रक");
    expect(pickLabel({ en: "PRN", mr: "" }, "mr")).toBe("PRN");
    expect(secondaryLabel(label, "mr")).toBe("Rate Card");
    expect(secondaryLabel(label, "en")).toBe("दर पत्रक");
  });

  it("stores the current language for subscribers", () => {
    expect(getLabelLang()).toBe("en");
    setLabelLang("mr");
    expect(getLabelLang()).toBe("mr");
  });
});
