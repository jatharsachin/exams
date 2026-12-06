// src/domain/common.ts
/**
 * Shared domain primitives.
 *
 * Storage stays in machine formats (ISO YYYY-MM-DD, integer paise-free
 * numbers), and Indian display formats (DD/MM/YYYY, ₹ with Indian grouping)
 * are applied only at the UI/print boundary via formats.ts.
 */

import { z } from "zod";

/** Stable string id used across every master and register. */
export const IdSchema = z.string().trim().min(1, "id is required");

/** Calendar date in ISO storage form (YYYY-MM-DD), Asia/Kolkata meaning. */
export const IsoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "expected YYYY-MM-DD")
  .refine((value) => {
    const [y, m, d] = value.split("-").map(Number);
    const date = new Date(Date.UTC(y, m - 1, d));
    return (
      date.getUTCFullYear() === y &&
      date.getUTCMonth() === m - 1 &&
      date.getUTCDate() === d
    );
  }, "not a real calendar date");

/** Timestamp (instant) in ISO-8601 UTC form. */
export const IsoTimestampSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/, "expected ISO timestamp");

/**
 * SPPU PRN: the only student identifier. Students can carry long numeric
 * PRNs, so the schema accepts 6-20 digits instead of assuming exactly 10.
 */
export const PrnSchema = z
  .string()
  .trim()
  .regex(/^\d{6,20}$/, "PRN must be 6-20 digits");

/** Academic year label, e.g. 2026-2027 (start year - end year). */
export const AcademicYearLabelSchema = z
  .string()
  .regex(/^\d{4}-\d{4}$/, "expected YYYY-YYYY")
  .refine((v) => {
    const [start, end] = v.split("-").map(Number);
    return end === start + 1;
  }, "end year must be start year + 1");

/** Semester of the exam: odd (1,3,5,...) in Oct/Nov, even (2,4,6,...) in Mar/Apr. */
export const SemesterSchema = z.number().int().min(1).max(12);

export const TermSchema = z.enum(["ODD", "EVEN"]);
export type Term = z.infer<typeof TermSchema>;

/** Generic active/archived status used by masters. */
export const RecordStatusSchema = z.enum(["ACTIVE", "INACTIVE", "ARCHIVED"]);
export type RecordStatus = z.infer<typeof RecordStatusSchema>;

/** Indian mobile number (10 digits, starts 6-9) or empty. */
export const MobileSchema = z
  .string()
  .trim()
  .regex(/^[6-9]\d{9}$/, "expected a 10-digit Indian mobile number");

/** Indian PAN. */
export const PanSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{5}\d{4}[A-Z]$/, "invalid PAN");

/** Indian bank IFSC. */
export const IfscSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, "invalid IFSC");

/** Money in rupees (numbers may have paise; display uses Indian grouping). */
export const MoneySchema = z.number().finite().nonnegative();

/** Non-empty display text. */
export const TextSchema = z.string().trim().min(1);

/** Helper: a versioned master is valid from a date, optionally until another. */
export const EffectiveRangeSchema = z
  .object({
    effectiveFrom: IsoDateSchema,
    effectiveTo: IsoDateSchema.optional(),
  })
  .refine(
    (r) => !r.effectiveTo || r.effectiveTo >= r.effectiveFrom,
    "effectiveTo must not be before effectiveFrom"
  );
