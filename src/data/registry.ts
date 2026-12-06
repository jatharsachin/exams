// src/data/registry.ts
/**
 * Universal entity registry (D2).
 *
 * Every entity is declared exactly ONCE here: zod schema, Dexie indexes
 * (single + compound), unique keys, English/Marathi labels, field metadata,
 * relations, session scoping, import column aliases and default print columns.
 * Generic CRUD screens, DataTable columns, Excel import mapping and Excel
 * export are all generated from this registry, so a new entity or field only
 * needs a registry entry plus a versioned Dexie migration.
 */

import { z } from "zod";
import type { EntityMeta } from "./repository";
import {
  AcademicYearSchema,
  ExamSessionSchema,
  ProgrammeSchema,
  PatternSchema,
  SubjectSchema,
  HeadOfPassingSchema,
} from "@/domain/academic";
import { StaffSchema, StudentSchema } from "@/domain/people";
import {
  AcademicYearLabelSchema,
  IfscSchema,
  IsoDateSchema,
  MobileSchema,
  PanSchema,
  TextSchema,
} from "@/domain/common";
import { isForbiddenCustomFieldKey } from "@/domain/sensitive";

// ---------------------------------------------------------------------------
// Field metadata
// ---------------------------------------------------------------------------

export type FieldType =
  | "text"
  | "textarea"
  | "number"
  | "money"
  | "date"
  | "datetime"
  | "boolean"
  | "select"
  | "multiselect"
  | "lookup"
  | "email"
  | "mobile"
  | "pan"
  | "ifsc"
  | "json";

export interface FieldLabel {
  en: string;
  mr: string;
}

export interface FieldMeta {
  key: string;
  label: FieldLabel;
  type: FieldType;
  required?: boolean;
  /** Static options for select / multiselect. */
  options?: string[];
  /** Dynamic options from another master. */
  lookup?: { entity: string; valueField: string; labelField: string };
  display?: "date" | "money" | "uppercase" | "title" | "percent" | "json";
  group?: string;
  print?: boolean;
  aliases?: string[];
  readOnly?: boolean;
  /** Admin-defined custom field (stored under `extra`). */
  custom?: boolean;
}

export interface RelationMeta {
  /** Field on this entity. */
  field: string;
  /** Target entity name. */
  target: string;
  /** Field on the target that the value refers to (default "id"). */
  references?: string;
  onDelete?: "restrict" | "cascade" | "setNull";
  /** The field holds an array of target values. */
  many?: boolean;
}

export interface RegisteredEntity extends EntityMeta {
  label: FieldLabel;
  /** Human description of what the entity holds. */
  description?: string;
  fields: FieldMeta[];
  relations?: RelationMeta[];
  importAliases?: Record<string, string[]>;
  printColumns?: string[];
  /** Field used to label a row in dropdowns / tables. */
  labelField?: string;
  /** Group shown in the Masters navigation. */
  group?: "institution" | "academic" | "people" | "rules" | "lookups" | "templates" | "system" | "legacy";
  /** Legacy collection migrated from the old database. */
  legacy?: boolean;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const MR: Record<string, string> = {
  id: "ओळख",
  code: "संकेत",
  name: "नाव",
  title: "शीर्षक",
  label: "लेबल",
  status: "स्थिती",
  remarks: "शेरा",
  date: "दिनांक",
  amount: "रक्कम",
  description: "वर्णन",
  mobile: "मोबाईल",
  email: "ई-मेल",
  address: "पत्ता",
  department: "विभाग",
  programme: "अभ्यासक्रम",
  semester: "सत्र",
  credits: "श्रेय",
  subject: "विषय",
  student: "विद्यार्थी",
  staff: "कर्मचारी",
  room: "खोली",
  prn: "कायमचा नोंदणी क्रमांक (PRN)",
  seat: "आसन क्रमांक",
  category: "प्रवर्ग",
  gender: "लिंग",
  medium: "माध्यम",
  academicYear: "शैक्षणिक वर्ष",
  effectiveFrom: "लागू दिनांक",
  effectiveTo: "अंतिम दिनांक",
  circularNo: "परिपत्रक क्रमांक",
  verified: "पडताळले",
  active: "सक्रिय",
};

const mr = (en: string): string => MR[en] ?? en;

export function field(
  key: string,
  labelEn: string,
  type: FieldType = "text",
  extra: Partial<FieldMeta> = {}
): FieldMeta {
  return {
    key,
    label: { en: labelEn, mr: extra.label?.mr ?? mr(labelEn) },
    type,
    ...extra,
  };
}

const F = field;

/** Envelope-aware loose schema for legacy collections. */
const legacySchema = z.looseObject({});

const dateRange = {
  effectiveFrom: IsoDateSchema,
  effectiveTo: IsoDateSchema.optional(),
};

const circularFields = {
  circularNo: z.string().trim().optional(),
  circularDate: IsoDateSchema.optional(),
  sourceUrl: z.string().trim().optional(),
  notes: z.string().trim().optional(),
  verified: z.boolean().default(false),
  verifiedBy: z.string().trim().optional(),
  verifiedAt: z.string().trim().optional(),
};

// ---------------------------------------------------------------------------
// New master schemas
// ---------------------------------------------------------------------------

export const InstitutionSchema = z.object({
  name: TextSchema,
  shortName: z.string().trim().optional(),
  collegeCode: z.string().trim().optional(),
  centreNo: z.string().trim().optional(),
  punCode: z.string().trim().optional(),
  university: z.string().trim().default("Savitribai Phule Pune University"),
  trustName: z.string().trim().optional(),
  address: z.string().trim().default(""),
  city: z.string().trim().optional(),
  district: z.string().trim().optional(),
  state: z.string().trim().optional(),
  pincode: z.string().trim().optional(),
  principalName: z.string().trim().optional(),
  ceoName: z.string().trim().optional(),
  vicePrincipalName: z.string().trim().optional(),
  helpline: z.string().trim().optional(),
  email: z.string().trim().optional(),
  website: z.string().trim().optional(),
  signatories: z
    .array(
      z.object({
        id: z.string(),
        name: z.string().trim(),
        designation: z.string().trim(),
        role: z.string().trim(),
      })
    )
    .default([]),
  bank: z
    .object({
      bankName: z.string().trim().optional(),
      branch: z.string().trim().optional(),
      accountNumber: z.string().trim().optional(),
      ifsc: z.string().trim().optional(),
      pan: z.string().trim().optional(),
    })
    .default({}),
  letterhead: z
    .object({
      text: z.string().default(""),
      logoDataUrl: z.string().default(""),
      footer: z.string().default(""),
    })
    .default({ text: "", logoDataUrl: "", footer: "" }),
  outwardSeries: z
    .array(
      z.object({
        academicYear: z.string(),
        prefix: z.string(),
        nextNumber: z.number().int().nonnegative().default(1),
      })
    )
    .default([]),
});

export const StudentMasterSchema = StudentSchema.extend({
  surname: z.string().trim().optional(),
  firstName: z.string().trim().optional(),
  fatherName: z.string().trim().optional(),
  motherName: z.string().trim().optional(),
  dob: IsoDateSchema.optional(),
  medium: z.string().trim().optional(),
  abcId: z.string().trim().optional(),
  academicYear: AcademicYearLabelSchema.optional(),
  programmeCode: z.string().trim().optional(),
  classCode: z.string().trim().optional(),
  mobile: MobileSchema.optional(),
  email: z.string().trim().optional(),
  divyang: z.boolean().optional(),
  remarks: z.string().trim().optional(),
});

export const StaffMasterSchema = StaffSchema.extend({
  qualifications: z.string().trim().optional(),
  specialisations: z.array(z.string()).default([]),
  canSupervise: z.boolean().default(true),
  isExternal: z.boolean().default(false),
  collegeName: z.string().trim().optional(),
  phone: z.string().trim().optional(),
  bankAccountNumber: z.string().trim().optional(),
  ifsc: IfscSchema.optional(),
  pan: PanSchema.optional(),
});

export const RoomMasterSchema = z.object({
  roomNumber: TextSchema,
  building: z.string().trim().optional(),
  floor: z.string().trim().optional(),
  benchCount: z.number().int().nonnegative().default(0),
  studentsPerBench: z.number().int().positive().default(2),
  capacity: z.number().int().nonnegative().default(0),
  cctv: z.boolean().default(false),
  divyangAccessible: z.boolean().default(false),
  status: z.enum(["ACTIVE", "INACTIVE"]).default("ACTIVE"),
  remarks: z.string().trim().optional(),
});

export const FacultySchema = z.object({
  code: TextSchema,
  name: TextSchema,
  shortName: z.string().trim().optional(),
  sortOrder: z.number().int().default(0),
  status: z.enum(["ACTIVE", "INACTIVE"]).default("ACTIVE"),
});

export const DepartmentMasterSchema = z.object({
  code: TextSchema,
  name: TextSchema,
  shortName: z.string().trim().optional(),
  facultyCode: z.string().trim().optional(),
  hodName: z.string().trim().optional(),
  phone: z.string().trim().optional(),
  email: z.string().trim().optional(),
  status: z.enum(["ACTIVE", "INACTIVE"]).default("ACTIVE"),
});

export const ProgrammeMasterSchema = ProgrammeSchema.extend({
  facultyCode: z.string().trim().optional(),
  departmentCode: z.string().trim().optional(),
});

export const PatternMasterSchema = PatternSchema.extend({
  kind: z.enum(["CBCS", "NEP", "OTHER"]).default("NEP"),
  creditStructure: z.array(z.object({ semester: z.number().int(), credits: z.number() })).default([]),
});

export const ClassDivisionSchema = z.object({
  code: TextSchema,
  name: TextSchema,
  programmeCode: z.string().trim().optional(),
  yearLevel: z.string().trim().optional(),
  semester: z.number().int().optional(),
  division: z.string().trim().optional(),
  departmentCode: z.string().trim().optional(),
  capacity: z.number().int().nonnegative().default(0),
  status: z.enum(["ACTIVE", "INACTIVE"]).default("ACTIVE"),
});

export const SubjectMasterSchema = SubjectSchema.extend({
  departmentCode: z.string().trim().optional(),
  patternCode: z.string().trim().default("NEP"),
  heads: z
    .array(
      z.object({
        component: z.enum(["INTERNAL_CE", "EXTERNAL_UE", "PRACTICAL", "ORAL", "PROJECT"]),
        maxMarks: z.number().nonnegative(),
        minPassing: z.number().nonnegative(),
        credits: z.number().nonnegative().optional(),
      })
    )
    .default([]),
  lectureHours: z.number().nonnegative().optional(),
});

export const HeadOfPassingMasterSchema = HeadOfPassingSchema;

export const ProgrammeSubjectSchema = z.object({
  programmeCode: TextSchema,
  subjectCode: TextSchema,
  patternCode: TextSchema,
  semester: z.number().int().min(0).max(12).default(0),
  isElective: z.boolean().default(false),
  status: z.enum(["ACTIVE", "INACTIVE"]).default("ACTIVE"),
});

export const LookupSchema = z.object({
  list: TextSchema,
  code: TextSchema,
  labelEn: TextSchema,
  labelMr: z.string().trim().default(""),
  sortOrder: z.number().int().default(0),
  active: z.boolean().default(true),
  meta: z.record(z.string(), z.unknown()).default({}),
});

export const RateCardSchema = z.object({
  dutyType: TextSchema,
  roleCode: z.string().trim().optional(),
  unit: z.enum(["PER_SESSION", "PER_DAY", "PER_CANDIDATE", "PER_PAPER", "PER_BATCH", "PER_KM"]),
  amount: z.number().nonnegative(),
  minCap: z.number().nonnegative().optional(),
  maxCap: z.number().nonnegative().optional(),
  ...dateRange,
  ...circularFields,
  status: z.enum(["ACTIVE", "INACTIVE"]).default("ACTIVE"),
});

export const StaffingRuleSchema = z.object({
  key: TextSchema,
  candidatesPerJuniorSupervisor: z.number().positive().default(30),
  peonsPerBlock: z.number().nonnegative().default(1),
  relieversPerBlock: z.number().nonnegative().default(1),
  seniorSupervisorPerBlocks: z.number().nonnegative().default(5),
  ...dateRange,
  ...circularFields,
});

export const RuleKindSchema = z.enum([
  "GRACE",
  "CONDONATION",
  "ATTENDANCE_ELIGIBILITY",
  "LATE_ENTRY",
  "DIVYANG_TIME",
  "QP_SPARE",
  "FEE_HEAD",
  "LATE_FEE",
  "PASSING",
  "SGPA_GRADE",
  "OTHER",
]);

export const RuleTableSchema = z.object({
  kind: RuleKindSchema,
  code: TextSchema,
  labelEn: TextSchema,
  labelMr: z.string().trim().default(""),
  value: z.number().optional(),
  payload: z.record(z.string(), z.unknown()).default({}),
  ...dateRange,
  ...circularFields,
  status: z.enum(["ACTIVE", "INACTIVE"]).default("ACTIVE"),
});

export const CalendarRuleSchema = z.object({
  kind: z.enum(["HOLIDAY", "DEADLINE_OFFSET"]),
  label: TextSchema,
  date: IsoDateSchema.optional(),
  stage: z.string().trim().optional(),
  offsetDays: z.number().int().optional(),
  academicYear: AcademicYearLabelSchema.optional(),
  ...circularFields,
});

export const TemplateSchema = z.object({
  kind: TextSchema,
  name: TextSchema,
  language: z.enum(["EN", "MR"]).default("EN"),
  body: z.string().default(""),
  header: z.string().default(""),
  footer: z.string().default(""),
  variables: z.array(z.string()).default([]),
  version: z.number().int().positive().default(1),
  effectiveFrom: IsoDateSchema.optional(),
  status: z.enum(["ACTIVE", "INACTIVE"]).default("ACTIVE"),
});

export const CustomFieldSchema = z
  .object({
    entity: TextSchema,
    key: z
      .string()
      .trim()
      .regex(/^[a-zA-Z][a-zA-Z0-9_]*$/, "key must be alphanumeric"),
    labelEn: TextSchema,
    labelMr: z.string().trim().default(""),
    type: z.enum(["text", "number", "date", "dropdown"]),
    options: z.array(z.string()).default([]),
    required: z.boolean().default(false),
    active: z.boolean().default(true),
    sortOrder: z.number().int().default(0),
  })
  .refine(
    (field) => !isForbiddenCustomFieldKey(field.key),
    "Aadhaar / UIDAI numbers must not be stored in this system"
  );

export const AppSettingSchema = z.object({
  key: TextSchema,
  value: z.unknown(),
});

/** Remembered Excel column mapping per import source (X1). */
export const ImportProfileSchema = z.object({
  source: TextSchema,
  headers: z.array(z.string()).default([]),
  /** normalised header -> registry field key */
  mapping: z.record(z.string(), z.string()).default({}),
  lastUsedAt: z.string().optional(),
});

export const MigrationLogSchema = z.object({
  source: TextSchema,
  target: TextSchema,
  status: z.enum(["OK", "FAILED", "SKIPPED"]),
  counts: z.record(z.string(), z.number()).default({}),
  checksums: z.record(z.string(), z.string()).default({}),
  durationMs: z.number().nonnegative().default(0),
  message: z.string().optional(),
  at: z.string(),
});

/** Versioned migrations table: one row per applied schema/data migration. */
export const SchemaMigrationSchema = z.object({
  version: z.number().int().positive(),
  appliedAt: z.string(),
  checksum: z.string(),
  description: z.string().default(""),
});

export const AuditLogSchema = z.looseObject({});

// ---------------------------------------------------------------------------
// Legacy collections (old database stores copied verbatim in D4)
// ---------------------------------------------------------------------------

export interface LegacyCollectionDef {
  oldStore: string;
  entity: string;
  labelEn: string;
  labelMr: string;
  indexes: string[];
  approxBytes: number;
}

export const LEGACY_COLLECTIONS: LegacyCollectionDef[] = [
  { oldStore: "students", entity: "legacyStudents", labelEn: "Candidate registrations (paper-wise)", labelMr: "विद्यार्थी नोंदणी (पेपरनिहाय)", indexes: ["seatNumber", "prnNumber", "subjectCode", "courseCode", "classCode"], approxBytes: 260 },
  { oldStore: "rooms", entity: "legacyRooms", labelEn: "Legacy rooms", labelMr: "जुनी खोली माहिती", indexes: ["roomNumber"], approxBytes: 120 },
  { oldStore: "courses", entity: "legacyCourses", labelEn: "Legacy courses", labelMr: "जुने अभ्यासक्रम", indexes: ["code", "stream"], approxBytes: 220 },
  { oldStore: "subjects", entity: "legacySubjects", labelEn: "Legacy subjects", labelMr: "जुने विषय", indexes: ["subjectCode", "courseCode", "componentType"], approxBytes: 380 },
  { oldStore: "departments", entity: "legacyDepartments", labelEn: "Legacy departments", labelMr: "जे विभाग", indexes: ["code"], approxBytes: 180 },
  { oldStore: "classes", entity: "legacyClasses", labelEn: "Legacy classes", labelMr: "जे वर्ग", indexes: ["courseCode", "departmentCode"], approxBytes: 200 },
  { oldStore: "staff", entity: "legacyStaff", labelEn: "Legacy staff", labelMr: "जे कर्मचारी", indexes: ["employeeCode", "designation", "isExternal"], approxBytes: 280 },
  { oldStore: "inventory", entity: "legacyInventory", labelEn: "Stationery inventory", labelMr: "स्टेशनरी साठा", indexes: ["itemType"], approxBytes: 180 },
  { oldStore: "practicalMarks", entity: "legacyPracticalMarks", labelEn: "Internal / practical marks", labelMr: "आंतरिक / प्रात्यक्षिक गुण", indexes: ["seatNo", "subjectCode", "prnNumber"], approxBytes: 180 },
  { oldStore: "remunerationRates", entity: "legacyRemunerationRates", labelEn: "Legacy remuneration rates", labelMr: "जे मानधन दर", indexes: ["roleCode"], approxBytes: 300 },
  { oldStore: "dutyAssignments", entity: "legacyDutyAssignments", labelEn: "Duty assignments", labelMr: "कर्तव्य नेमणुका", indexes: ["examDate", "role", "staffId", "assignedBlockNumber"], approxBytes: 320 },
  { oldStore: "examTimetable", entity: "legacyExamTimetable", labelEn: "Exam timetable", labelMr: "परीक्षा वेळापत्रक", indexes: ["examDate", "subjectCode", "slot"], approxBytes: 300 },
  { oldStore: "paperSummary", entity: "legacyPaperSummary", labelEn: "Paper summary", labelMr: "पेपर सारांश", indexes: ["subjectCode"], approxBytes: 250 },
  { oldStore: "examResults", entity: "legacyExamResults", labelEn: "Exam results inward", labelMr: "निकाल दाखल", indexes: ["seatNumber", "prnNumber"], approxBytes: 200 },
  { oldStore: "grievances", entity: "legacyGrievances", labelEn: "Grievances", labelMr: "तक्रारी", indexes: ["status", "prnNumber", "receivedDate"], approxBytes: 450 },
  { oldStore: "examOrders", entity: "legacyExamOrders", labelEn: "Exam orders", labelMr: "परीक्षा आदेश", indexes: ["orderNo", "cycleId", "status", "orderType"], approxBytes: 1500 },
  { oldStore: "examCycles", entity: "legacyExamCycles", labelEn: "Exam cycles", labelMr: "परीक्षा टप्पे", indexes: ["startDate", "endDate", "sessionName"], approxBytes: 250 },
  { oldStore: "stockReceipts", entity: "legacyStockReceipts", labelEn: "Stock receipts", labelMr: "साठा आवक", indexes: ["receiptDate", "itemType", "receiptNo"], approxBytes: 280 },
  { oldStore: "stockIssues", entity: "legacyStockIssues", labelEn: "Stock issues", labelMr: "साठा जावक", indexes: ["issueDate", "examDate", "itemType"], approxBytes: 300 },
  { oldStore: "revaluations", entity: "legacyRevaluations", labelEn: "Revaluations", labelMr: "पुनर्मूल्यांकन", indexes: ["status", "prnNumber", "subjectCode"], approxBytes: 280 },
  { oldStore: "unfairMeansCases", entity: "legacyUnfairMeansCases", labelEn: "Unfair means cases", labelMr: "अनुचित मार्ग प्रकरणे", indexes: ["status", "prnNumber", "examDate", "referenceNo"], approxBytes: 400 },
  { oldStore: "auditLogs", entity: "legacyAuditLogs", labelEn: "Legacy audit trail", labelMr: "जुना ऑडिट इतिहास", indexes: ["timestamp", "action", "entity", "user"], approxBytes: 600 },
];

// ---------------------------------------------------------------------------
// Registry
// ---------------------------------------------------------------------------

function entity(
  name: string,
  labelEn: string,
  labelMr: string,
  schema: z.ZodType,
  options: Partial<RegisteredEntity> & { indexes?: string[] } = {}
): RegisteredEntity {
  return {
    name,
    label: { en: labelEn, mr: labelMr },
    schema,
    indexes: options.indexes ?? [],
    uniqueKeys: [],
    fields: [],
    ...options,
  };
}

const statusField = F("status", "Status", "select", { options: ["ACTIVE", "INACTIVE"] });
const effectiveFields = [
  F("effectiveFrom", "Effective from", "date", { required: true, display: "date" }),
  F("effectiveTo", "Effective to", "date", { display: "date" }),
  F("circularNo", "Circular no."),
  F("circularDate", "Circular date", "date", { display: "date" }),
  F("sourceUrl", "Source URL"),
  F("notes", "Notes", "textarea"),
  F("verified", "Verified against circular", "boolean"),
  F("verifiedBy", "Verified by"),
  F("verifiedAt", "Verified at", "datetime"),
];

export const REGISTRY: Record<string, RegisteredEntity> = {};

const register = (e: RegisteredEntity): RegisteredEntity => {
  REGISTRY[e.name] = e;
  return e;
};

// --- Institution -----------------------------------------------------------

register(
  entity("institution", "Institution", "संस्था", InstitutionSchema, {
    group: "institution",
    labelField: "name",
    indexes: [],
    fields: [
      F("name", "College name", "text", { required: true }),
      F("shortName", "Short name"),
      F("collegeCode", "College code"),
      F("centreNo", "Centre number"),
      F("punCode", "PUN code"),
      F("university", "University"),
      F("trustName", "Trust / Sanstha"),
      F("address", "Address", "textarea"),
      F("city", "City"),
      F("district", "District"),
      F("state", "State"),
      F("pincode", "PIN code"),
      F("principalName", "Principal"),
      F("ceoName", "Chief Examination Officer (CEO)"),
      F("vicePrincipalName", "Vice-Principal"),
      F("helpline", "Helpline"),
      F("email", "Email", "email"),
      F("website", "Website"),
      F("signatories", "Signatories", "json"),
      F("bank", "Bank details", "json", { group: "Bank" }),
      F("letterhead", "Letterhead / logo", "json", { group: "Stationery" }),
      F("outwardSeries", "Outward number series", "json", { group: "Stationery" }),
    ],
  })
);

// --- Academic structure ----------------------------------------------------

register(
  entity("academicYear", "Academic Year", "शैक्षणिक वर्ष", AcademicYearSchema, {
    group: "academic",
    labelField: "label",
    indexes: ["label", "status"],
    uniqueKeys: [["label"]],
    fields: [
      F("label", "Label", "text", { required: true }),
      F("startDate", "Start date", "date", { required: true, display: "date" }),
      F("endDate", "End date", "date", { required: true, display: "date" }),
      statusField,
    ],
  })
);

register(
  entity("examSession", "Exam Session", "परीक्षा सत्र", ExamSessionSchema, {
    group: "academic",
    labelField: "label",
    indexes: ["academicYear", "term", "stage", "status"],
    uniqueKeys: [["academicYear", "term"]],
    sessionScoped: true,
    fields: [
      F("academicYear", "Academic year", "lookup", { required: true, lookup: { entity: "academicYear", valueField: "label", labelField: "label" } }),
      F("term", "Term", "select", { required: true, options: ["ODD", "EVEN"] }),
      F("label", "Label", "text", { required: true }),
      F("startDate", "Start date", "date", { required: true, display: "date" }),
      F("endDate", "End date", "date", { display: "date" }),
      F("stage", "Stage", "select", { options: ["PLANNING", "INTERNAL_EVALUATION", "EXAM_FORMS", "UNIVERSITY_MATERIAL", "PRACTICAL_ORAL", "QP_AND_THEORY_CONDUCT", "POST_EXAM_DISPATCH", "RESULTS", "POST_RESULT", "CLOSED"] }),
      F("closedAt", "Closed at", "date", { display: "date" }),
      statusField,
    ],
  })
);

register(
  entity("faculty", "Faculty", "विद्याशाखा", FacultySchema, {
    group: "academic",
    labelField: "name",
    indexes: ["code"],
    uniqueKeys: [["code"]],
    fields: [F("code", "Code", "text", { required: true }), F("name", "Name", "text", { required: true }), F("shortName", "Short name"), F("sortOrder", "Sort order", "number"), statusField],
  })
);

register(
  entity("department", "Department", "विभाग", DepartmentMasterSchema, {
    group: "academic",
    labelField: "name",
    indexes: ["code", "facultyCode"],
    uniqueKeys: [["code"]],
    relations: [{ field: "facultyCode", target: "faculty", references: "code", onDelete: "restrict" }],
    fields: [
      F("code", "Code", "text", { required: true }),
      F("name", "Name", "text", { required: true }),
      F("shortName", "Short name"),
      F("facultyCode", "Faculty", "lookup", { lookup: { entity: "faculty", valueField: "code", labelField: "name" } }),
      F("hodName", "Head of department"),
      F("phone", "Phone", "mobile"),
      F("email", "Email", "email"),
      statusField,
    ],
  })
);

register(
  entity("programme", "Programme", "अभ्यासक्रम", ProgrammeMasterSchema, {
    group: "academic",
    labelField: "name",
    indexes: ["code", "level", "departmentCode", "status"],
    uniqueKeys: [["code"]],
    relations: [
      { field: "departmentCode", target: "department", references: "code", onDelete: "restrict" },
      { field: "facultyCode", target: "faculty", references: "code", onDelete: "restrict" },
    ],
    fields: [
      F("code", "Code", "text", { required: true }),
      F("name", "Name", "text", { required: true }),
      F("level", "Level", "select", { required: true, options: ["UG", "PG", "CERTIFICATE"] }),
      F("degree", "Degree", "text", { required: true }),
      F("durationYears", "Duration (years)", "number", { required: true }),
      F("departmentCode", "Department", "lookup", { lookup: { entity: "department", valueField: "code", labelField: "name" } }),
      F("facultyCode", "Faculty", "lookup", { lookup: { entity: "faculty", valueField: "code", labelField: "name" } }),
      statusField,
    ],
  })
);

register(
  entity("pattern", "Pattern", "पॅटर्न", PatternMasterSchema, {
    group: "academic",
    labelField: "name",
    indexes: ["code", "effectiveFrom", "status"],
    uniqueKeys: [["code"]],
    fields: [
      F("code", "Code", "text", { required: true }),
      F("name", "Name", "text", { required: true }),
      F("kind", "Kind", "select", { options: ["CBCS", "NEP", "OTHER"] }),
      F("effectiveFrom", "Effective from", "date", { display: "date" }),
      F("creditStructure", "Credit structure", "json"),
      F("notes", "Notes", "textarea"),
      statusField,
    ],
  })
);

register(
  entity("classDivision", "Class / Division", "वर्ग / तुकडी", ClassDivisionSchema, {
    group: "academic",
    labelField: "name",
    indexes: ["code", "programmeCode", "departmentCode", "status"],
    uniqueKeys: [["code"]],
    relations: [
      { field: "programmeCode", target: "programme", references: "code", onDelete: "restrict" },
      { field: "departmentCode", target: "department", references: "code", onDelete: "restrict" },
    ],
    fields: [
      F("code", "Code", "text", { required: true }),
      F("name", "Name", "text", { required: true }),
      F("programmeCode", "Programme", "lookup", { lookup: { entity: "programme", valueField: "code", labelField: "name" } }),
      F("yearLevel", "Year level"),
      F("semester", "Semester", "number"),
      F("division", "Division"),
      F("departmentCode", "Department", "lookup", { lookup: { entity: "department", valueField: "code", labelField: "name" } }),
      F("capacity", "Capacity", "number"),
      statusField,
    ],
  })
);

register(
  entity("subject", "Subject", "विषय", SubjectMasterSchema, {
    group: "academic",
    labelField: "title",
    indexes: ["code", "programmeCodes", "semester", "patternCode", "status"],
    uniqueKeys: [["code", "patternCode"]],
    relations: [
      { field: "departmentCode", target: "department", references: "code", onDelete: "restrict" },
      { field: "programmeCodes", target: "programme", references: "code", many: true, onDelete: "restrict" },
    ],
    importAliases: {
      code: ["Subject Code", "Paper Code", "विषय संकेत"],
      title: ["Subject Name", "Paper Name", "विषय"],
      semester: ["Sem", "Semester"],
      credits: ["Credit", "Credits"],
    },
    printColumns: ["code", "title", "semester", "credits", "courseType"],
    fields: [
      F("code", "Paper code", "text", { required: true }),
      F("title", "Title", "text", { required: true }),
      F("programmeCodes", "Programmes", "multiselect", { required: true, lookup: { entity: "programme", valueField: "code", labelField: "name" } }),
      F("semester", "Semester", "number", { required: true }),
      F("credits", "Credits", "number"),
      F("courseType", "Course type", "select", { options: ["MAJOR", "MINOR", "OE", "VSC", "SEC", "AEC", "VEC", "IKS", "CC", "FP", "OJT", "CEP", "RP", "OTHER"] }),
      F("patternCode", "Pattern", "lookup", { lookup: { entity: "pattern", valueField: "code", labelField: "name" } }),
      F("departmentCode", "Department", "lookup", { lookup: { entity: "department", valueField: "code", labelField: "name" } }),
      F("heads", "Heads of passing", "json"),
      F("lectureHours", "Lecture hours", "number"),
      statusField,
    ],
  })
);

register(
  entity("headOfPassing", "Head of Passing", "उत्तीर्ण शीर्ष", HeadOfPassingMasterSchema, {
    group: "academic",
    labelField: "subjectCode",
    indexes: ["subjectCode", "component", "effectiveFrom"],
    fields: [
      F("subjectCode", "Subject code", "text", { required: true }),
      F("component", "Component", "select", { required: true, options: ["INTERNAL_CE", "EXTERNAL_UE", "PRACTICAL", "ORAL", "PROJECT"] }),
      F("maxMarks", "Maximum marks", "number", { required: true }),
      F("minPassing", "Minimum passing", "number", { required: true }),
      F("credits", "Credits", "number"),
      F("effectiveFrom", "Effective from", "date", { required: true, display: "date" }),
    ],
  })
);

register(
  entity("programmeSubject", "Programme-Subject Map", "अभ्यासक्रम-विषय जोडणी", ProgrammeSubjectSchema, {
    group: "academic",
    labelField: "subjectCode",
    indexes: ["programmeCode", "subjectCode", "patternCode", "semester"],
    uniqueKeys: [["programmeCode", "subjectCode", "patternCode", "semester"]],
    relations: [
      { field: "programmeCode", target: "programme", references: "code", onDelete: "restrict" },
      { field: "subjectCode", target: "subject", references: "code", onDelete: "restrict" },
      { field: "patternCode", target: "pattern", references: "code", onDelete: "restrict" },
    ],
    fields: [
      F("programmeCode", "Programme", "lookup", { required: true, lookup: { entity: "programme", valueField: "code", labelField: "name" } }),
      F("subjectCode", "Subject", "lookup", { required: true, lookup: { entity: "subject", valueField: "code", labelField: "title" } }),
      F("patternCode", "Pattern", "lookup", { required: true, lookup: { entity: "pattern", valueField: "code", labelField: "name" } }),
      F("semester", "Semester", "number"),
      F("isElective", "Elective", "boolean"),
      statusField,
    ],
  })
);

// --- People ----------------------------------------------------------------

register(
  entity("staff", "Staff", "कर्मचारी", StaffMasterSchema, {
    group: "people",
    labelField: "fullName",
    indexes: ["employeeCode", "departmentCode", "category", "status", "mobile"],
    uniqueKeys: [["employeeCode"], ["mobile"]],
    relations: [{ field: "departmentCode", target: "department", references: "code", onDelete: "restrict" }],
    importAliases: {
      employeeCode: ["Employee Code", "Emp Code", "कर्मचारी संकेत"],
      fullName: ["Name", "Staff Name", "कर्मचारी नाव"],
      mobile: ["Mobile", "Phone", "मोबाईल"],
    },
    printColumns: ["employeeCode", "fullName", "designation", "departmentCode", "category"],
    fields: [
      F("employeeCode", "Employee code", "text", { required: true }),
      F("fullName", "Full name", "text", { required: true }),
      F("designation", "Designation", "lookup", { required: true, lookup: { entity: "lookup", valueField: "code", labelField: "labelEn" } }),
      F("category", "Category", "select", { required: true, options: ["TEACHING", "NON_TEACHING", "CHB"] }),
      F("departmentCode", "Department", "lookup", { lookup: { entity: "department", valueField: "code", labelField: "name" } }),
      F("qualifications", "Qualifications"),
      F("specialisations", "Subject specialisations", "multiselect"),
      F("canSupervise", "Can supervise exam", "boolean"),
      F("isExternal", "External (other college)", "boolean"),
      F("collegeName", "College name"),
      F("mobile", "Mobile", "mobile"),
      F("email", "Email", "email"),
      F("bankAccountNumber", "Bank account no.", "text", { group: "Bank" }),
      F("ifsc", "IFSC", "ifsc", { group: "Bank" }),
      F("pan", "PAN", "pan", { group: "Bank" }),
      statusField,
    ],
  })
);

register(
  entity("student", "Student", "विद्यार्थी", StudentMasterSchema, {
    group: "people",
    labelField: "studentName",
    indexes: ["prnNumber", "studentName", "programmeCode", "classCode", "academicYear", "status"],
    uniqueKeys: [["prnNumber"]],
    relations: [
      { field: "programmeCode", target: "programme", references: "code", onDelete: "restrict" },
      { field: "classCode", target: "classDivision", references: "code", onDelete: "restrict" },
    ],
    importAliases: {
      prnNumber: ["PRN", "PRN No", "PRN Number", "कायमचा नोंदणी क्रमांक"],
      studentName: ["Name", "Student Name", "विद्यार्थी नाव"],
      seatNumber: ["Seat No", "Seat Number", "आसन क्रमांक"],
      programmeCode: ["Course", "Programme", "अभ्यासक्रम"],
      classCode: ["Class", "Div", "वर्ग"],
      category: ["Category", "प्रवर्ग"],
      mobile: ["Mobile", "मोबाईल"],
    },
    printColumns: ["prnNumber", "studentName", "programmeCode", "classCode", "seatNumber"],
    fields: [
      F("prnNumber", "PRN", "text", { required: true, display: "uppercase" }),
      F("studentName", "Name (university order)", "text", { required: true }),
      F("surname", "Surname"),
      F("firstName", "First name"),
      F("fatherName", "Father name"),
      F("motherName", "Mother name"),
      F("gender", "Gender", "select", { options: ["MALE", "FEMALE", "OTHER"] }),
      F("category", "Category", "select", { options: ["SC", "ST", "VJNT", "OBC", "SBC", "OPEN", "EWS", "OTHER"] }),
      F("dob", "Date of birth", "date", { display: "date" }),
      F("programmeCode", "Programme", "lookup", { lookup: { entity: "programme", valueField: "code", labelField: "name" } }),
      F("classCode", "Class", "lookup", { lookup: { entity: "classDivision", valueField: "code", labelField: "name" } }),
      F("academicYear", "Academic year", "lookup", { lookup: { entity: "academicYear", valueField: "label", labelField: "label" } }),
      F("seatNumber", "Seat number (per session)"),
      F("subjectCode", "Paper code"),
      F("medium", "Medium", "select", { options: ["ENGLISH", "MARATHI", "HINDI"] }),
      F("mobile", "Mobile", "mobile"),
      F("email", "Email", "email"),
      F("abcId", "ABC ID (optional)"),
      F("divyang", "Divyang", "boolean"),
      statusField,
    ],
  })
);

register(
  entity("room", "Room", "परीक्षा खोली", RoomMasterSchema, {
    group: "people",
    labelField: "roomNumber",
    indexes: ["roomNumber", "status"],
    uniqueKeys: [["roomNumber"]],
    fields: [
      F("roomNumber", "Room number", "text", { required: true }),
      F("building", "Building"),
      F("floor", "Floor"),
      F("benchCount", "Benches", "number"),
      F("studentsPerBench", "Students per bench", "number"),
      F("capacity", "Capacity", "number"),
      F("cctv", "CCTV", "boolean"),
      F("divyangAccessible", "Divyang accessible", "boolean"),
      statusField,
      F("remarks", "Remarks", "textarea"),
    ],
  })
);

// --- Rules & rates ---------------------------------------------------------

register(
  entity("rateCard", "Rate Card", "दर पत्रक", RateCardSchema, {
    group: "rules",
    labelField: "dutyType",
    indexes: ["dutyType", "roleCode", "unit", "effectiveFrom", "status"],
    fields: [
      F("dutyType", "Duty type", "lookup", { required: true, lookup: { entity: "lookup", valueField: "code", labelField: "labelEn" } }),
      F("roleCode", "Role code"),
      F("unit", "Unit", "select", { required: true, options: ["PER_SESSION", "PER_DAY", "PER_CANDIDATE", "PER_PAPER", "PER_BATCH", "PER_KM"] }),
      F("amount", "Amount", "money", { required: true, display: "money" }),
      F("minCap", "Minimum cap", "money", { display: "money" }),
      F("maxCap", "Maximum cap", "money", { display: "money" }),
      ...effectiveFields,
      statusField,
    ],
  })
);

register(
  entity("staffingRule", "Staffing Ratios", "कर्मचारी प्रमाण", StaffingRuleSchema, {
    group: "rules",
    labelField: "key",
    indexes: ["key", "effectiveFrom"],
    fields: [
      F("key", "Rule key", "text", { required: true }),
      F("candidatesPerJuniorSupervisor", "Candidates per junior supervisor", "number"),
      F("peonsPerBlock", "Peons per block", "number"),
      F("relieversPerBlock", "Relievers per block", "number"),
      F("seniorSupervisorPerBlocks", "Senior supervisor per blocks", "number"),
      ...effectiveFields,
    ],
  })
);

register(
  entity("ruleTable", "Rule Table", "नियम तक्ता", RuleTableSchema, {
    group: "rules",
    labelField: "labelEn",
    indexes: ["kind", "code", "effectiveFrom", "status"],
    fields: [
      F("kind", "Kind", "select", { required: true, options: ["GRACE", "CONDONATION", "ATTENDANCE_ELIGIBILITY", "LATE_ENTRY", "DIVYANG_TIME", "QP_SPARE", "FEE_HEAD", "LATE_FEE", "PASSING", "SGPA_GRADE", "OTHER"] }),
      F("code", "Code", "text", { required: true }),
      F("labelEn", "Label (English)", "text", { required: true }),
      F("labelMr", "Label (Marathi)"),
      F("value", "Value", "number"),
      F("payload", "Payload", "json"),
      ...effectiveFields,
      statusField,
    ],
  })
);

register(
  entity("calendarRule", "Calendar Rule", "दिनदर्शिका नियम", CalendarRuleSchema, {
    group: "rules",
    labelField: "label",
    indexes: ["kind", "date", "stage", "academicYear"],
    fields: [
      F("kind", "Kind", "select", { required: true, options: ["HOLIDAY", "DEADLINE_OFFSET"] }),
      F("label", "Label", "text", { required: true }),
      F("date", "Date", "date", { display: "date" }),
      F("stage", "Cycle stage"),
      F("offsetDays", "Offset (days)", "number"),
      F("academicYear", "Academic year"),
      ...effectiveFields,
    ],
  })
);

// --- Lookups / templates ---------------------------------------------------

register(
  entity("lookup", "Lookup", "निवड सूची", LookupSchema, {
    group: "lookups",
    labelField: "labelEn",
    indexes: ["list", "code", "active"],
    uniqueKeys: [["list", "code"]],
    fields: [
      F("list", "List", "text", { required: true }),
      F("code", "Code", "text", { required: true }),
      F("labelEn", "Label (English)", "text", { required: true }),
      F("labelMr", "Label (Marathi)"),
      F("sortOrder", "Sort order", "number"),
      F("active", "Active", "boolean"),
      F("meta", "Meta", "json"),
    ],
  })
);

register(
  entity("template", "Template", "नमुना", TemplateSchema, {
    group: "templates",
    labelField: "name",
    indexes: ["kind", "language", "status"],
    fields: [
      F("kind", "Kind", "text", { required: true }),
      F("name", "Name", "text", { required: true }),
      F("language", "Language", "select", { options: ["EN", "MR"] }),
      F("body", "Body", "textarea"),
      F("header", "Header", "textarea"),
      F("footer", "Footer", "textarea"),
      F("variables", "Variables", "json"),
      F("version", "Version", "number"),
      F("effectiveFrom", "Effective from", "date", { display: "date" }),
      statusField,
    ],
  })
);

register(
  entity("customField", "Custom Field", "सानुकूल फील्ड", CustomFieldSchema, {
    group: "system",
    labelField: "labelEn",
    indexes: ["entity", "key", "active"],
    uniqueKeys: [["entity", "key"]],
    fields: [
      F("entity", "Entity", "text", { required: true }),
      F("key", "Key", "text", { required: true }),
      F("labelEn", "Label (English)", "text", { required: true }),
      F("labelMr", "Label (Marathi)"),
      F("type", "Type", "select", { options: ["text", "number", "date", "dropdown"] }),
      F("options", "Dropdown options", "json"),
      F("required", "Required", "boolean"),
      F("active", "Active", "boolean"),
      F("sortOrder", "Sort order", "number"),
    ],
  })
);

register(
  entity("appSetting", "App Setting", "अ‍ॅप सेटिंग", AppSettingSchema, {
    group: "system",
    labelField: "key",
    indexes: ["key"],
    uniqueKeys: [["key"]],
    fields: [F("key", "Key", "text", { required: true }), F("value", "Value", "json")],
  })
);

register(
  entity("migrationLog", "Migration Log", "स्थलांतर नोंद", MigrationLogSchema, {
    group: "system",
    labelField: "source",
    indexes: ["source", "status", "at"],
    fields: [
      F("source", "Source", "text", { required: true }),
      F("target", "Target", "text", { required: true }),
      F("status", "Status", "select", { options: ["OK", "FAILED", "SKIPPED"] }),
      F("counts", "Counts", "json"),
      F("checksums", "Checksums", "json"),
      F("durationMs", "Duration (ms)", "number"),
      F("message", "Message", "textarea"),
      F("at", "At", "datetime"),
    ],
  })
);

register(
  entity("importProfile", "Import Profile", "आयात प्रोफाइल", ImportProfileSchema, {
    group: "system",
    labelField: "source",
    indexes: ["source"],
    uniqueKeys: [["source"]],
    fields: [
      F("source", "Source", "text", { required: true }),
      F("headers", "Headers", "json"),
      F("mapping", "Column mapping", "json"),
      F("lastUsedAt", "Last used at", "datetime"),
    ],
  })
);

register(
  entity("schemaMigration", "Schema Migration", "यंत्रणा स्थलांतर", SchemaMigrationSchema, {
    group: "system",
    labelField: "description",
    indexes: ["version", "appliedAt"],
    uniqueKeys: [["version"]],
    fields: [
      F("version", "Version", "number", { required: true }),
      F("appliedAt", "Applied at", "datetime"),
      F("checksum", "Checksum"),
      F("description", "Description"),
    ],
  })
);

register(
  entity("auditLog", "Audit Log", "ऑडिट इतिहास", AuditLogSchema, {
    group: "system",
    labelField: "summary",
    indexes: ["timestamp", "action", "entity", "entityId", "user"],
    fields: [
      F("timestamp", "Timestamp", "datetime"),
      F("user", "User"),
      F("action", "Action"),
      F("entity", "Entity"),
      F("entityId", "Entity id"),
      F("summary", "Summary", "textarea"),
    ],
  })
);

// --- Legacy collections ----------------------------------------------------

for (const legacy of LEGACY_COLLECTIONS) {
  register(
    entity(legacy.entity, legacy.labelEn, legacy.labelMr, legacySchema, {
      group: "legacy",
      legacy: true,
      indexes: legacy.indexes,
      description: `Old database store "${legacy.oldStore}" migrated verbatim (~${legacy.approxBytes} B/row).`,
    })
  );
}

// ---------------------------------------------------------------------------
// Derived helpers
// ---------------------------------------------------------------------------

export const ENTITY_NAMES = Object.keys(REGISTRY);

export const MASTER_ENTITIES = Object.values(REGISTRY).filter(
  (e) => !e.legacy && e.group !== "system"
);

/** Entities a generic CRUD master screen should offer, grouped for the hub. */
export const MASTER_GROUPS: Record<string, RegisteredEntity[]> = {
  institution: MASTER_ENTITIES.filter((e) => e.group === "institution"),
  academic: MASTER_ENTITIES.filter((e) => e.group === "academic"),
  people: MASTER_ENTITIES.filter((e) => e.group === "people"),
  rules: MASTER_ENTITIES.filter((e) => e.group === "rules"),
  lookups: MASTER_ENTITIES.filter((e) => e.group === "lookups"),
  templates: MASTER_ENTITIES.filter((e) => e.group === "templates"),
};

export function getEntity(name: string): RegisteredEntity | undefined {
  return REGISTRY[name];
}

export function registryCatalog(): Record<string, EntityMeta> {
  const catalog: Record<string, EntityMeta> = {};
  for (const [name, meta] of Object.entries(REGISTRY)) {
    catalog[name] = {
      name: meta.name,
      schema: meta.schema,
      indexes: meta.indexes,
      uniqueKeys: meta.uniqueKeys,
      sessionScoped: meta.sessionScoped,
    };
  }
  return catalog;
}

/** Field metadata for an entity, including active admin custom fields. */
export function fieldsFor(
  entity: string,
  customFields: Array<{ entity: string; key: string; labelEn: string; labelMr: string; type: string; options: string[]; required: boolean; active: boolean; sortOrder: number }> = []
): FieldMeta[] {
  const base = REGISTRY[entity]?.fields ?? [];
  const custom = customFields
    .filter((f) => f.entity === entity && f.active)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((f) =>
      F(f.key, f.labelEn, f.type === "dropdown" ? "select" : (f.type as FieldType), {
        label: { en: f.labelEn, mr: f.labelMr || f.labelEn },
        required: f.required,
        options: f.type === "dropdown" ? f.options : undefined,
        custom: true,
      })
    );
  return [...base, ...custom];
}

/** Resolves import column headers to registry field keys. */
export function importColumnMap(entity: string): Record<string, string> {
  const meta = REGISTRY[entity];
  const map: Record<string, string> = {};
  if (!meta) return map;
  for (const f of meta.fields) {
    map[normaliseHeader(f.label.en)] = f.key;
    map[normaliseHeader(f.key)] = f.key;
    for (const alias of f.aliases ?? []) map[normaliseHeader(alias)] = f.key;
  }
  for (const [fieldName, aliases] of Object.entries(meta.importAliases ?? {})) {
    map[normaliseHeader(fieldName)] = fieldName;
    for (const alias of aliases) map[normaliseHeader(alias)] = fieldName;
  }
  return map;
}

export function normaliseHeader(header: string): string {
  return header
    .toString()
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u0900-\u097F]+/g, "");
}

/** Unique-key fields declared by the registry (repository enforces them). */
export function uniqueKeyFields(entity: string): string[][] {
  return REGISTRY[entity]?.uniqueKeys ?? [];
}
