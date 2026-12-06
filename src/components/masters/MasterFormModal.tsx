// src/components/masters/MasterFormModal.tsx
"use client";

/**
 * Registry-driven master form (D2/D3/D5).
 *
 * The fields rendered here come from the entity registry plus the admin's
 * custom-field definitions. Nothing is hardcoded per entity: adding a field to
 * the registry (or a custom field in the UI) makes it appear in the form, the
 * import mapping and the export.
 */

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Check, Loader2, X } from "lucide-react";
import { getRepository } from "@/data";
import type { EntityRow } from "@/data/repository";
import { ConflictError } from "@/data/repository";
import type { FieldMeta, RegisteredEntity } from "@/data/registry";
import {
  applyCustomValues,
  collectCustomValues,
  validateCustomValues,
  type CustomFieldDef,
} from "@/data/custom-fields";
import { pickLabel, secondaryLabel, useLabelLang } from "@/lib/label-language";

export interface ActorProp {
  name: string;
  role?: string;
}

interface Props {
  entity: RegisteredEntity;
  initial?: EntityRow | null;
  customFields?: CustomFieldDef[];
  actor?: ActorProp;
  sessionId?: string | null;
  defaults?: Record<string, unknown>;
  onClose: () => void;
  onSaved?: () => void;
}

interface Option {
  value: string;
  label: string;
}

function isBlank(value: unknown): boolean {
  return (
    value === undefined ||
    value === null ||
    value === "" ||
    (Array.isArray(value) && value.length === 0)
  );
}

function initialValue(field: FieldMeta): unknown {
  switch (field.type) {
    case "boolean":
      return false;
    case "multiselect":
      return [];
    case "number":
    case "money":
      return "";
    case "json":
      return field.key === "payload" || field.key === "meta" ? "{}" : "";
    default:
      return "";
  }
}

export default function MasterFormModal({
  entity,
  initial,
  customFields = [],
  actor = { name: "Exam Clerk", role: "Exam Clerk" },
  sessionId,
  defaults,
  onClose,
  onSaved,
}: Props) {
  const lang = useLabelLang();
  const fields = useMemo(() => entity.fields, [entity]);
  const [form, setForm] = useState<Record<string, unknown>>({});
  const [options, setOptions] = useState<Record<string, Option[]>>({});
  const [jsonErrors, setJsonErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Reset on open / row change.
  useEffect(() => {
    const next: Record<string, unknown> = {};
    for (const field of fields) next[field.key] = initialValue(field);
    for (const field of customFields) next[field.key] = "";
    if (defaults) Object.assign(next, defaults);
    if (initial) {
      for (const [key, value] of Object.entries(initial)) {
        if (key === "extra") continue;
        next[key] = value;
      }
      for (const [key, value] of Object.entries(initial.extra ?? {})) {
        next[key] = value;
      }
    }
    setForm(next);
    setError(null);
    setJsonErrors({});
  }, [entity.name, initial, defaults, fields, customFields]);

  // Options for lookup fields (programme, department, …).
  useEffect(() => {
    let cancelled = false;
    const lookups = fields.filter((f) => f.lookup);
    void Promise.all(
      lookups.map(async (field) => {
        const lookup = field.lookup!;
        const repo = getRepository();
        if (lookup.entity === "lookup") {
          const page = await repo.query("lookup", {
            filters: [{ field: "active", op: "eq", value: true }],
            limit: 1000,
          });
          return [
            field.key,
            page.rows.map((row) => ({
              value: String(row[lookup.valueField] ?? ""),
              label: `${row[lookup.labelField] ?? row.code}${row.list ? ` · ${row.list}` : ""}`,
            })),
          ] as const;
        }
        const page = await repo.query(lookup.entity, { limit: 1000 });
        return [
          field.key,
          page.rows.map((row) => ({
            value: String(row[lookup.valueField] ?? ""),
            label: String(row[lookup.labelField] ?? row[lookup.valueField] ?? ""),
          })),
        ] as const;
      })
    ).then((entries) => {
      if (!cancelled) setOptions(Object.fromEntries(entries));
    });
    return () => {
      cancelled = true;
    };
  }, [fields]);

  const set = (key: string, value: unknown) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    // Required fields.
    for (const field of [...fields, ...customFields.map((c) => ({ key: c.key, label: { en: c.labelEn }, required: c.required } as FieldMeta))]) {
      if (field.required && isBlank(form[field.key])) {
        setError(`"${field.label.en}" is required.`);
        return;
      }
    }

    // JSON fields must parse.
    const payload: Record<string, unknown> = {};
    const errors: Record<string, string> = {};
    for (const field of fields) {
      const value = form[field.key];
      if (field.type === "json") {
        if (isBlank(value)) continue;
        try {
          payload[field.key] = JSON.parse(String(value));
        } catch {
          errors[field.key] = "Invalid JSON";
        }
      } else if (field.type === "number" || field.type === "money") {
        if (isBlank(value)) continue;
        payload[field.key] = Number(value);
      } else if (field.type === "multiselect") {
        payload[field.key] = Array.isArray(value) ? value : [];
      } else if (field.type === "boolean") {
        payload[field.key] = value === true;
      } else {
        if (isBlank(value)) continue;
        payload[field.key] = value;
      }
    }
    setJsonErrors(errors);
    if (Object.keys(errors).length) return;

    const customValues = collectCustomValues(customFields, form);
    const customErrors = validateCustomValues(customFields, customValues);
    if (customErrors.length) {
      setError(customErrors.map((e) => e.message).join("; "));
      return;
    }

    setSaving(true);
    try {
      const repo = getRepository();
      if (initial) {
        const merged = applyCustomValues(
          { ...initial, ...payload } as EntityRow,
          customFields,
          customValues
        );
        await repo.update(entity.name, initial.id, merged, {
          actor,
          expectedRev: initial.rev,
        });
      } else {
        await repo.put(
          entity.name,
          {
            ...payload,
            extra: customValues,
          },
          { actor, sessionId: sessionId ?? undefined }
        );
      }
      onSaved?.();
      onClose();
    } catch (err) {
      if (err instanceof ConflictError) {
        setError(err.message);
      } else {
        setError(err instanceof Error ? err.message : String(err));
      }
    } finally {
      setSaving(false);
    }
  };

  const groups = new Map<string, FieldMeta[]>();
  for (const field of fields) {
    const group = field.group ?? "General";
    groups.set(group, [...(groups.get(group) ?? []), field]);
  }

  const renderField = (field: FieldMeta) => {
    const value = form[field.key];
    const common =
      "w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs outline-none focus:ring-2 focus:ring-brand-100 focus:border-brand-400";

    if (field.type === "boolean") {
      return (
        <label className="flex items-center gap-2 text-xs text-slate-700 py-1.5">
          <input
            type="checkbox"
            checked={value === true}
            onChange={(e) => set(field.key, e.target.checked)}
            className="h-4 w-4 rounded border-slate-300"
          />
          {field.label.en}
        </label>
      );
    }

    if (field.type === "multiselect") {
      const list = options[field.key] ?? field.options?.map((o) => ({ value: o, label: o })) ?? [];
      const selected = Array.isArray(value) ? (value as string[]) : [];
      return (
        <div className="max-h-36 overflow-y-auto rounded-lg border border-slate-200 p-2 space-y-1 bg-white">
          {list.length === 0 && (
            <p className="text-[10px] text-slate-400">No options defined.</p>
          )}
          {list.map((option) => (
            <label key={option.value} className="flex items-center gap-2 text-[11px] text-slate-700">
              <input
                type="checkbox"
                checked={selected.includes(option.value)}
                onChange={(e) =>
                  set(
                    field.key,
                    e.target.checked
                      ? [...selected, option.value]
                      : selected.filter((v) => v !== option.value)
                  )
                }
                className="h-3.5 w-3.5 rounded border-slate-300"
              />
              {option.label}
            </label>
          ))}
        </div>
      );
    }

    if (field.type === "textarea" || field.type === "json") {
      return (
        <textarea
          value={String(value ?? "")}
          onChange={(e) => set(field.key, e.target.value)}
          rows={field.type === "json" ? 4 : 3}
          className={`${common} font-mono ${jsonErrors[field.key] ? "border-red-400" : ""}`}
          placeholder={field.type === "json" ? "{ }" : undefined}
        />
      );
    }

    if (field.type === "select" || field.type === "lookup") {
      const list =
        field.type === "lookup"
          ? options[field.key] ?? []
          : (field.options ?? []).map((o) => ({ value: o, label: o }));
      return (
        <select
          value={String(value ?? "")}
          onChange={(e) => set(field.key, e.target.value)}
          className={common}
        >
          <option value="">Select…</option>
          {list.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      );
    }

    const inputType =
      field.type === "date"
        ? "date"
        : field.type === "number" || field.type === "money"
          ? "number"
          : field.type === "email"
            ? "email"
            : field.type === "mobile"
              ? "tel"
              : "text";
    return (
      <input
        type={inputType}
        value={String(value ?? "")}
        onChange={(e) => set(field.key, e.target.value)}
        className={common}
      />
    );
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn"
    >
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
        className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden"
      >
        <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50">
          <div>
            <h3 className="text-sm font-black text-navy-900">
              {initial ? "Edit" : "New"} · {entity.label.en}
            </h3>
            <p className="text-[10px] text-slate-500 font-mono">
              {entity.name}
              {initial ? ` · rev ${initial.rev} · ${initial.id}` : " · unique keys enforced by the repository"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-[11px] text-red-800 flex gap-2">
              <AlertTriangle size={14} className="shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {[...groups.entries()].map(([group, groupFields]) => (
            <section key={group}>
              <h4 className="text-[10px] font-black uppercase tracking-wider text-slate-400 mb-2">
                {group}
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5">
                {groupFields.map((field) => (
                  <div
                    key={field.key}
                    className={
                      field.type === "textarea" || field.type === "json" || field.type === "multiselect"
                        ? "sm:col-span-2"
                        : ""
                    }
                  >
                    {field.type !== "boolean" && (
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        {pickLabel(field.label, lang)}
                        {field.required && <span className="text-red-500"> *</span>}
                        <span className="ml-1 text-[10px] font-normal text-slate-400">
                          {secondaryLabel(field.label, lang)}
                        </span>
                      </label>
                    )}
                    {renderField(field)}
                    {jsonErrors[field.key] && (
                      <p className="text-[10px] text-red-600 mt-0.5">{jsonErrors[field.key]}</p>
                    )}
                  </div>
                ))}
              </div>
            </section>
          ))}

          {customFields.length > 0 && (
            <section>
              <h4 className="text-[10px] font-black uppercase tracking-wider text-slate-400 mb-2">
                Custom fields
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5">
                {customFields.map((field) => {
                  const meta: FieldMeta = {
                    key: field.key,
                    label: { en: field.labelEn, mr: field.labelMr },
                    type: field.type === "dropdown" ? "select" : field.type,
                    options: field.options,
                    required: field.required,
                    custom: true,
                  };
                  return (
                    <div key={field.key}>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        {pickLabel(meta.label, lang)}
                        {field.required && <span className="text-red-500"> *</span>}
                      </label>
                      {renderField(meta)}
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>

        <div className="px-5 py-3 border-t border-slate-100 bg-slate-50 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-600 hover:bg-white"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-1.5 rounded-lg bg-brand-700 hover:bg-brand-800 disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5"
          >
            {saving ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}
            {initial ? "Save changes" : "Create"}
          </button>
        </div>
      </form>
    </div>
  );
}
