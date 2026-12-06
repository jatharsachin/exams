// src/domain/people.ts
/**
 * People masters: Student (PRN is the only identity) and Staff.
 * Contact fields are optional and always placeholders in seeded data.
 */

import { z } from "zod";
import {
  AcademicYearLabelSchema,
  IdSchema,
  MobileSchema,
  PanSchema,
  IfscSchema,
  PrnSchema,
  RecordStatusSchema,
  TextSchema,
} from "./common";

export const GenderSchema = z.enum(["MALE", "FEMALE", "OTHER"]);
export const StudentStatusSchema = z.enum(["ACTIVE", "INACTIVE", "EX_STUDENT"]);

const EmailSchema = z
  .string()
  .trim()
  .regex(/^[^@\s]+@[^@\s]+\.[^@\s]+$/, "invalid email");

/**
 * Student master.
 *
 * `prnNumber` is the primary key. `seatNumber` is NOT an identity: it is the
 * per-exam-session attribute imported from the SPPU namelist and used only for
 * printing / matching.
 */
export const StudentSchema = z.object({
  prnNumber: PrnSchema,
  studentName: TextSchema,
  programmeCode: TextSchema.optional(),
  classCode: z.string().trim().optional(),
  academicYear: AcademicYearLabelSchema.optional(),
  /** Per-exam-session seat number from the SPPU namelist (print/match only). */
  seatNumber: z.string().trim().optional(),
  /** Paper registration (a student appears once per paper). */
  subjectCode: z.string().trim().optional(),
  subjectName: z.string().trim().optional(),
  /** Legacy paper-wise row id, kept for stored-record compatibility. */
  registrationId: z.string().trim().optional(),
  mobile: MobileSchema.optional(),
  email: EmailSchema.optional(),
  gender: GenderSchema.optional(),
  category: z
    .enum(["SC", "ST", "VJNT", "OBC", "SBC", "OPEN", "EWS", "OTHER"])
    .optional(),
  divyang: z.boolean().optional(),
  status: StudentStatusSchema.default("ACTIVE"),
});
export type Student = z.infer<typeof StudentSchema>;

// ---------------------------------------------------------------------------
// Staff
// ---------------------------------------------------------------------------

export const StaffCategorySchema = z.enum(["TEACHING", "NON_TEACHING", "CHB"]);
export type StaffCategory = z.infer<typeof StaffCategorySchema>;

export const STAFF_CATEGORY_LABELS: Record<StaffCategory, string> = {
  TEACHING: "Teaching",
  NON_TEACHING: "Non-Teaching",
  CHB: "Clock Hour Basis (CHB)",
};

export const StaffSchema = z.object({
  id: IdSchema,
  employeeCode: TextSchema,
  fullName: TextSchema,
  designation: TextSchema,
  category: StaffCategorySchema,
  departmentCode: z.string().trim().optional(),
  mobile: MobileSchema.optional(),
  email: EmailSchema.optional(),
  bankAccountNumber: z
    .string()
    .trim()
    .regex(/^\d{9,18}$/, "invalid bank account number")
    .optional(),
  ifsc: IfscSchema.optional(),
  pan: PanSchema.optional(),
  status: RecordStatusSchema.default("ACTIVE"),
});
export type Staff = z.infer<typeof StaffSchema>;
