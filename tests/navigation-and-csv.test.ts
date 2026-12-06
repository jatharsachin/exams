// tests/navigation-and-csv.test.ts
/**
 * Navigation single-source-of-truth + CSV export tests.
 */
import { describe, it, expect } from "vitest";
import {
  NAV_GROUPS,
  allNavKeys,
  groupForKey,
  labelForKey,
  WORKFLOW_STEPS,
  nextStepIndex,
  workflowStatus,
  WorkflowCounts,
} from "@/lib/navigation";
import { toCsv, recordsToCsv, escapeCsvCell } from "@/lib/csv-export";

const counts = (over: Partial<WorkflowCounts> = {}): WorkflowCounts => ({
  students: 0,
  timetableEntries: 0,
  blocks: 0,
  duties: 0,
  attendanceMarked: 0,
  marks: 0,
  unseated: 0,
  ...over,
});

describe("navigation map", () => {
  it("puts the Masters hub first and keeps the lifecycle order", () => {
    const keys = allNavKeys();
    // Masters is the first navigation group (data foundation before workflow).
    expect(keys[0]).toBe("masters-hub");
    expect(keys[1]).toBe("dashboard");
    // planning before conduction before evaluation before reports/support
    const order = keys.indexOf("sppu-data");
    expect(order).toBeLessThan(keys.indexOf("exam-orders"));
    expect(keys.indexOf("exam-orders")).toBeLessThan(keys.indexOf("evaluation-internal"));
    expect(keys.indexOf("evaluation-internal")).toBeLessThan(keys.indexOf("services-grievance"));
  });

  it("has no duplicate internal keys", () => {
    const keys = allNavKeys();
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("exposes the grievance register and the reports hub (no hidden screens)", () => {
    const keys = allNavKeys();
    expect(keys).toContain("services-grievance");
    expect(keys).toContain("reports-printables");
  });

  it("resolves groups and labels for every key", () => {
    for (const key of allNavKeys()) {
      expect(groupForKey(key)).toBeTruthy();
      expect(labelForKey(key)).not.toBe(key);
    }
    expect(groupForKey("services-grievance")).toBe("records");
    expect(groupForKey("audit-deadstock")).toBe("conduction");
    expect(groupForKey("reports-printables")).toBe("reports");
  });

  it("keeps external SPPU links with real URLs", () => {
    const externals = NAV_GROUPS.flatMap((g) => g.items).filter((i) => i.isExternal);
    expect(externals.length).toBeGreaterThan(0);
    for (const link of externals) {
      expect(link.externalUrl).toMatch(/^https:\/\//);
    }
  });
});

describe("workflow readiness", () => {
  it("marks an empty system with the first step as next", () => {
    expect(nextStepIndex(counts())).toBe(0);
    expect(workflowStatus(counts())).toEqual([false, false, false, false, false, false]);
  });

  it("walks the steps in order as data arrives", () => {
    expect(nextStepIndex(counts({ students: 10 }))).toBe(1);
    expect(
      nextStepIndex(counts({ students: 10, timetableEntries: 5 }))
    ).toBe(2);
    expect(
      nextStepIndex(
        counts({ students: 10, timetableEntries: 5, blocks: 3, unseated: 0 })
      )
    ).toBe(3);
    expect(
      nextStepIndex(
        counts({
          students: 10,
          timetableEntries: 5,
          blocks: 3,
          unseated: 0,
          duties: 8,
          attendanceMarked: 40,
        })
      )
    ).toBe(4);
    expect(
      nextStepIndex(
        counts({
          students: 10,
          timetableEntries: 5,
          blocks: 3,
          unseated: 0,
          duties: 8,
          attendanceMarked: 40,
          marks: 25,
        })
      )
    ).toBe(-1); // everything done
  });

  it("keeps seating unfinished while candidates are unseated", () => {
    const c = counts({ students: 10, timetableEntries: 5, blocks: 3, unseated: 4 });
    expect(WORKFLOW_STEPS[2].isDone(c)).toBe(false);
    expect(nextStepIndex(c)).toBe(2);
  });

  it("every step deep-links into a real sidebar screen", () => {
    const keys = new Set(allNavKeys());
    for (const step of WORKFLOW_STEPS) {
      expect(keys.has(step.navKey), `${step.label} -> ${step.navKey}`).toBe(true);
    }
  });
});

describe("csv export", () => {
  it("quotes cells containing commas, quotes and newlines", () => {
    expect(escapeCsvCell('a,b')).toBe('"a,b"');
    expect(escapeCsvCell('say "hi"')).toBe('"say ""hi"""');
    expect(escapeCsvCell("line\nbreak")).toBe('"line\nbreak"');
    expect(escapeCsvCell("plain")).toBe("plain");
    expect(escapeCsvCell(null)).toBe("");
    expect(escapeCsvCell(undefined)).toBe("");
    expect(escapeCsvCell(42)).toBe("42");
  });

  it("builds a CRLF document ending with a newline", () => {
    const csv = toCsv(["A", "B"], [["1", "2"], ["3", "4"]]);
    expect(csv).toBe("A,B\r\n1,2\r\n3,4\r\n");
  });

  it("maps records through column getters", () => {
    const rows = [
      { seat: "1", name: "SHINDE, A" },
      { seat: "2", name: "JADHAV B" },
    ];
    const csv = recordsToCsv(rows, [
      { header: "Seat", get: (r) => r.seat },
      { header: "Name", get: (r) => r.name },
    ]);
    expect(csv).toBe('Seat,Name\r\n1,"SHINDE, A"\r\n2,JADHAV B\r\n');
  });

  it("exports an empty register as just the header row", () => {
    expect(recordsToCsv([], [{ header: "Seat", get: () => "" }])).toBe("Seat\r\n");
  });
});
