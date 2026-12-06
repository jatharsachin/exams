// tests/backup.test.ts
import { describe, expect, it } from "vitest";
import {
  backupAgeLevel,
  backupFileName,
  pickBackupsToDelete,
  serializeBackup,
  shouldAutoBackup,
} from "@/lib/backup";
import { todayIST } from "@/lib/date-utils";

describe("backup age / daily schedule", () => {
  const now = new Date("2026-12-06T10:00:00+05:30");

  it("classifies backup age: green <12h, amber 12-24h, red >24h", () => {
    expect(backupAgeLevel(null, now)).toBe("overdue");
    expect(backupAgeLevel("2026-12-06T02:00:00+05:30", now)).toBe("ok");
    expect(backupAgeLevel("2026-12-05T20:00:00+05:30", now)).toBe("warn");
    expect(backupAgeLevel("2026-12-04T09:00:00+05:30", now)).toBe("overdue");
  });

  it("schedules one auto-backup per Asia/Kolkata day", () => {
    // 00:30 IST on 06 Dec is still 05 Dec in UTC.
    const lateNight = new Date("2026-12-05T19:00:00Z");
    expect(todayIST(lateNight)).toBe("2026-12-06");
    expect(shouldAutoBackup(null, lateNight)).toBe(true);
    expect(shouldAutoBackup("2026-12-05T20:00:00Z", lateNight)).toBe(false); // same IST day
    expect(shouldAutoBackup("2026-12-04T20:00:00Z", lateNight)).toBe(true); // previous IST day
  });

  it("names backups by IST day", () => {
    expect(backupFileName("2026-12-06")).toBe("ems-backup-2026-12-06.json");
  });
});

describe("backup pruning", () => {
  it("keeps the newest 7 ems-backup files and never touches other files", () => {
    const names = [
      "ems-backup-2026-12-01.json",
      "ems-backup-2026-12-02.json",
      "ems-backup-2026-12-03.json",
      "ems-backup-2026-12-04.json",
      "ems-backup-2026-12-05.json",
      "ems-backup-2026-12-06.json",
      "ems-backup-2026-12-07.json",
      "ems-backup-2026-12-08.json",
      "ems-backup-2026-12-09.json",
      "important-notes.txt",
      "ems-backup-manual.json",
    ];
    expect(pickBackupsToDelete(names)).toEqual([
      "ems-backup-2026-12-01.json",
      "ems-backup-2026-12-02.json",
    ]);
  });

  it("deletes nothing when there are 7 or fewer backups", () => {
    expect(pickBackupsToDelete(["ems-backup-2026-12-01.json"])).toEqual([]);
    expect(pickBackupsToDelete([])).toEqual([]);
  });
});

describe("backup export purity", () => {
  it("serialises without mutating the state", () => {
    const state = Object.freeze({
      students: Object.freeze([{ registrationId: "r1", attendance: "PRESENT" }]),
      academicYear: "2026-2027",
    });
    const json = serializeBackup(state);
    expect(json).toContain("r1");
    expect(state.students[0].attendance).toBe("PRESENT");
  });
});
