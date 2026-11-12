// src/components/sections/data/SPPUDataSection.tsx
"use client";

import React, { useState } from "react";
import { Database } from "lucide-react";

import { PaperSummaryRecord, MasterSubject, CollegeProfile } from "@/lib/sample-data";
import { StudentCandidate } from "@/lib/seating-engine";
import SPPUImportSection from "@/components/sections/import/SPPUImportSection";
import PaperSummarySection from "@/components/sections/planning/PaperSummarySection";
import HallTicketSection from "@/components/sections/conduction/HallTicketSection";
import {
  ScreenHeader,
  ScreenTabs,
  KpiStrip,
} from "@/components/ui/ScreenKit";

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
    <div className="space-y-2.5 animate-fadeIn">
      <ScreenHeader
        icon={<Database className="h-5 w-5" />}
        title="SPPU Data & Records"
        subtitle="Import the university namelist, reconcile the paper summary and record hall-ticket distribution."
      />

      {/* Application-wide tab pattern (shared ScreenTabs) */}
      <ScreenTabs
        tabs={[
          { key: "import", label: "Import SPPU Namelist", mode: "Data Intake" },
          {
            key: "summary",
            label: "Paper Summary (SPPU)",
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
        onChange={(k) => setTab(k as typeof tab)}
      />

      <KpiStrip
        className="print:hidden"
        items={[
          {
            label: "Candidates",
            value: students.length.toLocaleString(),
            tone: "brand",
          },
          {
            label: "Hall Tickets Distributed",
            value: distributed,
            tone: "emerald",
          },
          {
            label: "Forms Pending",
            value: pendingForms,
            tone: pendingForms > 0 ? "amber" : "slate",
          },
          {
            label: "Paper Summary Rows",
            value: paperSummary.length,
            tone: "slate",
          },
        ]}
      />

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
