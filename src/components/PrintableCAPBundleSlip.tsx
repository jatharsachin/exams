// src/components/PrintableCAPBundleSlip.tsx
"use client";

import React, { useState, useEffect } from "react";
import { Printer, X, Package, ChevronLeft, ChevronRight } from "lucide-react";
import CollegeLogo from "./CollegeLogo";
import SPPULogo from "./SPPULogo";
import { COLLEGE_PROFILE, CollegeProfile } from "@/lib/sample-data";
import { GeneratedBlock } from "@/lib/seating-engine";

interface Props {
  blocks: GeneratedBlock[];
  academicYear: string;
  sessionName: string;
  examDate: string;
  slot: string;
  /** Editable college identity — printed on Form A */
  collegeProfile?: CollegeProfile;
  onClose?: () => void;
  isInline?: boolean;
}

export default function PrintableCAPBundleSlip({
  blocks,
  academicYear,
  sessionName,
  examDate,
  slot,
  collegeProfile = COLLEGE_PROFILE,
  onClose,
  isInline = false,
}: Props) {
  const [scriptsPerBundle, setScriptsPerBundle] = useState<number>(25);
  const [activeBundleIdx, setActiveBundleIdx] = useState<number>(0);

  // Standard Escape Key listener when modal
  useEffect(() => {
    if (isInline || !onClose) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isInline, onClose]);

  // Group allocations by subject across all active blocks
  const allAllocations = blocks.flatMap((b) =>
    b.allocations.map((a) => ({ ...a, blockNum: b.blockNumber, roomNum: b.roomNumber }))
  );

  // Subjects present
  const subjectCodes = Array.from(new Set(allAllocations.map((a) => a.subjectCode)));
  const [selectedSubject, setSelectedSubject] = useState<string>(subjectCodes[0] || "");

  const subjectAllocations = allAllocations.filter((a) => a.subjectCode === selectedSubject);
  const presentCandidates = subjectAllocations.filter((a) => a.attendance === "PRESENT");
  const absentCandidates = subjectAllocations.filter((a) => a.attendance === "ABSENT");

  // Chunk present candidates into bundles of scriptsPerBundle
  const bundles: (typeof presentCandidates)[] = [];
  for (let i = 0; i < presentCandidates.length; i += scriptsPerBundle) {
    bundles.push(presentCandidates.slice(i, i + scriptsPerBundle));
  }

  const totalBundles = Math.max(1, bundles.length);
  const currentBundle = bundles[activeBundleIdx] || [];

  return (
    <div
      className={
        isInline
          ? "print-sheet w-full mx-auto space-y-4 animate-fadeIn"
          : "fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex flex-col justify-start items-center p-4 overflow-y-auto print:p-0 print:bg-white"
      }
    >
      {/* Control Bar (Sticky at top of viewing area - Hidden on Print) */}
      <div className="w-full bg-white border border-slate-200 p-4 rounded-xl mb-4 flex flex-wrap items-center justify-between gap-3 text-xs shadow-sm sticky top-0 z-30 print:hidden">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-emerald-500/20 text-emerald-400">
            <Package size={20} />
          </div>
          <div>
            <h2 className="text-sm font-extrabold text-navy-900">
              Savitribai Phule Pune University CAP Center Answer Book Packing Slip & Form-A
            </h2>
            <p className="text-slate-500 text-[11px]">
              University Central Assessment Programme (CAP) bundle documentation
              · per Savitribai Phule Pune University CAP Scheme W.E.F. AY 2019-20
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Subject Filter */}
          <div className="flex items-center gap-1.5 px-2 py-1 bg-slate-100 rounded-lg border border-slate-200">
            <span className="text-slate-500 font-bold text-[11px]">Subject:</span>
            <select
              value={selectedSubject}
              onChange={(e) => {
                setSelectedSubject(e.target.value);
                setActiveBundleIdx(0);
              }}
              className="bg-transparent text-navy-900 font-bold outline-none cursor-pointer"
            >
              {subjectCodes.map((sc) => (
                <option key={sc} value={sc} className="bg-slate-900 text-navy-900">
                  {sc}
                </option>
              ))}
            </select>
          </div>

          {/* Bundle Size */}
          <div className="flex items-center gap-1.5 px-2 py-1 bg-slate-100 rounded-lg border border-slate-200">
            <span className="text-slate-500 font-bold text-[11px]">Bundle Size:</span>
            <select
              value={scriptsPerBundle}
              onChange={(e) => {
                setScriptsPerBundle(Number(e.target.value));
                setActiveBundleIdx(0);
              }}
              className="bg-transparent text-navy-900 font-bold outline-none cursor-pointer"
            >
              <option value={25} className="bg-slate-900 text-navy-900">25 Scripts</option>
              <option value={30} className="bg-slate-900 text-navy-900">30 Scripts</option>
              <option value={40} className="bg-slate-900 text-navy-900">40 Scripts</option>
              <option value={50} className="bg-slate-900 text-navy-900">50 Scripts</option>
            </select>
          </div>

          {/* Bundle Pager */}
          <div className="flex items-center gap-1 bg-slate-100 px-2 py-1 rounded-lg border border-slate-200">
            <button
              disabled={activeBundleIdx === 0}
              onClick={() => setActiveBundleIdx((prev) => Math.max(0, prev - 1))}
              className="p-1 text-slate-500 hover:text-navy-900 disabled:opacity-30"
            >
              <ChevronLeft size={14} />
            </button>
            <span className="text-navy-900 font-bold px-1">
              Bundle {activeBundleIdx + 1} / {totalBundles}
            </span>
            <button
              disabled={activeBundleIdx >= totalBundles - 1}
              onClick={() => setActiveBundleIdx((prev) => Math.min(totalBundles - 1, prev + 1))}
              className="p-1 text-slate-500 hover:text-navy-900 disabled:opacity-30"
            >
              <ChevronRight size={14} />
            </button>
          </div>

          <button
            onClick={() => window.print()}
            className="bg-emerald-600 hover:bg-emerald-700 text-navy-900 px-3.5 py-1.5 rounded-lg font-bold flex items-center gap-1.5 shadow-md transition"
          >
            <Printer size={14} /> Print Bundle Slip
          </button>

          {onClose && (
            <button
              onClick={onClose}
              className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-navy-900 hover:bg-rose-600 transition font-bold"
              title="Close Preview (Esc)"
              aria-label="Close"
            >
              <X size={18} />
            </button>
          )}
        </div>
      </div>

      {/* Printable Sheet (Pure White Background for Crisp Printing) */}
      <div className="print-sheet w-full bg-white text-black p-8 rounded-xl shadow-sm print:shadow-none print:m-0 print:p-4 border border-slate-300 print:border-black">
        {/* Letterhead Header */}
        <div className="border-b-2 border-black pb-3 mb-4">
          <div className="flex items-center justify-between">
            <CollegeLogo size={60} />
            <div className="text-center flex-1 px-4">
              <div className="text-[10px] font-bold tracking-wider uppercase text-gray-700">
                Dnyaneshwar Gramonnati Mandal&apos;s
              </div>
              <h1 className="text-lg font-black tracking-tight leading-tight uppercase">
                {collegeProfile.collegeName}
              </h1>
              <p className="text-xs font-semibold text-gray-800">
                {collegeProfile.location}
              </p>
              <div className="text-[11px] font-bold mt-1 text-gray-900 flex justify-center gap-4">
                <span>Center Code: <strong>0234</strong></span>
                <span>•</span>
                <span>PUNCODE: <strong>CAAP014250</strong></span>
                <span>•</span>
                <span>Affiliated to Savitribai Phule Pune University</span>
              </div>
            </div>
            <SPPULogo size={60} />
          </div>
        </div>

        {/* Title */}
        <div className="bg-slate-100 border border-slate-400 p-2 text-center mb-4 rounded">
          <h2 className="text-sm font-black uppercase tracking-wider text-black">
            Savitribai Phule Pune University CENTRAL ASSESSMENT PROGRAMME (CAP) — FORM &apos;A&apos; & BUNDLE PACKING SLIP
          </h2>
          <div className="text-[11px] font-bold text-gray-700 flex justify-center gap-4 mt-0.5">
            <span>Academic Year: <strong>{academicYear}</strong></span>
            <span>|</span>
            <span>Session: <strong>{sessionName}</strong></span>
            <span>|</span>
            <span>Slot: <strong>{slot}</strong></span>
          </div>
          <div className="text-[10px] text-gray-600 mt-0.5">
            As per Savitribai Phule Pune University Central Assessment Programme Scheme W.E.F. AY 2019-20
          </div>
        </div>

        {/* Examination & Bundle Metadata Grid */}
        <div className="grid grid-cols-2 gap-3 text-xs mb-4">
          <div className="border border-black p-3 space-y-1.5 rounded">
            <div className="flex justify-between">
              <span className="font-bold text-gray-700">Exam Date:</span>
              <span className="font-black text-black">{examDate}</span>
            </div>
            <div className="flex justify-between">
              <span className="font-bold text-gray-700">Subject Code:</span>
              <span className="font-black font-mono text-black text-sm">{selectedSubject}</span>
            </div>
            <div className="flex justify-between">
              <span className="font-bold text-gray-700">Course / Class:</span>
              <span className="font-bold text-black">{subjectAllocations[0]?.courseCode || "General"}</span>
            </div>
            <div className="flex justify-between">
              <span className="font-bold text-gray-700">Paper Name:</span>
              <span className="font-semibold text-black">{subjectAllocations[0]?.subjectName || selectedSubject}</span>
            </div>
          </div>

          <div className="border border-black p-3 space-y-1.5 rounded bg-slate-50">
            <div className="flex justify-between">
              <span className="font-bold text-gray-700">Bundle Number:</span>
              <span className="font-black text-sm text-black">
                Bundle #{activeBundleIdx + 1} of {totalBundles}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="font-bold text-gray-700">Scripts in this Bundle:</span>
              <span className="font-black font-mono text-base text-black">
                {currentBundle.length} Answer Books
              </span>
            </div>
            <div className="flex justify-between">
              <span className="font-bold text-gray-700">Total Enrolled for Subject:</span>
              <span className="font-bold text-black">{subjectAllocations.length} Candidates</span>
            </div>
            <div className="flex justify-between">
              <span className="font-bold text-gray-700">Present / Absent Count:</span>
              <span className="font-bold text-black">
                <span className="text-emerald-700 font-bold">{presentCandidates.length} Present</span> |{""}
                <span className="text-rose-700 font-bold">{absentCandidates.length} Absent</span>
              </span>
            </div>
          </div>
        </div>

        {/* Present Candidates in this Bundle */}
        <div className="mb-4">
          <div className="flex justify-between items-center mb-1.5">
            <h3 className="text-xs font-black uppercase tracking-wide">
              Answer Book Scripts Enclosed in this Parcel (PRN Numbers):
            </h3>
            <span className="text-[11px] font-bold text-gray-600">
              PRN Range: {currentBundle[0]?.prnNumber || "N/A"} to{""}
              {currentBundle[currentBundle.length - 1]?.prnNumber || "N/A"}
            </span>
          </div>

          <div className="border border-black p-3 rounded min-h-[90px] bg-white">
            <div className="grid grid-cols-5 gap-2 text-xs font-mono font-bold">
              {currentBundle.map((c, i) => (
                <div
                  key={c.registrationId}
                  className="p-1 border border-slate-300 rounded text-center bg-slate-50"
                >
                  <span className="text-[9px] text-gray-500 block font-sans">
                    #{activeBundleIdx * scriptsPerBundle + i + 1}
                  </span>
                  <span className="text-sm font-black">{c.prnNumber}</span>
                  {c.mainAnswerBookNum && (
                    <span className="text-[9px] text-brand-700 block mt-0.5">
                      {c.mainAnswerBookNum}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Absentee Record Box */}
        <div className="border-2 border-dashed border-rose-800 p-3 rounded mb-6 bg-rose-50/50">
          <div className="flex justify-between items-center mb-1">
            <span className="text-xs font-black text-rose-900 uppercase">
              Official Absentee PRN Numbers (NOT in Bundle):
            </span>
            <span className="text-xs font-bold text-rose-800">
              Total Absent: {absentCandidates.length}
            </span>
          </div>
          <div className="text-xs font-mono font-bold text-rose-900">
            {absentCandidates.length > 0
              ? absentCandidates.map((a) => a.prnNumber).join(", ")
              : "NIL (100% Attendance Recorded)"}
          </div>
        </div>

        {/* Formal Statutory Signatures */}
        <div className="pt-6 border-t-2 border-black grid grid-cols-4 gap-4 text-center text-xs mt-8">
          <div>
            <div className="h-10"></div>
            <div className="border-t border-black font-bold pt-1 text-[11px]">
              Junior Supervisor
            </div>
            <div className="text-[9px] text-gray-600">Name & Signature</div>
          </div>
          <div>
            <div className="h-10"></div>
            <div className="border-t border-black font-bold pt-1 text-[11px]">
              Senior Supervisor (Internal)
            </div>
            <div className="text-[9px] text-gray-600">Name & Signature</div>
          </div>
          <div>
            <div className="h-10"></div>
            <div className="border-t border-black font-bold pt-1 text-[11px]">
              Senior Supervisor (External)
            </div>
            <div className="text-[9px] text-gray-600">Savitribai Phule Pune University Appointed</div>
          </div>
          <div>
            <div className="h-10"></div>
            <div className="border-t border-black font-black pt-1 text-[11px]">
              College Exam Officer / Principal
            </div>
            <div className="text-[9px] text-gray-600">Center Seal & Stamp</div>
          </div>
        </div>
      </div>
    </div>
  );
}
