// src/domain/sensitive.ts
/**
 * Fields that must never be stored (privacy, X4).
 * Kept dependency-free so the registry, the import mapper and the UI all
 * enforce the same list.
 */

export const FORBIDDEN_CUSTOM_FIELD_KEYS = [
  "aadhaar",
  "aadhar",
  "aadhaarnumber",
  "aadhaarno",
  "uidai",
  "uid",
];

export function isForbiddenCustomFieldKey(key: string): boolean {
  const normalised = key.trim().toLowerCase().replace(/[\s_-]/g, "");
  return (
    FORBIDDEN_CUSTOM_FIELD_KEYS.includes(normalised) ||
    normalised.startsWith("aadhaar") ||
    normalised.startsWith("aadhar") ||
    normalised.startsWith("uidai")
  );
}
