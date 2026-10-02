// src/components/sections/data/SPPUDataSection.tsx
"use client";

import React, { useState } from "react";
import { FolderSync, ClipboardList, Ticket, Layers } from "lucide-react";
import { PaperSummaryRecord, MasterSubject } from "@/lib/sample-data";
import { StudentCandidate } from "@/lib/seating-engine";
import SPPUImportSection from "@/components/sections/import/SPPUImportSection";
import PaperSummarySection from "@/components/sections/planning/PaperSummarySection";
import HallTicketSection from "@/components/sections/conduction/HallTicketSection";

type DataTab = "import" | "summary" | "halltickets";

interface SPPUDataSectionProps {
  // Import tab
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  uploadMessage: string | null;
  onDismissUploadMessage: () => void;
  onFileUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onDownloadSampleCSV: () => void;
  onDownloadSampleXLSX: () => void;
  onSwitchToPlanning: () => void;
  // Shared data
  students: StudentCandidate[];
  subjects: MasterSubject[];
  paperSummary: PaperSummaryRecord[];
  onUpdatePaperSummary: (records: PaperSummaryRecord[]) => void;
  onUpdateStudents: (students: StudentCandidate[]) => void;
}

const TABS: { key: DataTab; label: string; Icon: typeof FolderSync }[] = [
  { key: "import", label: "Import SPPU Namelist", Icon: FolderSync },
  { key: "summary", label: "Paper Summary (SPPU)", Icon: ClipboardList },
  { key: "halltickets", label: "Hall Ticket Distribution", Icon: Ticket },
];

/**
 * One home for every file the university sends the college:
 * namelist/hall-ticket import, the paper-wise summary statement and the
 * hall-ticket distribution register. Three tabs instead of three menu items.
 */
export default function SPPUDataSection({
  fileInputRef,
  uploadMessage,
  onDismissUploadMessage,
  onFileUpload,
  onDownloadSampleCSV,
  onDownloadSampleXLSX,
  onSwitchToPlanning,
  students,
  subjects,
  paperSummary,
  onUpdatePaperSummary,
  onUpdateStudents,
}: SPPUDataSectionProps) {
  const [tab, setTab] = useState<DataTab>("import");

  const pendingForms = students.filter((s) => s.formStatus === "PENDING").length;
  const distributed = students.filter((s) => s.hallTicketDistributed).length;

  return (
    <div className="space-y-5 animate-fadeIn">
      {/* Tab Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-2 rounded-xl bg-white border border-slate-200 shadow-sm">
        <div className="flex items-center gap-2 px-2">
          <Layers size={16} className="text-teal-700" />
          <span className="text-xs font-black uppercase tracking-wider text-slate-700">
            SPPU Data &amp; Records
          </span>
        </div>
        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-50 border border-slate-200 flex-1">
          {TABS.map(({ key, label, Icon }) => {
            const active = tab === key;
            return (
              <button
                key={key}
                onClick={() => setTab(key)}
                className={`flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-bold transition ${
                  active
                    ? "bg-teal-700 text-white shadow-sm"
                    : "text-slate-600 hover:bg-white hover:text-slate-900"
                }`}
              >
                <Icon size={14} />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </div>
        <div className="flex items-center gap-3 px-2 text-[11px] font-bold text-slate-500 whitespace-nowrap">
          <span>
            Candidates:{" "}
            <strong className="text-slate-900 font-mono">
              {students.length.toLocaleString()}
            </strong>
          </span>
          {tab !== "halltickets" && (
            <span>
              Hall tickets:{" "}
              <strong className="text-emerald-600 font-mono">
                {distributed}
              </strong>
            </span>
          )}
          <span>
            Forms pending:{" "}
            <strong
              className={
                pendingForms > 0 ? "text-amber-600" : "text-emerald-600"
              }
            >
              {pendingForms}
            </strong>
          </span>
        </div>
      </div>

      {/* Active panel */}
      {tab === "import" && (
        <SPPUImportSection
          fileInputRef={fileInputRef}
          uploadMessage={uploadMessage}
          onDismissUploadMessage={onDismissUploadMessage}
          onFileUpload={onFileUpload}
          onDownloadSampleCSV={onDownloadSampleCSV}
          onDownloadSampleXLSX={onDownloadSampleXLSX}
          onSwitchToPlanning={onSwitchToPlanning}
          totalCandidates={students.length}
        />
      )}

      {tab === "summary" && (
        <PaperSummarySection
          students={students}
          subjects={subjects}
          paperSummary={paperSummary}
          onUpdatePaperSummary={onUpdatePaperSummary}
        />
      )}

      {tab === "halltickets" && (
        <HallTicketSection
          students={students}
          onUpdateStudents={onUpdateStudents}
        />
      )}
    </div>
  );
}