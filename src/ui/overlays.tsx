// src/ui/overlays.tsx
"use client";

/** Dialog, Drawer, Toast (with Undo) and FileDrop. */

import React, { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, Info, Undo2, UploadCloud, X, XCircle } from "lucide-react";
import { Button, cn } from "./primitives";

/* ------------------------------------------------------------------ */
/* Dialog                                                              */
/* ------------------------------------------------------------------ */

export interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: "sm" | "md" | "lg" | "xl";
  /** Set false for destructive flows that must not close by accident. */
  closeOnEscape?: boolean;
}

const DIALOG_SIZES = {
  sm: "max-w-md",
  md: "max-w-xl",
  lg: "max-w-3xl",
  xl: "max-w-5xl",
};

export function Dialog({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  size = "md",
  closeOnEscape = true,
}: DialogProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const previousFocus = useRef<Element | null>(null);

  useEffect(() => {
    if (!open) return;
    previousFocus.current = document.activeElement;
    panelRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && closeOnEscape) {
        event.stopPropagation();
        onClose();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      if (previousFocus.current instanceof HTMLElement) previousFocus.current.focus();
    };
  }, [open, onClose, closeOnEscape]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto bg-slate-900/40 p-3 backdrop-blur-sm sm:items-center"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
        className={cn(
          "my-4 flex max-h-[90vh] w-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl outline-none",
          DIALOG_SIZES[size]
        )}
      >
        <header className="flex items-start justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-4 py-2.5">
          <div className="min-w-0">
            <h2 className="text-sm font-black text-navy-900">{title}</h2>
            {subtitle && <p className="text-[10px] text-slate-500">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-md p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
          >
            <X size={15} />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto px-4 py-3">{children}</div>
        {footer && (
          <footer className="flex flex-wrap items-center justify-end gap-1.5 border-t border-slate-100 bg-slate-50 px-4 py-2">
            {footer}
          </footer>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Drawer                                                              */
/* ------------------------------------------------------------------ */

export interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  width?: "sm" | "md" | "lg";
}

const DRAWER_WIDTHS = { sm: "max-w-sm", md: "max-w-lg", lg: "max-w-2xl" };

export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  width = "md",
}: DrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[70] flex justify-end bg-slate-900/40 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        className={cn(
          "flex h-full w-full flex-col overflow-hidden border-l border-slate-200 bg-white shadow-2xl",
          DRAWER_WIDTHS[width]
        )}
      >
        <header className="flex items-start justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-4 py-2.5">
          <div className="min-w-0">
            <h2 className="text-sm font-black text-navy-900">{title}</h2>
            {subtitle && <p className="text-[10px] text-slate-500">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close panel"
            className="rounded-md p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
          >
            <X size={15} />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto px-4 py-3">{children}</div>
        {footer && (
          <footer className="flex flex-wrap items-center justify-end gap-1.5 border-t border-slate-100 bg-slate-50 px-4 py-2">
            {footer}
          </footer>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Toast (with Undo)                                                   */
/* ------------------------------------------------------------------ */

export type ToastTone = "success" | "error" | "info" | "warning";

export interface ToastAction {
  label: string;
  onAction: () => void;
}

export interface ToastProps {
  message: React.ReactNode;
  tone?: ToastTone;
  action?: ToastAction;
  onClose?: () => void;
  className?: string;
}

const TOAST_ICON: Record<ToastTone, React.ReactNode> = {
  success: <CheckCircle2 size={14} className="text-emerald-600" />,
  error: <XCircle size={14} className="text-rose-600" />,
  info: <Info size={14} className="text-blue-600" />,
  warning: <XCircle size={14} className="text-amber-600" />,
};

export function Toast({ message, tone = "info", action, onClose, className }: ToastProps) {
  return (
    <div
      role="status"
      className={cn(
        "pointer-events-auto flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-[11px] font-semibold text-navy-900 shadow-lg",
        className
      )}
    >
      {TOAST_ICON[tone]}
      <span className="min-w-0 flex-1">{message}</span>
      {action && (
        <button
          type="button"
          onClick={action.onAction}
          className="flex items-center gap-1 rounded-md border border-brand-200 bg-brand-50 px-1.5 py-0.5 text-[10px] font-bold text-brand-700 hover:bg-brand-100"
        >
          <Undo2 size={11} /> {action.label}
        </button>
      )}
      {onClose && (
        <button type="button" onClick={onClose} aria-label="Dismiss" className="text-slate-400 hover:text-slate-600">
          <X size={12} />
        </button>
      )}
    </div>
  );
}

/** Imperative toast store with Undo, rendered by <ToastViewport/>. */
interface ToastEntry {
  id: number;
  message: React.ReactNode;
  tone: ToastTone;
  action?: ToastAction;
}

let nextToastId = 1;
let entries: ToastEntry[] = [];
const toastListeners = new Set<() => void>();

function emitToasts() {
  for (const listener of toastListeners) listener();
}

export function showToast(
  message: React.ReactNode,
  options: { tone?: ToastTone; action?: ToastAction; durationMs?: number } = {}
): number {
  const id = nextToastId++;
  entries = [...entries, { id, message, tone: options.tone ?? "info", action: options.action }];
  emitToasts();
  const duration = options.durationMs ?? 5000;
  if (duration > 0) {
    setTimeout(() => dismissToast(id), duration);
  }
  return id;
}

export function dismissToast(id: number): void {
  entries = entries.filter((entry) => entry.id !== id);
  emitToasts();
}

export function ToastViewport() {
  const [items, setItems] = useState<ToastEntry[]>(entries);
  useEffect(() => {
    const listener = () => setItems(entries);
    toastListeners.add(listener);
    return () => {
      toastListeners.delete(listener);
    };
  }, []);
  return (
    <div className="pointer-events-none fixed bottom-3 right-3 z-[90] flex w-full max-w-sm flex-col gap-1.5">
      {items.map((entry) => (
        <Toast
          key={entry.id}
          message={entry.message}
          tone={entry.tone}
          action={entry.action}
          onClose={() => dismissToast(entry.id)}
        />
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* FileDrop                                                            */
/* ------------------------------------------------------------------ */

export function FileDrop({
  onFiles,
  accept,
  multiple = false,
  hint,
  disabled,
}: {
  onFiles: (files: File[]) => void;
  accept?: string;
  multiple?: boolean;
  hint?: string;
  disabled?: boolean;
}) {
  const [dragging, setDragging] = useState(false);

  const handle = useCallback(
    (fileList: FileList | null) => {
      if (!fileList) return;
      onFiles(Array.from(fileList));
    },
    [onFiles]
  );

  return (
    <label
      onDragOver={(event) => {
        event.preventDefault();
        if (!disabled) setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        if (!disabled) handle(event.dataTransfer.files);
      }}
      className={cn(
        "flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed px-4 py-6 text-center transition",
        dragging
          ? "border-brand-500 bg-brand-50"
          : "border-slate-300 bg-slate-50/50 hover:border-brand-400 hover:bg-brand-50/40",
        disabled && "cursor-not-allowed opacity-50"
      )}
    >
      <UploadCloud size={20} className="text-brand-600" />
      <span className="text-[11px] font-bold text-navy-900">
        Drop a file here or click to choose
      </span>
      <span className="text-[10px] text-slate-400">
        {hint ?? (accept ? `Accepted: ${accept}` : "CSV, Excel, JSON or ZIP")}
      </span>
      <input
        type="file"
        className="sr-only"
        accept={accept}
        multiple={multiple}
        disabled={disabled}
        onChange={(event) => {
          handle(event.target.files);
          event.target.value = "";
        }}
      />
    </label>
  );
}

export { Button };
