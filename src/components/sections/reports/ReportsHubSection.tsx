// src/components/sections/reports/ReportsHubSection.tsx
"use client";

import React, { useState } from "react";
import { Printer, FileText, Package } from "lucide-react";
import CentralNoticeBoardReport from "@/components/CentralNoticeBoardReport";
import PrintableBlockReport from "@/components/PrintableBlockReport";
import PrintableCAPBundleSlip from "@/components/PrintableCAPBundleSlip";
import {
  GeneratedBlock,
} from "@/lib/seating-engine";
import { CollegeProfile } from "@/lib/sample-data";
import {
  ScreenHeader,
  ScreenTabs,
  Toolbar,
  Field,
} from "@/components/ui/ScreenKit";

type ReportTab = "notice" | "supervisor" | "cap";

interface ReportsHubSectionProps {
  blocks: GeneratedBlock[];
  selectedBlockIdx: number;
  onSelectBlockIdx: (idx: number) => void;
  academicYear: string;
  sessionName: string;
  examDate: string;
  slot: string;
  collegeProfile: CollegeProfile;
}

/**
 * One home for every printable the exam cell signs and files:
 * notice-board seating chart (Form 1 poster), per-block Supervisor Form 1
 * and CAP bundle packing slips. Three tabs instead of three hidden menu keys.
 */
export default function ReportsHubSection({
  blocks,
  selectedBlockIdx,
  onSelectBlockIdx,
  academicYear,
  sessionName,
  examDate,
  slot,
  collegeProfile,
}: ReportsHubSectionProps) {
  const [tab, setTab] = useState<ReportTab>("notice");
  const activeBlock = blocks[selectedBlockIdx] || blocks[0] || null;

  return (
    <div className="space-y-2.5 animate-fadeIn">
      <ScreenHeader
        icon={<Printer className="h-5 w-5" />}
        title="Reports & Printables"
        badge="A4 Ready"
        subtitle={
          tab === "notice"
            ? "Every candidate's PRN, block-wise — printed straight from the seating chart. No range approximations."
            : tab === "supervisor"
              ? "Official SPPU Junior Supervisor statement per block, with candidate signatures and 32-page book balance."
              : "25/30 script bundle wrappers with serial slips for the university CAP centre."
        }
      />

      <ScreenTabs
        tabs={[
          { key: "notice", label: "Notice Board Chart", mode: "Poster / Form 1" },
          {
            key: "supervisor",
            label: "Supervisor Block Reports",
            count: blocks.length,
            mode: "Per-Block Form 1",
          },
          { key: "cap", label: "CAP Bundle Slips", mode: "Dispatch / Form-A" },
        ]}
        active={tab}
        onChange={(k) => setTab(k as typeof tab)}
      />

      {tab === "notice" && (
        <CentralNoticeBoardReport
          blocks={blocks}
          academicYear={academicYear}
          sessionName={sessionName}
          examDate={examDate}
          slot={slot}
          collegeProfile={collegeProfile}
          isInline={true}
        />
      )}

      {tab === "supervisor" && (
        <div className="space-y-4">
          <Toolbar
            className="print:hidden"
            filters={
              <Field label="Block" icon={<FileText size={13} />}>
                <select
                  value={selectedBlockIdx}
                  onChange={(e) => onSelectBlockIdx(Number(e.target.value))}
                  className="bg-transparent outline-none text-xs font-bold text-navy-900 cursor-pointer"
                >
                  {blocks.map((blk, idx) => (
                    <option key={blk.blockNumber} value={idx}>
                      Block #{blk.blockNumber} (Room {blk.roomNumber}) — {blk.totalAllocated}
                    </option>
                  ))}
                </select>
              </Field>
            }
          />

          {activeBlock ? (
            <PrintableBlockReport
              block={activeBlock}
              sessionName={sessionName}
              examDate={examDate}
              slot={slot}
              collegeProfile={collegeProfile}
              isInline={true}
            />
          ) : (
            <div className="p-8 text-center text-slate-500 text-xs">
              No active exam blocks found. Please run seating allocation first.
            </div>
          )}
        </div>
      )}

      {tab === "cap" && (
        <PrintableCAPBundleSlip
          blocks={blocks}
          academicYear={academicYear}
          sessionName={sessionName}
          examDate={examDate}
          slot={slot}
          collegeProfile={collegeProfile}
          isInline={true}
        />
      )}

      <div className="flex items-center gap-2 px-1 text-[10px] text-slate-400">
        <Package size={12} />
        <span>All reports generate from the Masters &amp; candidate registry — 0 manual typing.</span>
      </div>
    </div>
  );
}
