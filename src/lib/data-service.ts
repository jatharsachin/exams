// src/lib/data-service.ts
/**
 * Single source of truth helpers.
 *
 * RULE OF THE SYSTEM: every master is entered ONCE (SPPU Data & Records /
 * Masters) and every other screen must READ from it — never re-type it.
 * These helpers are the one lookup path all sections share:
 *
 *   - student identity (name / PRN / seat / class)  -> `students` master
 *   - staff identity (name / code / designation)    -> `staff` master
 *   - papers of a course                            -> `subjects` master
 *   - rooms / blocks                                -> `rooms` master
 *
 * UI hooks: `<StudentField>` and `<StaffField>` wrap these lookups so a
 * single typed seat number or employee code fills the whole record.
 */

import type { StudentCandidate } from "./seating-engine";
import type { MasterStaff, MasterSubject } from "./sample-data";

/** Result of resolving a seat/PRN against the candidate master. */
export interface StudentIdentity {
  registrationId: string;
  seatNumber: string;
  prnNumber: string;
  studentName: string;
  courseCode: string;
  classCode?: string;
  subjectCode?: string;
  subjectName?: string;
}

const clean = (value: unknown): string =>
  value === undefined || value === null ? "" : String(value).trim();

/** Resolves a typed seat number OR PRN against the candidate master.
 * PRN is the primary identity in this college — a PRN match always wins
 * over a seat match, because seat numbers can repeat across papers while
 * the PRN is the one permanent number of the candidate. */
export function resolveStudent(
  students: readonly StudentCandidate[],
  query: string,
  exact = false
): StudentCandidate | null {
  const needle = clean(query).toUpperCase();
  if (!needle) return null;
  // 1) exact PRN first — PRN IS the seat number at this college
  const prnMatch = students.find(
    (s) => clean(s.prnNumber).toUpperCase() === needle
  );
  if (prnMatch) return prnMatch;
  // 2) exact seat number next
  const seatMatch = students.find(
    (s) => clean(s.seatNumber).toUpperCase() === needle
  );
  if (seatMatch) return seatMatch;
  if (exact) return null;
  // 3) partial typing (last digits) — PRN suffix first, then seat suffix
  const partialPrn = students.find((s) =>
    clean(s.prnNumber).toUpperCase().endsWith(needle)
  );
  if (partialPrn) return partialPrn;
  const partial = students.find((s) =>
    clean(s.seatNumber).toUpperCase().endsWith(needle)
  );
  return partial ?? null;
}

/** Exact PRN lookup. Returns the candidate or null. */
export function resolveStudentByPrn(
  students: readonly StudentCandidate[],
  prn: string
): StudentCandidate | null {
  const needle = clean(prn).toUpperCase();
  if (!needle) return null;
  return students.find((s) => clean(s.prnNumber).toUpperCase() === needle) ?? null;
}

/** Exact seat lookup. Returns the candidate or null. */
export function resolveStudentBySeat(
  students: readonly StudentCandidate[],
  seat: string
): StudentCandidate | null {
  const needle = clean(seat).toUpperCase();
  if (!needle) return null;
  return students.find((s) => clean(s.seatNumber).toUpperCase() === needle) ?? null;
}

/**
 * CORE RULE — at this college the PRN number IS the seat number.
 * Given a PRN, return the seat number the university has on record for that
 * candidate (so forms can auto-fill the seat field from just the PRN).
 */
export function prnToSeat(
  students: readonly StudentCandidate[],
  prn: string
): string | null {
  const match = resolveStudentByPrn(students, prn);
  return match ? match.seatNumber : null;
}

/** Reverse: given a seat number, return the candidate's PRN. */
export function seatToPrn(
  students: readonly StudentCandidate[],
  seat: string
): string | null {
  const match = resolveStudentBySeat(students, seat);
  return match ? match.prnNumber : null;
}

/** True when the typed seat belongs to the typed PRN in the master. */
export function isSeatForPrn(
  students: readonly StudentCandidate[],
  prn: string,
  seat: string
): boolean {
  const known = prnToSeat(students, prn);
  if (known === null) return true; // unknown PRN — nothing to contradict
  return clean(known).toUpperCase() === clean(seat).toUpperCase();
}

/**
 * Identity fields to auto-fill from the master when a seat/PRN is typed.
 * Returns null when the number is unknown (caller keeps whatever was typed).
 *
 * @param opts.exact  only accept an EXACT seat/PRN match — used by form
 *                    onChange handlers where partial typing must not
 *                    overwrite the sibling fields until the number is complete.
 */
export function identityFromMaster(
  students: readonly StudentCandidate[],
  query: string,
  opts?: { exact?: boolean }
): Partial<StudentIdentity> | null {
  const match = resolveStudent(students, query, opts?.exact);
  if (!match) return null;
  return {
    registrationId: match.registrationId,
    seatNumber: match.seatNumber,
    prnNumber: match.prnNumber,
    studentName: match.studentName,
    courseCode: match.courseCode,
    classCode: match.classCode,
    subjectCode: match.subjectCode,
    subjectName: match.subjectName,
  };
}

/** datalist values: one entry per seat and one per PRN, deduplicated. */
export function studentLookupOptions(
  students: readonly StudentCandidate[]
): string[] {
  const options = new Set<string>();
  for (const s of students) {
    if (s.seatNumber) options.add(s.seatNumber);
    if (s.prnNumber) options.add(s.prnNumber);
  }
  return Array.from(options).sort();
}

/** Resolves a typed employee code / name against the staff master. */
export function resolveStaff(
  staff: readonly MasterStaff[],
  query: string
): MasterStaff | null {
  const needle = clean(query).toUpperCase();
  if (!needle) return null;
  return (
    staff.find((s) => clean(s.employeeCode).toUpperCase() === needle) ??
    staff.find((s) => clean(s.fullName).toUpperCase() === needle) ??
    staff.find(
      (s) =>
        clean(s.employeeCode).toUpperCase().endsWith(needle) ||
        clean(s.fullName).toUpperCase().includes(needle)
    ) ??
    null
  );
}

/**
 * Fills a staff identity record from the master — name, code and designation
 * always travel together so no screen asks for them twice.
 */
export function staffIdentityFromMaster(
  staff: readonly MasterStaff[],
  query: string
): Partial<MasterStaff> | null {
  const match = resolveStaff(staff, query);
  if (!match) return null;
  return {
    id: match.id,
    employeeCode: match.employeeCode,
    fullName: match.fullName,
    designation: match.designation,
    department: match.department,
    isExternal: match.isExternal,
    collegeName: match.collegeName,
  };
}

/** "FAC-014 — Dr. B. K. Shinde (Associate Professor)" dropdown entries. */
export function staffOptions(staff: readonly MasterStaff[]): string[] {
  return staff
    .map((s) => `${s.employeeCode} — ${s.fullName} (${s.designation})`)
    .sort((a, b) => a.localeCompare(b));
}

/** Extracts the employee code from a `staffOptions` selection. */
export function employeeCodeOf(option: string): string {
  return option.split("—")[0].trim();
}

/** Papers registered for a course — the only place subject lists come from. */
export function subjectsForCourse(
  subjects: readonly MasterSubject[],
  courseCode: string
): MasterSubject[] {
  const needle = clean(courseCode).toUpperCase();
  if (!needle) return [];
  return subjects.filter(
    (s) =>
      clean(s.courseCode).toUpperCase() === needle ||
      clean(s.classCode ?? "").toUpperCase() === needle
  );
}

/**
 * Standard auto-fill handler for identity inputs: called onBlur, it resolves
 * whatever was typed against the master and hands the full record back so the
 * form can fill its remaining fields itself.
 */
export function autofillFromMaster<T>(
  students: readonly StudentCandidate[],
  value: string,
  apply: (identity: Partial<StudentIdentity>) => T | void
): boolean {
  const identity = identityFromMaster(students, value);
  if (!identity) return false;
  apply(identity);
  return true;
}
