// src/components/sections/data/SPPUDataSection.tsx
"use client";

import React, { useState } from "react";
import SubTabBar from "@/components/ui/SubTabBar";

import { PaperSummaryRecord, MasterSubject, CollegeProfile } from "@/lib/sample-data";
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
  collegeProfile?: CollegeProfile;
  sessionName?: string;
  academicYear?: string;
}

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
  collegeProfile,
  sessionName,
  academicYear,
}: SPPUDataSectionProps) {
  const [tab, setTab] = useState<DataTab>("import");

  const pendingForms = students.filter((s) => s.formStatus === "PENDING").length;
  const distributed = students.filter((s) => s.hallTicketDistributed).length;

  return (
    <div className="space-y-5 animate-fadeIn">
      {/* Application-wide tab pattern (shared SubTabBar) */}
      <div className="px-4 pt-3 bg-white border border-slate-200 rounded-xl shadow-sm">
        <SubTabBar
          className="border-b-0 mb-0 bg-transparent px-0"
          tabs={[
            { key: "import", label: "Import Savitribai Phule Pune University Namelist", mode: "Data Intake" },
            {
              key: "summary",
              label: "Paper Summary (Savitribai Phule Pune University)",
              count: paperSummary.length,
              mode: "Summary Register",
            },
            {
              key: "halltickets",
              label: "Hall Ticket Distribution",
              count: distributed,
              mode: "Distribution Register",
            },
          ]}
          active={tab}
          onChange={setTab}
        />
      </div>

      <div className="flex items-center gap-3 px-1 text-[11px] font-bold text-slate-500">
        <span>
          Candidates:{" "}
          <strong className="text-navy-900 font-mono">
            {students.length.toLocaleString()}
          </strong>
        </span>
        {tab !== "halltickets" && (
          <span>
            Hall tickets:{" "}
            <strong className="text-emerald-600 font-mono">{distributed}</strong>
          </span>
        )}
        <span>
          Forms pending:{" "}
          <strong
            className={pendingForms > 0 ? "text-amber-600" : "text-emerald-600"}
          >
            {pendingForms}
          </strong>
        </span>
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
          collegeProfile={collegeProfile}
          sessionName={sessionName}
          academicYear={academicYear}
        />
      )}
    </div>
  );
}
