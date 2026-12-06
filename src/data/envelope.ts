// src/data/envelope.ts
/**
 * Standard record envelope helpers (D3).
 *
 * Every repository row carries id / createdAt / createdBy / updatedAt /
 * updatedBy / rev / deletedAt / sessionId / extra. These helpers let UI and
 * migration code split the envelope from the domain payload without
 * re-implementing the field list.
 */

import { ulid } from "ulid";
import { ENVELOPE_KEYS, type EntityRow, type RecordEnvelope } from "./repository";

export type Envelope = RecordEnvelope;

export function isEnvelopeKey(key: string): boolean {
  return (ENVELOPE_KEYS as readonly string[]).includes(key);
}

export function envelopeOf(row: Record<string, unknown>): Envelope {
  return {
    id: String(row.id ?? ""),
    createdAt: String(row.createdAt ?? ""),
    createdBy: String(row.createdBy ?? ""),
    updatedAt: String(row.updatedAt ?? ""),
    updatedBy: String(row.updatedBy ?? ""),
    rev: Number(row.rev ?? 0),
    deletedAt: (row.deletedAt as string | null | undefined) ?? null,
    sessionId: (row.sessionId as string | null | undefined) ?? null,
    extra: (row.extra as Record<string, unknown> | undefined) ?? {},
  };
}

export function unwrapEnvelope<T extends Record<string, unknown>>(row: T): {
  envelope: Envelope;
  data: Record<string, unknown>;
} {
  const data: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) {
    if (!isEnvelopeKey(key)) data[key] = value;
  }
  return { envelope: envelopeOf(row), data };
}

export function isDeleted(row: { deletedAt?: string | null }): boolean {
  return !!row.deletedAt;
}

export interface NewEnvelopeInput {
  actor?: string;
  sessionId?: string | null;
  extra?: Record<string, unknown>;
  now?: string;
}

export function newEnvelope(input: NewEnvelopeInput = {}): Envelope {
  const now = input.now ?? new Date().toISOString();
  return {
    id: ulid(),
    createdAt: now,
    createdBy: input.actor ?? "system",
    updatedAt: now,
    updatedBy: input.actor ?? "system",
    rev: 1,
    deletedAt: null,
    sessionId: input.sessionId ?? null,
    extra: input.extra ?? {},
  };
}

export function bumpEnvelope(
  envelope: Envelope,
  actor: string,
  now = new Date().toISOString()
): Envelope {
  return { ...envelope, updatedAt: now, updatedBy: actor, rev: envelope.rev + 1 };
}

export function softDeleteEnvelope(
  envelope: Envelope,
  actor: string,
  now = new Date().toISOString()
): Envelope {
  return { ...bumpEnvelope(envelope, actor, now), deletedAt: now };
}

export function restoreEnvelope(
  envelope: Envelope,
  actor: string,
  now = new Date().toISOString()
): Envelope {
  return { ...bumpEnvelope(envelope, actor, now), deletedAt: null };
}

/** Merges admin-defined custom field values into the envelope's `extra`. */
export function withExtra<T extends object>(
  row: T,
  values: Record<string, unknown>
): T & { extra: Record<string, unknown> } {
  const extra =
    "extra" in row && row.extra && typeof row.extra === "object"
      ? (row.extra as Record<string, unknown>)
      : {};
  return { ...row, extra: { ...extra, ...values } };
}

/** Reads one custom field value (falls back to a top-level property). */
export function extraValue(row: Record<string, unknown>, key: string): unknown {
  const extra = row.extra as Record<string, unknown> | undefined;
  return extra && key in extra ? extra[key] : row[key];
}
