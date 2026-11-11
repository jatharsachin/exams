// src/components/sections/services/ResultInwardSection.tsx
"use client";

/**
 * Result inward RECORD register.
 *
 * Savitribai Phule Pune University declares results itself — the college only records WHICH results
 * have reached it. A candidate-paper shows RECEIVED when its PRN exists in
 * the imported Savitribai Phule Pune University result sheet, otherwise PENDING. Importing the sheet
 * (Savitribai Phule Pune University Results screen) clears Pending rows automatically.
 */

import React, { useMemo, useState } from "react";
import { ClipboardCheck, Download, Search } from "lucide-react";
import { ExamResultRecord } from "@/lib/sample-data";
import { StudentCandidate } from "@/lib/seating-engine";
import { recordsToCsv, downloadCsv } from "@/lib/csv-export";
import { resultInwardRows } from "@/lib/post-exam-utils";

interface Props {
  students: StudentCandidate[];
  examResults: ExamResultRecord[];
  sessionName: string;
  academicYear: string;
  /** Rendered inside another screen's tab — the outer header is then skipped. */
  embedded?: boolean;
}

type Filter = "ALL" | "RECEIVED" | "PENDING";

export default function ResultInwardSection({
  students,
  examResults,
  sessionName,
  academicYear,
  embedded = false,
}: Props) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("ALL");

  const rows = useMemo(
    () => resultInwardRows(students, examResults),
    [students, examResults]
  );

  const receivedCount = rows.filter((r) => r.received).length;
  const pendingCount = rows.length - receivedCount;
  const passCount = examResults.filter((r) => r.result === "PASS").length;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows
      .filter((r) =>
        filter === "ALL" ? true : filter === "RECEIVED" ? r.received : !r.received
      )
      .filter((r) =>
        !q
          ? true
          : [r.prnNumber, r.studentName, r.subjectCode]
              .filter(Boolean)
              .some((v) => String(v).toLowerCase().includes(q))
      );
  }, [rows, search, filter]);

  const exportCsv = () => {
    downloadCsv(
      "Result_Inward_Register.csv",
      recordsToCsv(filtered, [
        { header: "PRN", get: (r) => r.prnNumber },
        { header: "Student Name", get: (r) => r.studentName },
        { header: "Course", get: (r) => r.courseCode },
        { header: "Class", get: (r) => r.classCode ?? "" },
        { header: "Subject", get: (r) => r.subjectCode },
        { header: "Status", get: (r) => (r.received ? "RECEIVED" : "PENDING") },
        { header: "Result", get: (r) => r.result ?? "" },
        { header: "Total", get: (r) => r.totalMarks ?? "" },
        { header: "Received Date", get: (r) => r.receivedDate ?? "" },
      ])
    );
  };

  const [rowLimit, setRowLimit] = useState(200);
  const visible = filtered.slice(0, rowLimit);

  return (
    <div className="space-y-4 animate-fadeIn">
      <div className="p-5 rounded-xl border border-slate-200 bg-white space-y-4 shadow-sm">
        {!embedded && (
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-brand-50 text-brand-700">
              <ClipboardCheck size={22} />
            </div>
            <div>
              <h2 className="text-base font-black text-navy-900">Result Inward Register</h2>
              <p className="text-xs text-slate-500 max-w-2xl">
                Savitribai Phule Pune University declares results itself — this register only tracks which
                candidate-paper results have reached the college. Import the
                result sheet (Savitribai Phule Pune University Results) and Pending rows clear automatically.
              </p>
            </div>
          </div>
          <button
            onClick={exportCsv}
            disabled={filtered.length === 0}
            className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold border border-slate-200 flex items-center gap-1.5 transition disabled:opacity-40 self-start"
          >
            <Download size={14} />
            <span>Export CSV</span>
          </button>
        </div>
        )}

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-3 rounded-xl border border-slate-200 bg-slate-50">
            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
              Candidate-Papers
            </span>
            <div className="text-lg font-black text-navy-900 font-mono">
              {rows.length.toLocaleString("en-IN")}
            </div>
          </div>
          <div className="p-3 rounded-xl border border-emerald-200 bg-emerald-50">
            <span className="text-[10px] uppercase font-bold text-emerald-700 tracking-wider">
              Results Received
            </span>
            <div className="text-lg font-black text-emerald-800 font-mono">
              {receivedCount.toLocaleString("en-IN")}
            </div>
          </div>
          <div className="p-3 rounded-xl border border-amber-200 bg-amber-50">
            <span className="text-[10px] uppercase font-bold text-amber-700 tracking-wider">
              Still Pending
            </span>
            <div className="text-lg font-black text-amber-800 font-mono">
              {pendingCount.toLocaleString("en-IN")}
            </div>
          </div>
          <div className="p-3 rounded-xl border border-brand-200 bg-brand-50">
            <span className="text-[10px] uppercase font-bold text-brand-700 tracking-wider">
              Pass (in received set)
            </span>
            <div className="text-lg font-black text-brand-800 font-mono">
              {passCount.toLocaleString("en-IN")}
            </div>
          </div>
        </div>

        <p className="text-[10px] text-slate-400">
          {sessionName} · AY {academicYear} — derived live from the candidate registry and imported Savitribai Phule Pune University results.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <h3 className="text-sm font-bold text-navy-900">Inward Register</h3>
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { key: "ALL", label: "All" },
                { key: "RECEIVED", label: "Received" },
                { key: "PENDING", label: "Pending" },
              ] as Array<{ key: Filter; label: string }>
            ).map((f) => (
              <button
                key={f.key}
                onClick={() => setFilter(f.key)}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border transition ${
                  filter === f.key
                    ? "bg-brand-700 text-white border-brand-700"
                    : "bg-slate-100 text-slate-600 border-slate-200"
                }`}
              >
                {f.label}
              </button>
            ))}
            <div className="relative">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search PRN / name / subject..."
                className="pl-8 pr-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs text-navy-900 outline-none focus:border-brand-600 w-full sm:w-56"
              />
            </div>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="p-10 text-center text-slate-400 text-xs">
            {students.length === 0
              ? "No candidates registered yet. Import the Savitribai Phule Pune University namelist first."
              : "No records match the current filter."}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50">
                <tr className="border-b border-slate-200">
                  {["PRN", "Student", "Course / Class", "Subject", "Status", "Result", "Received On"].map(
                    (h) => (
                      <th key={h} className="px-3 py-2.5 text-left text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                        {h}
                      </th>
                    )
                  )}
                </tr>
              </thead>
              <tbody>
                {visible.map((r, idx) => (
                  <tr
                    key={`${r.prnNumber}-${r.subjectCode}-${idx}`}
                    className={`border-b border-slate-100 ${r.received ? "" : "bg-amber-50/40"}`}
                  >
                    <td className="px-3 py-2.5 font-mono text-brand-800 font-bold">{r.prnNumber}</td>
                    <td className="px-3 py-2.5 font-bold text-navy-900 uppercase">{r.studentName}</td>
                    <td className="px-3 py-2.5 text-slate-600">
                      {r.courseCode}
                      {r.classCode && <span className="block text-[10px] text-slate-400">{r.classCode}</span>}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-slate-600">{r.subjectCode}</td>
                    <td className="px-3 py-2.5">
                      {r.received ? (
                        <span className="px-2 py-1 rounded border text-[10px] font-black bg-emerald-50 text-emerald-700 border-emerald-200">
                          RECEIVED
                        </span>
                      ) : (
                        <span className="px-2 py-1 rounded border text-[10px] font-black bg-amber-50 text-amber-700 border-amber-200">
                          PENDING
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-slate-600">
                      {r.received ? `${r.result} (${r.totalMarks})` : "—"}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-slate-600">{r.receivedDate ?? "—"}</td>
                  </tr>
                ))}
                {visible.length < filtered.length && (
                  <tr>
                    <td colSpan={7} className="px-4 py-3 text-center">
                      <button
                        type="button"
                        onClick={() => setRowLimit((l) => l + 500)}
                        className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-navy-900 transition"
                      >
                        Showing {visible.length} of {filtered.length} — Load next 500
                      </button>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
