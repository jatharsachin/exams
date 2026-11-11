// src/components/sections/evaluation/RemunerationSection.tsx
"use client";

/**
 * Remuneration & Billing — the money position before printing.
 *
 * Shows the whole claim position (staff, duties, remuneration, TA/DA, payable)
 * broken down by cadre and role, and opens the formal A4 statement for
 * printing. The numbers come from the same engine the printed bill uses, so
 * the screen and the paper can never disagree.
 */

import React, { useMemo, useState } from "react";
import { IndianRupee, Printer, FileText, Users, CalendarCheck } from "lucide-react";
import {
  DutyAssignmentRecord,
  MasterStaff,
  RemunerationRateMaster,
} from "@/lib/sample-data";
import { computeRemunerationSummary } from "@/lib/remuneration";

interface Props {
  staff: MasterStaff[];
  dutyAssignments: DutyAssignmentRecord[];
  remunerationRates: RemunerationRateMaster[];
  academicYear: string;
  sessionName: string;
  examDate: string;
  slot: string;
  onOpenBill: () => void;
}

const CADRE_LABEL: Record<string, string> = {
  TEACHING: "Teaching Staff",
  NON_TEACHING: "Non-Teaching Staff",
  ADMINISTRATIVE: "Administrative Staff",
};

export default function RemunerationSection({
  staff,
  dutyAssignments,
  remunerationRates,
  academicYear,
  sessionName,
  examDate,
  slot,
  onOpenBill,
}: Props) {
  const [cadre, setCadre] = useState<"ALL" | "TEACHING" | "NON_TEACHING">("ALL");

  const summary = useMemo(
    () => computeRemunerationSummary(staff, dutyAssignments, remunerationRates),
    [staff, dutyAssignments, remunerationRates]
  );

  const visibleRows = useMemo(
    () =>
      summary.rows.filter((r) => {
        if (cadre === "ALL") return true;
        if (cadre === "TEACHING") return r.category === "TEACHING";
        return r.category !== "TEACHING";
      }),
    [summary.rows, cadre]
  );

  const visibleTotal = visibleRows.reduce((s, r) => s + r.totalPayable, 0);

  const cards = [
    {
      label: "Staff on Claim",
      value: `${summary.totals.staff}`,
      hint: `${summary.totals.duties} duty session(s)`,
      icon: Users,
      tone: "text-brand-700 bg-brand-50 border-brand-200",
    },
    {
      label: "Remuneration",
      value: `₹${summary.totals.remuneration.toLocaleString("en-IN")}`,
      hint: "session charges",
      icon: IndianRupee,
      tone: "text-emerald-700 bg-emerald-50 border-emerald-200",
    },
    {
      label: "TA / DA",
      value: `₹${(summary.totals.ta + summary.totals.da).toLocaleString("en-IN")}`,
      hint: `TA ₹${summary.totals.ta.toLocaleString("en-IN")} · DA ₹${summary.totals.da.toLocaleString("en-IN")}`,
      icon: CalendarCheck,
      tone: "text-amber-700 bg-amber-50 border-amber-200",
    },
    {
      label: "Total Payable",
      value: `₹${summary.totals.payable.toLocaleString("en-IN")}`,
      hint: `${sessionName} · AY ${academicYear}`,
      icon: IndianRupee,
      tone: "text-violet-700 bg-violet-50 border-violet-200",
    },
  ];

  return (
    <div className="space-y-4 animate-fadeIn">
      <div className="p-5 rounded-xl border border-slate-200 bg-white space-y-4 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-brand-50 text-brand-700">
              <IndianRupee size={22} />
            </div>
            <div>
              <h2 className="text-base font-black text-navy-900">
                Remuneration &amp; Billing
              </h2>
              <p className="text-xs text-slate-500 max-w-2xl">
                Duty-based honorarium for the supervisory and conduct staff —
                {sessionName} (AY {academicYear}) · {examDate} · {slot}
              </p>
            </div>
          </div>
          <button
            onClick={onOpenBill}
            className="px-4 py-2.5 rounded-xl bg-brand-700 hover:bg-brand-800 text-white text-xs font-black flex items-center gap-1.5 transition self-start"
          >
            <Printer size={14} />
            Open Formal Statement (A4)
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {cards.map((c) => (
            <div key={c.label} className={`p-3.5 rounded-xl border shadow-xs ${c.tone}`}>
              <div className="flex items-center gap-1.5 mb-1">
                <c.icon size={13} />
                <span className="text-[10px] uppercase font-bold tracking-wider opacity-80">
                  {c.label}
                </span>
              </div>
              <div className="text-lg font-black font-mono">{c.value}</div>
              <div className="text-[10px] opacity-70 mt-0.5">{c.hint}</div>
            </div>
          ))}
        </div>

        {/* Cadre split */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {(["TEACHING", "NON_TEACHING", "ADMINISTRATIVE"] as const).map((c) => (
            <div key={c} className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                {CADRE_LABEL[c]}
              </p>
              <p className="text-sm font-black text-navy-900 font-mono">
                ₹{summary.byCadre[c].toLocaleString("en-IN")}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Role-wise breakdown */}
        <div className="lg:col-span-1 rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200">
            <h3 className="text-sm font-bold text-navy-900 flex items-center gap-2">
              <FileText size={14} className="text-brand-700" />
              Role-wise Breakdown
            </h3>
          </div>
          {summary.byRole.length === 0 ? (
            <div className="p-8 text-center text-slate-400 text-xs">
              No duty assignments yet — allocate the roster first.
            </div>
          ) : (
            <table className="w-full text-xs">
              <thead className="bg-slate-50">
                <tr className="border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px] tracking-wider">
                  <th className="py-2.5 px-3 text-left">Role</th>
                  <th className="py-2.5 px-3 text-right">Staff</th>
                  <th className="py-2.5 px-3 text-right">Duties</th>
                  <th className="py-2.5 px-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {summary.byRole.map((r) => (
                  <tr key={r.roleCode} className="border-b border-slate-100">
                    <td className="py-2 px-3 font-bold text-navy-900">{r.roleTitle}</td>
                    <td className="py-2 px-3 text-right font-mono">{r.staffCount}</td>
                    <td className="py-2 px-3 text-right font-mono">{r.duties}</td>
                    <td className="py-2 px-3 text-right font-mono font-black text-brand-700">
                      ₹{r.amount.toLocaleString("en-IN")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Staff-wise detail */}
        <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-navy-900">Staff-wise Claim</h3>
            <div className="flex items-center gap-1.5">
              {(
                [
                  { key: "ALL", label: "All" },
                  { key: "TEACHING", label: "Teaching" },
                  { key: "NON_TEACHING", label: "Non-Teaching" },
                ] as Array<{ key: typeof cadre; label: string }>
              ).map((c) => (
                <button
                  key={c.key}
                  onClick={() => setCadre(c.key)}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-black border transition ${
                    cadre === c.key
                      ? "bg-brand-700 text-white border-brand-700"
                      : "bg-white text-slate-600 border-slate-300 hover:bg-slate-50"
                  }`}
                >
                  {c.label}
                </button>
              ))}
              <span className="text-[11px] font-black text-navy-900 ml-2">
                ₹{visibleTotal.toLocaleString("en-IN")}
              </span>
            </div>
          </div>
          <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 sticky top-0">
                <tr className="border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px] tracking-wider">
                  <th className="py-2.5 px-3 text-left">Emp Code</th>
                  <th className="py-2.5 px-3 text-left">Name</th>
                  <th className="py-2.5 px-3 text-left">Role</th>
                  <th className="py-2.5 px-3 text-right">Duties</th>
                  <th className="py-2.5 px-3 text-right">Rate</th>
                  <th className="py-2.5 px-3 text-right">TA/DA</th>
                  <th className="py-2.5 px-3 text-right">Payable</th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((r) => (
                  <tr key={r.id} className="border-b border-slate-100 hover:bg-slate-50/60">
                    <td className="py-2 px-3 font-mono text-slate-600">{r.employeeCode}</td>
                    <td className="py-2 px-3 font-bold text-navy-900">
                      {r.fullName}
                      {r.isExternal && (
                        <span className="ml-1 text-[9px] font-black text-rose-700">[Ext]</span>
                      )}
                    </td>
                    <td className="py-2 px-3 text-slate-600">{r.roleTitle}</td>
                    <td className="py-2 px-3 text-right font-mono">{r.dutyCount}</td>
                    <td className="py-2 px-3 text-right font-mono">₹{r.rate}</td>
                    <td className="py-2 px-3 text-right font-mono text-slate-600">
                      ₹{(r.ta + r.da).toLocaleString("en-IN")}
                    </td>
                    <td className="py-2 px-3 text-right font-mono font-black text-brand-700">
                      ₹{r.totalPayable.toLocaleString("en-IN")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
