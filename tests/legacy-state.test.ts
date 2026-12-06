import { beforeEach, describe, expect, it } from "vitest";
import { MemoryDriver } from "@/data/memory-driver";
import { RepositoryCore, type Repository } from "@/data/repository";
import { registryCatalog } from "@/data/registry";
import {
  LEGACY_PROFILE_KEY,
  LEGACY_SCALARS_KEY,
  legacyStateFingerprint,
  loadLegacyState,
  resetLegacyState,
  saveLegacyState,
} from "@/data/legacy-state";
import type { DatabaseState } from "@/lib/db/schema";

let repo: Repository;

beforeEach(() => {
  repo = new RepositoryCore({ catalog: registryCatalog(), driver: new MemoryDriver() });
});

function fixture(): DatabaseState {
  return {
    academicYear: "2026-2027",
    examSession: "WINTER_OCT_NOV",
    slot: "MORNING (10:00 - 13:00)",
    examDate: "2026-11-10",
    lastSavedAt: "2026-11-01T00:00:00.000Z",
    collegeProfile: {
      trustName: "Trust",
      collegeName: "B.J. College",
      location: "Ale",
      centerCode: "0234",
      punCode: "CAAP014250",
      establishedYear: "1993",
      naacGrade: "A",
      affiliatedUniversity: "Savitribai Phule Pune University",
      principalName: "Principal",
      ceoName: "CEO",
      helpline: "000",
    },
    students: [
      {
        registrationId: "reg-1",
        seatNumber: "1001",
        prnNumber: "1202100450",
        studentName: "Patil Aditya",
        courseCode: "BSC",
        subjectCode: "CS-351",
        subjectName: "OS",
      },
      {
        registrationId: "reg-2",
        seatNumber: "1002",
        prnNumber: "1202100451",
        studentName: "Shinde Meera",
        courseCode: "BSC",
        subjectCode: "CS-351",
        subjectName: "OS",
      },
    ],
    rooms: [{ id: "room-1", roomNumber: "101", benchCount: 20, studentsPerBench: 2 }],
    courses: [
      {
        id: "course-1",
        code: "BSC",
        name: "B.Sc.",
        shortName: "BSC",
        stream: "Science",
        pattern: "NEP",
        studentCount: 2,
      },
    ],
    subjects: [],
    departments: [],
    classes: [],
    staff: [],
    inventory: [],
    practicalMarks: [
      {
        seatNo: "1001",
        prnNumber: "1202100450",
        studentName: "Patil Aditya",
        batch: "A",
        subjectCode: "CS-351",
        internalTest: 10,
        practicalExam: 20,
        total: 30,
        isLocked: false,
      },
    ],
    remunerationRates: [],
    dutyAssignments: [],
    examTimetable: [],
    examOrders: [
      {
        id: "order-1",
        orderNo: "BJCA/EX/2026-27/P1/004",
        orderType: "DUTY",
        orderDate: "2026-11-01",
        academicYear: "2026-2027",
        sessionName: "Winter Session (Oct/Nov 2026)",
        subject: "Duty order",
        body: "…",
        issuedBy: "Principal",
        status: "ISSUED",
        createdAt: "2026-11-01T09:00:00.000Z",
      },
    ],
    examCycles: [],
    grievances: [],
    revaluations: [],
    unfairMeansCases: [],
    auditLogs: [
      {
        id: "audit-1",
        timestamp: "2026-11-01T09:00:00.000Z",
        user: "Clerk",
        role: "Exam Clerk",
        action: "CREATE",
        entity: "students",
        summary: "Imported",
      },
    ],
    stockReceipts: [],
    stockIssues: [],
    paperSummary: [],
    examResults: [],
  } as unknown as DatabaseState;
}

describe("repository-backed legacy state", () => {
  it("returns null on an empty repository", async () => {
    expect(await loadLegacyState(repo)).toBeNull();
  });

  it("round-trips every collection and config singleton exactly", async () => {
    const state = fixture();
    await saveLegacyState(repo, state);
    const loaded = await loadLegacyState(repo);
    expect(loaded).not.toBeNull();
    for (const field of [
      "students",
      "rooms",
      "courses",
      "practicalMarks",
      "examOrders",
      "auditLogs",
    ] as const) {
      expect(loaded![field]).toEqual(state[field]);
    }
    expect(loaded!.academicYear).toBe(state.academicYear);
    expect(loaded!.collegeProfile).toEqual(state.collegeProfile);
    // envelope-colliding domain fields survive (exam order createdAt/id)
    expect((loaded!.examOrders![0] as { createdAt: string }).createdAt).toBe(
      "2026-11-01T09:00:00.000Z"
    );
    expect(legacyStateFingerprint(loaded!)).toBe(legacyStateFingerprint(state));
  });

  it("writes nothing when the state is unchanged", async () => {
    const state = fixture();
    await saveLegacyState(repo, state);
    const second = await saveLegacyState(repo, fixture());
    expect(second).toEqual({ written: 0, removed: 0 });
  });

  it("writes only the changed rows and soft-deletes removals", async () => {
    const state = fixture();
    await saveLegacyState(repo, state);

    const edited = fixture();
    edited.students[0] = { ...edited.students[0], studentName: "Patil A." };
    edited.students = edited.students.slice(0, 1);
    const result = await saveLegacyState(repo, edited);
    expect(result.written).toBe(1);
    expect(result.removed).toBe(1);

    const loaded = await loadLegacyState(repo);
    expect(loaded!.students).toHaveLength(1);
    expect(loaded!.students[0].studentName).toBe("Patil A.");

    // The removed row still exists (soft deleted), never destroyed.
    const stored = await repo.query("legacyStudents", {
      includeDeleted: true,
      filters: [{ field: "deletedAt", op: "exists" }],
    });
    expect(stored.total).toBe(1);
  });

  it("keeps the config singletons in appSetting", async () => {
    await saveLegacyState(repo, fixture());
    const scalars = await repo.get("appSetting", LEGACY_SCALARS_KEY);
    const profile = await repo.get("appSetting", LEGACY_PROFILE_KEY);
    expect((scalars?.value as Record<string, unknown>).academicYear).toBe("2026-2027");
    expect((profile?.value as Record<string, unknown>).centerCode).toBe("0234");
  });

  it("resets by soft delete and can still be inspected", async () => {
    await saveLegacyState(repo, fixture());
    await resetLegacyState(repo);
    expect(await loadLegacyState(repo)).toBeNull();
    const all = await repo.query("legacyStudents", { includeDeleted: true });
    expect(all.total).toBe(2);
  });
});
