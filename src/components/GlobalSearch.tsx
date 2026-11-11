// src/components/GlobalSearch.tsx
"use client";

/**
 * Global command palette (Ctrl+K).
 *
 * Searches across everything the exam cell owns — candidates (PRN / name),
 * staff, subjects, principal's orders, grievances and timetable papers — and
 * jumps straight to the record. This is the working equivalent of the quick
 * search every college ERP ships with.
 */

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Search,
  Users,
  User,
  BookOpen,
  ScrollText,
  MessageSquareWarning,
  CalendarCheck,
  CornerDownLeft,
} from "lucide-react";
import { safeLower, safeStr } from "@/lib/safe";

export interface SearchRecord {
  id: string;
  kind: "student" | "staff" | "subject" | "order" | "grievance" | "paper";
  title: string;
  subtitle: string;
  /** Screen to open when the record is picked. */
  target: string;
  /** Extra payload (e.g. the PRN for the student services screen). */
  payload?: string;
}

interface Props {
  isOpen: boolean;
  query: string;
  onQueryChange: (query: string) => void;
  records: SearchRecord[];
  onSelect: (record: SearchRecord) => void;
  onClose: () => void;
}

const KIND_META: Record<
  SearchRecord["kind"],
  { label: string; icon: React.ElementType; cls: string }
> = {
  student: { label: "Candidates", icon: Users, cls: "text-brand-700 bg-brand-50 border-brand-200" },
  staff: { label: "Staff", icon: User, cls: "text-amber-700 bg-amber-50 border-amber-200" },
  subject: { label: "Subjects", icon: BookOpen, cls: "text-emerald-700 bg-emerald-50 border-emerald-200" },
  order: { label: "Principal's Orders", icon: ScrollText, cls: "text-violet-700 bg-violet-50 border-violet-200" },
  grievance: { label: "Grievances", icon: MessageSquareWarning, cls: "text-rose-700 bg-rose-50 border-rose-200" },
  paper: { label: "Timetable Papers", icon: CalendarCheck, cls: "text-sky-700 bg-sky-50 border-sky-200" },
};

export default function GlobalSearch({
  isOpen,
  query,
  onQueryChange,
  records,
  onSelect,
  onClose,
}: Props) {
  const [cursor, setCursor] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const results = useMemo(() => {
    const q = safeLower(query).trim();
    if (!q) return records.slice(0, 12);
    return records
      .filter((r) =>
        `${safeLower(r.title)} ${safeLower(r.subtitle)} ${safeLower(r.kind)}`
          .includes(q)
      )
      .slice(0, 40);
  }, [records, query]);

  useEffect(() => {
    if (!isOpen) return;
    const t = setTimeout(() => inputRef.current?.focus(), 30);
    return () => clearTimeout(t);
  }, [isOpen]);

  if (!isOpen) return null;

  // The cursor is clamped instead of reset in an effect (a state update inside
  // an effect triggers a cascading render).
  const activeIndex = results.length === 0 ? 0 : Math.max(0, Math.min(cursor, results.length - 1));

  const grouped = results.reduce<Record<string, SearchRecord[]>>((acc, r) => {
    (acc[r.kind] ||= []).push(r);
    return acc;
  }, {});

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setCursor((c) => Math.min(c + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setCursor((c) => Math.max(c - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const rec = results[activeIndex];
      if (rec) onSelect(rec);
    }
  };

  let flatIndex = -1;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[80] bg-black/50 backdrop-blur-sm flex items-start justify-center p-4 pt-[8vh]"
      role="dialog"
      aria-modal="true"
      aria-label="Global search"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden animate-fadeIn"
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-200">
          <Search size={18} className="text-brand-700 shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Search PRN, candidate, staff, subject, order no, grievance..."
            className="flex-1 bg-transparent outline-none text-sm text-navy-900 placeholder-slate-400"
          />
          <kbd className="px-1.5 py-0.5 rounded border border-slate-300 bg-slate-50 text-[10px] font-bold text-slate-500">
            ESC
          </kbd>
        </div>

        <div className="max-h-[52vh] overflow-y-auto">
          {results.length === 0 ? (
            <div className="p-8 text-center text-slate-400 text-xs">
              No match for &quot;{safeStr(query)}&quot;.
            </div>
          ) : (
            Object.entries(grouped).map(([kind, items]) => {
              const meta = KIND_META[kind as SearchRecord["kind"]];
              const Icon = meta.icon;
              return (
                <div key={kind} className="py-1">
                  <div className="px-4 py-1 text-[10px] font-black uppercase tracking-wider text-slate-400">
                    {meta.label}
                  </div>
                  {items.map((r) => {
                    flatIndex += 1;
                    const active = flatIndex === activeIndex;
                    const myIndex = flatIndex;
                    return (
                      <button
                        key={r.id}
                        onClick={() => onSelect(r)}
                        onMouseEnter={() => setCursor(myIndex)}
                        className={`w-full flex items-center gap-3 px-4 py-2 text-left transition ${
                          active ? "bg-brand-50" : "hover:bg-slate-50"
                        }`}
                      >
                        <span
                          className={`p-1.5 rounded-lg border shrink-0 ${meta.cls}`}
                        >
                          <Icon size={14} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-xs font-bold text-navy-900 truncate">
                            {r.title}
                          </span>
                          <span className="block text-[11px] text-slate-500 truncate">
                            {r.subtitle}
                          </span>
                        </span>
                        {active && (
                          <span className="text-[10px] font-bold text-brand-700 flex items-center gap-1 shrink-0">
                            <CornerDownLeft size={12} /> open
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              );
            })
          )}
        </div>

        <div className="px-4 py-2 border-t border-slate-200 bg-slate-50 flex items-center gap-4 text-[10px] font-bold text-slate-500">
          <span>↑↓ navigate</span>
          <span>↵ open</span>
          <span>esc close</span>
          <span className="ml-auto">{results.length} result(s)</span>
        </div>
      </div>
    </div>
  );
}
