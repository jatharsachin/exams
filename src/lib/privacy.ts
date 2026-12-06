// src/lib/privacy.ts
/**
 * Privacy rules (X4).
 *
 *  - Aadhaar numbers are never stored: forbidden custom-field keys and a
 *    validation error at the boundary.
 *  - Mobile / email are masked for roles that do not need them.
 *  - Exports are role-gated and every export / print is audited.
 *
 * These are local deterrents, not a server security boundary.
 */

import type { Actor, AuditAction, Repository } from "@/data/repository";
import { ROLE_LABELS, type UserRole } from "./auth";
import {
  FORBIDDEN_CUSTOM_FIELD_KEYS,
  isForbiddenCustomFieldKey,
} from "@/domain/sensitive";

export { FORBIDDEN_CUSTOM_FIELD_KEYS, isForbiddenCustomFieldKey };

/** Accepts either a raw role key or its display label. */
export function normaliseRole(role?: string): UserRole | undefined {
  if (!role) return undefined;
  if (role in ROLE_LABELS) return role as UserRole;
  const found = Object.entries(ROLE_LABELS).find(([, label]) => label === role);
  return found?.[0] as UserRole | undefined;
}

const FULL_CONTACT_ROLES: UserRole[] = ["PRINCIPAL", "CEO", "ADMIN"];

/** True when the role may see unmasked mobile / email. */
export function canViewFullContact(role?: string): boolean {
  const key = normaliseRole(role);
  return key ? FULL_CONTACT_ROLES.includes(key) : false;
}

/** 10-digit mobile: keep first 2 and last 2 digits. */
export function maskMobile(value: unknown): string {
  const text = String(value ?? "").trim();
  if (!text) return "";
  const digits = text.replace(/\D/g, "");
  if (digits.length < 6) return "•".repeat(text.length);
  return `${digits.slice(0, 2)}${"•".repeat(Math.max(3, digits.length - 4))}${digits.slice(-2)}`;
}

export function maskEmail(value: unknown): string {
  const text = String(value ?? "").trim();
  const at = text.indexOf("@");
  if (at <= 0) return text ? "•••" : "";
  const name = text.slice(0, at);
  const domain = text.slice(at + 1);
  return `${name.slice(0, 2)}${"•".repeat(Math.max(2, name.length - 2))}@${domain}`;
}

// ---------------------------------------------------------------------------
// Export permissions
// ---------------------------------------------------------------------------

export type ExportKind =
  | "backup"
  | "masterPack"
  | "marks"
  | "remuneration"
  | "attendance"
  | "reports";

const EXPORT_PERMISSIONS: Record<ExportKind, UserRole[]> = {
  backup: ["PRINCIPAL", "CEO", "ADMIN"],
  masterPack: ["PRINCIPAL", "CEO", "EXAM_CLERK", "ADMIN", "CLERK"],
  marks: ["PRINCIPAL", "CEO", "EXAM_CLERK", "TEACHER", "HOD", "ADMIN", "CLERK"],
  remuneration: ["PRINCIPAL", "CEO", "ACCOUNTS", "ADMIN"],
  attendance: ["PRINCIPAL", "CEO", "EXAM_CLERK", "SUPERVISOR", "TEACHER", "ADMIN", "CLERK"],
  reports: ["PRINCIPAL", "CEO", "EXAM_CLERK", "HOD", "ACCOUNTS", "ADMIN", "CLERK"],
};

export function canExport(role: string | undefined, kind: ExportKind): boolean {
  const key = normaliseRole(role);
  return key ? EXPORT_PERMISSIONS[kind].includes(key) : false;
}

export interface ExportAuditInput {
  kind: ExportKind;
  entity: string;
  format: string;
  count: number;
}

/** Records an export in the global audit log. */
export async function auditExport(
  repo: Repository,
  actor: Actor | undefined,
  input: ExportAuditInput
): Promise<void> {
  await repo.writeAudit({
    user: actor?.name ?? "unknown",
    role: actor?.role,
    action: "EXPORT" as AuditAction,
    entity: input.entity,
    summary: `Exported ${input.count} row(s) as ${input.format} (${input.kind})`,
  });
}

/** Records a print job in the global audit log. */
export async function auditPrint(
  repo: Repository,
  actor: Actor | undefined,
  input: { document: string; detail?: string }
): Promise<void> {
  await repo.writeAudit({
    user: actor?.name ?? "unknown",
    role: actor?.role,
    action: "EXPORT",
    entity: "print",
    summary: `Printed ${input.document}${input.detail ? ` · ${input.detail}` : ""}`,
  });
}

/** Short human note shown in the UI. */
export const PRIVACY_NOTE =
  "Aadhaar numbers are never stored. Mobile numbers are masked for roles without a need to know, and every export/print is audited.";
