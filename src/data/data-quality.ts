// src/data/data-quality.ts
/**
 * Data quality dashboard (X3).
 *
 * Read-only checks over the live masters: missing mobile, duplicate names,
 * invalid PRN format, students without subject mapping and staff without bank
 * details. It never fixes data automatically.
 */

import type { EntityRow, QueryPage, Repository } from "./repository";

export type QualitySeverity = "error" | "warning" | "info";

export interface DataQualityCheck {
  key: string;
  labelEn: string;
  labelMr: string;
  severity: QualitySeverity;
  count: number;
  total: number;
  examples: string[];
}

export interface DataQualityReport {
  generatedAt: string;
  checks: DataQualityCheck[];
  totalIssues: number;
  ok: boolean;
}

const PRN_FORMAT = /^\d{6,20}$/;
const MAX_EXAMPLES = 5;

const check = (
  key: string,
  labelEn: string,
  labelMr: string,
  severity: QualitySeverity,
  count: number,
  total: number,
  examples: string[]
): DataQualityCheck => ({
  key,
  labelEn,
  labelMr,
  severity,
  count,
  total,
  examples: examples.slice(0, MAX_EXAMPLES),
});

export async function runDataQuality(
  repo: Repository,
  options: { maxRows?: number } = {}
): Promise<DataQualityReport> {
  const maxRows = options.maxRows ?? Number.POSITIVE_INFINITY;
  let studentTotal = 0;
  let missingMobile = 0;
  let invalidPrn = 0;
  let missingSubject = 0;
  const missingMobileExamples: string[] = [];
  const invalidPrnExamples: string[] = [];
  const missingSubjectExamples: string[] = [];
  const nameCounts = new Map<string, { name: string; count: number }>();

  let cursor: string | null = null;
  do {
    const page: QueryPage<EntityRow> = await repo.query("student", {
      limit: 5000,
      cursor,
    });
    for (const row of page.rows) {
      studentTotal++;
      const name = String(row.studentName ?? "").trim();
      const prn = String(row.prnNumber ?? "").trim();
      if (!String(row.mobile ?? "").trim()) {
        missingMobile++;
        if (missingMobileExamples.length < MAX_EXAMPLES) {
          missingMobileExamples.push(`${name || "(no name)"} · ${prn}`);
        }
      }
      if (!PRN_FORMAT.test(prn)) {
        invalidPrn++;
        if (invalidPrnExamples.length < MAX_EXAMPLES) {
          invalidPrnExamples.push(`${prn || "(empty)"} · ${name}`);
        }
      }
      if (!String(row.subjectCode ?? "").trim()) {
        missingSubject++;
        if (missingSubjectExamples.length < MAX_EXAMPLES) {
          missingSubjectExamples.push(`${name || "(no name)"} · ${prn}`);
        }
      }
      const key = name.toLowerCase().replace(/\s+/g, " ");
      if (key) {
        const entry = nameCounts.get(key) ?? { name, count: 0 };
        entry.count++;
        nameCounts.set(key, entry);
      }
    }
    cursor = page.nextCursor;
  } while (cursor && studentTotal < maxRows);

  const duplicates = [...nameCounts.values()].filter((entry) => entry.count > 1);
  const duplicateCount = duplicates.reduce((sum, d) => sum + d.count - 1, 0);

  let staffTotal = 0;
  let staffMissingBank = 0;
  const staffMissingBankExamples: string[] = [];
  let staffCursor: string | null = null;
  do {
    const page: QueryPage<EntityRow> = await repo.query("staff", {
      limit: 5000,
      cursor: staffCursor,
    });
    for (const row of page.rows) {
      staffTotal++;
      if (
        !String(row.bankAccountNumber ?? "").trim() ||
        !String(row.ifsc ?? "").trim()
      ) {
        staffMissingBank++;
        if (staffMissingBankExamples.length < MAX_EXAMPLES) {
          staffMissingBankExamples.push(
            `${String(row.fullName ?? row.employeeCode ?? row.id)}`
          );
        }
      }
    }
    staffCursor = page.nextCursor;
  } while (staffCursor);

  const checks: DataQualityCheck[] = [
    check(
      "student.mobile",
      "Students missing mobile",
      "मोबाईल नसलेले विद्यार्थी",
      "warning",
      missingMobile,
      studentTotal,
      missingMobileExamples
    ),
    check(
      "student.duplicateName",
      "Duplicate student names",
      "एकाच नावाचे विद्यार्थी",
      "info",
      duplicateCount,
      studentTotal,
      duplicates.map((d) => `${d.name} ×${d.count}`)
    ),
    check(
      "student.prnFormat",
      "Invalid PRN format",
      "चुकीच्या स्वरूपाचा PRN",
      "error",
      invalidPrn,
      studentTotal,
      invalidPrnExamples
    ),
    check(
      "student.subjectMapping",
      "Students without subject mapping",
      "विषय जोडणी नसलेले विद्यार्थी",
      "warning",
      missingSubject,
      studentTotal,
      missingSubjectExamples
    ),
    check(
      "staff.bank",
      "Staff without bank details",
      "बँक माहिती नसलेले कर्मचारी",
      "warning",
      staffMissingBank,
      staffTotal,
      staffMissingBankExamples
    ),
  ];

  const totalIssues = checks.reduce((sum, c) => sum + c.count, 0);
  return {
    generatedAt: new Date().toISOString(),
    checks,
    totalIssues,
    ok: checks.every((c) => c.severity !== "error" || c.count === 0),
  };
}

/** Copyable plain-text version for support. */
export function dataQualityText(report: DataQualityReport): string {
  const lines = [`SPPU EMS data quality report — ${report.generatedAt}`];
  for (const check of report.checks) {
    lines.push(
      `[${check.severity.toUpperCase()}] ${check.labelEn}: ${check.count} / ${check.total}`
    );
    if (check.examples.length) lines.push(`    e.g. ${check.examples.join(", ")}`);
  }
  lines.push("Read-only report. No data was changed.");
  return lines.join("\n");
}
