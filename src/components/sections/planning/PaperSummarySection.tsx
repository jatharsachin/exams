// src/components/sections/planning/PaperSummarySection.tsx
"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  ClipboardList,
  Upload,
  Download,
  Trash2,
  FileSpreadsheet,
  Search,
} from "lucide-react";
import { PaperSummaryRecord, MasterSubject } from "@/lib/sample-data";
import { StudentCandidate } from "@/lib/seating-engine";
import {
  parsePaperSummaryUpload,
  exportPaperSummaryStatement,
  downloadPaperSummaryTemplate,
} from "@/lib/sppu-file-utils";
import { safeUpper, safeLower } from "@/lib/safe";

interface PaperSummarySectionProps {
  students: StudentCandidate[];
  subjects: MasterSubject[];
  paperSummary: PaperSummaryRecord[];
  onUpdatePaperSummary: (records: PaperSummaryRecord[]) => void;
}

type SummaryStatus = "MATCH" | "MISMATCH" | "NOT_IN_SPPU";

interface SummaryRow {
  subjectCode: string;
  subjectName: string;
  universityCount: number | null;
  collegeCount: number;
  seatNumbers: string;
  status: SummaryStatus;
}

const STATUS_STYLES: Record<SummaryStatus, string> = {
  MATCH: "bg-emerald-50 text-emerald-700 border-emerald-200",
  MISMATCH: "bg-rose-50 text-rose-700 border-rose-200",
  NOT_IN_SPPU: "bg-amber-50 text-amber-600 border-amber-200",
};

const STATUS_LABEL: Record<SummaryStatus, string> = {
  MATCH: "MATCH",
  MISMATCH: "MISMATCH",
  NOT_IN_SPPU: "NOT IN Savitribai Phule Pune University FILE",
};

export default function PaperSummarySection({
  students,
  subjects,
  paperSummary,
  onUpdatePaperSummary,
}: PaperSummarySectionProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<"ok" | "err">("ok");

  // Reconcile Savitribai Phule Pune University subject-wise summary vs locally registered candidates
  const rows = useMemo<SummaryRow[]>(() => {
    const collegeMap = new Map<
      string,
      { count: number; seats: string[]; name: string }
    >();
    for (const s of students) {
      const code = (s.subjectCode || "").trim().toUpperCase();
      if (!code) continue;
      const entry = collegeMap.get(code) ?? {
        count: 0,
        seats: [],
        name: s.subjectName || code,
      };
      entry.count += 1;
      if (s.seatNumber) entry.seats.push(s.seatNumber);
      collegeMap.set(code, entry);
    }

    const masterNameByCode = new Map(
      subjects.map(
        (m) => [safeUpper(m.subjectCode), m.name] as [string, string],
      ),
    );
    const summaryByCode = new Map(
      paperSummary.map(
        (p) =>
          [safeUpper(p.subjectCode), p] as [string, PaperSummaryRecord],
      ),
    );

    const allCodes = new Set([...collegeMap.keys(), ...summaryByCode.keys()]);
    const built: SummaryRow[] = [];

    for (const code of allCodes) {
      const college = collegeMap.get(code);
      const uni = summaryByCode.get(code);
      const seatList = [...(college?.seats ?? [])].sort((a, b) =>
        a.localeCompare(b, undefined, { numeric: true }),
      );
      const collegeCount = college?.count ?? 0;
      let status: SummaryStatus;
      if (!uni) {
        status = "NOT_IN_SPPU";
      } else {
        status = uni.universityCount === collegeCount ? "MATCH" : "MISMATCH";
      }
      built.push({
        subjectCode: code,
        subjectName:
          uni?.subjectName ||
          masterNameByCode.get(code) ||
          college?.name ||
          code,
        universityCount: uni?.universityCount ?? null,
        collegeCount,
        seatNumbers: seatList.join(", "),
        status,
      });
    }

    // Attention first: mismatches, then Savitribai Phule Pune University-only gaps, then the rest
    const priority: Record<SummaryStatus, number> = {
      MISMATCH: 0,
      NOT_IN_SPPU: 1,
      MATCH: 2,
    };
    return built.sort(
      (a, b) =>
        priority[a.status] - priority[b.status] ||
        a.subjectCode.localeCompare(b.subjectCode),
    );
  }, [students, subjects, paperSummary]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        safeLower(r.subjectCode).includes(q) ||
        safeLower(r.subjectName).includes(q),
    );
  }, [rows, searchQuery]);

  const uniTotal = paperSummary.reduce((sum, p) => sum + p.universityCount, 0);
  // College exam forms not yet inwarded — reconciles the Savitribai Phule Pune University count against
  // what the exam cell physically holds.
  const pendingForms = students.filter((s) => s.formStatus === "PENDING").length;
  const mismatchCount = rows.filter((r) => r.status === "MISMATCH").length;
  const notInSppuCount = rows.filter((r) => r.status === "NOT_IN_SPPU").length;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buffer = await file.arrayBuffer();
      const { records, errors } = parsePaperSummaryUpload(buffer);
      if (records.length > 0) {
        onUpdatePaperSummary(records);
        setMessageType("ok");
        setMessage(
          `Imported subject summary for ${records.length} paper(s).` +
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

  const handleExport = () => {
    exportPaperSummaryStatement(
      rows.map((r) => ({
        subjectCode: r.subjectCode,
        subjectName: r.subjectName,
        collegeCount: r.collegeCount,
        seatNumbers: r.seatNumbers,
        universityCount:
          r.universityCount === null ? "—" : String(r.universityCount),
        status: STATUS_LABEL[r.status],
      })),
    );
  };

  const handleClear = () => {
    if (
      !window.confirm(
        "Clear the imported Savitribai Phule Pune University subject summary? Local student data will not be affected.",
      )
    )
      return;
    onUpdatePaperSummary([]);
    setMessage("");
  };

  return (
    <div className="space-y-5 animate-fadeIn">
      {/* Header */}
      <div className="p-6 rounded-xl border border-slate-200 bg-white shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="p-3 rounded-xl bg-brand-50 text-brand-700">
              <ClipboardList size={32} />
            </div>
            <div>
              <h2 className="text-base font-black text-navy-900">
                College Summary Statement — Paper-wise Candidate Count
              </h2>
              <p className="text-slate-500 text-xs max-w-2xl mt-1">
                Upload the Savitribai Phule Pune University subject-wise summary (with seat numbers) received
                from the university —{""}
                <span className="text-brand-700 font-mono">
                  College Summary Statements &amp; Students Seating Arrangement
                </span>{""}
                (collegecirculars.unipune.ac.in). Counts are reconciled live
                against candidates registered in this software, and the statement
                can be exported for submission.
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
              <span>Upload Savitribai Phule Pune University Summary</span>
            </button>
            <button
              onClick={downloadPaperSummaryTemplate}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-navy-900 text-xs font-bold transition border border-slate-200"
            >
              <FileSpreadsheet size={14} />
              <span>Template</span>
            </button>
            <button
              onClick={handleExport}
              disabled={rows.length === 0}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-brand-700 hover:bg-brand-800 text-navy-900 text-xs font-bold transition disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Download size={14} />
              <span>Export Statement</span>
            </button>
            <button
              onClick={handleClear}
              disabled={paperSummary.length === 0}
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

        {/* KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">
              Savitribai Phule Pune University Papers
            </span>
            <div className="text-lg font-black text-navy-900 font-mono">
              {paperSummary.length}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">
              Savitribai Phule Pune University Candidates
            </span>
            <div className="text-lg font-black text-navy-900 font-mono">
              {uniTotal}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">
              Our Candidates
            </span>
            <div className="text-lg font-black text-navy-900 font-mono">
              {students.length}
            </div>
            <div className="text-[10px] font-bold text-slate-500 mt-0.5">
              Forms pending:{""}
              <span
                className={
                  pendingForms > 0 ? "text-amber-600" : "text-emerald-600"
                }
              >
                {pendingForms}
              </span>
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">
              Mismatch / Not in Savitribai Phule Pune University
            </span>
            <div
              className={`text-lg font-black font-mono ${
                mismatchCount + notInSppuCount > 0
                  ? "text-rose-700"
                  : "text-emerald-700"
              }`}
            >
              {mismatchCount} / {notInSppuCount}
            </div>
          </div>
        </div>
      </div>

      {/* Reconciliation Table */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <h3 className="text-sm font-bold text-navy-900">
            Paper-wise Reconciliation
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
              placeholder="Search subject code / name..."
              className="pl-8 pr-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-navy-900 placeholder-slate-500 focus:outline-none focus:border-brand-600 w-full sm:w-64"
            />
          </div>
        </div>

        {filteredRows.length === 0 ? (
          <div className="p-10 text-center text-slate-500 text-xs space-y-2">
            <p className="font-bold text-slate-400">
              {rows.length === 0
                ? "No data to reconcile yet."
                : "No papers match your search."}
            </p>
            {rows.length === 0 && (
              <p>
                Upload the Savitribai Phule Pune University subject-wise summary Excel, or register
                candidates first — counts will appear here automatically.
              </p>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50">
                  <th className="px-4 py-3 text-left text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    Subject Code
                  </th>
                  <th className="px-4 py-3 text-left text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    Subject Name
                  </th>
                  <th className="px-4 py-3 text-center text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    Savitribai Phule Pune University Count
                  </th>
                  <th className="px-4 py-3 text-center text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    College Count
                  </th>
                  <th className="px-4 py-3 text-center text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    Δ
                  </th>
                  <th className="px-4 py-3 text-left text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    Seat Numbers (Ours)
                  </th>
                  <th className="px-4 py-3 text-center text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredRows.map((r) => {
                  const diff =
                    r.universityCount === null
                      ? r.collegeCount
                      : r.collegeCount - r.universityCount;
                  const seatPreview = r.seatNumbers
                    ? r.seatNumbers.split(", ").length > 6
                      ? r.seatNumbers
                          .split(", ")
                          .slice(0, 6)
                          .join(", ") +
                        ` +${r.seatNumbers.split(", ").length - 6} more`
                      : r.seatNumbers
                    : "—";
                  return (
                    <tr
                      key={r.subjectCode}
                      className="border-b border-slate-200 hover:bg-slate-100/30"
                    >
                      <td className="px-4 py-3 font-mono font-bold text-navy-900">
                        {r.subjectCode}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {r.subjectName}
                      </td>
                      <td className="px-4 py-3 text-center font-mono text-brand-700 font-bold">
                        {r.universityCount ?? "—"}
                      </td>
                      <td className="px-4 py-3 text-center font-mono text-navy-900 font-bold">
                        {r.collegeCount}
                      </td>
                      <td
                        className={`px-4 py-3 text-center font-mono font-bold ${
                          diff === 0 ? "text-emerald-700" : "text-rose-700"
                        }`}
                      >
                        {diff > 0 ? `+${diff}` : diff}
                      </td>
                      <td className="px-4 py-3 text-slate-400 font-mono text-[11px]">
                        {seatPreview}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span
                          className={`px-2 py-1 rounded-md border text-[10px] font-bold ${
                            STATUS_STYLES[r.status]
                          }`}
                        >
                          {STATUS_LABEL[r.status]}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
