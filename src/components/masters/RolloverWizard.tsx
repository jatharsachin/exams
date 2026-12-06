// src/components/masters/RolloverWizard.tsx
"use client";

/**
 * Academic-year rollover wizard (D6).
 *
 * Preview first (dry run), then apply. Masters are CLONED into the new year
 * and students are promoted by class mapping; graduates are flagged. The old
 * year is never modified.
 */

import { useState } from "react";
import { ArrowRight, CheckCircle2, Loader2, RotateCcw, X } from "lucide-react";
import { getRepository } from "@/data";
import { useRepositoryQuery } from "@/data/hooks";
import {
  rolloverAcademicYear,
  type RolloverPlan,
} from "@/data/masters";

function parsePromotion(text: string): Record<string, string> {
  const map: Record<string, string> = {};
  for (const line of text.split("\n")) {
    const [from, to] = line.split("=").map((s) => s.trim());
    if (from && to) map[from] = to;
  }
  return map;
}

export default function RolloverWizard({
  onClose,
  onApplied,
}: {
  onClose: () => void;
  onApplied?: () => void;
}) {
  const yearsPage = useRepositoryQuery("academicYear", {
    sort: { field: "label", direction: "desc" },
    limit: 100,
  });
  const [fromYear, setFromYear] = useState("");
  const [toYear, setToYear] = useState("");
  const [effectiveFrom, setEffectiveFrom] = useState("");
  const [promotionText, setPromotionText] = useState("FY-BSC=SY-BSC\nSY-BSC=TY-BSC");
  const [graduateText, setGraduateText] = useState("TY-BSC");
  const [plan, setPlan] = useState<RolloverPlan | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [applied, setApplied] = useState(false);

  const years = (yearsPage?.rows ?? []).map((row) => String(row.label));

  const run = async (dryRun: boolean) => {
    setBusy(true);
    setError(null);
    try {
      const result = await rolloverAcademicYear(getRepository(), {
        fromYear,
        toYear,
        effectiveFrom: effectiveFrom || undefined,
        classPromotion: parsePromotion(promotionText),
        graduateClasses: graduateText
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        dryRun,
        actor: { name: "Exam Clerk", role: "Exam Clerk" },
      });
      setPlan(result);
      if (!dryRun && result.problems.length === 0) setApplied(true);
      if (!dryRun) onApplied?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-black text-navy-900 flex items-center gap-1.5">
              <RotateCcw size={15} className="text-brand-700" />
              Academic-year rollover
            </h3>
            <p className="text-[10px] text-slate-500">
              Preview first. Masters are cloned; the old year is never touched.
            </p>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X size={16} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[11px] text-red-800">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <label className="text-[11px] font-bold text-slate-600">
              From year
              <input
                list="rollover-years"
                value={fromYear}
                onChange={(e) => setFromYear(e.target.value)}
                placeholder="2026-2027"
                className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-normal"
              />
            </label>
            <label className="text-[11px] font-bold text-slate-600">
              To year
              <input
                list="rollover-years"
                value={toYear}
                onChange={(e) => setToYear(e.target.value)}
                placeholder="2027-2028"
                className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-normal"
              />
            </label>
            <label className="text-[11px] font-bold text-slate-600">
              Rates effective from
              <input
                type="date"
                value={effectiveFrom}
                onChange={(e) => setEffectiveFrom(e.target.value)}
                className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-normal"
              />
            </label>
          </div>
          <datalist id="rollover-years">
            {years.map((year) => (
              <option key={year} value={year} />
            ))}
          </datalist>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <label className="text-[11px] font-bold text-slate-600">
              Class promotion (old=new per line)
              <textarea
                rows={3}
                value={promotionText}
                onChange={(e) => setPromotionText(e.target.value)}
                className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-mono font-normal"
              />
            </label>
            <label className="text-[11px] font-bold text-slate-600">
              Graduating classes (comma separated)
              <textarea
                rows={3}
                value={graduateText}
                onChange={(e) => setGraduateText(e.target.value)}
                className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-mono font-normal"
              />
            </label>
          </div>

          {plan && (
            <div className="rounded-xl border border-slate-200 overflow-hidden">
              <div className="px-3 py-2 bg-slate-50 text-[11px] font-black text-navy-900 flex items-center justify-between">
                <span>{plan.dryRun ? "Preview" : applied ? "Applied" : "Result"}</span>
                <span className="text-[10px] font-normal text-slate-500">
                  {plan.fromYear} <ArrowRight size={10} className="inline" /> {plan.toYear}
                </span>
              </div>
              <div className="divide-y divide-slate-50">
                {plan.entities.map((entity) => (
                  <div key={entity.entity} className="px-3 py-1.5 text-[11px] flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-700">{entity.label}</span>
                    <span className="text-slate-500">
                      clone {entity.toClone} · skip {entity.skipped}
                    </span>
                  </div>
                ))}
                <div className="px-3 py-1.5 text-[11px] flex items-center justify-between">
                  <span className="font-bold text-slate-700">Students promote</span>
                  <span>{plan.studentsToPromote}</span>
                </div>
                <div className="px-3 py-1.5 text-[11px] flex items-center justify-between">
                  <span className="font-bold text-slate-700">Students graduate</span>
                  <span>{plan.studentsGraduating}</span>
                </div>
                <div className="px-3 py-1.5 text-[11px] flex items-center justify-between">
                  <span className="font-bold text-slate-700">Students unchanged</span>
                  <span>{plan.studentsUnchanged}</span>
                </div>
              </div>
              {plan.problems.length > 0 && (
                <div className="px-3 py-2 bg-amber-50 text-[10px] text-amber-800 space-y-0.5">
                  {plan.problems.map((problem, i) => (
                    <p key={i}>• {problem}</p>
                  ))}
                </div>
              )}
              {plan.entities.some((e) => e.conflicts.length) && (
                <div className="px-3 py-2 bg-slate-50 text-[10px] text-slate-500 space-y-0.5">
                  {plan.entities.flatMap((e) => e.conflicts).slice(0, 6).map((conflict, i) => (
                    <p key={i}>• {conflict}</p>
                  ))}
                </div>
              )}
            </div>
          )}

          {applied && (
            <div className="rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-[11px] text-green-800 flex items-center gap-1.5">
              <CheckCircle2 size={13} /> Rollover applied. Old year records are unchanged.
            </div>
          )}
        </div>

        <div className="px-5 py-3 border-t border-slate-100 bg-slate-50 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-600"
          >
            Close
          </button>
          <button
            type="button"
            disabled={busy || !fromYear || !toYear}
            onClick={() => void run(true)}
            className="px-3 py-1.5 rounded-lg border border-brand-200 text-brand-700 text-xs font-bold disabled:opacity-50 flex items-center gap-1.5"
          >
            {busy ? <Loader2 size={13} className="animate-spin" /> : null}
            Preview (dry run)
          </button>
          <button
            type="button"
            disabled={busy || !plan || !plan.dryRun || plan.problems.length > 0}
            onClick={() => void run(false)}
            className="px-3 py-1.5 rounded-lg bg-brand-700 hover:bg-brand-800 text-white text-xs font-bold disabled:opacity-50"
          >
            Apply rollover
          </button>
        </div>
      </div>
    </div>
  );
}
