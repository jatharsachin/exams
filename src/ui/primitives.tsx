// src/ui/primitives.tsx
"use client";

/**
 * Core form and display primitives of the SPPU EMS design system.
 *
 * Every screen should compose these instead of inventing one-off styles.
 * They are deliberately dependency-free (React + Tailwind + lucide icons).
 */

import React, {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { Check, ChevronDown, Loader2, Search, X } from "lucide-react";
import { formatDdMmYyyy } from "@/lib/date-utils";

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/** Indian digit grouping for amounts and counts. */
export function formatIndianNumber(value: number | string): string {
  const n = Number(value);
  if (!Number.isFinite(n)) return String(value);
  return new Intl.NumberFormat("en-IN").format(n);
}

/* ------------------------------------------------------------------ */
/* Button                                                              */
/* ------------------------------------------------------------------ */

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary:
    "bg-brand-700 text-white hover:bg-brand-800 border border-brand-700 shadow-xs",
  secondary:
    "bg-white text-navy-900 hover:bg-slate-100 border border-slate-300",
  ghost:
    "bg-transparent text-slate-600 hover:bg-slate-100 border border-transparent",
  danger:
    "bg-rose-600 text-white hover:bg-rose-700 border border-rose-600 shadow-xs",
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: "px-2.5 py-1 text-[11px] gap-1",
  md: "px-3 py-1.5 text-xs gap-1.5",
  lg: "px-4 py-2 text-sm gap-2",
};

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  disabled,
  className,
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type="button"
      {...rest}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        "inline-flex items-center justify-center rounded-lg font-bold transition focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-brand-500/30 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap",
        BUTTON_VARIANTS[variant],
        BUTTON_SIZES[size],
        className
      )}
    >
      {loading && <Loader2 size={13} className="animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Field shell + Input                                                 */
/* ------------------------------------------------------------------ */

export interface FieldProps {
  label?: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
}

export function Field({ label, hint, error, required, children, className }: FieldProps) {
  return (
    <label className={cn("block", className)}>
      {label && (
        <span className="mb-1 block text-[11px] font-bold text-slate-600">
          {label}
          {required && <span className="text-rose-500"> *</span>}
        </span>
      )}
      {children}
      {error ? (
        <span role="alert" className="mt-0.5 block text-[10px] font-semibold text-rose-600">
          {error}
        </span>
      ) : hint ? (
        <span className="mt-0.5 block text-[10px] text-slate-400">{hint}</span>
      ) : null}
    </label>
  );
}

const CONTROL =
  "w-full rounded-lg border bg-white px-2.5 py-1.5 text-xs text-navy-900 outline-none transition placeholder:text-slate-400 focus:ring-2 focus:ring-brand-100 disabled:bg-slate-50 disabled:text-slate-400";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
}

export function Input({ invalid, className, ...rest }: InputProps) {
  return (
    <input
      {...rest}
      aria-invalid={invalid || undefined}
      className={cn(
        CONTROL,
        invalid ? "border-rose-400 bg-rose-50/40" : "border-slate-300",
        className
      )}
    />
  );
}

export interface NumberInputProps extends Omit<InputProps, "type" | "onChange"> {
  value: number | "";
  onChange: (value: number | "") => void;
  min?: number;
  max?: number;
  step?: number;
}

export function NumberInput({
  value,
  onChange,
  min,
  max,
  step = 1,
  invalid,
  className,
  ...rest
}: NumberInputProps) {
  const outOfRange =
    value !== "" && ((min !== undefined && value < min) || (max !== undefined && value > max));
  return (
    <Input
      {...rest}
      type="number"
      inputMode="decimal"
      min={min}
      max={max}
      step={step}
      value={value}
      invalid={invalid || outOfRange}
      onChange={(e) =>
        onChange(e.target.value === "" ? "" : Number(e.target.value))
      }
      className={cn("tabular-nums", className)}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Select with search                                                  */
/* ------------------------------------------------------------------ */

export interface SelectOption {
  value: string;
  label: string;
  description?: string;
  disabled?: boolean;
}

export interface SelectProps {
  options: SelectOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  searchable?: boolean;
  disabled?: boolean;
  invalid?: boolean;
  ariaLabel?: string;
  className?: string;
}

export function Select({
  options,
  value,
  onChange,
  placeholder = "Select…",
  searchable = true,
  disabled,
  invalid,
  ariaLabel,
  className,
}: SelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const boxRef = useRef<HTMLDivElement>(null);
  const selected = options.find((o) => o.value === value);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        o.value.toLowerCase().includes(q) ||
        (o.description ?? "").toLowerCase().includes(q)
    );
  }, [options, query]);

  return (
    <div ref={boxRef} className={cn("relative", className)}>
      <button
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          CONTROL,
          "flex items-center justify-between gap-2 text-left",
          invalid ? "border-rose-400" : "border-slate-300",
          disabled && "cursor-not-allowed opacity-50"
        )}
      >
        <span className={cn("truncate", !selected && "text-slate-400")}>
          {selected?.label ?? placeholder}
        </span>
        <ChevronDown size={13} className="shrink-0 text-slate-400" />
      </button>
      {open && (
        <div className="absolute z-40 mt-1 w-full overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xl">
          {searchable && (
            <div className="flex items-center gap-1 border-b border-slate-100 px-2 py-1.5">
              <Search size={12} className="text-slate-400" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search…"
                className="w-full bg-transparent text-[11px] outline-none"
              />
              {query && (
                <button type="button" onClick={() => setQuery("")} aria-label="Clear search">
                  <X size={11} className="text-slate-400" />
                </button>
              )}
            </div>
          )}
          <ul role="listbox" className="max-h-56 overflow-y-auto py-1">
            {filtered.length === 0 && (
              <li className="px-3 py-2 text-[11px] text-slate-400">No match</li>
            )}
            {filtered.map((option) => (
              <li key={option.value} role="option" aria-selected={option.value === value}>
                <button
                  type="button"
                  disabled={option.disabled}
                  onClick={() => {
                    onChange(option.value);
                    setOpen(false);
                    setQuery("");
                  }}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left text-[11px] hover:bg-slate-50 disabled:opacity-40",
                    option.value === value && "bg-brand-50 font-bold text-brand-800"
                  )}
                >
                  <span className="min-w-0">
                    <span className="block truncate">{option.label}</span>
                    {option.description && (
                      <span className="block truncate text-[9px] text-slate-400">
                        {option.description}
                      </span>
                    )}
                  </span>
                  {option.value === value && <Check size={12} className="shrink-0" />}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* DatePicker (DD/MM/YYYY display, YYYY-MM-DD value)                    */
/* ------------------------------------------------------------------ */

/** Parses DD/MM/YYYY (or DD.MM.YYYY) into YYYY-MM-DD; "" when invalid. */
export function parseDdMmYyyy(text: string): string {
  const match = text.trim().match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})$/);
  if (!match) return "";
  const [, d, m, y] = match;
  const day = Number(d);
  const month = Number(m);
  const year = Number(y);
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return "";
  }
  return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
}

export interface DatePickerProps {
  value: string;
  onChange: (iso: string) => void;
  label?: string;
  error?: string;
  disabled?: boolean;
  className?: string;
}

export function DatePicker({ value, onChange, label, error, disabled, className }: DatePickerProps) {
  const [text, setText] = useState(value ? formatDdMmYyyy(value).replace(/\./g, "/") : "");
  const [localError, setLocalError] = useState<string | null>(null);
  const inputId = useId();

  useEffect(() => {
    setText(value ? formatDdMmYyyy(value).replace(/\./g, "/") : "");
    setLocalError(null);
  }, [value]);

  const commit = useCallback(
    (raw: string) => {
      if (!raw.trim()) {
        setLocalError(null);
        onChange("");
        return;
      }
      const iso = parseDdMmYyyy(raw);
      if (!iso) {
        setLocalError("Use DD/MM/YYYY");
        return;
      }
      setLocalError(null);
      onChange(iso);
    },
    [onChange]
  );

  return (
    <Field label={label} error={error ?? localError ?? undefined}>
      <div className="relative">
        <input
          id={inputId}
          value={text}
          disabled={disabled}
          inputMode="numeric"
          placeholder="DD/MM/YYYY"
          onChange={(e) => setText(e.target.value)}
          onBlur={() => commit(text)}
          onKeyDown={(e) => {
            if (e.key === "Enter") commit(text);
          }}
          className={cn(
            CONTROL,
            "tabular-nums",
            error || localError ? "border-rose-400" : "border-slate-300"
          )}
        />
        <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[9px] font-bold uppercase text-slate-400">
          IST
        </span>
      </div>
    </Field>
  );
}

/* ------------------------------------------------------------------ */
/* Checkbox / Switch                                                   */
/* ------------------------------------------------------------------ */

export function Checkbox({
  checked,
  onChange,
  label,
  disabled,
  className,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: React.ReactNode;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <label className={cn("inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-slate-700", className)}>
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="h-3.5 w-3.5 rounded border-slate-300 accent-brand-700"
      />
      {label}
    </label>
  );
}

export function Switch({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: React.ReactNode;
  disabled?: boolean;
}) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 text-[11px] font-semibold text-slate-700">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative h-5 w-9 rounded-full transition disabled:opacity-40",
          checked ? "bg-brand-700" : "bg-slate-300"
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all",
            checked ? "left-[18px]" : "left-0.5"
          )}
        />
      </button>
      {label}
    </label>
  );
}

/* ------------------------------------------------------------------ */
/* Tabs / Badge / Card / StatCard                                       */
/* ------------------------------------------------------------------ */

export interface TabItem {
  key: string;
  label: string;
  count?: number;
  mode?: string;
}

export function Tabs({
  tabs,
  active,
  onChange,
  className,
}: {
  tabs: TabItem[];
  active: string;
  onChange: (key: string) => void;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-slate-50/70 p-1", className)}>
      {tabs.map((tab) => (
        <button
          key={tab.key}
          type="button"
          aria-current={tab.key === active ? "page" : undefined}
          onClick={() => onChange(tab.key)}
          className={cn(
            "rounded-md border px-2.5 py-1 text-[11px] font-bold transition",
            tab.key === active
              ? "border-brand-700 bg-brand-700 text-white shadow-xs"
              : "border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
          )}
        >
          {tab.label}
          {typeof tab.count === "number" && ` (${tab.count})`}
        </button>
      ))}
    </div>
  );
}

export type StatusTone = "neutral" | "success" | "warning" | "danger" | "info" | "brand";

const TONES: Record<StatusTone, string> = {
  neutral: "border-slate-200 bg-slate-100 text-slate-600",
  success: "border-emerald-200 bg-emerald-50 text-emerald-700",
  warning: "border-amber-200 bg-amber-50 text-amber-800",
  danger: "border-rose-200 bg-rose-50 text-rose-700",
  info: "border-blue-200 bg-blue-50 text-blue-700",
  brand: "border-brand-200 bg-brand-50 text-brand-700",
};

export function Badge({
  children,
  tone = "neutral",
  className,
}: {
  children: React.ReactNode;
  tone?: StatusTone;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wide", TONES[tone], className)}>
      {children}
    </span>
  );
}

export function StatusPill({ status, map }: { status: string; map?: Record<string, StatusTone> }) {
  const tone = map?.[status] ?? (status.includes("PEND") || status.includes("OPEN") ? "warning" : status.includes("FAIL") || status.includes("REJECT") ? "danger" : "neutral");
  return <Badge tone={tone}>{status.replace(/_/g, " ")}</Badge>;
}

export function Card({
  title,
  icon,
  actions,
  children,
  className,
  bodyClassName,
}: {
  title?: React.ReactNode;
  icon?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cn("overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs", className)}>
      {(title || actions) && (
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/60 px-3 py-1.5">
          <h3 className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-navy-900">
            {icon}
            {title}
          </h3>
          {actions && <div className="flex items-center gap-1.5">{actions}</div>}
        </header>
      )}
      <div className={cn("p-3", bodyClassName)}>{children}</div>
    </section>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = "neutral",
  onClick,
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  icon?: React.ReactNode;
  tone?: StatusTone;
  onClick?: () => void;
}) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      {...(onClick ? { type: "button" as const, onClick } : {})}
      className={cn(
        "flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-1.5 text-left shadow-xs",
        TONES[tone],
        onClick && "transition hover:shadow-md"
      )}
    >
      <span className="min-w-0">
        <span className="flex items-center gap-1 truncate text-[10px] font-bold uppercase tracking-wider opacity-80">
          {icon}
          {label}
        </span>
        {hint && <span className="block truncate text-[9px] opacity-70">{hint}</span>}
      </span>
      <span className="shrink-0 font-mono text-sm font-black tabular-nums">{value}</span>
    </Tag>
  );
}

/* ------------------------------------------------------------------ */
/* Small feedback pieces                                               */
/* ------------------------------------------------------------------ */

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("animate-pulse rounded-md bg-slate-200/80", className)} />;
}

export function Tooltip({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <span className="group relative inline-flex">
      {children}
      <span
        role="tooltip"
        className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-1 -translate-x-1/2 whitespace-nowrap rounded-md bg-slate-900 px-1.5 py-0.5 text-[9px] font-semibold text-white opacity-0 shadow-lg transition group-hover:opacity-100 group-focus-within:opacity-100"
      >
        {label}
      </span>
    </span>
  );
}

export function ProgressDot({ percent, label }: { percent: number; label?: string }) {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  return (
    <span className="inline-flex items-center gap-1" title={label ? `${label}: ${clamped}%` : `${clamped}%`}>
      <span className="relative h-2 w-2 rounded-full bg-slate-200">
        <span
          className={cn("absolute inset-0 rounded-full", clamped === 100 ? "bg-emerald-500" : clamped > 0 ? "bg-amber-500" : "bg-slate-300")}
        />
      </span>
      {label && <span className="text-[9px] font-bold text-slate-500">{label}</span>}
    </span>
  );
}

export function KeyValue({ items, columns = 2 }: { items: Array<{ label: string; value: React.ReactNode }>; columns?: number }) {
  return (
    <dl className={cn("grid gap-x-4 gap-y-1", columns === 1 ? "grid-cols-1" : columns === 3 ? "grid-cols-3" : "grid-cols-2")}>
      {items.map((item) => (
        <div key={item.label} className="min-w-0">
          <dt className="truncate text-[9px] font-black uppercase tracking-wider text-slate-400">{item.label}</dt>
          <dd className="truncate text-[11px] font-semibold text-navy-900">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
