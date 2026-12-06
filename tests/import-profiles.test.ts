import { beforeEach, describe, expect, it } from "vitest";
import { MemoryDriver } from "@/data/memory-driver";
import { RepositoryCore, type Repository } from "@/data/repository";
import { importColumnMap, registryCatalog } from "@/data/registry";
import {
  diffHeaders,
  headerSignature,
  listImportProfiles,
  loadImportProfile,
  mappingFromHeaders,
  resolveMapping,
  saveImportProfile,
} from "@/data/import-profiles";

let repo: Repository;

beforeEach(() => {
  repo = new RepositoryCore({ catalog: registryCatalog(), driver: new MemoryDriver() });
});

describe("import profiles", () => {
  it("signs headers case/space-insensitively", () => {
    expect(headerSignature(["PRN No", "Student  Name"])).toBe(
      headerSignature(["prn no", "student name"])
    );
    expect(headerSignature(["A"])).not.toBe(headerSignature(["B"]));
  });

  it("warns which columns changed", () => {
    const diff = diffHeaders(["PRN No", "Name", "Old Col"], ["prn no", "Name", "New Col"]);
    expect(diff.changed).toBe(true);
    expect(diff.added).toEqual(["New Col"]);
    expect(diff.removed).toEqual(["Old Col"]);
    expect(diffHeaders(["A"], ["A"]).changed).toBe(false);
  });

  it("builds and resolves a mapping, saved profile first", () => {
    const columnMap = importColumnMap("student");
    const mapping = mappingFromHeaders(["PRN No", "Student Name", "Unknown"], columnMap);
    expect(mapping).toEqual({
      prnno: "prnNumber",
      studentname: "studentName",
    });

    const resolved = resolveMapping(
      ["PRN No", "Student Name", "Unknown"],
      { id: "p", source: "student", headers: [], mapping: { unknown: "seatNumber" } },
      columnMap
    );
    expect(resolved.mapping).toEqual({
      prnno: "prnNumber",
      studentname: "studentName",
      unknown: "seatNumber",
    });
    expect(resolved.unmatched).toEqual([]);
  });

  it("remembers one profile per source across sessions", async () => {
    expect(await loadImportProfile(repo, "student")).toBeNull();
    const first = await saveImportProfile(repo, {
      source: "student",
      headers: ["PRN No", "Name"],
      mapping: { prnno: "prnNumber", name: "studentName" },
    });
    const second = await saveImportProfile(repo, {
      source: "student",
      headers: ["PRN No", "Name", "Seat No"],
      mapping: { prnno: "prnNumber", name: "studentName", seatno: "seatNumber" },
    });
    expect(second.id).toBe(first.id);
    expect((await loadImportProfile(repo, "student"))?.headers).toHaveLength(3);
    expect(await listImportProfiles(repo)).toHaveLength(1);
  });
});
