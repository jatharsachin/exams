// src/ui/layout.tsx
"use client";

/** Page-level layout pieces of the SPPU EMS design system. */

import React from "react";
import {
  AlertTriangle,
  ChevronRight,
  MoreHorizontal,
  RefreshCw,
} from "lucide-react";
import { Badge, Button, cn } from "./primitives";

export function Breadcrumbs({
  items,
}: {
  items: Array<{ label: string; onClick?: () => void }>;
}) {
  return (
    <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-0.5 text-[10px] text-slate-400">
      {items.map((item, index) => (
        <span key={`${item.label}-${index}`} className="flex items-center gap-0.5">
          {index > 0 && <ChevronRight size={10} aria-hidden />}
          {item.onClick ? (
            <button type="button" onClick={item.onClick} className="font-semibold hover:text-brand-700">
              {item.label}
            </button>
          ) : (
            <span className={index === items.length - 1 ? "font-bold text-slate-600" : ""}>
              {item.label}
            </span>
          )}
        </span>
      ))}
    </nav>
  );
}

export interface PageHeaderProps {
  title: string;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  badge?: React.ReactNode;
  breadcrumbs?: Array<{ label: string; onClick?: () => void }>;
  primaryAction?: React.ReactNode;
  overflowMenu?: React.ReactNode;
  className?: string;
}

export function PageHeader({
  title,
  subtitle,
  icon,
  badge,
  breadcrumbs,
  primaryAction,
  overflowMenu,
  className,
}: PageHeaderProps) {
  return (
    <header className={cn("flex flex-col gap-1.5 border-b border-slate-200 pb-2", className)}>
      {breadcrumbs && breadcrumbs.length > 0 && <Breadcrumbs items={breadcrumbs} />}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-2">
          {icon && (
            <span className="mt-0.5 shrink-0 rounded-lg bg-brand-50 p-1.5 text-brand-700">{icon}</span>
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-base font-black leading-tight text-navy-900 sm:text-lg">
                {title}
              </h1>
              {badge}
            </div>
            {subtitle && <p className="mt-0.5 text-[11px] text-slate-500">{subtitle}</p>}
          </div>
        </div>
        {(primaryAction || overflowMenu) && (
          <div className="flex shrink-0 items-center gap-1.5">
            {primaryAction}
            {overflowMenu}
          </div>
        )}
      </div>
    </header>
  );
}

/** Overflow menu used in PageHeader (closes on outside click). */
export function OverflowMenu({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <Button
        variant="ghost"
        size="sm"
        aria-label="More actions"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <MoreHorizontal size={14} />
      </Button>
      {open && (
        <div className="absolute right-0 top-full z-40 mt-1 min-w-44 rounded-lg border border-slate-200 bg-white p-1 shadow-xl">
          {children}
        </div>
      )}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  message,
  action,
}: {
  icon?: React.ReactNode;
  title?: string;
  message: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white px-4 py-10 text-center">
      {icon && <span className="rounded-full bg-slate-100 p-2.5 text-slate-400">{icon}</span>}
      {title && <p className="text-sm font-black text-navy-900">{title}</p>}
      <p className="max-w-md text-[11px] text-slate-500">{message}</p>
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = "Something went wrong",
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div role="alert" className="flex flex-col items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-8 text-center">
      <AlertTriangle size={20} className="text-rose-600" />
      <p className="text-sm font-black text-rose-900">{title}</p>
      <p className="max-w-lg text-[11px] text-rose-800">{message}</p>
      {onRetry && (
        <Button variant="danger" size="sm" onClick={onRetry}>
          <RefreshCw size={12} /> Try again
        </Button>
      )}
    </div>
  );
}

export type StepStatus = "done" | "current" | "blocked" | "pending";

export interface Step {
  key: string;
  label: string;
  detail?: string;
  status: StepStatus;
}

const STEP_STYLES: Record<StepStatus, string> = {
  done: "border-emerald-300 bg-emerald-50 text-emerald-800",
  current: "border-brand-500 bg-brand-50 text-brand-900 ring-2 ring-brand-200",
  blocked: "border-rose-300 bg-rose-50 text-rose-800",
  pending: "border-slate-200 bg-white text-slate-500",
};

export function Stepper({
  steps,
  active,
  onSelect,
  orientation = "horizontal",
}: {
  steps: Step[];
  active?: string;
  onSelect?: (key: string) => void;
  orientation?: "horizontal" | "vertical";
}) {
  return (
    <ol
      className={cn(
        "flex gap-1.5",
        orientation === "vertical" ? "flex-col" : "flex-wrap"
      )}
    >
      {steps.map((step, index) => {
        const Tag = onSelect ? "button" : "li";
        return (
          <Tag
            key={step.key}
            {...(onSelect ? { type: "button" as const, onClick: () => onSelect(step.key) } : {})}
            aria-current={step.key === active ? "step" : undefined}
            className={cn(
              "flex min-w-0 items-center gap-1.5 rounded-lg border px-2 py-1 text-left text-[10px] font-bold transition",
              STEP_STYLES[step.status],
              onSelect && "hover:brightness-95"
            )}
          >
            <span
              className={cn(
                "flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[9px] font-black",
                step.status === "done"
                  ? "bg-emerald-600 text-white"
                  : step.status === "current"
                    ? "bg-brand-700 text-white"
                    : step.status === "blocked"
                      ? "bg-rose-600 text-white"
                      : "bg-slate-200 text-slate-500"
              )}
            >
              {step.status === "done" ? "✓" : index + 1}
            </span>
            <span className="min-w-0">
              <span className="block truncate">{step.label}</span>
              {step.detail && (
                <span className="block truncate text-[8px] font-semibold opacity-70">
                  {step.detail}
                </span>
              )}
            </span>
          </Tag>
        );
      })}
    </ol>
  );
}

export function Timeline({
  entries,
}: {
  entries: Array<{
    id: string;
    title: React.ReactNode;
    detail?: React.ReactNode;
    at?: string;
    tone?: "neutral" | "success" | "warning" | "danger";
  }>;
}) {
  const dot: Record<string, string> = {
    neutral: "bg-slate-300",
    success: "bg-emerald-500",
    warning: "bg-amber-500",
    danger: "bg-rose-500",
  };
  return (
    <ol className="relative space-y-2 border-l border-slate-200 pl-3">
      {entries.map((entry) => (
        <li key={entry.id} className="relative">
          <span
            className={cn(
              "absolute -left-[17px] top-1 h-2 w-2 rounded-full ring-2 ring-white",
              dot[entry.tone ?? "neutral"]
            )}
          />
          <div className="flex flex-wrap items-baseline justify-between gap-1">
            <p className="text-[11px] font-bold text-navy-900">{entry.title}</p>
            {entry.at && <span className="font-mono text-[9px] text-slate-400">{entry.at}</span>}
          </div>
          {entry.detail && <div className="text-[10px] text-slate-500">{entry.detail}</div>}
        </li>
      ))}
    </ol>
  );
}

export function BadgeLine({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-wrap items-center gap-1">{children}</div>;
}

export { Badge };
