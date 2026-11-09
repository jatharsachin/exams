// src/components/sections/import/SPPUImportSection.tsx
"use client";

import React from "react";
import {
  UploadCloud,
  Download,
  ScrollText,
  CheckCircle2,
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
      <div className="w-full space-y-4 animate-fadeIn">
        <div className="p-6 rounded-xl border border-slate-200 bg-white space-y-4 shadow-sm">
          <div className="flex items-center gap-3 border-b border-slate-200 pb-4">
            <div className="p-2.5 rounded-xl bg-brand-50 text-brand-700">
              <ScrollText size={24} />
            </div>
            <div>
              <h2 className="text-base font-black text-navy-900">
                Download Official Savitribai Phule Pune University Hall Ticket Templates
              </h2>
              <p className="text-xs text-slate-500">
                Use standardized format compliant with Savitribai Phule Pune University Examination Section
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700">Standard CSV Template</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-brand-50 text-brand-700 border border-brand-200">
                  .CSV
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                Includes headers for PRN, StudentName, CourseCode, and SubjectCode.
              </p>
              <button
                onClick={onDownloadSampleCSV}
                className="w-full flex items-center justify-center gap-2 py-2 rounded-lg bg-brand-700 hover:bg-brand-800 text-navy-900 font-bold text-xs shadow-md transition"
              >
                <Download size={14} />
                <span>Download Sample CSV</span>
              </button>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700">Official Excel XLSX Template</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                  .XLSX
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                Formatted Excel workbook ready for batch candidate data entry and verification.
              </p>
              <button
                onClick={onDownloadSampleXLSX}
                className="w-full flex items-center justify-center gap-2 py-2 rounded-lg bg-brand-700 hover:bg-brand-800 text-navy-900 font-bold text-xs shadow-md transition"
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
        <div className="p-3.5 bg-emerald-50/80 text-emerald-700 border border-emerald-200 rounded-xl flex items-center justify-between shadow-lg">
          <div className="flex items-center gap-2 text-xs font-semibold">
            <CheckCircle2 size={16} className="text-emerald-700 shrink-0" />
            <span>{uploadMessage}</span>
          </div>
          <button
            onClick={onDismissUploadMessage}
            className="font-bold text-sm px-2 text-emerald-700 hover:text-navy-900 transition"
          >
            ✕
          </button>
        </div>
      )}

      {/* Main Upload Box */}
      <div className="p-6 rounded-xl border border-slate-200 bg-white text-center space-y-4 shadow-sm">
        <div className="p-3 rounded-xl bg-brand-50 text-brand-700 w-fit mx-auto">
          <UploadCloud size={38} />
        </div>
        <div>
          <h2 className="text-base font-black text-navy-900">
            Import University Hall Ticket CSV / Excel
          </h2>
          <p className="text-slate-500 text-xs max-w-md mx-auto mt-1">
            Directly upload university student records. Automatically extracts 10-digit PRN,
            PRN numbers, Course, and Subject enrollment.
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
          className="border-2 border-dashed rounded-xl p-8 cursor-pointer transition border-slate-200 hover:border-brand-400 bg-slate-50/70 hover:bg-slate-50 group"
        >
          <p className="font-bold text-sm text-slate-700 group-hover:text-brand-700 transition">
            Click to Select or Drag & Drop Savitribai Phule Pune University File
          </p>
          <p className="text-[10px] text-slate-500 mt-1">
            Supports CSV, XLSX with automated PRN deduplication
          </p>
        </div>

        <div className="flex items-center justify-center gap-4 text-xs text-slate-500 pt-2 border-t border-slate-200">
          <span className="flex items-center gap-1.5 text-emerald-700 font-bold">
            <ShieldCheck size={14} /> Zero Duplication Single Source of Truth
          </span>
          <span>•</span>
          <span className="text-slate-600 font-mono">
            {totalCandidates.toLocaleString()} Enrolled Candidates
          </span>
        </div>

        {totalCandidates > 0 && (
          <div className="pt-2">
            <button
              onClick={onSwitchToPlanning}
              className="px-4 py-2 rounded-xl bg-brand-700 hover:bg-brand-800 text-navy-900 font-bold text-xs flex items-center gap-2 mx-auto shadow-md transition"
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
