// src/data/seed-masters.ts
/**
 * First-run master seeds (D5/D11).
 *
 * Every dropdown list and every rate the app used to hardcode is seeded here
 * ONCE, into the masters. Rates are deliberately marked UNVERIFIED: the CEO
 * must check them against the current SPPU circular before a bill can print.
 * Seeding is operator-initiated and never overwrites existing masters.
 */

import { SPPU_DEFAULT_REMUNERATION_RATES } from "@/lib/sample-data";
import type { Actor, Repository } from "./repository";

const titleCase = (value: string): string =>
  value
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());

/** Default lists for every dropdown the old build hardcoded. */
export const DEFAULT_LOOKUPS: Record<string, string[]> = {
  Category: ["OPEN", "OBC", "SC", "ST", "VJNT", "SBC", "EWS", "OTHER"],
  Gender: ["MALE", "FEMALE", "OTHER"],
  Medium: ["ENGLISH", "MARATHI", "HINDI"],
  Designation: [
    "Principal",
    "Vice Principal",
    "Associate Professor",
    "Assistant Professor",
    "CHB Lecturer",
    "Senior Clerk",
    "Junior Clerk",
    "Lab Assistant",
    "Peon",
  ],
  "Duty type": [
    "Center Incharge",
    "Chief Examination Officer",
    "Senior Supervisor (External)",
    "Senior Supervisor (Internal)",
    "Junior Supervisor",
    "Reliever",
    "Exam Clerk",
    "Waterman / Peon",
    "Sweeper",
  ],
  Bank: [
    "State Bank of India",
    "Bank of Maharashtra",
    "Pune District Central Cooperative Bank",
    "HDFC Bank",
    "ICICI Bank",
  ],
  "Incident type": ["COPYING", "SMUGGLING", "IMPERSONATION", "OTHER"],
  "Unfair means nature": ["COPYING", "SMUGGLING", "IMPERSONATION", "OTHER"],
  "Payment status": ["PENDING", "PAID", "PARTIAL", "REJECTED"],
  "Document type": [
    "HALL_TICKET",
    "MARKSHEET",
    "CERTIFICATE",
    "CIRCULAR",
    "ORDER",
    "OTHER",
  ],
  Department: ["Arts", "Commerce", "Science", "Computer Science"],
  "Exam session": ["WINTER_OCT_NOV", "SUMMER_MAR_APR"],
};

export interface SeedResult {
  lookups: number;
  rates: number;
  skipped: boolean;
}

/** Seeds lookups and rate cards only when the respective master is empty. */
export async function seedDefaultMasters(
  repo: Repository,
  actor?: Actor
): Promise<SeedResult> {
  const result: SeedResult = { lookups: 0, rates: 0, skipped: false };

  if ((await repo.count("lookup")) === 0) {
    const rows = Object.entries(DEFAULT_LOOKUPS).flatMap(([list, values]) =>
      values.map((value, index) => ({
        list,
        code: value,
        labelEn: titleCase(value),
        labelMr: "",
        sortOrder: index,
        active: true,
        meta: { seed: true, verified: false },
      }))
    );
    await repo.bulkPut("lookup", rows, {
      actor,
      audit: { summary: `Seeded ${rows.length} default lookup values` },
    });
    result.lookups = rows.length;
  }

  if ((await repo.count("rateCard")) === 0) {
    const rows = SPPU_DEFAULT_REMUNERATION_RATES.map((rate) => ({
      dutyType: rate.roleTitle,
      roleCode: rate.roleCode,
      unit: rate.dutyBasis === "PER_DAY" ? "PER_DAY" : "PER_SESSION",
      amount: rate.sessionRate,
      effectiveFrom: "2026-06-01",
      circularNo: "UNVERIFIED SEED",
      notes: rate.circularReference,
      verified: false,
      status: "ACTIVE",
    }));
    await repo.bulkPut("rateCard", rows, {
      actor,
      audit: { summary: `Seeded ${rows.length} UNVERIFIED remuneration rates` },
    });
    result.rates = rows.length;
  }

  result.skipped = result.lookups === 0 && result.rates === 0;
  return result;
}
