// src/components/ui/ScreenKit.tsx
"use client";

/**
 * Shared screen chrome — the single visual language for every section.
 *
 * Before this kit each screen invented its own header/toolbar, so buttons
 * landed in random order, filters were duplicated and the spacing never
 * matched. Now EVERY screen follows one fixed, dense skeleton:
 *
 *   <ScreenShell
 *     header={{ icon, title, badge, subtitle, actions }}
 *     tabs={{ tabs, active, onChange }}
 *     toolbar={{ filters, actions }}
 *     kpis={[...]}
 *   >
 *     ...content...
 *   </ScreenShell>
 *
 * Layout rules baked in here so no screen has to remember them:
 *   · ONE control row per screen — filters left, commands right
 *   · compact header (2 lines max), compact KPI row (1 line each)
 *   · identical button sizes everywhere (btn.* variants)
 *   · the whole chrome is screen-only; print styles hide it
 */

import React from "react";

/* ------------------------------------------------------------------ */
/* Button variants                                                     */
/* ------------------------------------------------------------------ */

const BTN_BASE =
  "inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap";

export const btn = {
  primary: `${BTN_BASE} bg-brand-700 hover:bg-brand-800 text-white shadow-xs`,
  secondary: `${BTN_BASE} bg-white hover:bg-slate-100 text-navy-900 border border-slate-300`,
  ghost: `${BTN_BASE} bg-transparent hover:bg-slate-100 text-slate-600 border border-slate-300`,
  danger: `${BTN_BASE} bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200`,
  accent: `${BTN_BASE} bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200`,
  success: `${BTN_BASE} bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs`,
} as const;

export type BtnVariant = keyof typeof btn;

/* ------------------------------------------------------------------ */
/* Screen header                                                       */
/* ------------------------------------------------------------------ */

interface ScreenHeaderProps {
  icon?: React.ReactNode;
  title: string;
  /** Small pill next to the title (e.g. "Multi-Course Combiner"). */
  badge?: string;
  badgeTone?: "brand" | "emerald" | "amber" | "slate" | "rose";
  subtitle?: React.ReactNode;
  /** Primary + secondary actions, right aligned. */
  actions?: React.ReactNode;
  className?: string;
}

const BADGE_TONE: Record<string, string> = {
  brand: "bg-brand-50 text-brand-700 border-brand-200",
  emerald: "bg-emerald-50 text-emerald-700 border-emerald-200",
  amber: "bg-amber-50 text-amber-700 border-amber-200",
  slate: "bg-slate-100 text-slate-600 border-slate-200",
  rose: "bg-rose-50 text-rose-700 border-rose-200",
};

export function ScreenHeader({
  icon,
  title,
  badge,
  badgeTone = "brand",
  subtitle,
  actions,
  className = "",
}: ScreenHeaderProps) {
  return (
    <div
      className={`flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2 ${className}`}
    >
      {/* Title block */}
      <div className="flex items-center gap-2.5 min-w-0">
        {icon && (
          <span className="p-1.5 rounded-lg bg-brand-50 text-brand-700 shrink-0">
            {icon}
          </span>
        )}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm sm:text-base font-black text-navy-900 leading-tight truncate">
              {title}
            </h2>
            {badge && (
              <span
                className={`px-1.5 py-0.5 rounded-full border text-[9px] font-black uppercase tracking-wider ${BADGE_TONE[badgeTone]}`}
              >
                {badge}
              </span>
            )}
            {subtitle && (
              <span className="text-[11px] text-slate-400 truncate hidden md:inline">
                — {subtitle}
              </span>
            )}
          </div>
          {subtitle && (
            <p className="text-[11px] text-slate-400 md:hidden truncate">{subtitle}</p>
          )}
        </div>
      </div>

      {/* Actions */}
      {actions && (
        <div className="flex flex-wrap items-center gap-1.5 shrink-0">{actions}</div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Screen tabs                                                         */
/* ------------------------------------------------------------------ */

interface ScreenTabsProps {
  tabs: Array<{ key: string; label: string; count?: number; mode?: string }>;
  active: string;
  onChange: (key: string) => void;
  className?: string;
}

/**
 * Tab strip on its OWN compact row under the header — keeping it out of
 * the header row stops title and tabs from fighting for horizontal space.
 */
export function ScreenTabs({
  tabs,
  active,
  onChange,
  className = "",
}: ScreenTabsProps) {
  const activeTab = tabs.find((t) => t.key === active) ?? tabs[0];

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-2 px-2 py-1.5 rounded-lg border border-slate-200 bg-slate-50/70 ${className}`}
    >
      <div className="flex flex-wrap items-center gap-1">
        {tabs.map((t) => {
          const isActive = t.key === active;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => onChange(t.key)}
              aria-current={isActive ? "page" : undefined}
              className={`px-3 py-1 rounded-md text-[11px] font-bold transition border ${
                isActive
                  ? "bg-brand-700 text-white border-brand-700 shadow-xs"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100 hover:text-navy-900"
              }`}
            >
              {t.label}
              {typeof t.count === "number" && ` (${t.count})`}
            </button>
          );
        })}
      </div>
      {activeTab?.mode && (
        <div className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-500">
          <span className="h-1.5 w-1.5 rounded-full bg-brand-700" />
          <span>Submenu Mode:</span>
          <span className="text-brand-700 font-bold uppercase">{activeTab.mode}</span>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Toolbar — one row: filters left, commands right                     */
/* ------------------------------------------------------------------ */

interface ToolbarProps {
  /** Scope filters — what the operator is looking at. */
  filters?: React.ReactNode;
  /** Alias for `filters`; kept for convenience. */
  children?: React.ReactNode;
  /** Commands — what the operator can do. */
  actions?: React.ReactNode;
  className?: string;
}

/**
 * The ONE control row of a screen.
 *
 * Left  → scope filters (what the operator is looking at)
 * Right → commands (what the operator can do)
 *
 * The two groups NEVER interleave: filters always come first, commands are
 * pushed to the far right with `ml-auto`. When the screen is too narrow the
 * command group simply drops to the next line (still right aligned) instead
 * of scattering buttons between the filters.
 */
export function Toolbar({
  filters,
  children,
  actions,
  className = "",
}: ToolbarProps) {
  const left = filters ?? children;
  return (
    <div
      className={`flex flex-wrap items-center gap-x-2 gap-y-1.5 p-2.5 rounded-lg border border-slate-200 bg-slate-50/70 ${className}`}
    >
      {left && (
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">{left}</div>
      )}
      {actions && (
        <div className="flex flex-wrap items-center gap-1.5 ml-auto shrink-0">
          {actions}
        </div>
      )}
    </div>
  );
}

/**
 * A labelled cluster of controls inside a toolbar, so a long filter row
 * reads as "Period ▸ All Today Week …" instead of an undifferentiated
 * pile of buttons. The cluster never breaks across two lines.
 */
export function ToolbarGroup({
  label,
  children,
  className = "",
}: {
  label?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex flex-nowrap items-center gap-1.5 ${className}`}>
      {label && (
        <span className="text-[9px] font-black uppercase tracking-wider text-slate-400 shrink-0">
          {label}
        </span>
      )}
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Segmented filter (All / Morning / Afternoon style)                  */
/* ------------------------------------------------------------------ */

interface SegmentedProps<T extends string> {
  label?: string;
  value: T;
  options: Array<{ key: T; label: string; tone?: "brand" | "amber" }>;
  onChange: (value: T) => void;
}

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: SegmentedProps<T>) {
  return (
    <div className="flex items-center gap-1.5">
      {label && (
        <span className="text-[9px] font-black uppercase tracking-wider text-slate-400 shrink-0">
          {label}
        </span>
      )}
      <div className="flex flex-wrap items-center gap-1">
        {options.map((o) => {
          const active = o.key === value;
          const tone =
            o.tone === "amber"
              ? "bg-amber-400 text-slate-950 border-amber-500"
              : "bg-brand-700 text-white border-brand-700";
          return (
            <button
              key={o.key}
              type="button"
              onClick={() => onChange(o.key)}
              className={`px-2 py-1 rounded-md text-[11px] font-bold border transition ${
                active ? tone : "bg-white text-slate-600 border-slate-300 hover:bg-slate-100"
              }`}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Field (search / date / number input inside a toolbar)               */
/* ------------------------------------------------------------------ */

interface FieldProps {
  icon?: React.ReactNode;
  label?: string;
  children: React.ReactNode;
  className?: string;
}

export function Field({ icon, label, children, className = "" }: FieldProps) {
  return (
    <label
      className={`flex items-center gap-1.5 px-2 py-1 rounded-lg bg-white border border-slate-300 text-xs text-slate-600 ${className}`}
    >
      {icon && <span className="text-slate-400 shrink-0">{icon}</span>}
      {label && (
        <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 shrink-0">
          {label}
        </span>
      )}
      {children}
    </label>
  );
}

/* ------------------------------------------------------------------ */
/* KPI strip — compact, one line per card                              */
/* ------------------------------------------------------------------ */

interface Kpi {
  label: string;
  value: React.ReactNode;
  hint?: string;
  icon?: React.ReactNode;
  tone?: "slate" | "brand" | "emerald" | "amber" | "rose" | "violet";
}

const KPI_TONE: Record<string, string> = {
  slate: "bg-white border-slate-200",
  brand: "bg-brand-50 border-brand-200",
  emerald: "bg-emerald-50 border-emerald-200",
  amber: "bg-amber-50 border-amber-200",
  rose: "bg-rose-50 border-rose-200",
  violet: "bg-violet-50 border-violet-200",
};

const KPI_VALUE_TONE: Record<string, string> = {
  slate: "text-navy-900",
  brand: "text-brand-700",
  emerald: "text-emerald-700",
  amber: "text-amber-700",
  rose: "text-rose-700",
  violet: "text-violet-700",
};

export function KpiStrip({
  items,
  className = "",
}: {
  items: Kpi[];
  className?: string;
}) {
  return (
    <div
      className={`grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-2 ${className}`}
    >
      {items.map((k) => {
        const tone = k.tone ?? "slate";
        return (
          <div
            key={k.label}
            className={`px-3 py-1.5 rounded-lg border shadow-xs flex items-center justify-between gap-2 ${KPI_TONE[tone]}`}
          >
            <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider truncate flex items-center gap-1">
              {k.icon}
              {k.label}
            </span>
            <div
              className={`text-sm font-black font-mono shrink-0 ${KPI_VALUE_TONE[tone]}`}
            >
              {k.value}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Section card — a titled block of content                            */
/* ------------------------------------------------------------------ */

interface SectionProps {
  title?: string;
  icon?: React.ReactNode;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}

export function Section({
  title,
  icon,
  subtitle,
  actions,
  children,
  className = "",
  bodyClassName = "p-3",
}: SectionProps) {
  return (
    <section
      className={`rounded-lg border border-slate-200 bg-white shadow-sm overflow-hidden ${className}`}
    >
      {(title || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 border-b border-slate-200 bg-slate-50/60">
          <div className="flex items-center gap-2 min-w-0">
            {icon && <span className="text-brand-600 shrink-0">{icon}</span>}
            <div className="min-w-0">
              <h3 className="text-[11px] font-black uppercase tracking-wider text-navy-900 truncate">
                {title}
              </h3>
              {subtitle && (
                <p className="text-[10px] text-slate-400 truncate">{subtitle}</p>
              )}
            </div>
          </div>
          {actions && (
            <div className="flex flex-wrap items-center gap-1.5 shrink-0">{actions}</div>
          )}
        </div>
      )}
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Screen shell — the fixed skeleton every screen uses                 */
/* ------------------------------------------------------------------ */

interface ScreenShellProps {
  header: ScreenHeaderProps;
  tabs?: ScreenTabsProps;
  toolbar?: ToolbarProps;
  kpis?: Kpi[];
  children?: React.ReactNode;
  className?: string;
}

/**
 * The one place the screen skeleton is defined. Screens that use this
 * component automatically share the same header height, control row,
 * KPI density and vertical rhythm — no more "options placed anywhere".
 */
export function ScreenShell({
  header,
  tabs,
  toolbar,
  kpis,
  children,
  className = "",
}: ScreenShellProps) {
  return (
    <div className={`space-y-2.5 w-full ${className}`}>
      <div className="print:hidden">
        <ScreenHeader {...header} />
      </div>
      {tabs && (
        <div className="print:hidden">
          <ScreenTabs {...tabs} />
        </div>
      )}
      {toolbar && (
        <div className="print:hidden">
          <Toolbar {...toolbar} />
        </div>
      )}
      {kpis && kpis.length > 0 && (
        <div className="print:hidden">
          <KpiStrip items={kpis} />
        </div>
      )}
      {children}
    </div>
  );
}
