// src/lib/db/schema.ts
/**
 * Uniform, ERP-ready storage schema for the SPPU examination system.
 *
 * DESIGN (replaces the old single-record `ems_state` blob):
 *
 *   SPPU_EMS_DATABASE (IndexedDB, version 2)
 *     ├─ students, rooms, courses, subjects, staff, ... one object store per
 *     │  DatabaseState collection, each row stored under an integer primary
 *     │  key with secondary indexes on the fields future ERP queries need
 *     │  (PRN, seat number, subject, date, status, ...)
 *     ├─ config — small singletons: `scalars` (academic year / session /
 *     │  slot / exam date), `collegeProfile`, `schema` (version marker)
 *     └─ ems_state — LEGACY store, read once for automatic migration
 *
 * Why per-row stores:
 *   - 10,000–20,000 candidates are the designed workload; a 4.6 MB blob was
 *     rewritten on EVERY autosave, now only the rows that actually changed
 *     are written (see db/diff.ts).
 *   - Indexes make lookups O(log n) instead of "load everything, filter".
 *   - Each collection can grow / migrate independently — the shape a future
 *     ERP (students, HR, accounts) needs.
 *
 * Single source of truth: every collection is written exactly once here and
 * read back through `loadDatabaseState()`, so any number entered on one
 * screen is available on every screen that consumes it.
 */

import type { StudentCandidate, ClassroomCapacity } from "../seating-engine";
import type {
  MasterCourse,
  MasterSubject,
  MasterDepartment,
  MasterClass,
  MasterStaff,
  InventoryRecord,
  PracticalMarkRecord,
  RemunerationRateMaster,
  DutyAssignmentRecord,
  ExamScheduleEntry,
  PaperSummaryRecord,
  ExamResultRecord,
  CollegeProfile,
  ExamGrievanceRecord,
  ExamOrderRecord,
  ExamCycle,
  RevaluationRecord,
  UnfairMeansCase,
  StockReceiptRecord,
  StockIssueRecord,
  AuditRecord,
  AcademicYearString,
  UniversitySessionType,
  DailySlotType,
} from "../sample-data";
import { hashKey } from "./diff";

export interface DatabaseState {
  academicYear: AcademicYearString;
  examSession: UniversitySessionType;
  slot: DailySlotType;
  examDate: string;
  students: StudentCandidate[];
  rooms: ClassroomCapacity[];
  courses: MasterCourse[];
  subjects: MasterSubject[];
  departments?: MasterDepartment[];
  classes?: MasterClass[];
  staff: MasterStaff[];
  inventory: InventoryRecord[];
  practicalMarks: PracticalMarkRecord[];
  remunerationRates?: RemunerationRateMaster[];
  dutyAssignments?: DutyAssignmentRecord[];
  examTimetable?: ExamScheduleEntry[];
  collegeProfile?: CollegeProfile;
  grievances?: ExamGrievanceRecord[];
  examOrders?: ExamOrderRecord[];
  examCycles?: ExamCycle[];
  stockReceipts?: StockReceiptRecord[];
  stockIssues?: StockIssueRecord[];
  revaluations?: RevaluationRecord[];
  unfairMeansCases?: UnfairMeansCase[];
  auditLogs?: AuditRecord[];
  paperSummary?: PaperSummaryRecord[];
  examResults?: ExamResultRecord[];
  lastSavedAt: string;
}

/** Collection fields of DatabaseState — one IndexedDB object store each. */
export type EntityField =
  | "students"
  | "rooms"
  | "courses"
  | "subjects"
  | "departments"
  | "classes"
  | "staff"
  | "inventory"
  | "practicalMarks"
  | "remunerationRates"
  | "dutyAssignments"
  | "examTimetable"
  | "paperSummary"
  | "examResults"
  | "grievances"
  | "examOrders"
  | "examCycles"
  | "stockReceipts"
  | "stockIssues"
  | "revaluations"
  | "unfairMeansCases"
  | "auditLogs";

export interface EntityDef {
  field: EntityField;
  /** Object store name — identical to the field name (uniformity). */
  store: string;
  /**
   * Stable natural key of a row. "" is not allowed: every def either builds a
   * composite from natural identifiers or falls back to the content hash.
   */
  keyOf: (row: unknown) => string;
  /** Secondary indexes exposed to (future) ERP-style queries. */
  indexes: string[];
}

const str = (row: unknown, field: string): string => {
  const value = (row as Record<string, unknown>)?.[field];
  return value === undefined || value === null ? "" : String(value).trim();
};

/** Natural key from the listed fields — "" when any of them is missing. */
const natural = (fields: string[]) => (row: unknown): string => {
  const parts = fields.map((f) => str(row, f));
  return parts.every((p) => p !== "") ? parts.join("|") : "";
};

const byId = natural(["id"]);
/** id plus a discriminator so two DIFFERENT rows can never share a key. */
const byIdOrHash = (row: unknown): string => byId(row) || hashKey(row);

export const ENTITIES: EntityDef[] = [
  {
    field: "students",
    store: "students",
    // registrationId can repeat across paper-wise rows of one candidate, so
    // the composite (registration + seat + PRN + paper) is the true identity.
    keyOf: natural(["registrationId", "seatNumber", "prnNumber", "subjectCode"]),
    indexes: ["seatNumber", "prnNumber", "subjectCode", "courseCode", "classCode"],
  },
  {
    field: "rooms",
    store: "rooms",
    keyOf: (row) => natural(["roomNumber"])(row) || byIdOrHash(row),
    indexes: ["roomNumber"],
  },
  { field: "courses", store: "courses", keyOf: byIdOrHash, indexes: ["code", "stream"] },
  {
    field: "subjects",
    store: "subjects",
    // subjectCode alone repeats across courses — keep the composite.
    keyOf: (row) => natural(["courseCode", "subjectCode"])(row) || byIdOrHash(row),
    indexes: ["subjectCode", "courseCode", "componentType"],
  },
  { field: "departments", store: "departments", keyOf: byIdOrHash, indexes: ["code"] },
  { field: "classes", store: "classes", keyOf: byIdOrHash, indexes: ["courseCode", "departmentCode"] },
  { field: "staff", store: "staff", keyOf: byIdOrHash, indexes: ["employeeCode", "designation", "isExternal"] },
  { field: "inventory", store: "inventory", keyOf: byIdOrHash, indexes: ["itemType"] },
  {
    field: "practicalMarks",
    store: "practicalMarks",
    keyOf: natural(["seatNo", "subjectCode"]),
    indexes: ["seatNo", "subjectCode", "prnNumber"],
  },
  { field: "remunerationRates", store: "remunerationRates", keyOf: byIdOrHash, indexes: ["roleCode"] },
  {
    field: "dutyAssignments",
    store: "dutyAssignments",
    keyOf: byIdOrHash,
    indexes: ["examDate", "role", "staffId", "assignedBlockNumber"],
  },
  {
    field: "examTimetable",
    store: "examTimetable",
    keyOf: byIdOrHash,
    indexes: ["examDate", "subjectCode", "slot"],
  },
  {
    field: "paperSummary",
    store: "paperSummary",
    // No id; a re-import replaces the row only when all fields match, so the
    // content hash avoids silently dropping a second row for one subject.
    keyOf: hashKey,
    indexes: ["subjectCode"],
  },
  {
    field: "examResults",
    store: "examResults",
    // One candidate can have several paper rows with identical seat/PRN —
    // only the content hash is safe here.
    keyOf: hashKey,
    indexes: ["seatNumber", "prnNumber"],
  },
  { field: "grievances", store: "grievances", keyOf: byIdOrHash, indexes: ["status", "prnNumber", "receivedDate"] },
  { field: "examOrders", store: "examOrders", keyOf: byIdOrHash, indexes: ["orderNo", "cycleId", "status", "orderType"] },
  { field: "examCycles", store: "examCycles", keyOf: byIdOrHash, indexes: ["startDate", "endDate", "sessionName"] },
  { field: "stockReceipts", store: "stockReceipts", keyOf: byIdOrHash, indexes: ["receiptDate", "itemType", "receiptNo"] },
  { field: "stockIssues", store: "stockIssues", keyOf: byIdOrHash, indexes: ["issueDate", "examDate", "itemType"] },
  { field: "revaluations", store: "revaluations", keyOf: byIdOrHash, indexes: ["status", "prnNumber", "subjectCode"] },
  {
    field: "unfairMeansCases",
    store: "unfairMeansCases",
    keyOf: byIdOrHash,
    indexes: ["status", "prnNumber", "examDate", "referenceNo"],
  },
  {
    field: "auditLogs",
    store: "auditLogs",
    keyOf: byIdOrHash,
    indexes: ["timestamp", "action", "entity", "user"],
  },
];

/** Store names in creation order (config + legacy handled separately). */
export const ENTITY_STORES = ENTITIES.map((e) => e.store);

export const ENTITY_BY_FIELD = new Map<EntityField, EntityDef>(
  ENTITIES.map((e) => [e.field, e])
);

/** `config` store: small singletons shared by the whole application. */
export const CONFIG_STORE = "config";
export const CONFIG_SCALARS = "scalars";
export const CONFIG_PROFILE = "collegeProfile";
export const CONFIG_SCHEMA = "schema";

/** Bump when the shape above changes — triggers an upgrade migration. */
export const SCHEMA_VERSION = 3;
