// src/components/UnifiedCrudModal.tsx
"use client";

import React, { useState, useEffect } from "react";
import { X, Check, Trash2, AlertTriangle } from "lucide-react";

export interface FormFieldDef {
  key: string;
  label: string;
  type?: "text" | "number" | "select";
  placeholder?: string;
  required?: boolean;
  options?: { value: string | number; label: string }[];
  defaultValue?: any;
  onChange?: (val: any, currentForm: Record<string, any>) => Record<string, any> | void;
}

interface Props {
  isOpen: boolean;
  mode: "add" | "edit" | "delete";
  title: string;
  fields: FormFieldDef[];
  initialData?: Record<string, any> | null;
  onSave: (data: Record<string, any>) => void;
  onDelete?: () => void;
  onClose: () => void;
  isDarkMode?: boolean;
}

export default function UnifiedCrudModal({
  isOpen,
  mode,
  title,
  fields,
  initialData,
  onSave,
  onDelete,
  onClose,
  isDarkMode = true,
}: Props) {
  const [formData, setFormData] = useState<Record<string, any>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialData && Object.keys(initialData).length > 0) {
      const merged: Record<string, any> = { ...initialData };
      fields.forEach((f) => {
        if (merged[f.key] === undefined || merged[f.key] === null) {
          if (f.defaultValue !== undefined) {
            merged[f.key] = f.defaultValue;
          } else if (f.type === "select" && f.options && f.options.length > 0) {
            merged[f.key] = f.options[0].value;
          } else {
            merged[f.key] = "";
          }
        }
      });
      setFormData(merged);
    } else {
      const defaults: Record<string, any> = {};
      fields.forEach((f) => {
        if (f.defaultValue !== undefined) {
          defaults[f.key] = f.defaultValue;
        } else if (f.type === "select" && f.options && f.options.length > 0) {
          defaults[f.key] = f.options[0].value;
        } else {
          defaults[f.key] = "";
        }
      });
      setFormData(defaults);
    }
    setError(null);
  }, [initialData, fields, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (mode === "delete") {
      if (onDelete) onDelete();
      onClose();
      return;
    }

    // Basic required check
    for (const f of fields) {
      if (f.required && (formData[f.key] === undefined || formData[f.key] === "")) {
        setError(`"${f.label}" is required.`);
        return;
      }
    }

    onSave(formData);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border shadow-2xl overflow-hidden bg-[#0b0f17] border-[#1e293b] text-slate-200 animate-fadeIn">
        {/* Header */}
        <div className="h-14 px-5 border-b border-[#1e293b] bg-gradient-to-r from-[#111827] via-[#0f172a] to-[#111827] flex items-center justify-between">
          <div className="flex items-center gap-2">
            {mode === "delete" ? (
              <Trash2 size={18} className="text-rose-400" />
            ) : (
              <span className="h-2 w-2 rounded-full bg-blue-500 animate-pulse" />
            )}
            <h3 className="font-extrabold text-sm text-white tracking-wide">
              {title}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-gray-400 hover:text-white hover:bg-[#1e293b] transition"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-3.5">
          {error && (
            <div className="p-2.5 rounded-lg bg-rose-950/60 border border-rose-800 text-rose-300 text-xs flex items-center gap-2">
              <AlertTriangle size={14} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {mode === "delete" ? (
            <div className="py-2 space-y-2 text-center">
              <p className="text-sm text-slate-200">
                Are you sure you want to delete this record?
              </p>
              <p className="text-xs text-rose-400 font-semibold">
                This action is permanent to maintain Single Source of Truth integrity.
              </p>
            </div>
          ) : (
            fields.map((f) => (
              <div key={f.key} className="space-y-1">
                <label className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                  {f.label} {f.required && <span className="text-rose-400">*</span>}
                </label>

                {f.type === "select" ? (
                  <select
                    value={formData[f.key] !== undefined ? formData[f.key] : ""}
                    onChange={(e) => {
                      const val = e.target.value;
                      let updated = { ...formData, [f.key]: val };
                      if (f.onChange) {
                        const extra = f.onChange(val, updated);
                        if (extra && typeof extra === "object") {
                          updated = { ...updated, ...extra };
                        }
                      }
                      setFormData(updated);
                    }}
                    className="w-full px-3 py-1.5 rounded-lg border outline-none text-xs font-semibold bg-[#111827] border-[#334155] text-white focus:border-blue-500 cursor-pointer"
                  >
                    {f.options?.map((opt) => (
                      <option key={opt.value} value={opt.value} className="bg-slate-900 text-white">
                        {opt.label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type={f.type || "text"}
                    placeholder={f.placeholder || f.label}
                    value={formData[f.key] !== undefined ? formData[f.key] : ""}
                    onChange={(e) => {
                      const val = f.type === "number" ? Number(e.target.value) || 0 : e.target.value;
                      let updated = { ...formData, [f.key]: val };
                      if (f.onChange) {
                        const extra = f.onChange(val, updated);
                        if (extra && typeof extra === "object") {
                          updated = { ...updated, ...extra };
                        }
                      }
                      setFormData(updated);
                    }}
                    className="w-full px-3 py-1.5 rounded-lg border outline-none text-xs font-semibold bg-[#111827] border-[#334155] text-white focus:border-blue-500"
                  />
                )}
              </div>
            ))
          )}

          {/* Footer Actions */}
          <div className="pt-3 border-t border-[#1e293b] flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-lg border border-[#334155] text-xs font-semibold text-gray-300 hover:bg-[#1e293b] transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              className={`px-4 py-1.5 rounded-lg text-xs font-bold text-white transition flex items-center gap-1.5 shadow-md ${
                mode === "delete"
                  ? "bg-rose-600 hover:bg-rose-700 shadow-rose-900/40"
                  : "bg-blue-600 hover:bg-blue-700 shadow-blue-900/40"
              }`}
            >
              {mode === "delete" ? (
                <>
                  <Trash2 size={13} /> Confirm Delete
                </>
              ) : (
                <>
                  <Check size={13} /> {mode === "edit" ? "Save Changes" : "Create Record"}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
