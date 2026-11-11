// src/components/sections/planning/SupervisorRosterSection.tsx
"use client";

import React, { useState, useMemo } from "react";
import {
  Users,
  PlusCircle,
  ClipboardCheck,
  Save,
  Check,
  Printer,
  Calendar,
  Plus,
  UserCheck,
  Coins,
} from "lucide-react";
import BulkActionBar from "@/components/BulkActionBar";
import SubTabBar from "@/components/ui/SubTabBar";
import {
  MasterStaff,
  RemunerationRateMaster,
  DutyAssignmentRecord,
  SPPUExamRole,
  DailySlotType,
  SPPU_DEFAULT_REMUNERATION_RATES,
} from "@/lib/sample-data";
import { GeneratedBlock } from "@/lib/seating-engine";
import { safeLower } from "@/lib/safe";
import { suggestDutyAllocation } from "@/lib/duty-suggestion";

interface SupervisorRosterSectionProps {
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
}

export default function SupervisorRosterSection({
  staff,
  blocks,
  remunerationRates = SPPU_DEFAULT_REMUNERATION_RATES,
  dutyAssignments,
  onUpdateDutyAssignments,
  examDate,
  slot,
  academicYear,
  sessionName,
  onOpenRemunerationBill,
  onSaveRoster,
  isRosterSaved = true,
}: SupervisorRosterSectionProps) {
  const [activeSubTab, setActiveSubTab] = useState<"session-duties" | "staff-ledger">("session-duties");
  const [selectedDutyIds, setSelectedDutyIds] = useState<string[]>([]);
  const [filterQuery, setFilterQuery] = useState("");
  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [newRole, setNewRole] = useState<SPPUExamRole>("JUNIOR_SUPERVISOR");
  const [newStaffId, setNewStaffId] = useState<string>("");
  // Derived selection: if the chosen staff member is deleted from the master,
  // fall back to the first available one (the old capture-at-mount value left
  // the "Assign Staff" button silently doing nothing).
  const effectiveNewStaffId =
    newStaffId && staff.some((s) => s.id === newStaffId)
      ? newStaffId
      : staff[0]?.id || "";
  const [newBlockNum, setNewBlockNum] = useState<number>(1);
  // Duty allocation proposal — reviewed and applied by the operator.
  const [suggestionOpen, setSuggestionOpen] = useState(false);

  /** Fair-share duty proposal for the live blocks (nothing is applied silently). */
  const dutySuggestion = useMemo(() => {
    const load: Record<string, number> = {};
    dutyAssignments.forEach((d) => {
      if (d.examDate === examDate && d.slot === slot && d.staffId) {
        load[d.staffId] = (load[d.staffId] ?? 0) + 1;
      }
    });
    return suggestDutyAllocation(blocks, staff, load);
  }, [blocks, staff, dutyAssignments, examDate, slot]);

  const applySuggestion = () => {
    if (dutySuggestion.suggestions.length === 0) return;
    const existing = dutyAssignments.filter(
      (d) => !(d.examDate === examDate && d.slot === slot && d.role === "JUNIOR_SUPERVISOR")
    );
    const now = Date.now();
    const proposed: DutyAssignmentRecord[] = dutySuggestion.suggestions.map((s, i) => ({
      id: `duty-suggest-jr-${s.blockNumber}-${now}-${i}`,
      examDate,
      slot,
      role: "JUNIOR_SUPERVISOR",
      staffId: s.staffId,
      staffName: s.staffName,
      employeeCode: s.employeeCode,
      department: s.department,
      assignedBlockNumber: s.blockNumber,
      assignedRoomNumber: s.roomNumber,
      attendanceStatus: "REPORTED",
    }));
    onUpdateDutyAssignments([...existing, ...proposed]);
    setSuggestionOpen(false);
  };

  // Filter duties for current date and slot
  const currentSessionDuties = useMemo(() => {
    return dutyAssignments.filter((d) => d.examDate === examDate && d.slot === slot);
  }, [dutyAssignments, examDate, slot]);

  // Rate lookup map by roleCode
  const rateMap = useMemo(() => {
    const map = new Map<SPPUExamRole, RemunerationRateMaster>();
    remunerationRates.forEach((r) => map.set(r.roleCode, r));
    return map;
  }, [remunerationRates]);

  // Financial calculations for current session
  const financialSummary = useMemo(() => {
    let teachingTotal = 0;
    let nonTeachingTotal = 0;
    let administrativeTotal = 0;
    let totalTADA = 0;

    currentSessionDuties.forEach((d) => {
      if (d.attendanceStatus === "ABSENT") return;
      const rate = rateMap.get(d.role);
      const fee = rate?.sessionRate || 150;
      const tada = (d.taClaimed || 0) + (d.daClaimed || 0);
      totalTADA += tada;

      if (rate?.category === "NON_TEACHING") {
        nonTeachingTotal += fee;
      } else if (rate?.category === "ADMINISTRATIVE") {
        administrativeTotal += fee;
      } else {
        teachingTotal += fee;
      }
    });

    const grandTotal = teachingTotal + nonTeachingTotal + administrativeTotal + totalTADA;

    return {
      teachingTotal,
      nonTeachingTotal,
      administrativeTotal,
      totalTADA,
      grandTotal,
      headCount: currentSessionDuties.filter((d) => d.attendanceStatus !== "ABSENT").length,
    };
  }, [currentSessionDuties, rateMap]);

  // Auto-Allocate Session Duties based on blocks and staff
  const handleAutoAllocateDuties = () => {
    const newDuties: DutyAssignmentRecord[] = [];

    // 1. Center In-Charge (Principal)
    const prin = staff.find((s) => s.category === "ADMINISTRATIVE" && s.designation.includes("Principal")) || staff[0];
    if (prin) {
      newDuties.push({
        id: `duty-auto-prin-${Date.now()}`,
        examDate,
        slot,
        role: "CENTER_INCHARGE",
        staffId: prin.id,
        staffName: prin.fullName,
        employeeCode: prin.employeeCode,
        department: prin.department,
        attendanceStatus: "REPORTED",
      });
    }

    // 2. College Examination Officer (CEO)
    const ceo = staff.find((s) => s.category === "ADMINISTRATIVE" && s.designation.includes("CEO")) || staff[1];
    if (ceo) {
      newDuties.push({
        id: `duty-auto-ceo-${Date.now()}`,
        examDate,
        slot,
        role: "CEO",
        staffId: ceo.id,
        staffName: ceo.fullName,
        employeeCode: ceo.employeeCode,
        department: ceo.department,
        attendanceStatus: "REPORTED",
      });
    }

    // 3. External Senior Supervisor
    const ext = staff.find((s) => s.isExternal) || {
      id: "st-ext-def",
      employeeCode: "EXT-801",
      fullName: "Dr. V. M. Shirole",
      department: "Savitribai Phule Pune University University Appointee",
      collegeName: "ACS College, Narayangaon",
      phone: "9422501234",
      dutyCount: 1,
      isAvailable: true,
      designation: "External Senior Supervisor",
    };
    newDuties.push({
      id: `duty-auto-ext-${Date.now()}`,
      examDate,
      slot,
      role: "SENIOR_SUPERVISOR_EXT",
      staffId: ext.id,
      staffName: ext.fullName,
      employeeCode: ext.employeeCode,
      department: ext.department,
      isExternal: true,
      externalCollegeName: ext.collegeName || "Savitribai Phule Pune University Affiliated College",
      taClaimed: 150,
      daClaimed: 150,
      attendanceStatus: "REPORTED",
    });

    // 4. Internal Senior Supervisor
    const internalFaculty = staff.filter((s) => !s.isExternal && s.category !== "NON_TEACHING" && s.category !== "ADMINISTRATIVE");
    const intSr = internalFaculty[0] || staff[2];
    if (intSr) {
      newDuties.push({
        id: `duty-auto-intsr-${Date.now()}`,
        examDate,
        slot,
        role: "SENIOR_SUPERVISOR_INT",
        staffId: intSr.id,
        staffName: intSr.fullName,
        employeeCode: intSr.employeeCode,
        department: intSr.department,
        attendanceStatus: "REPORTED",
      });
    }

    // 5. Junior Supervisors (1 per Block)
    // Guard the modulo: with no internal faculty `idx % 0` is NaN and the
    // lookup silently returned undefined, so NO supervisor was ever allocated.
    const availableJr = internalFaculty.slice(1);
    if (availableJr.length > 0 || internalFaculty.length > 0) {
      blocks.forEach((blk, idx) => {
        const assignedTeacher =
          (availableJr.length > 0
            ? availableJr[idx % availableJr.length]
            : undefined) ||
          (internalFaculty.length > 0
            ? internalFaculty[idx % internalFaculty.length]
            : undefined);
        if (assignedTeacher) {
          newDuties.push({
            id: `duty-auto-jr-${blk.blockNumber}-${Date.now()}`,
            examDate,
            slot,
            role: "JUNIOR_SUPERVISOR",
            staffId: assignedTeacher.id,
            staffName: assignedTeacher.fullName,
            employeeCode: assignedTeacher.employeeCode,
            department: assignedTeacher.department,
            assignedBlockNumber: blk.blockNumber,
            assignedRoomNumber: blk.roomNumber,
            attendanceStatus: "REPORTED",
          });
        }
      });
    }

    // 6. Reliever Supervisor (1 for every 5 blocks)
    const relieverTeacher =
      (availableJr.length > 0
        ? availableJr[blocks.length % availableJr.length]
        : undefined) ||
      (internalFaculty.length > 0
        ? internalFaculty[internalFaculty.length - 1]
        : undefined);
    if (relieverTeacher) {
      newDuties.push({
        id: `duty-auto-reliever-${Date.now()}`,
        examDate,
        slot,
        role: "RELIEVER",
        staffId: relieverTeacher.id,
        staffName: relieverTeacher.fullName,
        employeeCode: relieverTeacher.employeeCode,
        department: relieverTeacher.department,
        assignedRoomNumber: `All Blocks (1 to ${blocks.length})`,
        attendanceStatus: "REPORTED",
      });
    }

    // 7. Non-Teaching Staff (Clerk, Peon, Sweeper)
    const clerks = staff.filter((s) => s.category === "NON_TEACHING" && s.designation.includes("Clerk"));
    const peons = staff.filter((s) => s.category === "NON_TEACHING" && (s.designation.includes("Peon") || s.designation.includes("Waterman")));
    const sweepers = staff.filter((s) => s.category === "NON_TEACHING" && s.designation.includes("Sweeper"));

    const clk = clerks[0] || { id: "clk-1", employeeCode: "NT-101", fullName: "Shri. S. M. Rahane", department: "Exam Section", designation: "Senior Clerk", phone: "9822000000", dutyCount: 1, isAvailable: true };
    newDuties.push({
      id: `duty-auto-clk-${Date.now()}`,
      examDate,
      slot,
      role: "EXAM_CLERK",
      staffId: clk.id,
      staffName: clk.fullName,
      employeeCode: clk.employeeCode,
      department: clk.department,
      attendanceStatus: "REPORTED",
    });

    const peon = peons[0] || { id: "peon-1", employeeCode: "NT-201", fullName: "Shri. D. B. Jadhav", department: "Support Staff", designation: "Peon", phone: "9822000001", dutyCount: 1, isAvailable: true };
    newDuties.push({
      id: `duty-auto-peon-${Date.now()}`,
      examDate,
      slot,
      role: "WATERMAN_PEON",
      staffId: peon.id,
      staffName: peon.fullName,
      employeeCode: peon.employeeCode,
      department: peon.department,
      attendanceStatus: "REPORTED",
    });

    const swp = sweepers[0] || { id: "swp-1", employeeCode: "NT-301", fullName: "Smt. S. P. Kamble", department: "Housekeeping", designation: "Sweeper", phone: "9822000002", dutyCount: 1, isAvailable: true };
    newDuties.push({
      id: `duty-auto-swp-${Date.now()}`,
      examDate,
      slot,
      role: "SWEEPER",
      staffId: swp.id,
      staffName: swp.fullName,
      employeeCode: swp.employeeCode,
      department: swp.department,
      attendanceStatus: "REPORTED",
    });

    // Replace current date+slot assignments with new allocations
    const preserved = dutyAssignments.filter((d) => !(d.examDate === examDate && d.slot === slot));
    onUpdateDutyAssignments([...preserved, ...newDuties]);
  };

  // Toggle duty attendance
  const handleToggleAttendance = (dutyId: string) => {
    onUpdateDutyAssignments(
      dutyAssignments.map((d) => {
        if (d.id === dutyId) {
          return {
            ...d,
            attendanceStatus: d.attendanceStatus === "REPORTED" ? "ABSENT" : "REPORTED",
          };
        }
        return d;
      })
    );
  };

  // Remove individual duty
  const handleRemoveDuty = (dutyId: string) => {
    onUpdateDutyAssignments(dutyAssignments.filter((d) => d.id !== dutyId));
  };

  // Add Manual Duty
  const handleAddManualDuty = () => {
    const selectedSt = staff.find((s) => s.id === effectiveNewStaffId);
    if (!selectedSt) return;

    const rate = rateMap.get(newRole);
    const isExt = newRole === "SENIOR_SUPERVISOR_EXT" || !!selectedSt.isExternal;

    const newDuty: DutyAssignmentRecord = {
      id: `duty-${Date.now()}`,
      examDate,
      slot,
      role: newRole,
      staffId: selectedSt.id,
      staffName: selectedSt.fullName,
      employeeCode: selectedSt.employeeCode,
      department: selectedSt.department,
      assignedBlockNumber: newRole === "JUNIOR_SUPERVISOR" ? newBlockNum : undefined,
      assignedRoomNumber: newRole === "JUNIOR_SUPERVISOR" ? blocks[newBlockNum - 1]?.roomNumber || `Hall-${newBlockNum}` : undefined,
      isExternal: isExt,
      externalCollegeName: selectedSt.collegeName || (isExt ? "Savitribai Phule Pune University Appointed External College" : undefined),
      taClaimed: isExt ? rate?.travelAllowanceTA || 150 : 0,
      daClaimed: isExt ? rate?.dailyAllowanceDA || 150 : 0,
      attendanceStatus: "REPORTED",
    };

    onUpdateDutyAssignments([...dutyAssignments, newDuty]);
    setManualModalOpen(false);
  };

  // Role title helper — single palette: internal roles = teal, external = amber
  const getRoleBadge = (role: SPPUExamRole) => {
    switch (role) {
      case "CENTER_INCHARGE":
        return { label: "Chief Conductor / Principal", color: "bg-brand-50 text-brand-800 border-brand-200" };
      case "CEO":
        return { label: "Exam Officer (CEO)", color: "bg-brand-50 text-brand-800 border-brand-200" };
      case "SENIOR_SUPERVISOR_EXT":
        return { label: "Sr. Supervisor (External)", color: "bg-amber-50 text-amber-800 border-amber-200" };
      case "SENIOR_SUPERVISOR_INT":
        return { label: "Sr. Supervisor (Internal)", color: "bg-brand-50 text-brand-800 border-brand-200" };
      case "JUNIOR_SUPERVISOR":
        return { label: "Junior Supervisor", color: "bg-brand-50 text-brand-700 border-brand-200" };
      case "RELIEVER":
        return { label: "Reliever Supervisor", color: "bg-brand-50 text-brand-300 border-brand-800" };
      case "EXAM_CLERK":
        return { label: "Exam Dispatch Clerk", color: "bg-slate-100 text-slate-600 border-slate-200" };
      case "WATERMAN_PEON":
        return { label: "Waterman / Peon", color: "bg-slate-100 text-slate-600 border-slate-200" };
      case "SWEEPER":
        return { label: "Sweeper", color: "bg-slate-100 text-slate-600 border-slate-200" };
      default:
        return { label: role, color: "bg-slate-100 text-slate-600 border-slate-200" };
    }
  };

  return (
    <div className="space-y-4 animate-fadeIn">
      {/* DUTY ALLOCATION SUGGESTION (review + explicit apply) */}
      {suggestionOpen && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-black text-navy-900 flex items-center gap-2">
                <ClipboardCheck size={15} className="text-amber-600" />
                Suggested Duty Allocation
              </h3>
              <p className="text-[11px] text-slate-600">{dutySuggestion.message}</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setSuggestionOpen(false)}
                className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold"
              >
                Close
              </button>
              <button
                onClick={applySuggestion}
                disabled={dutySuggestion.suggestions.length === 0}
                className="px-3.5 py-1.5 rounded-lg bg-brand-700 hover:bg-brand-800 text-white text-[11px] font-black disabled:opacity-40"
              >
                Apply This Proposal
              </button>
            </div>
          </div>

          {dutySuggestion.suggestions.length === 0 ? (
            <p className="text-xs text-slate-500">
              No proposal available — {dutySuggestion.message}
            </p>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-amber-200 bg-white">
              <table className="w-full text-xs">
                <thead className="bg-slate-50">
                  <tr className="border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px] tracking-wider">
                    <th className="py-2 px-3 text-left">Block</th>
                    <th className="py-2 px-3 text-left">Room</th>
                    <th className="py-2 px-3 text-right">Candidates</th>
                    <th className="py-2 px-3 text-left">Proposed Supervisor</th>
                    <th className="py-2 px-3 text-right">Total Duties</th>
                    <th className="py-2 px-3 text-left">Reason</th>
                  </tr>
                </thead>
                <tbody>
                  {dutySuggestion.suggestions.map((s) => (
                    <tr key={s.blockNumber} className="border-b border-slate-100">
                      <td className="py-2 px-3 font-black text-navy-900">
                        #{s.blockNumber}
                      </td>
                      <td className="py-2 px-3 text-slate-600">{s.roomNumber}</td>
                      <td className="py-2 px-3 text-right font-mono">{s.candidates}</td>
                      <td className="py-2 px-3">
                        <span className="font-bold text-navy-900">{s.staffName}</span>
                        <span className="block text-[10px] text-slate-500">
                          {s.employeeCode} · {s.designation}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-right font-mono font-bold">
                        {s.totalDuties}
                      </td>
                      <td className="py-2 px-3 text-[11px] text-slate-500">{s.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {dutySuggestion.reliever && (
            <p className="text-[11px] text-slate-600">
              <strong>Reliever:</strong> {dutySuggestion.reliever.staffName} —{" "}
              {dutySuggestion.reliever.reason}
            </p>
          )}
          {dutySuggestion.excluded.length > 0 && (
            <p className="text-[10px] text-slate-400">
              Not eligible for block duty:{" "}
              {dutySuggestion.excluded
                .map((e) => `${e.name} (${e.reason})`)
                .join(", ")}
            </p>
          )}
        </div>
      )}

      {/* 1. TOP HEADER & WORKFLOW SWITCHER */}
      <div className="p-5 rounded-xl border border-slate-200 bg-white space-y-4 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-brand-500/20 text-brand-700 border border-brand-200">
                Savitribai Phule Pune University Examination Ordinance
              </span>
              <span className="text-[10px] font-bold text-slate-500 font-mono">
                {academicYear} • {sessionName}
              </span>
            </div>
            <h2 className="text-base md:text-lg font-black text-navy-900 flex items-center gap-2 mt-1">
              <Users size={20} className="text-brand-700" />
              <span>Examination Duty Assignment & Remuneration Roster</span>
            </h2>
            <p className="text-xs text-slate-500">
              Session-wise invigilation allocation, external observer appointments & official Savitribai Phule Pune University circular billing
            </p>
          </div>

          {/* Action Toolbar */}
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={handleAutoAllocateDuties}
              className="px-3.5 py-2 rounded-xl bg-brand-700 hover:bg-brand-800 text-navy-900 font-extrabold text-xs flex items-center gap-1.5 shadow-lg shadow-brand-950/40 transition hover:scale-[1.02]"
              title="Automatically allocate supervisors, relievers, clerks and peons to active blocks"
            >
              <PlusCircle size={14} />
              <span>Auto-Allocate Session</span>
            </button>
            <button
              onClick={() => setSuggestionOpen((v) => !v)}
              className="px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-extrabold text-xs flex items-center gap-1.5 transition"
              title="See a fair-share duty proposal for every block, then apply it if you agree"
            >
              <ClipboardCheck size={14} />
              <span>Suggest Duty Allocation</span>
            </button>

            <button
              onClick={() => setManualModalOpen(true)}
              className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 font-bold text-xs flex items-center gap-1.5 transition"
            >
              <Plus size={14} />
              <span>Assign Staff</span>
            </button>

            {onOpenRemunerationBill && (
              <button
                onClick={onOpenRemunerationBill}
                className="px-3.5 py-2 rounded-xl bg-brand-700 hover:bg-brand-800 text-navy-900 font-extrabold text-xs flex items-center gap-1.5 shadow-lg shadow-amber-950/50 transition hover:scale-[1.02]"
              >
                <Printer size={14} />
                <span>Savitribai Phule Pune University Remuneration Bill</span>
              </button>
            )}

            {onSaveRoster && (
              <button
                onClick={onSaveRoster}
                className={`px-4 py-2 rounded-xl font-black text-xs flex items-center gap-1.5 shadow-lg transition ${
                  isRosterSaved
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-700 hover:bg-emerald-50"
                    : "bg-emerald-500 hover:bg-emerald-400 text-black animate-pulse"
                }`}
              >
                {isRosterSaved ? (
                  <>
                    <Check size={14} className="text-emerald-700" />
                    <span>Roster Saved</span>
                  </>
                ) : (
                  <>
                    <Save size={14} />
                    <span>Save Roster</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* FINANCIAL SUMMARY & SESSION BAR */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <span className="text-[10px] uppercase font-bold text-slate-500 flex items-center gap-1">
              <Calendar size={11} className="text-brand-700" /> Session Date
            </span>
            <div className="font-mono font-black text-xs text-navy-900 mt-1">{examDate}</div>
            <div className="text-[10px] text-brand-700 font-semibold mt-0.5">{slot.split("")[0]}</div>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <span className="text-[10px] uppercase font-bold text-slate-500">Total Appointees</span>
            <div className="font-mono font-black text-base text-navy-900 mt-0.5">
              {financialSummary.headCount} Staff
            </div>
            <div className="text-[10px] text-slate-500">
              {blocks.length} Active Blocks
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <span className="text-[10px] uppercase font-bold text-slate-500">Teaching Honorarium</span>
            <div className="font-mono font-black text-sm text-brand-700 mt-1">
              ₹{financialSummary.teachingTotal.toLocaleString()}
            </div>
            <div className="text-[10px] text-brand-700/80">Sr. & Jr. Supervisors</div>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <span className="text-[10px] uppercase font-bold text-slate-500">Non-Teaching Cost</span>
            <div className="font-mono font-black text-sm text-emerald-700 mt-1">
              ₹{financialSummary.nonTeachingTotal.toLocaleString()}
            </div>
            <div className="text-[10px] text-emerald-700/80">Clerks, Peons, Sweeper</div>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <span className="text-[10px] uppercase font-bold text-slate-500">TA / DA Allowances</span>
            <div className="font-mono font-black text-sm text-amber-600 mt-1">
              ₹{financialSummary.totalTADA.toLocaleString()}
            </div>
            <div className="text-[10px] text-amber-700/80">External Observers</div>
          </div>

          <div className="p-3 rounded-xl bg-brand-50 border border-brand-200 shadow-sm">
            <span className="text-[10px] uppercase font-extrabold text-brand-800 flex items-center gap-1">
              <Coins size={12} className="text-brand-700" /> Session Total
            </span>
            <div className="font-mono font-black text-base text-brand-800 mt-0.5">
              ₹{financialSummary.grandTotal.toLocaleString()}
            </div>
            <div className="text-[10px] text-slate-600">Savitribai Phule Pune University Approved Budget</div>
          </div>
        </div>

        {/* Application-wide tab pattern */}
        <SubTabBar
          tabs={[
            {
              key: "session-duties",
              label: "Active Session Duty Allocations",
              count: currentSessionDuties.length,
              mode: "Duty Allocation",
            },
            {
              key: "staff-ledger",
              label: "All Staff Registry & Cumulative Ledger",
              count: staff.length,
              mode: "Records Ledger",
            },
          ]}
          active={activeSubTab}
          onChange={setActiveSubTab}
        />

        {/* TAB 1: ACTIVE SESSION DUTY ALLOCATIONS */}
        {activeSubTab === "session-duties" && (
          <div className="space-y-3">
            {currentSessionDuties.length > 0 && (
              <BulkActionBar
                selectedCount={selectedDutyIds.length}
                totalCount={currentSessionDuties.length}
                noun="duty"
                isAllSelected={
                  currentSessionDuties.length > 0 &&
                  selectedDutyIds.length === currentSessionDuties.length
                }
                onSelectAll={() =>
                  setSelectedDutyIds(
                    selectedDutyIds.length === currentSessionDuties.length
                      ? []
                      : currentSessionDuties.map((d) => d.id)
                  )
                }
                actions={[
                  {
                    key: "reported",
                    label: "Mark Reported",
                    variant: "brand",
                    onClick: () => {
                      selectedDutyIds.forEach((id) => handleToggleAttendance(id));
                      setSelectedDutyIds([]);
                    },
                  },
                ]}
                confirmDelete={() => {
                  selectedDutyIds.forEach((id) => handleRemoveDuty(id));
                  setSelectedDutyIds([]);
                }}
                onClearSelection={() => setSelectedDutyIds([])}
                deleteLabel="Remove Duties"
              />
            )}
            {currentSessionDuties.length === 0 ? (
              <div className="p-8 rounded-xl border border-dashed border-slate-200 text-center space-y-3 bg-slate-50">
                <Users size={32} className="mx-auto text-slate-500 opacity-60" />
                <div>
                  <h4 className="font-bold text-sm text-navy-900">No Duties Assigned for this Session Yet</h4>
                  <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                    Click <strong>Auto-Allocate Session</strong> to automatically map Junior Supervisors to your {blocks.length} exam blocks, or manually assign staff.
                  </p>
                </div>
                <button
                  onClick={handleAutoAllocateDuties}
                  className="px-4 py-2 rounded-xl bg-brand-700 hover:bg-brand-800 text-navy-900 font-bold text-xs inline-flex items-center gap-2 transition"
                >
                  <PlusCircle size={14} /> Auto-Allocate Now
                </button>
              </div>
            ) : (
              <div className="rounded-xl border border-slate-200 bg-slate-50 overflow-hidden">
                <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="sticky top-0 z-10 shadow-xs">
                      <tr className="border-b border-slate-200 bg-white text-slate-500 font-bold uppercase text-[10px] tracking-wider">
                        <th className="py-2.5 px-3 w-10 text-center">Sr.</th>
                        <th className="py-2.5 px-3 w-48">Appointed Exam Role</th>
                        <th className="py-2.5 px-3">Faculty / Staff Appointee</th>
                        <th className="py-2.5 px-3 w-40">Assigned Hall / Block</th>
                        <th className="py-2.5 px-3 w-28 text-right">Session Fee</th>
                        <th className="py-2.5 px-3 w-24 text-right">TA / DA</th>
                        <th className="py-2.5 px-3 w-28 text-center">Attendance</th>
                        <th className="py-2.5 px-3 w-20 text-center">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {currentSessionDuties.map((duty, idx) => {
                        const badge = getRoleBadge(duty.role);
                        const rate = rateMap.get(duty.role);
                        const fee = rate?.sessionRate || 150;
                        const tada = (duty.taClaimed || 0) + (duty.daClaimed || 0);
                        const isReported = duty.attendanceStatus === "REPORTED";

                        return (
                          <tr
                            key={duty.id}
                            className={`hover:bg-slate-50 transition ${
                              isReported ? "text-slate-700" : "text-slate-500 bg-rose-50/10"
                            }`}
                          >
                            <td className="py-2.5 px-3 text-center font-mono font-bold text-slate-500">
                              {idx + 1}
                            </td>
                            <td className="py-2.5 px-3">
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold border ${badge.color}`}
                              >
                                {badge.label}
                              </span>
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="font-bold text-navy-900 flex items-center gap-1.5">
                                <span>{duty.staffName}</span>
                                {duty.isExternal && (
                                  <span className="text-[9px] px-1.5 rounded bg-amber-400/20 text-amber-700 border border-accent-500/40 font-mono">
                                    EXTERNAL
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] text-slate-500 font-mono">
                                {duty.employeeCode} • {duty.department}
                                {duty.externalCollegeName && ` (${duty.externalCollegeName})`}
                              </div>
                            </td>
                            <td className="py-2.5 px-3">
                              {duty.assignedBlockNumber ? (
                                <span className="font-black text-amber-600 font-mono">
                                  Block #{duty.assignedBlockNumber} ({duty.assignedRoomNumber})
                                </span>
                              ) : (
                                <span className="text-slate-500 text-[11px]">
                                  {duty.assignedRoomNumber || "Center Administration"}
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-black text-slate-700">
                              ₹{fee}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono text-brand-700">
                              {tada > 0 ? `₹${tada}` : "-"}
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              <button
                                onClick={() => handleToggleAttendance(duty.id)}
                                className={`px-2 py-0.5 rounded text-[10px] font-bold border transition ${
                                  isReported
                                    ? "bg-emerald-50 text-emerald-700 border-emerald-700 hover:bg-emerald-50"
                                    : "bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-900"
                                }`}
                              >
                                {isReported ? "REPORTED" : "ABSENT"}
                              </button>
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              <input
                                type="checkbox"
                                checked={selectedDutyIds.includes(duty.id)}
                                onChange={() =>
                                  setSelectedDutyIds((prev) =>
                                    prev.includes(duty.id)
                                      ? prev.filter((x) => x !== duty.id)
                                      : [...prev, duty.id]
                                  )
                                }
                                className="rounded border-slate-300 text-brand-700"
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: ALL STAFF REGISTRY & CUMULATIVE DUTY LEDGER */}
        {activeSubTab === "staff-ledger" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <input
                type="text"
                value={filterQuery}
                onChange={(e) => setFilterQuery(e.target.value)}
                placeholder="Search staff by Name, Emp Code, Department..."
                className="w-full sm:w-72 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-navy-900 placeholder-gray-500 outline-none focus:border-brand-400"
              />
              <span className="text-xs font-mono text-slate-500">
                Showing {staff.length} Total Faculty & Staff Members
              </span>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 overflow-hidden">
              <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="sticky top-0 z-10 shadow-xs">
                    <tr className="border-b border-slate-200 bg-white text-slate-500 font-bold uppercase text-[10px] tracking-wider">
                      <th className="py-3 px-3 w-28">Emp Code</th>
                      <th className="py-3 px-3">Faculty / Staff Member</th>
                      <th className="py-3 px-3 w-36">Department</th>
                      <th className="py-3 px-3 w-32">Designation</th>
                      <th className="py-3 px-3 w-28 text-center">Total Duties Done</th>
                      <th className="py-3 px-3 w-28 text-right">Est. Earnings</th>
                      <th className="py-3 px-3 w-28 text-center">Availability</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {staff
                      .filter(
                        (st) =>
                          safeLower(st.fullName).includes(filterQuery.toLowerCase()) ||
                          safeLower(st.employeeCode).includes(filterQuery.toLowerCase()) ||
                          safeLower(st.department).includes(filterQuery.toLowerCase())
                      )
                      .map((st) => {
                        const count = st.dutyCount || 1;
                        const avgRate = st.category === "NON_TEACHING" ? 75 : 150;
                        const estTotal = count * avgRate;

                        return (
                          <tr key={st.id} className="hover:bg-slate-50 transition text-slate-700">
                            <td className="py-2.5 px-3 font-mono text-slate-500">{st.employeeCode}</td>
                            <td className="py-2.5 px-3 font-bold text-navy-900">{st.fullName}</td>
                            <td className="py-2.5 px-3 text-slate-600">{st.department}</td>
                            <td className="py-2.5 px-3 text-slate-500">{st.designation}</td>
                            <td className="py-2.5 px-3 text-center font-bold text-brand-700 font-mono">
                              {count} Session{count > 1 ? "s" : ""}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-black text-amber-600">
                              ₹{estTotal.toLocaleString()}
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              <span className="px-2 py-0.5 rounded text-[9px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                ACTIVE ON-DUTY
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* MANUAL DUTY ASSIGNMENT MODAL */}
      {manualModalOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setManualModalOpen(false);
          }}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-fadeIn"
        >
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-5 space-y-4 text-slate-700 shadow-sm animate-scaleUp">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-sm font-black text-navy-900 flex items-center gap-2">
                <UserCheck size={16} className="text-brand-700" />
                <span>Assign Staff to Examination Duty</span>
              </h3>
              <button
                onClick={() => setManualModalOpen(false)}
                className="h-7 w-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-navy-900 hover:bg-rose-600 transition font-bold"
                title="Close (Esc)"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-500 font-bold mb-1">Select Examination Duty Role:</label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as SPPUExamRole)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-navy-900 font-bold outline-none"
                >
                  <option value="JUNIOR_SUPERVISOR">Junior Supervisor (Block Invigilator)</option>
                  <option value="RELIEVER">Reliever Supervisor (1 per 5 Blocks)</option>
                  <option value="SENIOR_SUPERVISOR_INT">Senior Supervisor (Internal)</option>
                  <option value="SENIOR_SUPERVISOR_EXT">Senior Supervisor (External University Appointee)</option>
                  <option value="EXAM_CLERK">Exam Clerk / Dispatcher</option>
                  <option value="WATERMAN_PEON">Waterman / Peon / Attendant</option>
                  <option value="SWEEPER">Sweeper</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-500 font-bold mb-1">Select Staff Member:</label>
                <select
                  value={effectiveNewStaffId}
                  onChange={(e) => setNewStaffId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-navy-900 font-bold outline-none"
                >
                  {staff.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.fullName} ({st.designation} - {st.department})
                    </option>
                  ))}
                </select>
              </div>

              {newRole === "JUNIOR_SUPERVISOR" && (
                <div>
                  <label className="block text-slate-500 font-bold mb-1">Assign to Exam Block:</label>
                  <select
                    value={newBlockNum}
                    onChange={(e) => setNewBlockNum(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-navy-900 font-bold outline-none"
                  >
                    {blocks.map((b) => (
                      <option key={b.blockNumber} value={b.blockNumber}>
                        Block #{b.blockNumber} (Room {b.roomNumber} - {b.totalAllocated} Candidates)
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                onClick={() => setManualModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 text-slate-600 font-bold text-xs"
              >
                Cancel
              </button>
              <button
                onClick={handleAddManualDuty}
                className="px-4 py-2 rounded-xl bg-brand-700 hover:bg-brand-800 text-navy-900 font-bold text-xs flex items-center gap-1.5"
              >
                <Check size={14} /> Confirm Assignment
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
