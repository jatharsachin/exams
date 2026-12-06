// src/lib/sgpa.ts
/**
 * SGPA / grade-point calculation from the SGPA_GRADE master table.
 *
 * Nothing statutory is hardcoded: the grade bands (grade, minimum percentage,
 * grade point) come from `ruleTable` rows of kind SGPA_GRADE, which are
 * effective-dated and editable by the Admin. The formula is the standard
 * credit-weighted average:
 *
 *   SGPA = Σ(credits × grade point) / Σ(credits)
 */

export interface GradeBand {
  grade: string;
  /** Minimum percentage for this band (inclusive). */
  minPercent: number;
  gradePoint: number;
}

export interface CourseResult {
  /** Course credits from the pattern's credit structure. */
  credits: number;
  /** Percentage obtained, used to look up the grade point. */
  percent?: number;
  /** Explicit grade point (wins over `percent`). */
  gradePoint?: number;
}

/** Row shape of the repository's ruleTable records (only what is needed). */
export interface GradeRuleRow {
  code: string;
  value?: number | null;
  payload?: Record<string, unknown> | null;
  effectiveFrom?: string;
  effectiveTo?: string;
  status?: string;
}

/**
 * Builds grade bands from SGPA_GRADE rule rows (highest minimum first).
 * `code` is the grade label, `value` the grade point and
 * `payload.minPercent` the minimum percentage.
 */
export function gradeBandsFromRules(rows: readonly GradeRuleRow[]): GradeBand[] {
  return rows
    .filter((row) => row.status !== "INACTIVE")
    .map((row) => ({
      grade: row.code,
      minPercent: Number(row.payload?.minPercent ?? row.payload?.min ?? 0),
      gradePoint: Number(row.value ?? row.payload?.gradePoint ?? 0),
    }))
    .filter((band) => band.grade && Number.isFinite(band.gradePoint))
    .sort((a, b) => b.minPercent - a.minPercent);
}

/** Grade point for a percentage, or undefined when no band matches. */
export function gradePointFor(
  bands: readonly GradeBand[],
  percent: number
): number | undefined {
  if (!Number.isFinite(percent)) return undefined;
  return bands.find((band) => percent >= band.minPercent)?.gradePoint;
}

export interface SgpaResult {
  sgpa: number;
  credits: number;
  gradePoints: number;
}

/**
 * Credit-weighted SGPA. Zero-credit courses are ignored; returns undefined
 * when there is nothing to average or a course has no resolvable grade point.
 */
export function computeSgpa(
  courses: readonly CourseResult[],
  bands: readonly GradeBand[] = []
): SgpaResult | undefined {
  let credits = 0;
  let weighted = 0;
  for (const course of courses) {
    if (!(course.credits > 0)) continue;
    const point =
      course.gradePoint ??
      (course.percent !== undefined ? gradePointFor(bands, course.percent) : undefined);
    if (point === undefined || !Number.isFinite(point)) return undefined;
    credits += course.credits;
    weighted += course.credits * point;
  }
  if (credits === 0) return undefined;
  return {
    sgpa: Math.round((weighted / credits) * 100) / 100,
    credits,
    gradePoints: weighted,
  };
}
