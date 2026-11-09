// src/components/DatabaseHealthPanel.tsx
"use client";

/**
 * Database & Storage health — the "check the database" screen.
 *
 * Shows how the ERP storage is laid out (one store per collection with row
 * counts), the schema version, browser quota usage and the last save time.
 * Reads everything live from IndexedDB, so what you see is what is on disk.
 */

import { useEffect, useState } from "react";
import {
  Database as DatabaseIcon,
  RefreshCw,
  HardDrive,
  Rows3,
  Clock,
  Info,
} from "lucide-react";
import { getDatabaseHealth, DatabaseHealth } from "@/lib/storage-utils";

/** Human labels for every object store in the schema. */
const STORE_LABELS: Record<string, string> = {
  students: "Student Candidates (paper-wise)",
  rooms: "Classrooms & Halls",
  courses: "Courses & Degrees",
  subjects: "Exam Subjects",
  departments: "Departments",
  classes: "Classes & Divisions",
  staff: "Faculty & Staff",
  inventory: "Stationery Inventory",
  practicalMarks: "Internal / Practical Marks",
  remunerationRates: "Remuneration Rates",
  dutyAssignments: "Duty Roster Assignments",
  examTimetable: "Savitribai Phule Pune University Exam Timetable",
  paperSummary: "University Summary Statement",
  examResults: "Imported Results",
  grievances: "Exam Grievances",
  examOrders: "Principal's Orders",
  examCycles: "Exam Phases (Cycles)",
  stockReceipts: "Goods Inward Registers",
  stockIssues: "Handover Registers",
  revaluations: "Revaluation / Photocopy Forms",
  unfairMeansCases: "Unfair Means Cases",
  config: "Configuration (year, session, profile)",
};

export default function DatabaseHealthPanel() {
  const [health, setHealth] = useState<DatabaseHealth | null>(null);
  const [loading, setLoading] = useState(true);

  // Load inside the effect (state is only set after the async read resolves).
  useEffect(() => {
    let cancelled = false;
    async function readHealth() {
      const next = await getDatabaseHealth();
      if (cancelled) return;
      setHealth(next);
      setLoading(false);
    }
    void readHealth();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleRefresh = () => {
    setLoading(true);
    void getDatabaseHealth().then((next) => {
      setHealth(next);
      setLoading(false);
    });
  };

  const entityStores = (health?.stores ?? []).filter((s) => s.store !== "config");
  const configStore = (health?.stores ?? []).find((s) => s.store === "config");
  const populated = entityStores.filter((s) => s.count > 0);

  const cards = [
    {
      icon: DatabaseIcon,
      label: "Schema Version",
      value: health?.schemaVersion ? `v${health.schemaVersion}` : "—",
      hint: "per-collection stores + indexes",
    },
    {
      icon: Rows3,
      label: "Total Records",
      value:
        health?.totalRecords !== undefined
          ? health.totalRecords.toLocaleString("en-IN")
          : "—",
      hint: `${populated.length} of ${entityStores.length || 21} collections in use`,
    },
    {
      icon: HardDrive,
      label: "Browser Storage",
      value: health?.quota ? `${health.quota.usageMB} MB` : "—",
      hint: health?.quota
        ? `of ${(health.quota.quotaMB / 1024).toFixed(1)} GB allowed (IndexedDB)`
        : "quota estimate unavailable",
    },
    {
      icon: Clock,
      label: "Last Saved",
      value: health?.lastSavedAt
        ? new Date(health.lastSavedAt).toLocaleString("en-IN", {
            dateStyle: "medium",
            timeStyle: "short",
          })
        : "not yet saved",
      hint: "autosave runs 750ms after each edit",
    },
  ];

  return (
    <div className="space-y-4 animate-fadeIn">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold text-navy-900 flex items-center gap-2">
            <DatabaseIcon size={16} className="text-brand-700" />
            Database &amp; Storage
          </h3>
          <p className="text-[11px] text-slate-500 mt-0.5">
            One store per collection, indexed on PRN / subject / date —
            designed for 10,000–20,000 candidates.
          </p>
        </div>
        <button
          type="button"
          onClick={handleRefresh}
          disabled={loading}
          className="px-3.5 py-1.5 rounded-xl bg-brand-700 hover:bg-brand-800 disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5 transition"
        >
          <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
          Refresh
        </button>
      </div>

      {/* Health cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {cards.map((card) => (
          <div
            key={card.label}
            className="p-3.5 rounded-xl border border-slate-200 bg-white shadow-xs"
          >
            <div className="flex items-center gap-1.5 text-slate-400 mb-1.5">
              <card.icon size={13} />
              <span className="text-[10px] font-bold uppercase tracking-wider">
                {card.label}
              </span>
            </div>
            <p className="text-lg font-black text-navy-900 leading-tight">
              {card.value}
            </p>
            <p className="text-[10px] text-slate-400 mt-0.5">{card.hint}</p>
          </div>
        ))}
      </div>

      {/* Per-store row counts */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="px-4 py-2.5 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
          <span className="text-xs font-bold text-navy-900">
            Storage Collections ({entityStores.length + (configStore ? 1 : 0)})
          </span>
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Rows on disk
          </span>
        </div>
        {loading && !health ? (
          <div className="p-8 text-center text-xs text-slate-400">
            Reading store statistics…
          </div>
        ) : entityStores.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">
            Database not initialised yet — it is created on first save.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6">
            {entityStores.map((s) => (
              <div
                key={s.store}
                className="flex items-center justify-between px-4 py-2 border-b border-slate-50 gap-3"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-navy-900 truncate">
                    {STORE_LABELS[s.store] ?? s.store}
                  </p>
                  <p className="text-[10px] text-slate-400 font-mono truncate">
                    {s.store}
                  </p>
                </div>
                <span
                  className={`shrink-0 px-2 py-0.5 rounded-md text-[11px] font-black font-mono border ${
                    s.count > 0
                      ? "bg-brand-50 text-brand-700 border-brand-200"
                      : "bg-slate-50 text-slate-400 border-slate-200"
                  }`}
                >
                  {s.count.toLocaleString("en-IN")}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* How the engine works */}
      <div className="p-4 rounded-xl border border-brand-200 bg-brand-50/40 flex gap-3">
        <Info size={15} className="text-brand-700 shrink-0 mt-0.5" />
        <div className="text-[11px] text-slate-600 leading-relaxed space-y-1">
          <p>
            <strong className="text-navy-900">Incremental saves:</strong> an edit
            writes only the changed rows — a 20,000-candidate database does not
            get rewritten for every click.
          </p>
          <p>
            <strong className="text-navy-900">Single entry:</strong> each master
            is stored once; seating, attendance, hall tickets, marks, orders and
            reports read the same records.
          </p>
          <p>
            <strong className="text-navy-900">Backup:</strong> export a full JSON
            from the toolbar (Import / Export Backup) before major migrations.
          </p>
        </div>
      </div>
    </div>
  );
}
