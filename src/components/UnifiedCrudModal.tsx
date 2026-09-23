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
  defaultValue?: unknown;
  onChange?: (val: unknown, currentForm: Record<string, unknown>) => Record<string, unknown> | void;
}

interface Props {
  isOpen: boolean;
  mode: "add" | "edit" | "delete";
  title: string;
  fields: FormFieldDef[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  initialData?: Record<string, any> | null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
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
  isDarkMode = false,
}: Props) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [formData, setFormData] = useState<Record<string, any>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialData && Object.keys(initialData).length > 0) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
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
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFormData(merged);
    } else {
      const defaults: Record<string, unknown> = {};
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

  // Standard Windows/Web Modal behavior: Escape key to close
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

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
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-md rounded-2xl border shadow-2xl overflow-hidden transition-all ${
          isDarkMode
            ? "bg-[#0f172a] border-slate-750 text-slate-100 shadow-black/80"
            : "bg-white border-slate-200 text-slate-800"
        }`}
      >
        {/* Header */}
        <div
          className={`h-14 px-5 border-b flex items-center justify-between ${
            isDarkMode
              ? "border-slate-800 bg-slate-900/90 text-white"
              : "border-slate-100 bg-slate-50 text-slate-900"
          }`}
        >
          <div className="flex items-center gap-2">
            {mode === "delete" ? (
              <Trash2 size={18} className="text-rose-500" />
            ) : (
              <span className="h-2 w-2 rounded-full bg-blue-500 animate-pulse" />
            )}
            <h3 className={`font-bold text-sm tracking-tight ${isDarkMode ? "text-white" : "text-slate-900"}`}>
              {title}
            </h3>
          </div>
          <button
            onClick={onClose}
            className={`p-1.5 rounded-lg transition ${
              isDarkMode
                ? "text-slate-400 hover:text-white hover:bg-slate-800"
                : "text-slate-400 hover:text-slate-700 hover:bg-slate-200"
            }`}
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-3.5">
          {error && (
            <div className="p-2.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-400 text-xs flex items-center gap-2">
              <AlertTriangle size={14} className="shrink-0 text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          {mode === "delete" ? (
            <div className="py-2 space-y-2 text-center">
              <p className={`text-sm font-medium ${isDarkMode ? "text-slate-200" : "text-slate-800"}`}>
                Are you sure you want to delete this record?
              </p>
              <p className="text-xs text-rose-400 font-semibold">
                This action is permanent to maintain Single Source of Truth integrity.
              </p>
            </div>
          ) : (
            fields.map((f) => (
              <div key={f.key} className="space-y-1">
                <label
                  className={`text-[11px] font-bold uppercase tracking-wider ${
                    isDarkMode ? "text-slate-400" : "text-slate-500"
                  }`}
                >
                  {f.label} {f.required && <span className="text-rose-500">*</span>}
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
                    className={`w-full px-3 py-2 rounded-xl border outline-none text-xs font-semibold cursor-pointer transition ${
                      isDarkMode
                        ? "bg-slate-900 border-slate-700 text-white focus:bg-slate-950 focus:border-blue-500"
                        : "bg-slate-50 border-slate-300 text-slate-800 focus:bg-white focus:border-blue-500"
                    }`}
                  >
                    {f.options?.map((opt) => (
                      <option
                        key={opt.value}
                        value={opt.value}
                        className={isDarkMode ? "bg-slate-900 text-white" : "bg-white text-slate-900"}
                      >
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
                    className={`w-full px-3 py-2 rounded-xl border outline-none text-xs font-semibold transition ${
                      isDarkMode
                        ? "bg-slate-900 border-slate-700 text-white focus:bg-slate-950 focus:border-blue-500 placeholder-slate-500"
                        : "bg-slate-50 border-slate-300 text-slate-800 focus:bg-white focus:border-blue-500 placeholder-slate-400"
                    }`}
                  />
                )}
              </div>
            ))
          )}

          {/* Footer Actions */}
          <div
            className={`pt-3 border-t flex items-center justify-end gap-2 ${
              isDarkMode ? "border-slate-800" : "border-slate-100"
            }`}
          >
            <button
              type="button"
              onClick={onClose}
              className={`px-3.5 py-1.5 rounded-xl border text-xs font-semibold transition ${
                isDarkMode
                  ? "border-slate-700 text-slate-300 hover:bg-slate-800"
                  : "border-slate-200 text-slate-600 hover:bg-slate-100"
              }`}
            >
              Cancel
            </button>
            <button
              type="submit"
              className={`px-4 py-1.5 rounded-xl text-xs font-bold text-white transition flex items-center gap-1.5 shadow-xs ${
                mode === "delete"
                  ? "bg-rose-600 hover:bg-rose-700"
                  : "bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700"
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
