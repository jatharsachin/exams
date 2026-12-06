// src/domain/facilities.ts
/** Rooms, versioned rate masters and document metadata. */

import { z } from "zod";
import {
  AcademicYearLabelSchema,
  IdSchema,
  IsoDateSchema,
  IsoTimestampSchema,
  MoneySchema,
  RecordStatusSchema,
  TextSchema,
} from "./common";

// ---------------------------------------------------------------------------
// Room
// ---------------------------------------------------------------------------

export const RoomSchema = z.object({
  id: IdSchema,
  roomNumber: TextSchema,
  building: z.string().trim().optional(),
  floor: z.number().int().optional(),
  benchCount: z.number().int().nonnegative(),
  /** SPPU benches normally seat 2. */
  studentsPerBench: z.union([z.literal(1), z.literal(2)]).default(2),
  cctv: z.boolean().default(false),
  status: RecordStatusSchema.default("ACTIVE"),
});
export type Room = z.infer<typeof RoomSchema>;

/** Total seats = benches × students per bench. */
export function roomCapacity(room: Pick<Room, "benchCount" | "studentsPerBench">): number {
  return room.benchCount * room.studentsPerBench;
}

// ---------------------------------------------------------------------------
// Rate master (versioned, effective-dated)
// ---------------------------------------------------------------------------

export const RateUnitSchema = z.enum([
  "SESSION",
  "DAY",
  "CANDIDATE",
  "PAPER",
  "BATCH",
]);
export type RateUnit = z.infer<typeof RateUnitSchema>;

export const RateItemSchema = z
  .object({
    /** Duty type key, e.g. JUNIOR_SUPERVISOR, CEO, EXTERNAL_EXAMINER. */
    dutyType: TextSchema,
    unit: RateUnitSchema,
    amount: MoneySchema,
    minAmount: MoneySchema.optional(),
    maxAmount: MoneySchema.optional(),
  })
  .refine(
    (r) => r.minAmount === undefined || r.maxAmount === undefined || r.minAmount <= r.maxAmount,
    "minAmount cannot exceed maxAmount"
  );
export type RateItem = z.infer<typeof RateItemSchema>;

/**
 * A version of the remuneration/TA/DA rate master. Bills snapshot the rate
 * version they were computed with, so an old bill reprints identically even
 * after a new SPPU circular supersedes these rates.
 */
export const RateVersionSchema = z
  .object({
    id: IdSchema,
    versionLabel: TextSchema,
    effectiveFrom: IsoDateSchema,
    effectiveTo: IsoDateSchema.optional(),
    academicYear: AcademicYearLabelSchema.optional(),
    circularReference: z.string().trim().optional(),
    items: z.array(RateItemSchema).min(1),
    status: z.enum(["DRAFT", "ACTIVE", "SUPERSEDED"]).default("DRAFT"),
    notes: z.string().trim().optional(),
    createdAt: IsoTimestampSchema.optional(),
  })
  .refine(
    (v) => !v.effectiveTo || v.effectiveTo >= v.effectiveFrom,
    "effectiveTo must not be before effectiveFrom"
  );
export type RateVersion = z.infer<typeof RateVersionSchema>;

/** The rate version valid on a given ISO date (latest effectiveFrom wins). */
export function rateVersionEffectiveOn(
  versions: readonly RateVersion[],
  onDate: string
): RateVersion | undefined {
  return [...versions]
    .filter(
      (v) =>
        v.effectiveFrom <= onDate &&
        (!v.effectiveTo || v.effectiveTo >= onDate)
    )
    .sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom))[0];
}

// ---------------------------------------------------------------------------
// Document metadata
// ---------------------------------------------------------------------------

export const DocumentKindSchema = z.enum([
  "CIRCULAR",
  "ORDER",
  "NOTICE",
  "BACKUP",
  "MARKSHEET",
  "CERTIFICATE",
  "CORRESPONDENCE",
  "OTHER",
]);
export type DocumentKind = z.infer<typeof DocumentKindSchema>;

/**
 * Metadata for a locally stored document. The bytes stay in the browser /
 * backup file; this record only indexes them.
 */
export const DocumentSchema = z.object({
  id: IdSchema,
  kind: DocumentKindSchema.default("OTHER"),
  title: TextSchema,
  fileName: z.string().trim().optional(),
  mimeType: z.string().trim().optional(),
  sizeBytes: z.number().int().nonnegative().optional(),
  uploadedAt: IsoTimestampSchema,
  uploadedBy: z.string().trim().optional(),
  linkedEntity: z.string().trim().optional(),
  tags: z.array(z.string().trim()).default([]),
});
export type Document = z.infer<typeof DocumentSchema>;
