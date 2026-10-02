// src/components/ConfirmationModal.tsx
"use client";

import React, { useEffect } from "react";
import { AlertTriangle, Trash2, HelpCircle, CheckCircle2, X } from "lucide-react";

export type ConfirmationVariant = "danger" | "warning" | "info" | "success";

interface ConfirmationModalProps {
  isOpen: boolean;
  title: string;
  message: string;
  subMessage?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: ConfirmationVariant;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ConfirmationModal({
  isOpen,
  title,
  message,
  subMessage,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  variant = "warning",
  onConfirm,
  onCancel,
}: ConfirmationModalProps) {
  // ESC key listener
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onCancel]);

  if (!isOpen) return null;

  const getVariantStyles = () => {
    switch (variant) {
      case "danger":
        return {
          icon: <Trash2 size={24} className="text-rose-700" />,
          iconBg: "bg-rose-500/20 border-rose-500/40",
          border: "border-rose-200",
          confirmBtn: "bg-rose-600 hover:bg-rose-500 text-slate-900 shadow-rose-900/40",
        };
      case "success":
        return {
          icon: <CheckCircle2 size={24} className="text-emerald-700" />,
          iconBg: "bg-emerald-500/20 border-emerald-500/40",
          border: "border-emerald-200",
          confirmBtn: "bg-teal-700 hover:bg-teal-800 text-slate-900 shadow-emerald-900/40",
        };
      case "info":
        return {
          icon: <HelpCircle size={24} className="text-teal-700" />,
          iconBg: "bg-cyan-500/20 border-teal-300",
          border: "border-teal-200",
          confirmBtn: "bg-teal-700 hover:bg-teal-800 text-slate-900 shadow-cyan-900/40",
        };
      case "warning":
      default:
        return {
          icon: <AlertTriangle size={24} className="text-amber-600" />,
          iconBg: "bg-amber-400/20 border-amber-500/40",
          border: "border-amber-200",
          confirmBtn: "bg-amber-400 hover:bg-amber-400 text-black shadow-amber-900/40 font-black",
        };
    }
  };

  const vStyles = getVariantStyles();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
      <div
        className={`relative w-full max-w-md rounded-xl bg-slate-50 border ${vStyles.border} p-6 shadow-sm space-y-4 text-slate-700 animate-scaleUp`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Close Icon */}
        <button
          onClick={onCancel}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition"
          title="Close dialog (Esc)"
        >
          <X size={16} />
        </button>

        {/* Modal Header with Icon */}
        <div className="flex items-start gap-4">
          <div className={`p-3 rounded-xl border ${vStyles.iconBg} shrink-0`}>
            {vStyles.icon}
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-black text-slate-900">{title}</h3>
            <p className="text-xs text-slate-600 leading-relaxed">{message}</p>
            {subMessage && (
              <p className="text-[11px] text-slate-500 pt-1 font-mono">{subMessage}</p>
            )}
          </div>
        </div>

        {/* Actions Button Bar */}
        <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 hover:text-slate-900 transition"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`px-5 py-2 rounded-xl text-xs font-bold shadow-lg transition flex items-center gap-1.5 ${vStyles.confirmBtn}`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
