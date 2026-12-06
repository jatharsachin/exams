// src/components/PrintableBlockReport.tsx
"use client";

import React, { useState } from "react";
import { Printer, X } from "lucide-react";
import { GeneratedBlock } from "@/lib/seating-engine";
import ReportLetterhead from "./ReportLetterhead";
import { COLLEGE_PROFILE, CollegeProfile } from "@/lib/sample-data";

interface Props {
  block: GeneratedBlock;
  sessionName: string;
  examDate: string;
  slot: string;
  /** Editable college identity — printed on the Junior Supervisor report */
  collegeProfile?: CollegeProfile;
  supervisorName?: string;
  onClose?: () => void;
  isInline?: boolean;
  /** Show the DEMO reminder in the pre-print checklist. */
  isDemoMode?: boolean;
}

export default function PrintableBlockReport({
  block,
  sessionName,
  examDate,
  slot,
  collegeProfile = COLLEGE_PROFILE,
  supervisorName = "Junior Supervisor (on duty)",
  onClose,
  isInline = false,
  isDemoMode = false,
}: Props) {
  const [warnPrint, setWarnPrint] = useState(false);
  const presentCount = block.allocations.filter((a) => a.attendance === "PRESENT").length;
  const absentCount = block.allocations.filter((a) => a.attendance === "ABSENT").length;
  const notMarked = block.allocations.filter(
    (a) => a.attendance === "NOT_MARKED" || !a.attendance
  ).length;
  const missingBooks = block.allocations.filter((a) => !a.mainAnswerBookNum).length;

  return (
    <div
      className={
        isInline
          ? "w-full mx-auto space-y-4 animate-fadeIn"
          : "fixed inset-0 bg-black/85 z-50 flex items-center justify-center p-2 sm:p-4 print:p-0 print:bg-white print:static"
      }
    >
      <div
        className={
          isInline
            ? "relative bg-white text-black w-full rounded-2xl shadow-xl border border-slate-300 flex flex-col font-sans text-xs overflow-hidden"
            : "relative bg-white text-black w-full max-h-[94vh] rounded-2xl shadow-2xl print:max-h-none print:shadow-none print:w-full print:rounded-none flex flex-col font-sans text-xs overflow-hidden"
        }
      >
        {/* Sticky Print Bar Actions */}
        <div className="shrink-0 bg-white border-b border-gray-300 px-4 sm:px-6 py-2.5 flex justify-between items-center print:hidden z-20">
          <div className="font-bold text-sm text-gray-800">
            Official Junior Supervisor Report: Block #{block.blockNumber} (Room {block.roomNumber})
          </div>
          <div className="flex items-center gap-2">
            {warnPrint ? (
              <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl border border-amber-300 bg-amber-50 text-[11px] font-bold text-amber-900">
                <div className="space-y-0.5 pr-2">
                  <div className="text-[9px] font-black uppercase tracking-wider">
                    Pre-print checklist
                  </div>
                  <div>• {notMarked} attendance not marked</div>
                  <div>• {missingBooks} answer book number(s) missing</div>
                  {isDemoMode && <div>• DEMO mode — not for official use</div>}
                </div>
                <button
                  autoFocus
                  onClick={() => setWarnPrint(false)}
                  className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-slate-700 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    setWarnPrint(false);
                    window.print();
                  }}
                  className="px-2.5 py-1 rounded-lg bg-amber-500 text-amber-950 hover:bg-amber-400 font-black"
                >
                  Print anyway
                </button>
              </div>
            ) : (
              <button
                onClick={() =>
                  notMarked > 0 || missingBooks > 0 || isDemoMode
                    ? setWarnPrint(true)
                    : window.print()
                }
                className="bg-brand-700 hover:bg-brand-800 text-white px-3.5 py-1.5 rounded-xl font-bold text-xs flex items-center gap-1.5 shadow-xs transition"
              >
                <Printer size={14} />
                <span>Print Report (Ctrl+P)</span>
              </button>
            )}
            {onClose && (
              <>
                <div className="h-6 w-px bg-gray-300 mx-0.5" />
                <button
                  onClick={onClose}
                  className="h-8 w-8 rounded-lg flex items-center justify-center text-gray-500 hover:text-white hover:bg-rose-600 active:bg-rose-700 transition font-bold"
                  title="Close Preview (Esc)"
                  aria-label="Close Window"
                >
                  <X size={18} />
                </button>
              </>
            )}
          </div>
        </div>

        {/* Scrollable Report Content */}
        <div className={isInline ? "print-sheet p-6 sm:p-8 print:p-0" : "print-sheet overflow-y-auto flex-1 p-6 sm:p-8 print:p-0 print:overflow-visible"}>

        {/* Official Letterhead */}
        <ReportLetterhead collegeProfile={collegeProfile} />

        {/* Report heading under the official letterhead */}
        <div className="text-center mb-3">
          <p className="text-[11px] font-bold text-gray-900 uppercase">
            Savitribai Phule Pune University Examination - {sessionName}
          </p>
          <h2 className="text-xs font-black underline mt-1 tracking-wider uppercase">
            JUNIOR SUPERVISOR&apos;S REPORT &amp; SEATING ATTENDANCE SHEET
          </h2>
        </div>

        {/* Block & Meta Details Grid */}
        <div className="grid grid-cols-4 gap-2 border border-black p-2 mb-3 bg-gray-50 text-[11px]">
          <div>
            <span className="font-bold">Date of Exam:</span> {examDate}
          </div>
          <div>
            <span className="font-bold">Session / Slot:</span> {slot}
          </div>
          <div>
            <span className="font-bold">Hall / Room No:</span> {block.roomNumber}
          </div>
          <div>
            <span className="font-bold">Block Number:</span> #{block.blockNumber}
          </div>
          <div>
            <span className="font-bold">Total Candidates:</span> {block.totalAllocated}
          </div>
          <div>
            <span className="font-bold">Junior Supervisor:</span> {supervisorName}
          </div>
          <div className="col-span-2">
            <span className="font-bold">Subjects in Block:</span>{" "}
            {block.subjectSummary.map((s) => `${s.subjectCode} (${s.count})`).join(" | ")}
          </div>
        </div>

        {/* Tabular Student Allocation List */}
        <table className="w-full border-collapse border border-black text-[10px] mb-4">
          <thead>
            <tr className="bg-gray-200 text-black border-b border-black">
              <th className="border border-black p-1 text-center w-10">Bench</th>
              <th className="border border-black p-1 text-center w-10">Pos</th>
              <th className="border border-black p-1 text-left w-24">PRN Number</th>
              <th className="border border-black p-1 text-left">Candidate Name</th>
              <th className="border border-black p-1 text-center w-20">Subject Code</th>
              <th className="border border-black p-1 text-center w-28">Main Answer Book No.</th>
              <th className="border border-black p-1 text-center w-24">Barcode Sticker</th>
              <th className="border border-black p-1 text-center w-24">Candidate Sign</th>
            </tr>
          </thead>
          <tbody>
            {block.allocations.map((alloc, idx) => (
              <tr
                key={alloc.registrationId || `${alloc.prnNumber}-${idx}`}
                className="border-b border-gray-400"
              >
                <td className="border border-black p-1 text-center font-bold">
                  {alloc.benchNumber}
                </td>
                <td className="border border-black p-1 text-center font-bold">
                  {alloc.positionOnBench === 1 ? "L" : "R"}
                </td>
                <td className="border border-black p-1 font-bold tracking-wider">
                  {alloc.prnNumber}
                </td>
                <td className="border border-black p-1 uppercase font-medium truncate max-w-[180px]">
                  {alloc.studentName}
                  {alloc.concessionType && (
                    <span className="ml-1 px-1 border border-black text-[9px] font-black">
                      {alloc.concessionType}
                    </span>
                  )}
                </td>
                <td className="border border-black p-1 text-center font-semibold">
                  {alloc.subjectCode}
                </td>
                <td className="border border-black p-1 text-center font-mono">
                  {alloc.mainAnswerBookNum || "________________"}
                </td>
                <td className="border border-black p-1 text-center text-gray-400">
                  [ Paste Here ]
                </td>
                <td className="border border-black p-1 text-center">
                  {alloc.attendance === "ABSENT" ? (
                    <span className="font-bold text-red-600">ABSENT</span>
                  ) : alloc.attendance === "UNFAIR_MEANS" ? (
                    <span className="font-bold text-amber-700">UFM</span>
                  ) : alloc.attendance === "PRESENT" ? (
                    <span className="font-bold text-green-700">PRESENT</span>
                  ) : (
                    <span className="font-bold text-gray-500">– NOT MARKED</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Exam Concessions — Savitribai Phule Pune University Circular 446-2025 (Divyang / Medical-ground) */}
        {block.allocations.some((a) => a.concessionType) && (
          <div className="mt-3 border border-black p-2 text-[11px]">
            <strong className="uppercase">
              Exam Concessions (Savitribai Phule Pune University Circular 446-2025) — provide facilities to
              the following candidate(s):
            </strong>
            <ul className="list-disc ml-5 mt-1">
              {block.allocations
                .filter((a) => a.concessionType)
                .map((a) => (
                  <li key={a.registrationId}>
                    <strong>{a.prnNumber}</strong> — {a.studentName} —{" "}
                    {a.concessionType}
                    {a.concessionNote ? ` (${a.concessionNote})` : ""}
                  </li>
                ))}
            </ul>
          </div>
        )}

        {/* Deadstock & Summary Balance in Report */}
        <div className="border border-black p-2 mb-6 text-[10px]">
          <div className="font-bold uppercase underline mb-1">
            Stationery Account of Block #{block.blockNumber}:
          </div>
          <div className="grid grid-cols-4 gap-2">
            <div>Total Answer Books Received: ________</div>
            <div>Total Answer Books Used: ________</div>
            <div>Unused / Returned Books: ________</div>
            <div>Present Candidates: {presentCount}</div>
            <div>Absent Candidates: {absentCount}</div>
            <div>Not Marked Candidates: {notMarked}</div>
            <div>Hollow-Craft Pasted: [ YES / NO ]</div>
            <div>Unfair Means / Malpractice: [ NONE / _____ ]</div>
          </div>
        </div>

        {/* Signatures */}
        <div className="grid grid-cols-3 gap-6 pt-6 text-center font-bold text-[11px]">
          <div>
            <div className="mb-8">_________________________________</div>
            <div>Signature of Junior Supervisor</div>
            <div className="text-[10px] font-normal text-gray-600">{supervisorName}</div>
          </div>
          <div>
            <div className="mb-8">_________________________________</div>
            <div>Senior Supervisor (Internal)</div>
            <div className="text-[10px] font-normal text-gray-600">Verification & Sealing</div>
          </div>
          <div>
            <div className="mb-8">_________________________________</div>
            <div>College Examination Officer (CEO)</div>
            <div className="text-[10px] font-normal text-gray-600">Hon. B. J. College, Ale</div>
          </div>
        </div>

        </div>
      </div>
    </div>
  );
}
