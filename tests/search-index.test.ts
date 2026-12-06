import { describe, expect, it } from "vitest";
import {
  buildSearchIndex,
  loadSearchEntries,
  type SearchEntry,
} from "@/data/search-index";
import { MemoryDriver } from "@/data/memory-driver";
import { RepositoryCore } from "@/data/repository";
import { registryCatalog } from "@/data/registry";

function entries(count: number): SearchEntry[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `id-${i}`,
    entity: i % 3 === 0 ? "student" : i % 3 === 1 ? "staff" : "subject",
    prn: i % 3 === 0 ? String(1_202_100_000 + i) : undefined,
    name: `Person ${String(i).padStart(6, "0")} Patil`,
    code: i % 3 === 2 ? `CS-${100 + i}` : undefined,
  }));
}

describe("search index", () => {
  it("finds PRN, name and code prefixes, case-insensitively", () => {
    const index = buildSearchIndex(entries(100));
    expect(index.search("12021000")[0].prn).toBe("1202100000");
    expect(index.search("person 00001").length).toBeGreaterThan(0);
    expect(index.search("cs-1").every((hit) => hit.entity === "subject")).toBe(true);
    expect(index.search("PERSON 00001").length).toBe(
      index.search("person 00001").length
    );
    expect(index.search("")).toEqual([]);
  });

  it("deduplicates an entry that matches on both PRN and name, and honours the limit", () => {
    const index = buildSearchIndex([
      { id: "1", entity: "student", prn: "123456", name: "123456 Patil" },
      { id: "2", entity: "student", prn: "123457", name: "123457 Shinde" },
    ]);
    expect(index.search("123456")).toHaveLength(1);
    expect(index.search("12345", 1)).toHaveLength(1);
  });

  it("searches 10k entries well under 100 ms", () => {
    const index = buildSearchIndex(entries(10_000));
    const started = performance.now();
    const hits = index.search("person 00999", 20);
    const elapsed = performance.now() - started;
    expect(hits.length).toBeGreaterThan(0);
    expect(elapsed).toBeLessThan(100);
  });

  it("keeps only id, PRN, name and code in memory when loading from the repository", async () => {
    const repo = new RepositoryCore({
      catalog: registryCatalog(),
      driver: new MemoryDriver(),
    });
    await repo.put("student", {
      prnNumber: "1202100450",
      studentName: "Patil Aditya",
      mobile: "9999999999",
      remarks: "should not be indexed",
    });
    const loaded = await loadSearchEntries(repo);
    const student = loaded.find((entry) => entry.entity === "student")!;
    expect(Object.keys(student).sort()).toEqual(
      ["code", "entity", "id", "name", "prn"].sort()
    );
    expect(student.prn).toBe("1202100450");
    expect(JSON.stringify(student)).not.toContain("9999999999");
  });
});
