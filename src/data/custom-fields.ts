// src/data/custom-fields.ts
/**
 * Admin-defined custom fields (D3).
 *
 * The CEO can add a text / number / date / dropdown field to any registered
 * entity without a schema migration: the definition lives in the `customField`
 * entity and the value lives in the record envelope's `extra` object. Forms,
 * tables, import mapping and exports all read the same definitions.
 */

import type { EntityRow } from "./repository";
import type { FieldMeta, FieldType } from "./registry";
import { isForbiddenCustomFieldKey } from "@/domain/sensitive";

export interface CustomFieldDef {
  id: string;
  entity: string;
  key: string;
  labelEn: string;
  labelMr: string;
  type: "text" | "number" | "date" | "dropdown";
  options: string[];
  required: boolean;
  active: boolean;
  sortOrder: number;
}

export interface CustomFieldError {
  key: string;
  message: string;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function isEmpty(value: unknown): boolean {
  return (
    value === undefined ||
    value === null ||
    (typeof value === "string" && value.trim() === "")
  );
}

/** Reads a custom value from a raw row (extra first, then top level). */
export function readCustomValue(
  row: Record<string, unknown>,
  key: string
): unknown {
  const extra = row.extra as Record<string, unknown> | undefined;
  return extra && key in extra ? extra[key] : row[key];
}

/** Collects the custom values a form submitted (top-level or extra). */
export function collectCustomValues(
  defs: CustomFieldDef[],
  source: Record<string, unknown>
): Record<string, unknown> {
  const values: Record<string, unknown> = {};
  for (const def of defs) {
    const value = readCustomValue(source, def.key);
    if (value !== undefined) values[def.key] = value;
  }
  return values;
}

export function validateCustomValues(
  defs: CustomFieldDef[],
  values: Record<string, unknown>
): CustomFieldError[] {
  const errors: CustomFieldError[] = [];
  for (const def of defs) {
    if (!def.active) continue;
    if (isForbiddenCustomFieldKey(def.key)) {
      errors.push({
        key: def.key,
        message: `${def.labelEn} cannot be stored: Aadhaar / UIDAI numbers are not kept in this system`,
      });
      continue;
    }
    const value = values[def.key];
    if (def.required && isEmpty(value)) {
      errors.push({ key: def.key, message: `${def.labelEn} is required` });
      continue;
    }
    if (isEmpty(value)) continue;
    switch (def.type) {
      case "number":
        if (Number.isNaN(Number(value))) {
          errors.push({ key: def.key, message: `${def.labelEn} must be a number` });
        }
        break;
      case "date":
        if (typeof value !== "string" || !ISO_DATE.test(value)) {
          errors.push({ key: def.key, message: `${def.labelEn} must be YYYY-MM-DD` });
        }
        break;
      case "dropdown":
        if (def.options.length && !def.options.includes(String(value))) {
          errors.push({
            key: def.key,
            message: `${def.labelEn} must be one of: ${def.options.join(", ")}`,
          });
        }
        break;
      default:
        if (typeof value !== "string") {
          errors.push({ key: def.key, message: `${def.labelEn} must be text` });
        }
    }
  }
  return errors;
}

/** Merges collected values into `extra`; throws on invalid values. */
export function applyCustomValues(
  row: EntityRow,
  defs: CustomFieldDef[],
  values: Record<string, unknown>
): EntityRow {
  const errors = validateCustomValues(defs, values);
  if (errors.length) {
    throw new Error(
      `Custom fields: ${errors.map((e) => e.message).join("; ")}`
    );
  }
  return { ...row, extra: { ...(row.extra ?? {}), ...values } };
}

const FIELD_TYPE: Record<CustomFieldDef["type"], FieldType> = {
  text: "text",
  number: "number",
  date: "date",
  dropdown: "select",
};

/** Form fields generated from the custom definitions. */
export function customFieldFormFields(
  entity: string,
  defs: CustomFieldDef[]
): FieldMeta[] {
  return defs
    .filter((d) => d.entity === entity && d.active)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((d) => ({
      key: d.key,
      label: { en: d.labelEn, mr: d.labelMr || d.labelEn },
      type: FIELD_TYPE[d.type],
      required: d.required,
      options: d.type === "dropdown" ? d.options : undefined,
      custom: true,
      group: "Custom fields",
    }));
}

/** DataTable column keys generated from the custom definitions. */
export function customFieldTableColumns(
  entity: string,
  defs: CustomFieldDef[]
): string[] {
  return defs
    .filter((d) => d.entity === entity && d.active)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((d) => d.key);
}

/** Excel import column aliases: the label and the key both map to the key. */
export function customFieldImportAliases(
  entity: string,
  defs: CustomFieldDef[]
): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const def of defs) {
    if (def.entity !== entity || !def.active) continue;
    out[def.key] = [def.key, def.labelEn, def.labelMr].filter(Boolean);
  }
  return out;
}

/** Extra columns appended to Excel / print exports. */
export function customFieldExportColumns(
  entity: string,
  defs: CustomFieldDef[]
): string[] {
  return defs
    .filter((d) => d.entity === entity && d.active)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((d) => d.key);
}

/** Serialisable definition stored in the customField entity. */
export function toStoredDefinition(def: CustomFieldDef) {
  return {
    entity: def.entity,
    key: def.key,
    labelEn: def.labelEn,
    labelMr: def.labelMr,
    type: def.type,
    options: def.options,
    required: def.required,
    active: def.active,
    sortOrder: def.sortOrder,
  };
}
