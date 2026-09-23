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
  MATCH: "bg-emerald-500/10 text-emerald-400 border-emerald-500/30",
  MISMATCH: "bg-rose-500/10 text-rose-400 border-rose-500/30",
  NOT_IN_SPPU: "bg-amber-500/10 text-amber-400 border-amber-500/30",
};

const STATUS_LABEL: Record<SummaryStatus, string> = {
  MATCH: "MATCH",
  MISMATCH: "MISMATCH",
  NOT_IN_SPPU: "NOT IN SPPU FILE",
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

  // Reconcile SPPU subject-wise summary vs locally registered candidates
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
        (m) => [m.subjectCode.trim().toUpperCase(), m.name] as [string, string],
      ),
    );
    const summaryByCode = new Map(
      paperSummary.map(
        (p) =>
          [p.subjectCode.trim().toUpperCase(), p] as [string, PaperSummaryRecord],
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

    // Attention first: mismatches, then SPPU-only gaps, then the rest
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
        r.subjectCode.toLowerCase().includes(q) ||
        r.subjectName.toLowerCase().includes(q),
    );
  }, [rows, searchQuery]);

  const uniTotal = paperSummary.reduce((sum, p) => sum + p.universityCount, 0);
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
        "Clear the imported SPPU subject summary? Local student data will not be affected.",
      )
    )
      return;
    onUpdatePaperSummary([]);
    setMessage("");
  };

  return (
    <div className="space-y-5 animate-fadeIn">
      {/* Header */}
      <div className="p-6 rounded-2xl border border-slate-800 bg-[#0d121c] shadow-xl space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="p-3 rounded-2xl bg-cyan-500/10 text-cyan-400">
              <ClipboardList size={32} />
            </div>
            <div>
              <h2 className="text-base font-black text-white">
                College Summary Statement — Paper-wise Candidate Count
              </h2>
              <p className="text-gray-400 text-xs max-w-2xl mt-1">
                Upload the SPPU subject-wise summary (with seat numbers) received
                from the university —{" "}
                <span className="text-cyan-400 font-mono">
                  College Summary Statements &amp; Students Seating Arrangement
                </span>{" "}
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
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition"
            >
              <Upload size={14} />
              <span>Upload SPPU Summary</span>
            </button>
            <button
              onClick={downloadPaperSummaryTemplate}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold transition border border-slate-700"
            >
              <FileSpreadsheet size={14} />
              <span>Template</span>
            </button>
            <button
              onClick={handleExport}
              disabled={rows.length === 0}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Download size={14} />
              <span>Export Statement</span>
            </button>
            <button
              onClick={handleClear}
              disabled={paperSummary.length === 0}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold transition border border-slate-700 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Trash2 size={14} />
              <span>Clear</span>
            </button>
          </div>
        </div>

        {message && (
          <p
            className={`text-xs font-semibold ${
              messageType === "ok" ? "text-emerald-400" : "text-rose-400"
            }`}
          >
            {message}
          </p>
        )}

        {/* KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-xl bg-[#111827] border border-slate-700/60">
            <span className="text-[10px] uppercase font-bold text-gray-400 tracking-wider">
              SPPU Papers
            </span>
            <div className="text-lg font-black text-white font-mono">
              {paperSummary.length}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-[#111827] border border-slate-700/60">
            <span className="text-[10px] uppercase font-bold text-gray-400 tracking-wider">
              SPPU Candidates
            </span>
            <div className="text-lg font-black text-white font-mono">
              {uniTotal}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-[#111827] border border-slate-700/60">
            <span className="text-[10px] uppercase font-bold text-gray-400 tracking-wider">
              Our Candidates
            </span>
            <div className="text-lg font-black text-white font-mono">
              {students.length}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-[#111827] border border-slate-700/60">
            <span className="text-[10px] uppercase font-bold text-gray-400 tracking-wider">
              Mismatch / Not in SPPU
            </span>
            <div
              className={`text-lg font-black font-mono ${
                mismatchCount + notInSppuCount > 0
                  ? "text-rose-400"
                  : "text-emerald-400"
              }`}
            >
              {mismatchCount} / {notInSppuCount}
            </div>
          </div>
        </div>
      </div>

      {/* Reconciliation Table */}
      <div className="rounded-2xl border border-slate-800 bg-[#0d121c] shadow-xl overflow-hidden">
        <div className="p-4 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <h3 className="text-sm font-bold text-white">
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
              className="pl-8 pr-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 w-full sm:w-64"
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
                Upload the SPPU subject-wise summary Excel, or register
                candidates first — counts will appear here automatically.
              </p>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-900/60">
                  <th className="px-4 py-3 text-left text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    Subject Code
                  </th>
                  <th className="px-4 py-3 text-left text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    Subject Name
                  </th>
                  <th className="px-4 py-3 text-center text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    SPPU Count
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
                      className="border-b border-slate-800/60 hover:bg-slate-800/30"
                    >
                      <td className="px-4 py-3 font-mono font-bold text-white">
                        {r.subjectCode}
                      </td>
                      <td className="px-4 py-3 text-gray-300">
                        {r.subjectName}
                      </td>
                      <td className="px-4 py-3 text-center font-mono text-cyan-400 font-bold">
                        {r.universityCount ?? "—"}
                      </td>
                      <td className="px-4 py-3 text-center font-mono text-white font-bold">
                        {r.collegeCount}
                      </td>
                      <td
                        className={`px-4 py-3 text-center font-mono font-bold ${
                          diff === 0 ? "text-emerald-400" : "text-rose-400"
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
