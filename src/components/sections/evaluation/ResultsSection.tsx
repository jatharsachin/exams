// src/components/sections/evaluation/ResultsSection.tsx
"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  Trophy,
  Upload,
  Trash2,
  FileSpreadsheet,
  Search,
} from "lucide-react";
import SubTabBar from "@/components/ui/SubTabBar";
import { ExamResultRecord } from "@/lib/sample-data";
import { StudentCandidate } from "@/lib/seating-engine";
import {
  parseSPPUResultsUpload,
  downloadSPPUResultsTemplate,
} from "@/lib/sppu-file-utils";
import ResultInwardSection from "@/components/sections/services/ResultInwardSection";

interface ResultsSectionProps {
  students: StudentCandidate[];
  examResults: ExamResultRecord[];
  onUpdateExamResults: (records: ExamResultRecord[]) => void;
  /** Shown on the inward tab and in the header. */
  sessionName?: string;
  academicYear?: string;
}

function resultBadgeClass(result: string): string {
  if (result === "PASS") return "bg-emerald-50 text-emerald-700 border-emerald-200";
  if (result === "FAIL") return "bg-rose-50 text-rose-700 border-rose-200";
  if (result === "ABSENT") return "bg-amber-50 text-amber-600 border-amber-200";
  return "bg-slate-500/10 text-slate-600 border-slate-500/30";
}

export default function ResultsSection({
  students,
  examResults,
  onUpdateExamResults,
  sessionName = "Current Session",
  academicYear = "",
}: ResultsSectionProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState<"summary" | "records" | "inward">(
    "summary"
  );
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<"ok" | "err">("ok");

  // Match imported results against locally registered candidates (by PRN)
  const studentKeys = useMemo(() => {
    const set = new Set<string>();
    for (const s of students) {
      if (s.prnNumber) set.add(`PRN:${s.prnNumber}`);
    }
    return set;
  }, [students]);

  const isMatched = (r: ExamResultRecord): boolean =>
    !!r.prnNumber && studentKeys.has(`PRN:${r.prnNumber}`);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const base = q
      ? examResults.filter((r) =>
          [r.prnNumber, r.studentName, r.result]
            .filter(Boolean)
            .some((v) => String(v).toLowerCase().includes(q)),
        )
      : examResults;
    return [...base].sort((a, b) =>
      (a.prnNumber || "").localeCompare(b.prnNumber || "", undefined, {
        numeric: true,
      }),
    );
  }, [examResults, searchQuery]);

  // 20,000-row guard: render results in pages, never the whole table.
  const [rowLimit, setRowLimit] = useState(200);
  const visible = filtered.slice(0, rowLimit);

  const passCount = examResults.filter((r) => r.result === "PASS").length;
  const failCount = examResults.filter((r) => r.result === "FAIL").length;
  const absentCount = examResults.filter((r) => r.result === "ABSENT").length;
  const decided = passCount + failCount;
  const passPct = decided ? Math.round((passCount / decided) * 100) : 0;
  const unmatchedCount = examResults.filter((r) => !isMatched(r)).length;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buffer = await file.arrayBuffer();
      const { records, errors } = parseSPPUResultsUpload(buffer);
      if (records.length > 0) {
        onUpdateExamResults(records);
        setMessageType("ok");
        setMessage(
          `Imported ${records.length} result record(s).` +
            (errors.length ? ` ${errors.length} warning(s): ${errors[0]}` : ""),
        );
      } else {
        setMessageType("err");
        setMessage(errors[0] || "Could not read any valid rows from the file.");
      }
    } catch {
      setMessageType("err");
      setMessage("Could not read file. Please upload .xlsx or .csv.");
    }
    e.target.value = "";
  };

  const handleClear = () => {
    if (
      !window.confirm(
        "Clear all imported Savitribai Phule Pune University result records? This does not affect student data.",
      )
    )
      return;
    onUpdateExamResults([]);
    setMessage("");
  };

  return (
    <div className="space-y-5 animate-fadeIn">
      {/* Header */}
      <div className="p-6 rounded-xl border border-slate-200 bg-white shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="p-3 rounded-xl bg-amber-50 text-amber-600">
              <Trophy size={32} />
            </div>
            <div>
              <h2 className="text-base font-black text-navy-900">
                Savitribai Phule Pune University Examination Results
              </h2>
              <p className="text-slate-500 text-xs max-w-2xl mt-1">
                Import result sheets / pass lists received from Savitribai Phule Pune University (
                <span className="text-amber-600 font-mono">
                  onlineresults.unipune.ac.in
                </span>
                ) to close the exam loop — track pass/fail performance and detect
                result entries that do not belong to this center&apos;s candidates.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={handleFileChange}
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-brand-700 hover:bg-brand-800 text-navy-900 text-xs font-bold transition"
            >
              <Upload size={14} />
              <span>Upload Savitribai Phule Pune University Result Sheet</span>
            </button>
            <button
              onClick={downloadSPPUResultsTemplate}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-navy-900 text-xs font-bold transition border border-slate-200"
            >
              <FileSpreadsheet size={14} />
              <span>Template</span>
            </button>
            <button
              onClick={handleClear}
              disabled={examResults.length === 0}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-navy-900 text-xs font-bold transition border border-slate-200 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Trash2 size={14} />
              <span>Clear</span>
            </button>
          </div>
        </div>

        {message && (
          <p
            className={`text-xs font-semibold ${
              messageType === "ok" ? "text-emerald-700" : "text-rose-700"
            }`}
          >
            {message}
          </p>
        )}

        {/* Application-wide tab pattern (shared SubTabBar) */}
      <SubTabBar
        tabs={[
          {
            key: "summary",
            label: "Main (Result Summary)",
            mode: "Performance",
          },
          {
            key: "records",
            label: "Records (Imported Sheet)",
            count: examResults.length,
            mode: "Records Ledger",
          },
          {
            key: "inward",
            label: "Inward Register",
            mode: "Received / Pending",
          },
        ]}
        active={activeTab}
        onChange={setActiveTab}
      />

      {activeTab === "summary" && (
        <>
      {/* KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">
              Result Records
            </span>
            <div className="text-lg font-black text-navy-900 font-mono">
              {examResults.length}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">
              Pass
            </span>
            <div className="text-lg font-black text-emerald-700 font-mono">
              {passCount}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">
              Fail / Absent
            </span>
            <div className="text-lg font-black text-rose-700 font-mono">
              {failCount} / {absentCount}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">
              Pass %
            </span>
            <div className="text-lg font-black text-navy-900 font-mono">
              {passPct}%
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">
              Not in Our Records
            </span>
            <div
              className={`text-lg font-black font-mono ${
                unmatchedCount > 0 ? "text-amber-600" : "text-emerald-700"
              }`}
            >
              {unmatchedCount}
            </div>
          </div>
        </div>
        </>
      )}

      {activeTab === "inward" && (
        <ResultInwardSection
          students={students}
          examResults={examResults}
          sessionName={sessionName}
          academicYear={academicYear}
          embedded
        />
      )}

      {activeTab === "records" && (
        <>
      {/* Results Table */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <h3 className="text-sm font-bold text-navy-900">
            Imported Result Sheet
          </h3>
          <div className="relative">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search PRN / name..."
              className="pl-8 pr-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-navy-900 placeholder-slate-500 focus:outline-none focus:border-accent-500 w-full sm:w-72"
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="p-10 text-center text-slate-500 text-xs space-y-2">
            <p className="font-bold text-slate-400">
              {examResults.length === 0
                ? "No results imported yet."
                : "No records match your search."}
            </p>
            {examResults.length === 0 && (
              <p>
                Upload the Savitribai Phule Pune University result sheet (PRN, Name, Total, Result)
                — or download the template to check the expected format.
              </p>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50">
                  <th className="px-4 py-3 text-left text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    PRN (= Seat)
                  </th>
                  <th className="px-4 py-3 text-left text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    Student Name
                  </th>
                  <th className="px-4 py-3 text-center text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    Result
                  </th>
                  <th className="px-4 py-3 text-center text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    Total / SGPA
                  </th>
                  <th className="px-4 py-3 text-center text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    In Our Records
                  </th>
                </tr>
              </thead>
              <tbody>
                {visible.map((r, index) => {
                  const matched = isMatched(r);
                  return (
                    <tr
                      key={`${r.prnNumber || "x"}-${index}`}
                      className={`border-b border-slate-200 hover:bg-slate-100/30 ${
                        matched ? "" : "bg-amber-400/5"
                      }`}
                    >
                      <td className="px-4 py-3 font-mono font-bold text-navy-900">
                        {r.prnNumber || "—"}
                      </td>
                      <td className="px-4 py-3 text-gray-200 font-semibold">
                        {r.studentName}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span
                          className={`px-2 py-1 rounded-md border text-[10px] font-bold ${resultBadgeClass(
                            r.result,
                          )}`}
                        >
                          {r.result}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center font-mono text-navy-900 font-bold">
                        {r.totalMarks || "—"}
                      </td>
                      <td className="px-4 py-3 text-center">
                        {matched ? (
                          <span className="px-2 py-1 rounded-md border bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px] font-bold">
                            YES
                          </span>
                        ) : (
                          <span className="px-2 py-1 rounded-md border bg-amber-50 text-amber-600 border-amber-200 text-[10px] font-bold">
                            NOT FOUND
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {visible.length < filtered.length && (
                  <tr>
                    <td colSpan={6} className="px-4 py-3 text-center">
                      <button
                        type="button"
                        onClick={() => setRowLimit((l) => l + 500)}
                        className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-navy-900 transition"
                      >
                        Showing {visible.length} of {filtered.length} results — Load next 500
                      </button>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
        </>
      )}
      </div>
    </div>
  );
}
