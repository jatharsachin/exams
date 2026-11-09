// src/components/sections/reports/ReportsHubSection.tsx
"use client";

import React, { useState } from "react";
import { Printer, FileText, Package } from "lucide-react";
import SubTabBar from "@/components/ui/SubTabBar";
import CentralNoticeBoardReport from "@/components/CentralNoticeBoardReport";
import PrintableBlockReport from "@/components/PrintableBlockReport";
import PrintableCAPBundleSlip from "@/components/PrintableCAPBundleSlip";
import {
  GeneratedBlock,
} from "@/lib/seating-engine";
import { CollegeProfile } from "@/lib/sample-data";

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
    <div className="space-y-4 animate-fadeIn">
      <div className="px-4 pt-3 bg-white border border-slate-200 rounded-xl shadow-sm">
        <SubTabBar
          className="border-b-0 mb-0 bg-transparent px-0"
          tabs={[
            { key: "notice" as const, label: "Notice Board Chart", mode: "Poster / Form 1" },
            {
              key: "supervisor" as const,
              label: "Supervisor Block Reports",
              count: blocks.length,
              mode: "Per-Block Form 1",
            },
            { key: "cap" as const, label: "CAP Bundle Slips", mode: "Dispatch / Form-A" },
          ]}
          active={tab}
          onChange={setTab}
        />
      </div>

      <div className="flex items-center gap-2 px-1 text-[11px] text-slate-500">
        <Printer size={13} className="text-brand-700" />
        <span>
          {tab === "notice" &&
            "Every candidate's seat number, block-wise — printed straight from the seating chart. No range approximations."}
          {tab === "supervisor" &&
            "Official Savitribai Phule Pune University Junior Supervisor statement per block, with candidate signatures and 32-page book balance."}
          {tab === "cap" &&
            "25/30 script bundle wrappers with serial slips for the Pune University CAP centre."}
        </span>
      </div>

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
          <div className="p-3.5 rounded-xl border bg-white border-slate-200 flex items-center justify-between gap-3 shadow-xs">
            <div className="flex items-center gap-3">
              <FileText size={16} className="text-brand-700" />
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Select Block:
              </span>
              <select
                value={selectedBlockIdx}
                onChange={(e) => onSelectBlockIdx(Number(e.target.value))}
                className="px-3 py-1.5 rounded-xl border bg-slate-50 border-slate-300 text-navy-900 text-xs font-bold outline-none cursor-pointer"
              >
                {blocks.map((blk, idx) => (
                  <option key={blk.blockNumber} value={idx}>
                    Block #{blk.blockNumber} (Room {blk.roomNumber}) — {blk.totalAllocated} Candidates
                  </option>
                ))}
              </select>
            </div>
          </div>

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
