// src/components/sections/import/SPPUImportSection.tsx
"use client";

import React from "react";
import {
  UploadCloud,
  FileSpreadsheet,
  Download,
  ScrollText,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";

interface SPPUImportSectionProps {
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  uploadMessage: string | null;
  onDismissUploadMessage: () => void;
  onFileUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onDownloadSampleCSV: () => void;
  onDownloadSampleXLSX: () => void;
  onSwitchToPlanning: () => void;
  totalCandidates: number;
  isTemplateView?: boolean;
}

export default function SPPUImportSection({
  fileInputRef,
  uploadMessage,
  onDismissUploadMessage,
  onFileUpload,
  onDownloadSampleCSV,
  onDownloadSampleXLSX,
  onSwitchToPlanning,
  totalCandidates,
  isTemplateView = false,
}: SPPUImportSectionProps) {
  if (isTemplateView) {
    return (
      <div className="max-w-4xl mx-auto space-y-4 animate-fadeIn">
        <div className="p-6 rounded-2xl border border-slate-800 bg-[#0d121c] space-y-4 shadow-xl">
          <div className="flex items-center gap-3 border-b border-slate-800 pb-4">
            <div className="p-2.5 rounded-xl bg-cyan-500/10 text-cyan-400">
              <ScrollText size={24} />
            </div>
            <div>
              <h2 className="text-base font-black text-white">
                Download Official SPPU Hall Ticket Templates
              </h2>
              <p className="text-xs text-gray-400">
                Use standardized format compliant with Savitribai Phule Pune University Examination Section
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div className="p-4 rounded-xl bg-[#111827] border border-slate-700/60 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-200">Standard CSV Template</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-800">
                  .CSV
                </span>
              </div>
              <p className="text-[11px] text-gray-400">
                Includes headers for SeatNumber, PRN, StudentName, CourseCode, and SubjectCode.
              </p>
              <button
                onClick={onDownloadSampleCSV}
                className="w-full flex items-center justify-center gap-2 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs shadow-md transition"
              >
                <Download size={14} />
                <span>Download Sample CSV</span>
              </button>
            </div>

            <div className="p-4 rounded-xl bg-[#111827] border border-slate-700/60 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-200">Official Excel XLSX Template</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800">
                  .XLSX
                </span>
              </div>
              <p className="text-[11px] text-gray-400">
                Formatted Excel workbook ready for batch candidate data entry and verification.
              </p>
              <button
                onClick={onDownloadSampleXLSX}
                className="w-full flex items-center justify-center gap-2 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md transition"
              >
                <Download size={14} />
                <span>Download Sample Excel</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-4 animate-fadeIn">
      {/* Upload Confirmation Toast */}
      {uploadMessage && (
        <div className="p-3.5 bg-emerald-950/80 text-emerald-300 border border-emerald-800 rounded-xl flex items-center justify-between shadow-lg">
          <div className="flex items-center gap-2 text-xs font-semibold">
            <CheckCircle2 size={16} className="text-emerald-400 shrink-0" />
            <span>{uploadMessage}</span>
          </div>
          <button
            onClick={onDismissUploadMessage}
            className="font-bold text-sm px-2 text-emerald-400 hover:text-white transition"
          >
            ✕
          </button>
        </div>
      )}

      {/* Main Upload Box */}
      <div className="p-6 rounded-2xl border border-[#1e293b] bg-[#0d121c] text-center space-y-4 shadow-xl">
        <div className="p-3 rounded-2xl bg-cyan-500/10 text-cyan-400 w-fit mx-auto">
          <UploadCloud size={38} />
        </div>
        <div>
          <h2 className="text-base font-black text-white">
            Import University Hall Ticket CSV / Excel
          </h2>
          <p className="text-gray-400 text-xs max-w-md mx-auto mt-1">
            Directly upload university student records. Automatically extracts 10-digit PRN,
            Seat Numbers, Course, and Subject enrollment.
          </p>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel"
          onChange={onFileUpload}
          className="hidden"
        />

        <div
          onClick={() => fileInputRef.current?.click()}
          className="border-2 border-dashed rounded-xl p-8 cursor-pointer transition border-slate-700 hover:border-cyan-500 bg-[#111827]/70 hover:bg-[#111827] group"
        >
          <p className="font-bold text-sm text-slate-200 group-hover:text-cyan-300 transition">
            Click to Select or Drag & Drop SPPU File
          </p>
          <p className="text-[10px] text-gray-400 mt-1">
            Supports CSV, XLSX with automated PRN deduplication
          </p>
        </div>

        <div className="flex items-center justify-center gap-4 text-xs text-gray-400 pt-2 border-t border-slate-800">
          <span className="flex items-center gap-1.5 text-emerald-400 font-bold">
            <ShieldCheck size={14} /> Zero Duplication Single Source of Truth
          </span>
          <span>•</span>
          <span className="text-gray-300 font-mono">
            {totalCandidates.toLocaleString()} Enrolled Candidates
          </span>
        </div>

        {totalCandidates > 0 && (
          <div className="pt-2">
            <button
              onClick={onSwitchToPlanning}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs flex items-center gap-2 mx-auto shadow-md transition"
            >
              <span>Proceed to Anti-Collusion Seating</span>
              <ArrowRight size={14} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
