import { beforeEach, describe, expect, it } from "vitest";
import { MemoryDriver } from "@/data/memory-driver";
import { RepositoryCore, type Repository } from "@/data/repository";
import { registryCatalog } from "@/data/registry";
import {
  archiveFileName,
  checksumRows,
  exportBackupArchive,
  manifestChecksum,
  pickArchivesToDelete,
  restoreBackupArchive,
  verifyBackupArchive,
} from "@/data/backup-archive";
import { createZip, readZip, zipEntryText, zipText } from "@/data/zip";

let repo: Repository;

beforeEach(async () => {
  repo = new RepositoryCore({
    catalog: registryCatalog(),
    driver: new MemoryDriver(),
  });
  await repo.put("programme", {
    id: "prog-BSC",
    code: "BSC",
    name: "B.Sc.",
    level: "UG",
    degree: "Bachelor of Science",
    durationYears: 3,
  });
  await repo.put("student", {
    prnNumber: "1202100450",
    studentName: "Patil Aditya",
    programmeCode: "BSC",
    classCode: "FY-BSC",
  });
  await repo.put("student", {
    prnNumber: "1202100451",
    studentName: "Shinde Meera",
    programmeCode: "BSC",
    classCode: "FY-BSC",
  });
});

function newRepo(): Repository {
  return new RepositoryCore({
    catalog: registryCatalog(),
    driver: new MemoryDriver(),
  });
}

describe("backup archive", () => {
  it("exports NDJSON per table inside one zip with a checksum manifest", async () => {
    const { bytes, manifest } = await exportBackupArchive({
      repo,
      entities: ["programme", "student"],
    });
    expect(manifest.format).toBe("sppu-ems-backup");
    expect(manifest.totalRows).toBe(3);
    const student = manifest.tables.find((t) => t.entity === "student")!;
    expect(student.rows).toBe(2);
    expect(student.checksum).toBeTruthy();
    expect(manifest.checksum).toBe(manifestChecksum(manifest.tables));

    const entries = readZip(bytes);
    expect(entries.map((e) => e.name).sort()).toEqual([
      "manifest.json",
      "programme.ndjson",
      "student.ndjson",
    ]);
    const ndjson = zipEntryText(entries.find((e) => e.name === "student.ndjson")!);
    expect(ndjson.trim().split("\n")).toHaveLength(2);
  });

  it("verifies a good backup without writing anything", async () => {
    const { bytes } = await exportBackupArchive({ repo, entities: ["student"] });
    const result = verifyBackupArchive(bytes);
    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.tables[0]).toMatchObject({ entity: "student", expected: 2, found: 2, checksumOk: true });
  });

  it("rejects a tampered table checksum", async () => {
    const { bytes, manifest } = await exportBackupArchive({ repo, entities: ["student"] });
    const entries = readZip(bytes);
    const table = entries.find((e) => e.name === "student.ndjson")!;
    const rows = zipEntryText(table)
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));
    rows[0].studentName = "Tampered";
    const tampered = createZip([
      ...entries
        .filter((e) => e.name !== "student.ndjson" && e.name !== "manifest.json")
        .map((e) => ({ name: e.name, data: e.data })),
      zipText("student.ndjson", rows.map((r) => JSON.stringify(r)).join("\n") + "\n"),
      zipText("manifest.json", JSON.stringify(manifest)),
    ]);
    const result = verifyBackupArchive(tampered);
    expect(result.ok).toBe(false);
    expect(result.errors.join(" ")).toMatch(/checksum mismatch/);
  });

  it("restores into a NEW database only after full verification", async () => {
    const { bytes } = await exportBackupArchive({
      repo,
      entities: ["programme", "student"],
    });
    const progress: string[] = [];
    const result = await restoreBackupArchive({
      bytes,
      createRepository: newRepo,
      onProgress: (p) => progress.push(p.phase),
    });
    expect(result.ok).toBe(true);
    expect(result.repository).toBeTruthy();
    expect(await result.repository!.count("student")).toBe(2);
    expect(await result.repository!.count("programme")).toBe(1);
    expect(progress).toContain("import");
    expect(progress).toContain("verify-target");
    expect(progress[progress.length - 1]).toBe("done");
  });

  it("does not hand back a repository when the archive is corrupt", async () => {
    const { bytes } = await exportBackupArchive({ repo, entities: ["student"] });
    bytes[bytes.length - 30] ^= 0xff;
    let created = false;
    const result = await restoreBackupArchive({
      bytes,
      createRepository: () => {
        created = true;
        return newRepo();
      },
    });
    expect(result.ok).toBe(false);
    expect(result.repository).toBeUndefined();
    expect(created).toBe(false);
  });

  it("keeps only the 7 newest dated archives", () => {
    const names = [
      ...Array.from({ length: 9 }, (_, i) => `ems-backup-2026-11-0${i + 1}.zip`),
      "ems-backup-manual.zip",
      "notes.txt",
    ];
    expect(pickArchivesToDelete(names)).toEqual([
      "ems-backup-2026-11-01.zip",
      "ems-backup-2026-11-02.zip",
    ]);
    expect(archiveFileName("2026-12-06")).toBe("ems-backup-2026-12-06.zip");
  });

  it("checksums rows independently of order", () => {
    const a = { id: "1", name: "A" } as never;
    const b = { id: "2", name: "B" } as never;
    expect(checksumRows([a, b])).toBe(checksumRows([b, a]));
    expect(checksumRows([a, b])).not.toBe(checksumRows([a]));
  });
});
