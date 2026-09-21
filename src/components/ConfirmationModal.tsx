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
          icon: <Trash2 size={24} className="text-rose-400" />,
          iconBg: "bg-rose-500/20 border-rose-500/40",
          border: "border-rose-500/30",
          confirmBtn: "bg-rose-600 hover:bg-rose-500 text-white shadow-rose-900/40",
        };
      case "success":
        return {
          icon: <CheckCircle2 size={24} className="text-emerald-400" />,
          iconBg: "bg-emerald-500/20 border-emerald-500/40",
          border: "border-emerald-500/30",
          confirmBtn: "bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-900/40",
        };
      case "info":
        return {
          icon: <HelpCircle size={24} className="text-cyan-400" />,
          iconBg: "bg-cyan-500/20 border-cyan-500/40",
          border: "border-cyan-500/30",
          confirmBtn: "bg-cyan-600 hover:bg-cyan-500 text-white shadow-cyan-900/40",
        };
      case "warning":
      default:
        return {
          icon: <AlertTriangle size={24} className="text-amber-400" />,
          iconBg: "bg-amber-500/20 border-amber-500/40",
          border: "border-amber-500/30",
          confirmBtn: "bg-amber-500 hover:bg-amber-400 text-black shadow-amber-900/40 font-black",
        };
    }
  };

  const vStyles = getVariantStyles();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
      <div
        className={`relative w-full max-w-md rounded-2xl bg-[#0f172a] border ${vStyles.border} p-6 shadow-2xl space-y-4 text-slate-200 animate-scaleUp`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Close Icon */}
        <button
          onClick={onCancel}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-slate-800 transition"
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
            <h3 className="text-base font-black text-white">{title}</h3>
            <p className="text-xs text-gray-300 leading-relaxed">{message}</p>
            {subMessage && (
              <p className="text-[11px] text-gray-400 pt-1 font-mono">{subMessage}</p>
            )}
          </div>
        </div>

        {/* Actions Button Bar */}
        <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-xl text-xs font-bold text-gray-300 bg-[#1e293b] hover:bg-slate-700 hover:text-white transition"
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
