// src/components/sections/conduction/DutyOrdersSection.tsx
"use client";

/**
 * Duty Roster & Principal's Orders — one screen, two tabs.
 *
 * The exam cell does two related jobs in the same sitting:
 *   1. allocate the duty (roster + supervision + relief)
 *   2. issue the signed orders for that duty
 * Keeping them on one screen removes the "which tab was it on?" hunt.
 */

import React, { useState } from "react";
import SubTabBar from "@/components/ui/SubTabBar";
import SupervisorRosterSection from "@/components/sections/planning/SupervisorRosterSection";
import PrincipalOrdersSection from "@/components/sections/orders/PrincipalOrdersSection";
import {
  CollegeProfile,
  DailySlotType,
  DutyAssignmentRecord,
  ExamCycle,
  ExamOrderRecord,
  ExamScheduleEntry,
  MasterStaff,
  RemunerationRateMaster,
  StockIssueRecord,
  StockReceiptRecord,
} from "@/lib/sample-data";
import { StudentCandidate, GeneratedBlock } from "@/lib/seating-engine";

interface Props {
  /** Which tab opens first ("orders" when the operator came from the orders link). */
  initialTab?: "roster" | "orders";
  staff: MasterStaff[];
  blocks: GeneratedBlock[];
  remunerationRates?: RemunerationRateMaster[];
  dutyAssignments: DutyAssignmentRecord[];
  onUpdateDutyAssignments: (duties: DutyAssignmentRecord[]) => void;
  examDate: string;
  slot: DailySlotType;
  academicYear: string;
  sessionName: string;
  onOpenRemunerationBill?: () => void;
  onSaveRoster?: () => void;
  isRosterSaved?: boolean;

  orders: ExamOrderRecord[];
  onUpdateOrders: (orders: ExamOrderRecord[]) => void;
  cycles: ExamCycle[];
  onUpdateCycles: (cycles: ExamCycle[]) => void;
  collegeProfile: CollegeProfile;
  timetable: ExamScheduleEntry[];
  blocksByDate: Record<string, GeneratedBlock[]>;
  students: StudentCandidate[];
  receipts: StockReceiptRecord[];
  issues: StockIssueRecord[];
}

export default function DutyOrdersSection({
  initialTab = "roster",
  staff,
  blocks,
  remunerationRates,
  dutyAssignments,
  onUpdateDutyAssignments,
  examDate,
  slot,
  academicYear,
  sessionName,
  onOpenRemunerationBill,
  onSaveRoster,
  isRosterSaved,
  orders,
  onUpdateOrders,
  cycles,
  onUpdateCycles,
  collegeProfile,
  timetable,
  blocksByDate,
  students,
  receipts,
  issues,
}: Props) {
  const [tab, setTab] = useState<"roster" | "orders">(initialTab);

  return (
    <div className="space-y-4 animate-fadeIn">
      <div className="px-4 pt-3 bg-white border border-slate-200 rounded-xl shadow-sm">
        <SubTabBar
          className="border-b-0 mb-0 bg-transparent px-0"
          tabs={[
            {
              key: "roster",
              label: "Main (Duty Roster)",
              mode: "Allocation",
            },
            {
              key: "orders",
              label: "Principal's Orders",
              count: orders.length,
              mode: "Signed Orders",
            },
          ]}
          active={tab}
          onChange={setTab}
        />
      </div>

      {tab === "roster" ? (
        <SupervisorRosterSection
          staff={staff}
          blocks={blocks}
          remunerationRates={remunerationRates}
          dutyAssignments={dutyAssignments}
          onUpdateDutyAssignments={onUpdateDutyAssignments}
          examDate={examDate}
          slot={slot}
          academicYear={academicYear}
          sessionName={sessionName}
          onOpenRemunerationBill={onOpenRemunerationBill}
          onSaveRoster={onSaveRoster}
          isRosterSaved={isRosterSaved}
        />
      ) : (
        <PrincipalOrdersSection
          orders={orders}
          onUpdateOrders={onUpdateOrders}
          cycles={cycles}
          onUpdateCycles={onUpdateCycles}
          collegeProfile={collegeProfile}
          academicYear={academicYear}
          sessionName={sessionName}
          examDate={examDate}
          slot={slot}
          timetable={timetable}
          blocksByDate={blocksByDate}
          duties={dutyAssignments}
          staff={staff}
          students={students}
          receipts={receipts}
          issues={issues}
        />
      )}
    </div>
  );
}
