// src/components/CentralNoticeBoardReport.tsx
"use client";

import React, { useState } from "react";
import { GeneratedBlock } from "@/lib/seating-engine";
import { Printer, X, Search, FileText, Grid, AlignLeft } from "lucide-react";
import CollegeLogo from "./CollegeLogo";
import SPPULogo from "./SPPULogo";
import { COLLEGE_PROFILE, CollegeProfile } from "@/lib/sample-data";

interface Props {
  blocks: GeneratedBlock[];
  academicYear?: string;
  sessionName: string;
  examDate: string;
  slot: string;
  /** Editable college identity — printed on the notice board poster */
  collegeProfile?: CollegeProfile;
  onClose?: () => void;
  isInline?: boolean;
}

export default function CentralNoticeBoardReport({
  blocks,
  sessionName,
  examDate,
  slot,
  collegeProfile = COLLEGE_PROFILE,
  onClose,
  isInline = false,
}: Props) {
  const [viewMode, setViewMode] = useState<"boxes" | "comma">("boxes");
  const [searchPrn, setSearchSeat] = useState("");

  // Ensure the session string always has the examination year (e.g., "Summer Session (Mar/Apr 2026)")
  const examYear = examDate ? examDate.split("-")[0] : "2026";
  const displaySessionName = sessionName
    ? /\b(19|20)\d{2}\b/.test(sessionName)
      ? sessionName
      : sessionName.includes(")")
      ? sessionName.replace(/\)/, ` ${examYear})`)
      : `${sessionName} ${examYear}`
    : `Examination Session ${examYear}`;

  // Aggregate all PRNs per block and subject
  const blockSummaries = blocks.map((blk) => {
    const subjectGroups: {
      subjectCode: string;
      subjectName?: string;
      course: string;
      prnNumbers: string[];
      count: number;
    }[] = [];

    const subMap = new Map<string, typeof blk.allocations>();
    blk.allocations.forEach((a) => {
      const list = subMap.get(a.subjectCode) || [];
      list.push(a);
      subMap.set(a.subjectCode, list);
    });

    subMap.forEach((seats, subCode) => {
      const sorted = [...seats].sort((a, b) =>
        a.prnNumber.localeCompare(b.prnNumber, undefined, { numeric: true })
      );
      subjectGroups.push({
        subjectCode: subCode,
        subjectName: sorted[0]?.subjectName || "",
        course: sorted[0]?.courseCode || "",
        prnNumbers: sorted.map((s) => s.prnNumber),
        count: sorted.length,
      });
    });

    return {
      blockNumber: blk.blockNumber,
      roomNumber: blk.roomNumber,
      totalStudents: blk.totalAllocated,
      subjectGroups,
    };
  });

  const totalCandidates = blocks.reduce((acc, b) => acc + b.totalAllocated, 0);

  return (
    <div
      className={
        isInline
          ? "print-sheet w-full mx-auto space-y-4 animate-fadeIn"
          : "fixed inset-0 bg-black/85 z-50 flex items-center justify-center p-2 sm:p-4 print:p-0 print:bg-white print:static"
      }
    >
      <div
        className={
          isInline
            ? "bg-white text-black w-full rounded-2xl shadow-xl border border-slate-300 flex flex-col font-sans text-xs overflow-hidden"
            : "relative bg-white text-black w-full max-h-[94vh] rounded-2xl shadow-2xl print:max-h-none print:shadow-none print:w-full print:rounded-none flex flex-col font-sans text-xs overflow-hidden"
        }
      >
        {/* ====================================================================
            STANDARD WINDOW TITLE & CONTROL BAR (Sticky at top of viewing area)
        ==================================================================== */}
        <div className="shrink-0 bg-white border-b border-gray-300 px-4 sm:px-6 py-2.5 flex items-center justify-between gap-3 print:hidden z-20">
          {/* Left: Window Title & Subtitle */}
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-brand-50 text-brand-700 shrink-0">
              <FileText size={18} />
            </div>
            <div className="min-w-0">
              <h2 className="font-bold text-sm text-gray-900 truncate">
                Notice Board Student Seating Arrangement
              </h2>
              <p className="text-[11px] text-gray-500 truncate hidden lg:block">
                Official display chart with all individual student PRN numbers (No range)
              </p>
            </div>
          </div>

          {/* Right: Actions & Standard Windows Close Button */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Quick Find PRN Filter */}
            <div className="relative hidden sm:block">
              <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={searchPrn}
                onChange={(e) => setSearchSeat(e.target.value)}
                placeholder="Find PRN number..."
                className="pl-8 pr-3 py-1.5 rounded-xl border border-gray-300 text-xs text-gray-900 focus:outline-none focus:border-brand-600 w-32 md:w-36"
              />
              {searchPrn && (
                <button
                  onClick={() => setSearchSeat("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-xs"
                >
                  ✕
                </button>
              )}
            </div>

            {/* Display View Format Selector */}
            <div className="flex items-center p-0.5 bg-gray-100 rounded-xl border border-gray-200 text-xs">
              <button
                type="button"
                onClick={() => setViewMode("boxes")}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold transition ${
                  viewMode === "boxes"
                    ? "bg-white text-brand-700 shadow-xs"
                    : "text-gray-600 hover:text-gray-900"
                }`}
                title="Display PRN numbers as clean individual boxes"
              >
                <Grid size={13} />
                <span className="hidden md:inline">Boxed Badges</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("comma")}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold transition ${
                  viewMode === "comma"
                    ? "bg-white text-brand-700 shadow-xs"
                    : "text-gray-600 hover:text-gray-900"
                }`}
                title="Display PRN numbers as comma-separated text"
              >
                <AlignLeft size={13} />
                <span className="hidden md:inline">Comma List</span>
              </button>
            </div>

            {/* Print Button */}
            <button
              onClick={() => window.print()}
              className="bg-brand-700 hover:bg-brand-800 text-white px-3.5 py-1.5 rounded-xl font-bold text-xs flex items-center gap-1.5 shadow-xs transition"
            >
              <Printer size={14} />
              <span className="hidden sm:inline">Print Notice</span>
              <span className="text-[10px] opacity-80">(Ctrl+P)</span>
            </button>

            {onClose && (
              <>
                {/* Divider */}
                <div className="h-6 w-px bg-gray-300 mx-0.5" />

                {/* Standard Windows [✕] Close Button (Top-Right Corner Style) */}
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

        {/* ====================================================================
            SCROLLABLE REPORT DOCUMENT BODY (Always stays inside viewing area)
        ==================================================================== */}
        <div className={isInline ? "print-sheet p-6 sm:p-8 print:p-0" : "print-sheet overflow-y-auto flex-1 p-6 sm:p-8 print:p-0 print:overflow-visible"}>

        {/* ====================================================================
            OFFICIAL Savitribai Phule Pune University & COLLEGE LETTERHEAD
        ==================================================================== */}
        <div className="border-b-2 border-black pb-3 mb-4 flex items-center justify-between gap-4">
          <div className="shrink-0">
            <CollegeLogo size={68} />
          </div>
          <div className="text-center flex-1">
            <p className="text-[10px] font-bold tracking-widest uppercase text-gray-700 print:text-black">
              {collegeProfile.trustName.trim().toUpperCase()}&apos;S
            </p>
            <h1 className="text-lg font-black tracking-wide uppercase text-black">
              {collegeProfile.collegeName}
            </h1>
            <p className="text-[11px] font-semibold text-gray-700 print:text-black">
              {collegeProfile.location} | Center Code: {collegeProfile.centerCode} |
              PunCode: {collegeProfile.punCode} | Estd: {collegeProfile.establishedYear}
            </p>
            <p className="text-xs font-bold text-gray-900 mt-1 uppercase">
              Savitribai Phule Pune University Theory Examination -{" "}
              {displaySessionName}
            </p>
            <div className="inline-block bg-black text-white px-6 py-1.5 text-sm font-black mt-2 uppercase tracking-widest rounded-xs">
              STUDENT SEATING ARRANGEMENT
            </div>
          </div>
          <div className="shrink-0">
            <SPPULogo size={68} />
          </div>
        </div>

        {/* ====================================================================
            ENLARGED & PROMINENT EXAM TIMING & CANDIDATE META STRIPE
        ==================================================================== */}
        <div className="flex flex-col sm:flex-row justify-between items-center border-2 border-black p-3.5 mb-5 bg-gray-100 font-bold text-xs sm:text-sm shadow-xs gap-2">
          <div className="flex items-center gap-2">
            <span className="text-gray-800 uppercase tracking-wide text-xs">DATE OF EXAMINATION:</span>
            <span className="text-sm sm:text-base font-black font-mono underline decoration-2 text-black">
              {examDate}
            </span>
          </div>
          <div className="flex items-center gap-2 border-y sm:border-y-0 sm:border-x border-black/30 py-1 sm:py-0 px-0 sm:px-4">
            <span className="text-gray-800 uppercase tracking-wide text-xs">SESSION / TIMING:</span>
            <span className="text-xs sm:text-sm font-black text-black">
              {slot}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-gray-800 uppercase tracking-wide text-xs">TOTAL CANDIDATES:</span>
            <span className="text-sm sm:text-base font-black font-mono text-black underline decoration-2 bg-white px-2.5 py-0.5 rounded border border-black">
              {totalCandidates}
            </span>
          </div>
        </div>

        {/* ====================================================================
            MASTER NOTICE BOARD TABLE: ALL ACTUAL SEAT NUMBERS (NO RANGES)
        ==================================================================== */}
        <table className="w-full border-collapse border-2 border-black text-[11px] mb-6">
          <thead>
            <tr className="bg-gray-200 text-black border-b-2 border-black">
              <th className="border border-black p-2 text-center w-16">Block #</th>
              <th className="border border-black p-2 text-center w-28">Hall / Room No.</th>
              <th className="border border-black p-2.5 text-left w-56">Course & Subject</th>
              <th className="border border-black p-2 text-left">Allotted Student PRN Numbers</th>
              <th className="border border-black p-2 text-center w-16">Count</th>
            </tr>
          </thead>
          <tbody>
            {blockSummaries.map((b) => (
              <React.Fragment key={b.blockNumber}>
                {b.subjectGroups.map((sub, sIdx) => (
                  <tr key={`${b.blockNumber}-${sIdx}`} className="border-b border-gray-400 break-inside-avoid">
                    {sIdx === 0 && (
                      <>
                        <td
                          rowSpan={b.subjectGroups.length}
                          className="border border-black p-2 text-center font-black text-sm align-middle bg-gray-50/50"
                        >
                          #{b.blockNumber}
                        </td>
                        <td
                          rowSpan={b.subjectGroups.length}
                          className="border border-black p-2 text-center font-bold text-sm align-middle bg-gray-100/50"
                        >
                          {b.roomNumber}
                        </td>
                      </>
                    )}
                    <td className="border border-black p-2.5 align-top">
                      <div className="font-black text-xs uppercase tracking-wider text-black mb-0.5">
                        {sub.course}
                      </div>
                      <div className="font-mono font-black text-sm text-black tracking-wide">
                        {sub.subjectCode}
                      </div>
                      {sub.subjectName && (
                        <div className="font-bold text-xs text-gray-900 leading-snug mt-0.5">
                          {sub.subjectName}
                        </div>
                      )}
                    </td>

                    {/* ALL ACTUAL SEAT NUMBERS */}
                    <td className="border border-black p-2 align-top">
                      {viewMode === "boxes" ? (
                        <div className="flex flex-wrap gap-1.5 py-0.5 items-center">
                          {sub.prnNumbers.map((seat) => {
                            const isMatch =
                              Boolean(searchPrn) && seat.toLowerCase().includes(searchPrn.toLowerCase());
                            return (
                              <span
                                key={seat}
                                className={`inline-flex items-center justify-center min-w-[50px] px-1.5 py-0.5 rounded border text-[11px] font-mono font-bold tracking-wider transition ${
                                  isMatch
                                    ? "bg-amber-300 border-amber-600 text-black ring-2 ring-amber-500 scale-105"
                                    : "bg-gray-50 border-gray-400 text-black print:bg-white print:border-black"
                                }`}
                              >
                                {seat}
                              </span>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="font-mono text-xs font-bold leading-relaxed tracking-wider text-black py-0.5">
                          {sub.prnNumbers.map((seat, sIdx2) => {
                            const isMatch =
                              Boolean(searchPrn) && seat.toLowerCase().includes(searchPrn.toLowerCase());
                            return (
                              <React.Fragment key={seat}>
                                <span
                                  className={
                                    isMatch
                                      ? "bg-amber-300 text-black px-1 rounded font-black ring-2 ring-amber-500"
                                      : ""
                                  }
                                >
                                  {seat}
                                </span>
                                {sIdx2 < sub.prnNumbers.length - 1 && (
                                  <span className="text-gray-500 mr-1.5">,</span>
                                )}
                              </React.Fragment>
                            );
                          })}
                        </div>
                      )}
                    </td>

                    <td className="border border-black p-2 text-center font-bold text-xs align-middle">
                      {sub.count}
                    </td>
                  </tr>
                ))}
              </React.Fragment>
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-gray-100 font-black border-t-2 border-black">
              <td colSpan={3} className="border border-black p-2 text-right uppercase tracking-wider text-xs">
                Total Center Allocation:
              </td>
              <td className="border border-black p-2 text-xs font-bold text-gray-800">
                {blocks.length} Exam Blocks Allocated
              </td>
              <td className="border border-black p-2 text-center text-sm font-black">
                {totalCandidates}
              </td>
            </tr>
          </tfoot>
        </table>

        {/* Instructions for Students */}
        <div className="border border-black p-3 mb-8 text-[11px] bg-gray-50">
          <div className="font-bold underline mb-1 uppercase tracking-wider">
            Important Notice for Candidates:
          </div>
          <ol className="list-decimal pl-4 space-y-0.5 text-gray-900">
            <li>Candidates must occupy their assigned bench at least 20 minutes before the commencement of the exam.</li>
            <li>Mobile phones, smartwatches, and programmable calculators are strictly prohibited in the exam block.</li>
            <li>Check that the Barcode sticker pasted on your main answer book matches your PRN number.</li>
            <li>Do not write anything on the question paper except your Savitribai Phule Pune University PRN Number.</li>
            <li>Locate your Block Number and Room Number from this chart before proceeding to the examination hall.</li>
          </ol>
        </div>

        {/* Signatures */}
        <div className="flex justify-between items-end pt-6 font-bold text-xs">
          <div>
            <div>Date: {examDate}</div>
            <div>Place: Ale (Junnar)</div>
          </div>
          <div className="text-center">
            <div className="mb-6 font-mono text-gray-400">____________________________________</div>
            <div className="uppercase">Senior Supervisor (Internal)</div>
          </div>
          <div className="text-center">
            <div className="mb-6 font-mono text-gray-400">____________________________________</div>
            <div className="uppercase">College Examination Officer (CEO) / Principal</div>
          </div>
        </div>

        </div>
      </div>
    </div>
  );
}
