// src/domain/academic.ts
/**
 * Academic masters: year, exam session, programme, pattern, subject and the
 * heads of passing that define how a paper is evaluated.
 */

import { z } from "zod";
import {
  AcademicYearLabelSchema,
  IdSchema,
  IsoDateSchema,
  RecordStatusSchema,
  SemesterSchema,
  TermSchema,
  TextSchema,
} from "./common";

// ---------------------------------------------------------------------------
// Academic year
// ---------------------------------------------------------------------------

export const AcademicYearSchema = z.object({
  id: IdSchema,
  /** e.g. "2026-2027" */
  label: AcademicYearLabelSchema,
  startDate: IsoDateSchema,
  endDate: IsoDateSchema,
  status: z.enum(["ACTIVE", "CLOSED"]).default("ACTIVE"),
});
export type AcademicYear = z.infer<typeof AcademicYearSchema>;

// ---------------------------------------------------------------------------
// Exam session
// ---------------------------------------------------------------------------

/** Lifecycle of one exam session (A4 state machine). */
export const ExamStageSchema = z.enum([
  "PLANNING",
  "INTERNAL_EVALUATION",
  "EXAM_FORMS",
  "UNIVERSITY_MATERIAL",
  "PRACTICAL_ORAL",
  "QP_AND_THEORY_CONDUCT",
  "POST_EXAM_DISPATCH",
  "RESULTS",
  "POST_RESULT",
  "CLOSED",
]);
export type ExamStage = z.infer<typeof ExamStageSchema>;

export const EXAM_STAGE_LABELS: Record<ExamStage, string> = {
  PLANNING: "Planning",
  INTERNAL_EVALUATION: "Internal Evaluation",
  EXAM_FORMS: "Exam Forms",
  UNIVERSITY_MATERIAL: "University Material",
  PRACTICAL_ORAL: "Practical / Oral",
  QP_AND_THEORY_CONDUCT: "QP & Theory Conduct",
  POST_EXAM_DISPATCH: "Post-Exam Dispatch",
  RESULTS: "Results",
  POST_RESULT: "Post-Result",
  CLOSED: "Closed",
};

export const ExamSessionSchema = z
  .object({
    id: IdSchema,
    academicYear: AcademicYearLabelSchema,
    term: TermSchema,
    /** e.g. "Oct/Nov 2026" (odd semester) or "Mar/Apr 2027" (even). */
    label: TextSchema,
    startDate: IsoDateSchema,
    endDate: IsoDateSchema.optional(),
    stage: ExamStageSchema.default("PLANNING"),
    /** Closed sessions are read-only archives. */
    closedAt: IsoDateSchema.optional(),
    status: RecordStatusSchema.default("ACTIVE"),
  })
  .refine(
    (s) => !s.endDate || s.endDate >= s.startDate,
    "endDate must not be before startDate"
  );
export type ExamSession = z.infer<typeof ExamSessionSchema>;

// ---------------------------------------------------------------------------
// Programme
// ---------------------------------------------------------------------------

export const ProgrammeLevelSchema = z.enum(["UG", "PG", "CERTIFICATE"]);
export type ProgrammeLevel = z.infer<typeof ProgrammeLevelSchema>;

export const ProgrammeSchema = z.object({
  id: IdSchema,
  /** e.g. "BSC", "BCOM", "MCA" */
  code: TextSchema,
  name: TextSchema,
  level: ProgrammeLevelSchema,
  degree: TextSchema,
  durationYears: z.number().int().min(0).max(6),
  departmentCode: z.string().trim().optional(),
  status: RecordStatusSchema.default("ACTIVE"),
});
export type Programme = z.infer<typeof ProgrammeSchema>;

// ---------------------------------------------------------------------------
// Pattern (syllabus / credit structure)
// ---------------------------------------------------------------------------

export const PatternSchema = z.object({
  id: IdSchema,
  /** e.g. "2019_CBCS", "NEP_2024" */
  code: TextSchema,
  name: TextSchema,
  effectiveFrom: IsoDateSchema,
  status: RecordStatusSchema.default("ACTIVE"),
  notes: z.string().trim().optional(),
});
export type Pattern = z.infer<typeof PatternSchema>;

// ---------------------------------------------------------------------------
// Subject / course
// ---------------------------------------------------------------------------

/** NEP course categories, as printed by SPPU. */
export const CourseTypeSchema = z.enum([
  "MAJOR",
  "MINOR",
  "OE",
  "VSC",
  "SEC",
  "AEC",
  "VEC",
  "IKS",
  "CC",
  "FP",
  "OJT",
  "CEP",
  "RP",
  "OTHER",
]);
export type CourseType = z.infer<typeof CourseTypeSchema>;

export const COURSE_TYPE_LABELS: Record<CourseType, string> = {
  MAJOR: "Major",
  MINOR: "Minor",
  OE: "Open Elective",
  VSC: "Vocational Skill Course",
  SEC: "Skill Enhancement Course",
  AEC: "Ability Enhancement Course",
  VEC: "Value Education Course",
  IKS: "Indian Knowledge System",
  CC: "Co-Curricular",
  FP: "Field Project",
  OJT: "On-Job Training",
  CEP: "Community Engagement Project",
  RP: "Research Project",
  OTHER: "Other",
};

export const SubjectSchema = z.object({
  id: IdSchema,
  /** SPPU paper code, e.g. "CS-351" */
  code: TextSchema,
  title: TextSchema,
  programmeCodes: z.array(TextSchema).min(1),
  semester: SemesterSchema,
  credits: z.number().min(0).max(40).default(0),
  courseType: CourseTypeSchema.default("MAJOR"),
  patternCode: TextSchema,
  status: RecordStatusSchema.default("ACTIVE"),
});
export type Subject = z.infer<typeof SubjectSchema>;

// ---------------------------------------------------------------------------
// Heads of passing
// ---------------------------------------------------------------------------

export const HeadComponentSchema = z.enum([
  "INTERNAL_CE",
  "EXTERNAL_UE",
  "PRACTICAL",
  "ORAL",
  "PROJECT",
]);
export type HeadComponent = z.infer<typeof HeadComponentSchema>;

export const HEAD_COMPONENT_LABELS: Record<HeadComponent, string> = {
  INTERNAL_CE: "Internal / Continuous Evaluation",
  EXTERNAL_UE: "External / University Exam (Theory)",
  PRACTICAL: "Practical",
  ORAL: "Oral",
  PROJECT: "Project",
};

/**
 * One evaluation head of a subject. `maxMarks` and `minPassing` come from the
 * pattern master; older sessions keep the version they were computed with.
 */
export const HeadOfPassingSchema = z
  .object({
    id: IdSchema,
    subjectCode: TextSchema,
    component: HeadComponentSchema,
    maxMarks: z.number().positive(),
    minPassing: z.number().nonnegative(),
    credits: z.number().min(0).max(40).optional(),
    effectiveFrom: IsoDateSchema,
  })
  .refine((h) => h.minPassing <= h.maxMarks, "minPassing cannot exceed maxMarks");
export type HeadOfPassing = z.infer<typeof HeadOfPassingSchema>;

/** Effective-dated helper: the head valid on a given date. */
export function headEffectiveOn<T extends { effectiveFrom: string }>(
  heads: readonly T[],
  onDate: string
): T | undefined {
  return [...heads]
    .filter((h) => h.effectiveFrom <= onDate)
    .sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom))[0];
}
