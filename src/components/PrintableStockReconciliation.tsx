// src/components/PrintableStockReconciliation.tsx
"use client";

import React from "react";
import { Printer, X } from "lucide-react";
import ReportLetterhead from "./ReportLetterhead";
import { CollegeProfile } from "@/lib/sample-data";
import { StockReconciliation } from "@/lib/stock-reconciliation";

interface Props {
  reconciliation: StockReconciliation;
  collegeProfile: CollegeProfile;
  examDate: string;
  slot: string;
  onClose?: () => void;
  isInline?: boolean;
}

/** A4 strong-room reconciliation sheet (physical stock vs recorded stock). */
export default function PrintableStockReconciliation({
  reconciliation,
  collegeProfile,
  examDate,
  slot,
  onClose,
  isInline = false,
}: Props) {
  return (
    <div className="print-sheet mx-auto">
      {!isInline && (
        <div className="print:hidden mb-3 flex items-center justify-between gap-3 p-3 rounded-xl bg-white border border-slate-200 shadow-sm">
          <div>
            <h3 className="text-sm font-bold text-navy-900">
              Strong Room Reconciliation Sheet
            </h3>
            <p className="text-[11px] text-slate-500">
              Physical stock vs recorded balance — countersign after the count
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => window.print()}
              className="px-3.5 py-1.5 rounded-xl bg-brand-700 hover:bg-brand-800 text-white text-xs font-black flex items-center gap-1.5"
            >
              <Printer size={14} /> Print
            </button>
            {onClose && (
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600"
              >
                <X size={15} />
              </button>
            )}
          </div>
        </div>
      )}

      <article className="bg-white text-black p-8 border border-slate-300 print:border-none print:p-0">
        <ReportLetterhead collegeProfile={collegeProfile} />

        <h2 className="text-center text-sm font-black tracking-widest uppercase border-2 border-black py-2 mb-3">
          Strong Room Stock Reconciliation
        </h2>

        <p className="text-[11px] text-center mb-4">
          Examination: {examDate} · {slot}
        </p>

        <table className="w-full border-collapse border border-black text-[10px] mb-4">
          <thead>
            <tr className="bg-slate-200">
              <th className="border border-black p-1.5 text-left">Item</th>
              <th className="border border-black p-1.5 text-right">Inward</th>
              <th className="border border-black p-1.5 text-right">Issued</th>
              <th className="border border-black p-1.5 text-right">Returned</th>
              <th className="border border-black p-1.5 text-right">With Staff</th>
              <th className="border border-black p-1.5 text-right">Expected</th>
              <th className="border border-black p-1.5 text-right">Recorded</th>
              <th className="border border-black p-1.5 text-right">Variance</th>
              <th className="border border-black p-1.5 text-center">Status</th>
            </tr>
          </thead>
          <tbody>
            {reconciliation.lines.length === 0 ? (
              <tr>
                <td colSpan={9} className="border border-black p-4 text-center">
                  No stock records for this session.
                </td>
              </tr>
            ) : (
              reconciliation.lines.map((l) => (
                <tr key={l.itemType}>
                  <td className="border border-black p-1.5 font-bold">{l.itemType}</td>
                  <td className="border border-black p-1.5 text-right font-mono">{l.received}</td>
                  <td className="border border-black p-1.5 text-right font-mono">{l.issued}</td>
                  <td className="border border-black p-1.5 text-right font-mono">{l.returned}</td>
                  <td className="border border-black p-1.5 text-right font-mono">{l.outWithStaff}</td>
                  <td className="border border-black p-1.5 text-right font-mono font-bold">
                    {l.expectedBalance}
                  </td>
                  <td className="border border-black p-1.5 text-right font-mono">{l.ledgerBalance}</td>
                  <td className="border border-black p-1.5 text-right font-mono font-black">
                    {l.variance > 0 ? `+${l.variance}` : l.variance}
                  </td>
                  <td className="border border-black p-1.5 text-center font-black">
                    {l.status}
                  </td>
                </tr>
              ))
            )}
            <tr className="bg-slate-100 font-black">
              <td className="border border-black p-1.5">TOTAL</td>
              <td className="border border-black p-1.5 text-right font-mono">
                {reconciliation.totalReceived}
              </td>
              <td className="border border-black p-1.5 text-right font-mono">
                {reconciliation.totalIssued}
              </td>
              <td className="border border-black p-1.5 text-right font-mono">
                {reconciliation.totalReturned}
              </td>
              <td className="border border-black p-1.5 text-right font-mono">
                {reconciliation.totalIssued - reconciliation.totalReturned}
              </td>
              <td className="border border-black p-1.5 text-right font-mono">
                {reconciliation.totalExpected}
              </td>
              <td className="border border-black p-1.5 text-right font-mono">
                {reconciliation.totalLedger}
              </td>
              <td className="border border-black p-1.5 text-right font-mono">
                {reconciliation.totalVariance > 0
                  ? `+${reconciliation.totalVariance}`
                  : reconciliation.totalVariance}
              </td>
              <td className="border border-black p-1.5 text-center">
                {reconciliation.discrepancies === 0 ? "BALANCED" : "CHECK"}
              </td>
            </tr>
          </tbody>
        </table>

        <p className="text-[10px] leading-relaxed mb-4">
          Certified that the physical stock of the strong room has been counted
          and reconciled with the inward and handover registers. Any variance
          above has been physically verified and recorded.
        </p>

        <div className="flex items-end justify-between gap-6 text-xs font-bold">
          <div className="text-center">
            <div className="h-12"></div>
            <div className="border-t border-black pt-1">Counted By (Clerk)</div>
          </div>
          <div className="text-center">
            <div className="h-12"></div>
            <div className="border-t border-black pt-1">Verified By (CEO)</div>
          </div>
          <div className="text-center">
            <div className="h-12"></div>
            <div className="border-t border-black pt-1">Principal</div>
          </div>
        </div>
      </article>
    </div>
  );
}
