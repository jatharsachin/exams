// src/components/sections/planning/SupervisorRosterSection.tsx
"use client";

import React, { useState, useMemo } from "react";
import {
  Users,
  PlusCircle,
  CheckCircle2,
  Save,
  Check,
  Printer,
  Calendar,
  Clock,
  Award,
  DollarSign,
  ShieldCheck,
  FileText,
  AlertCircle,
  Plus,
  Trash2,
  UserCheck,
  UserX,
  Coins,
} from "lucide-react";
import {
  MasterStaff,
  RemunerationRateMaster,
  DutyAssignmentRecord,
  SPPUExamRole,
  DailySlotType,
  SPPU_DEFAULT_REMUNERATION_RATES,
} from "@/lib/sample-data";
import { GeneratedBlock } from "@/lib/seating-engine";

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
  const [filterQuery, setFilterQuery] = useState("");
  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [newRole, setNewRole] = useState<SPPUExamRole>("JUNIOR_SUPERVISOR");
  const [newStaffId, setNewStaffId] = useState<string>(staff[0]?.id || "");
  const [newBlockNum, setNewBlockNum] = useState<number>(1);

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
      department: "SPPU University Appointee",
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
      externalCollegeName: ext.collegeName || "SPPU Affiliated College",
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
    const availableJr = internalFaculty.slice(1);
    blocks.forEach((blk, idx) => {
      const assignedTeacher = availableJr[idx % availableJr.length] || internalFaculty[idx % internalFaculty.length];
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

    // 6. Reliever Supervisor (1 for every 5 blocks)
    const relieverTeacher = availableJr[blocks.length % availableJr.length] || internalFaculty[internalFaculty.length - 1];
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
    const selectedSt = staff.find((s) => s.id === newStaffId);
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
      externalCollegeName: selectedSt.collegeName || (isExt ? "SPPU Appointed External College" : undefined),
      taClaimed: isExt ? rate?.travelAllowanceTA || 150 : 0,
      daClaimed: isExt ? rate?.dailyAllowanceDA || 150 : 0,
      attendanceStatus: "REPORTED",
    };

    onUpdateDutyAssignments([...dutyAssignments, newDuty]);
    setManualModalOpen(false);
  };

  // Role title helper
  const getRoleBadge = (role: SPPUExamRole) => {
    switch (role) {
      case "CENTER_INCHARGE":
        return { label: "Chief Conductor / Principal", color: "bg-purple-950 text-purple-300 border-purple-800" };
      case "CEO":
        return { label: "Exam Officer (CEO)", color: "bg-indigo-950 text-indigo-300 border-indigo-800" };
      case "SENIOR_SUPERVISOR_EXT":
        return { label: "Sr. Supervisor (External)", color: "bg-amber-950 text-amber-300 border-amber-800" };
      case "SENIOR_SUPERVISOR_INT":
        return { label: "Sr. Supervisor (Internal)", color: "bg-blue-950 text-blue-300 border-blue-800" };
      case "JUNIOR_SUPERVISOR":
        return { label: "Junior Supervisor", color: "bg-cyan-950 text-cyan-300 border-cyan-800" };
      case "RELIEVER":
        return { label: "Reliever Supervisor", color: "bg-teal-950 text-teal-300 border-teal-800" };
      case "EXAM_CLERK":
        return { label: "Exam Dispatch Clerk", color: "bg-slate-800 text-slate-300 border-slate-700" };
      case "WATERMAN_PEON":
        return { label: "Waterman / Peon", color: "bg-slate-800 text-slate-300 border-slate-700" };
      case "SWEEPER":
        return { label: "Sweeper", color: "bg-slate-800 text-slate-300 border-slate-700" };
      default:
        return { label: role, color: "bg-slate-800 text-slate-300 border-slate-700" };
    }
  };

  return (
    <div className="space-y-4 animate-fadeIn">
      {/* 1. TOP HEADER & WORKFLOW SWITCHER */}
      <div className="p-5 rounded-2xl border border-slate-800 bg-[#0d121c] space-y-4 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-blue-500/20 text-blue-400 border border-blue-500/30">
                SPPU Examination Ordinance
              </span>
              <span className="text-[10px] font-bold text-gray-400 font-mono">
                {academicYear} • {sessionName}
              </span>
            </div>
            <h2 className="text-base md:text-lg font-black text-white flex items-center gap-2 mt-1">
              <Users size={20} className="text-cyan-400" />
              <span>Examination Duty Assignment & Remuneration Roster</span>
            </h2>
            <p className="text-xs text-gray-400">
              Session-wise invigilation allocation, external observer appointments & official SPPU circular billing
            </p>
          </div>

          {/* Action Toolbar */}
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={handleAutoAllocateDuties}
              className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-extrabold text-xs flex items-center gap-1.5 shadow-lg shadow-blue-950/40 transition hover:scale-[1.02]"
              title="Automatically allocate supervisors, relievers, clerks and peons to active blocks"
            >
              <PlusCircle size={14} />
              <span>Auto-Allocate Session</span>
            </button>

            <button
              onClick={() => setManualModalOpen(true)}
              className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold text-xs flex items-center gap-1.5 transition"
            >
              <Plus size={14} />
              <span>Assign Staff</span>
            </button>

            {onOpenRemunerationBill && (
              <button
                onClick={onOpenRemunerationBill}
                className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-500 hover:to-amber-600 text-white font-extrabold text-xs flex items-center gap-1.5 shadow-lg shadow-amber-950/50 transition hover:scale-[1.02]"
              >
                <Printer size={14} />
                <span>SPPU Remuneration Bill</span>
              </button>
            )}

            {onSaveRoster && (
              <button
                onClick={onSaveRoster}
                className={`px-4 py-2 rounded-xl font-black text-xs flex items-center gap-1.5 shadow-lg transition ${
                  isRosterSaved
                    ? "bg-emerald-950 text-emerald-300 border border-emerald-700 hover:bg-emerald-900"
                    : "bg-emerald-500 hover:bg-emerald-400 text-black animate-pulse"
                }`}
              >
                {isRosterSaved ? (
                  <>
                    <Check size={14} className="text-emerald-400" />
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
          <div className="p-3 rounded-xl bg-[#111827] border border-slate-800">
            <span className="text-[10px] uppercase font-bold text-gray-400 flex items-center gap-1">
              <Calendar size={11} className="text-cyan-400" /> Session Date
            </span>
            <div className="font-mono font-black text-xs text-white mt-1">{examDate}</div>
            <div className="text-[10px] text-cyan-400 font-semibold mt-0.5">{slot.split(" ")[0]}</div>
          </div>

          <div className="p-3 rounded-xl bg-[#111827] border border-slate-800">
            <span className="text-[10px] uppercase font-bold text-gray-400">Total Appointees</span>
            <div className="font-mono font-black text-base text-white mt-0.5">
              {financialSummary.headCount} Staff
            </div>
            <div className="text-[10px] text-gray-400">
              {blocks.length} Active Blocks
            </div>
          </div>

          <div className="p-3 rounded-xl bg-[#111827] border border-slate-800">
            <span className="text-[10px] uppercase font-bold text-gray-400">Teaching Honorarium</span>
            <div className="font-mono font-black text-sm text-blue-400 mt-1">
              ₹{financialSummary.teachingTotal.toLocaleString()}
            </div>
            <div className="text-[10px] text-blue-300/80">Sr. & Jr. Supervisors</div>
          </div>

          <div className="p-3 rounded-xl bg-[#111827] border border-slate-800">
            <span className="text-[10px] uppercase font-bold text-gray-400">Non-Teaching Cost</span>
            <div className="font-mono font-black text-sm text-emerald-400 mt-1">
              ₹{financialSummary.nonTeachingTotal.toLocaleString()}
            </div>
            <div className="text-[10px] text-emerald-300/80">Clerks, Peons, Sweeper</div>
          </div>

          <div className="p-3 rounded-xl bg-[#111827] border border-slate-800">
            <span className="text-[10px] uppercase font-bold text-gray-400">TA / DA Allowances</span>
            <div className="font-mono font-black text-sm text-amber-400 mt-1">
              ₹{financialSummary.totalTADA.toLocaleString()}
            </div>
            <div className="text-[10px] text-amber-300/80">External Observers</div>
          </div>

          <div className="p-3 rounded-xl bg-gradient-to-br from-amber-950/40 to-slate-900 border border-amber-500/40 shadow-md">
            <span className="text-[10px] uppercase font-extrabold text-amber-300 flex items-center gap-1">
              <Coins size={12} className="text-amber-400" /> Session Total
            </span>
            <div className="font-mono font-black text-base text-amber-400 mt-0.5">
              ₹{financialSummary.grandTotal.toLocaleString()}
            </div>
            <div className="text-[10px] text-gray-300">SPPU Approved Budget</div>
          </div>
        </div>

        {/* View Toggle Tabs */}
        <div className="flex items-center gap-2 border-b border-slate-800 pt-1">
          <button
            onClick={() => setActiveSubTab("session-duties")}
            className={`pb-2.5 px-3 font-bold text-xs border-b-2 transition flex items-center gap-1.5 ${
              activeSubTab === "session-duties"
                ? "border-cyan-400 text-cyan-300"
                : "border-transparent text-gray-400 hover:text-white"
            }`}
          >
            <Clock size={13} />
            <span>Active Session Duty Allocations ({currentSessionDuties.length})</span>
          </button>

          <button
            onClick={() => setActiveSubTab("staff-ledger")}
            className={`pb-2.5 px-3 font-bold text-xs border-b-2 transition flex items-center gap-1.5 ${
              activeSubTab === "staff-ledger"
                ? "border-cyan-400 text-cyan-300"
                : "border-transparent text-gray-400 hover:text-white"
            }`}
          >
            <Users size={13} />
            <span>All Staff Registry & Cumulative Ledger ({staff.length})</span>
          </button>
        </div>

        {/* TAB 1: ACTIVE SESSION DUTY ALLOCATIONS */}
        {activeSubTab === "session-duties" && (
          <div className="space-y-3">
            {currentSessionDuties.length === 0 ? (
              <div className="p-8 rounded-xl border border-dashed border-slate-700 text-center space-y-3 bg-[#111827]">
                <Users size={32} className="mx-auto text-gray-500 opacity-60" />
                <div>
                  <h4 className="font-bold text-sm text-white">No Duties Assigned for this Session Yet</h4>
                  <p className="text-xs text-gray-400 mt-1 max-w-md mx-auto">
                    Click <strong>Auto-Allocate Session</strong> to automatically map Junior Supervisors to your {blocks.length} exam blocks, or manually assign staff.
                  </p>
                </div>
                <button
                  onClick={handleAutoAllocateDuties}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs inline-flex items-center gap-2 transition"
                >
                  <PlusCircle size={14} /> Auto-Allocate Now
                </button>
              </div>
            ) : (
              <div className="rounded-xl border border-slate-800 bg-[#111827] overflow-hidden">
                <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="sticky top-0 z-10 shadow-xs">
                      <tr className="border-b border-slate-800 bg-[#0d121c] text-gray-400 font-bold uppercase text-[10px] tracking-wider">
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
                    <tbody className="divide-y divide-slate-800/60">
                      {currentSessionDuties.map((duty, idx) => {
                        const badge = getRoleBadge(duty.role);
                        const rate = rateMap.get(duty.role);
                        const fee = rate?.sessionRate || 150;
                        const tada = (duty.taClaimed || 0) + (duty.daClaimed || 0);
                        const isReported = duty.attendanceStatus === "REPORTED";

                        return (
                          <tr
                            key={duty.id}
                            className={`hover:bg-[#161f30] transition ${
                              isReported ? "text-slate-200" : "text-gray-500 bg-rose-950/10"
                            }`}
                          >
                            <td className="py-2.5 px-3 text-center font-mono font-bold text-gray-400">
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
                              <div className="font-bold text-white flex items-center gap-1.5">
                                <span>{duty.staffName}</span>
                                {duty.isExternal && (
                                  <span className="text-[9px] px-1.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 font-mono">
                                    EXTERNAL
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] text-gray-400 font-mono">
                                {duty.employeeCode} • {duty.department}
                                {duty.externalCollegeName && ` (${duty.externalCollegeName})`}
                              </div>
                            </td>
                            <td className="py-2.5 px-3">
                              {duty.assignedBlockNumber ? (
                                <span className="font-black text-amber-400 font-mono">
                                  Block #{duty.assignedBlockNumber} ({duty.assignedRoomNumber})
                                </span>
                              ) : (
                                <span className="text-gray-400 text-[11px]">
                                  {duty.assignedRoomNumber || "Center Administration"}
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-black text-slate-200">
                              ₹{fee}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono text-cyan-400">
                              {tada > 0 ? `₹${tada}` : "-"}
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              <button
                                onClick={() => handleToggleAttendance(duty.id)}
                                className={`px-2 py-0.5 rounded text-[10px] font-bold border transition ${
                                  isReported
                                    ? "bg-emerald-950 text-emerald-300 border-emerald-700 hover:bg-emerald-900"
                                    : "bg-rose-950 text-rose-300 border-rose-800 hover:bg-rose-900"
                                }`}
                              >
                                {isReported ? "REPORTED" : "ABSENT"}
                              </button>
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              <button
                                onClick={() => handleRemoveDuty(duty.id)}
                                className="p-1 rounded text-gray-500 hover:text-rose-400 hover:bg-slate-800 transition"
                                title="Remove Duty Assignment"
                              >
                                <Trash2 size={13} />
                              </button>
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
                className="w-full sm:w-72 px-3 py-1.5 rounded-xl bg-[#111827] border border-slate-700 text-xs text-white placeholder-gray-500 outline-none focus:border-cyan-400"
              />
              <span className="text-xs font-mono text-gray-400">
                Showing {staff.length} Total Faculty & Staff Members
              </span>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#111827] overflow-hidden">
              <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="sticky top-0 z-10 shadow-xs">
                    <tr className="border-b border-slate-800 bg-[#0d121c] text-gray-400 font-bold uppercase text-[10px] tracking-wider">
                      <th className="py-3 px-3 w-28">Emp Code</th>
                      <th className="py-3 px-3">Faculty / Staff Member</th>
                      <th className="py-3 px-3 w-36">Department</th>
                      <th className="py-3 px-3 w-32">Designation</th>
                      <th className="py-3 px-3 w-28 text-center">Total Duties Done</th>
                      <th className="py-3 px-3 w-28 text-right">Est. Earnings</th>
                      <th className="py-3 px-3 w-28 text-center">Availability</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {staff
                      .filter(
                        (st) =>
                          st.fullName.toLowerCase().includes(filterQuery.toLowerCase()) ||
                          st.employeeCode.toLowerCase().includes(filterQuery.toLowerCase()) ||
                          st.department.toLowerCase().includes(filterQuery.toLowerCase())
                      )
                      .map((st) => {
                        const count = st.dutyCount || 1;
                        const avgRate = st.category === "NON_TEACHING" ? 75 : 150;
                        const estTotal = count * avgRate;

                        return (
                          <tr key={st.id} className="hover:bg-[#161f30] transition text-slate-200">
                            <td className="py-2.5 px-3 font-mono text-gray-400">{st.employeeCode}</td>
                            <td className="py-2.5 px-3 font-bold text-white">{st.fullName}</td>
                            <td className="py-2.5 px-3 text-gray-300">{st.department}</td>
                            <td className="py-2.5 px-3 text-gray-400">{st.designation}</td>
                            <td className="py-2.5 px-3 text-center font-bold text-cyan-400 font-mono">
                              {count} Session{count > 1 ? "s" : ""}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-black text-amber-400">
                              ₹{estTotal.toLocaleString()}
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              <span className="px-2 py-0.5 rounded text-[9px] font-bold bg-emerald-950 text-emerald-400 border border-emerald-800">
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
          <div className="w-full max-w-md bg-[#0d121c] border border-slate-700 rounded-2xl p-5 space-y-4 text-slate-200 shadow-2xl animate-scaleUp">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-sm font-black text-white flex items-center gap-2">
                <UserCheck size={16} className="text-cyan-400" />
                <span>Assign Staff to Examination Duty</span>
              </h3>
              <button
                onClick={() => setManualModalOpen(false)}
                className="h-7 w-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-rose-600 transition font-bold"
                title="Close (Esc)"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-gray-400 font-bold mb-1">Select Examination Duty Role:</label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as SPPUExamRole)}
                  className="w-full px-3 py-2 rounded-xl bg-[#111827] border border-slate-700 text-white font-bold outline-none"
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
                <label className="block text-gray-400 font-bold mb-1">Select Staff Member:</label>
                <select
                  value={newStaffId}
                  onChange={(e) => setNewStaffId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#111827] border border-slate-700 text-white font-bold outline-none"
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
                  <label className="block text-gray-400 font-bold mb-1">Assign to Exam Block:</label>
                  <select
                    value={newBlockNum}
                    onChange={(e) => setNewBlockNum(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-[#111827] border border-slate-700 text-white font-bold outline-none"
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

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                onClick={() => setManualModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 text-gray-300 font-bold text-xs"
              >
                Cancel
              </button>
              <button
                onClick={handleAddManualDuty}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs flex items-center gap-1.5"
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
