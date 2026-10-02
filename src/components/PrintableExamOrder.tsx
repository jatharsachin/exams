// src/components/PrintableExamOrder.tsx
"use client";

import React from "react";
import { Printer, X } from "lucide-react";
import { CollegeProfile, ExamOrderRecord } from "@/lib/sample-data";
import { orderTypeLabel } from "@/lib/exam-order-utils";

interface Props {
  order: ExamOrderRecord;
  collegeProfile: CollegeProfile;
  onClose?: () => void;
  isInline?: boolean;
}

export default function PrintableExamOrder({
  order,
  collegeProfile,
  onClose,
  isInline = false,
}: Props) {
  return (
    <div className={isInline ? "print-sheet mx-auto" : "print-sheet mx-auto"}>
      {/* Screen toolbar (never printed) */}
      {!isInline && (
        <div className="print:hidden mb-3 flex items-center justify-between gap-3 p-3 rounded-xl bg-white border border-slate-200 shadow-sm">
          <div>
            <h3 className="text-sm font-bold text-navy-900">
              Exam Order — {order.orderNo}
            </h3>
            <p className="text-[11px] text-slate-500">
              Print and obtain the Principal&apos;s signature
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
        {/* Letterhead */}
        <header className="text-center border-b-2 border-black pb-3 mb-4">
          <p className="text-[10px] font-bold tracking-widest uppercase text-gray-700">
            {collegeProfile.trustName}
          </p>
          <h1 className="text-lg font-black tracking-wide uppercase leading-tight mt-0.5">
            {collegeProfile.collegeName}
          </h1>
          <p className="text-[11px] font-semibold text-gray-700">
            {collegeProfile.location}
          </p>
          <p className="text-[10px] font-bold text-gray-800 mt-0.5">
            Center Code: {collegeProfile.centerCode} • PUNCODE:{" "}
            {collegeProfile.punCode} • Affiliated to{" "}
            {collegeProfile.affiliatedUniversity}
          </p>
        </header>

        {/* Order heading */}
        <div className="flex items-start justify-between gap-4 mb-3">
          <div>
            <h2 className="text-sm font-black uppercase tracking-wide underline">
              {orderTypeLabel(order.orderType)}
            </h2>
            <p className="text-[11px] text-gray-700 mt-0.5">
              Academic Year {order.academicYear} • {order.sessionName}
              {order.cycleName ? ` • ${order.cycleName} (${order.cycleRange})` : ""}
            </p>
          </div>
          <div className="text-right text-[11px] font-bold">
            <p>Order No.: {order.orderNo}</p>
            <p>Date: {order.orderDate}</p>
            <p className="text-gray-700 font-semibold">Place: Ale</p>
          </div>
        </div>

        {/* Subject */}
        <p className="text-[12px] font-bold mb-2">
          Subject: {order.subject} — Regd. Office examination order for the
          academic session mentioned above, issued under the authority vested in
          the undersigned by the Governing Body of the College.
        </p>

        {/* Issued-to block â€” individual duty orders go to one person */}
        {order.issuedToName && (
          <div className="border-2 border-black p-3 mb-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-gray-700 mb-1.5">
              Issued To
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-bold">
              <div>
                <span className="block text-[9px] uppercase text-gray-600 font-semibold">
                  Name
                </span>
                {order.issuedToName}
              </div>
              <div>
                <span className="block text-[9px] uppercase text-gray-600 font-semibold">
                  Designation
                </span>
                {order.issuedToRole ?? "-"}
              </div>
              <div>
                <span className="block text-[9px] uppercase text-gray-600 font-semibold">
                  Employee Code
                </span>
                {order.issuedToCode ?? "-"}
              </div>
              <div>
                <span className="block text-[9px] uppercase text-gray-600 font-semibold">
                  Phase
                </span>
                {order.cycleName ?? "-"}
              </div>
            </div>

            {order.dutyDetails && order.dutyDetails.length > 0 && (
              <table className="w-full mt-2.5 text-[11px] border border-black border-collapse">
                <thead>
                  <tr className="bg-gray-100">
                    <th className="border border-black p-1.5 text-left">Date</th>
                    <th className="border border-black p-1.5 text-left">Session</th>
                    <th className="border border-black p-1.5 text-left">
                      Block / Room
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {order.dutyDetails.map((d, i) => (
                    <tr key={i}>
                      <td className="border border-black p-1.5 font-mono">
                        {d.examDate}
                      </td>
                      <td className="border border-black p-1.5">{d.slot}</td>
                      <td className="border border-black p-1.5">
                        {d.blockNumber
                          ? `Block #${d.blockNumber}`
                          : "Centre-wide"}
                        {d.roomNumber ? ` (Room ${d.roomNumber})` : ""}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* Body */}
        <div className="text-[12px] leading-relaxed whitespace-pre-wrap border border-black p-3 min-h-[200px]">
          {order.body}
        </div>

        {/* Signature blocks */}
        <div className="grid grid-cols-2 gap-10 mt-10 text-[11px]">
          <div className="text-center">
            <div className="h-12" />
            <p className="font-black uppercase">Sd/-</p>
            <p className="font-bold">{order.issuedBy}</p>
            <p className="text-gray-700">
              Principal / Chief Conductor
              <br />
              {collegeProfile.collegeName}
            </p>
          </div>
          <div className="text-center">
            <div className="h-12" />
            <p className="font-black uppercase">Sd/-</p>
            <p className="font-bold">
              {order.countersignedBy || "College Examination Officer"}
            </p>
            <p className="text-gray-700">
              College Examination Officer
              <br />
              {collegeProfile.collegeName}
            </p>
          </div>
        </div>

        {/* Footer */}
        <footer className="mt-6 pt-2 border-t border-gray-400 text-[9px] text-gray-700 flex items-center justify-between">
          <span>
            Ref: {order.orderNo} • Status: {order.status}
          </span>
          <span>
            This is a computer generated order and is valid only with the
            signature of the issuing authority.
          </span>
        </footer>
      </article>
    </div>
  );
}