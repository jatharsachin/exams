import { todayIST } from "../date-utils";
// src/lib/db/validate.ts
/**
 * Runtime validation for anything that enters the app from outside:
 * JSON backups, the legacy v1 blob and the localStorage fallback.
 *
 * A malformed file used to crash the whole application (white screen) because
 * the restored collections were trusted blindly. This module coerces every
 * collection to an array and every scalar to a usable value, so a bad file
 * degrades gracefully instead of taking the app down.
 */

import type { DatabaseState } from "./schema";
import { safeArr, safeStr } from "../safe";

/** Every collection field of DatabaseState (array-typed). */
export const COLLECTION_FIELDS = [
  "students",
  "rooms",
  "courses",
  "subjects",
  "departments",
  "classes",
  "staff",
  "inventory",
  "practicalMarks",
  "remunerationRates",
  "dutyAssignments",
  "examTimetable",
  "grievances",
  "examOrders",
  "examCycles",
  "stockReceipts",
  "stockIssues",
  "revaluations",
  "unfairMeansCases",
  "paperSummary",
  "examResults",
] as const;

export type CollectionField = (typeof COLLECTION_FIELDS)[number];

const VALID_ACADEMIC_YEARS = ["2026-2027", "2027-2028", "2028-2029", "2029-2030"];
const VALID_SESSIONS = ["WINTER_OCT_NOV", "SUMMER_MAR_APR"];
const VALID_SLOTS = ["MORNING (10:00 - 13:00)", "AFTERNOON (14:00 - 17:00)"];

/**
 * Coerces an unknown object into a safe DatabaseState.
 * Unknown extra fields are dropped, missing collections become empty arrays,
 * invalid scalars fall back to the current defaults.
 */
export function sanitizeDatabaseState(raw: unknown): DatabaseState {
  const src = (raw ?? {}) as Record<string, unknown>;

  const collections: Record<string, unknown[]> = {};
  for (const field of COLLECTION_FIELDS) {
    collections[field] = safeArr(src[field]);
  }

  const academicYear = safeStr(src.academicYear);
  const examSession = safeStr(src.examSession);
  const slot = safeStr(src.slot);
  const examDate = safeStr(src.examDate);
  const collegeProfile =
    src.collegeProfile && typeof src.collegeProfile === "object"
      ? (src.collegeProfile as DatabaseState["collegeProfile"])
      : undefined;

  return {
    ...(collections as unknown as Pick<DatabaseState, CollectionField>),
    academicYear: (VALID_ACADEMIC_YEARS.includes(academicYear)
      ? academicYear
      : "2026-2027") as DatabaseState["academicYear"],
    examSession: (VALID_SESSIONS.includes(examSession)
      ? examSession
      : "WINTER_OCT_NOV") as DatabaseState["examSession"],
    slot: (VALID_SLOTS.includes(slot) ? slot : "MORNING (10:00 - 13:00)") as DatabaseState["slot"],
    examDate: examDate || todayIST(),
    lastSavedAt: safeStr(src.lastSavedAt) || new Date().toISOString(),
    collegeProfile,
  } as DatabaseState;
}

/** True when the object looks like a usable backup (has a student array). */
export function isValidBackupShape(raw: unknown): boolean {
  const src = (raw ?? {}) as Record<string, unknown>;
  return Array.isArray(src.students);
}
