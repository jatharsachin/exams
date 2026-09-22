// src/components/sections/planning/ExamPlanningHubView.tsx
"use client";

import React, { useState } from "react";
import {
  Plus,
  Search,
  Layers,
  Users,
  Grid3X3,
  CalendarCheck,
  CheckCircle2,
  Calendar,
  Clock,
  Printer,
  Sparkles,
  ChevronDown,
  ChevronRight,
  FileText,
  AlertCircle,
  BarChart3,
  ArrowRight,
} from "lucide-react";
import {
  StudentCandidate,
  ClassroomCapacity,
  GeneratedBlock,
} from "@/lib/seating-engine";
import {
  ExamScheduleEntry,
  DutyAssignmentRecord,
  MasterClass,
  MasterCourse,
  MasterSubject,
  MasterStaff,
  AcademicYearString,
  UniversitySessionType,
  DailySlotType,
} from "@/lib/sample-data";
import { NavItemKey } from "@/components/Sidebar";

export type PlanningSubTab =
  | "plans"
  | "blocks"
  | "seating"
  | "staffing"
  | "timetable"
  | "students";

interface ExamPlanningHubProps {
  students: StudentCandidate[];
  rooms: ClassroomCapacity[];
  blocks: GeneratedBlock[];
  timetable: ExamScheduleEntry[];
  dutyAssignments: DutyAssignmentRecord[];
  classes: MasterClass[];
  courses: MasterCourse[];
  subjects: MasterSubject[];
  staff: MasterStaff[];
  academicYear: AcademicYearString;
  examSession: UniversitySessionType;
  examDate: string;
  slot: DailySlotType;
  onNavigate: (key: NavItemKey) => void;
  onGenerateSeating: () => void;
  // Sub-components to render in other tabs
  renderSeatingSection: () => React.ReactNode;
  renderTimetableSection: () => React.ReactNode;
  renderClassStudentsSection: () => React.ReactNode;
  renderSupervisorRosterSection: () => React.ReactNode;
  renderBenchVisualizerSection: () => React.ReactNode;
}

export default function ExamPlanningHubView({
  students,
  rooms,
  blocks,
  timetable,
  dutyAssignments,
  classes,
  courses,
  subjects,
  staff,
  academicYear,
  examSession,
  examDate,
  slot,
  onNavigate,
  onGenerateSeating,
  renderSeatingSection,
  renderTimetableSection,
  renderClassStudentsSection,
  renderSupervisorRosterSection,
  renderBenchVisualizerSection,
}: ExamPlanningHubProps) {
  const [activeTab, setActiveTab] = useState<PlanningSubTab>("plans");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedExamPlan, setSelectedExamPlan] = useState<string>("sppu-theory-winter");
  const [isCreatingPlanModalOpen, setIsCreatingPlanModalOpen] = useState(false);
  const [createdPlans, setCreatedPlans] = useState<
    Array<{
      id: string;
      title: string;
      session: string;
      term: string;
      dateRange: string;
      candidateCount: number;
      blockCount: number;
      status: "DRAFT" | "READY" | "IN_PROGRESS" | "COMPLETED";
    }>
  >([
    {
      id: "sppu-theory-winter",
      title: "SPPU University Theory Examination - Winter 2026 (All Courses)",
      session: "Winter Session (Oct/Nov)",
      term: "Academic Year 2026-2027",
      dateRange: "20 Nov 2026 to 15 Dec 2026",
      candidateCount: students.length,
      blockCount: blocks.length,
      status: "READY",
    },
    {
      id: "mid-sem-oct",
      title: "Mid-Semester Test I - Oct 2026 (All Courses)",
      session: "Continuous Internal Assessment",
      term: "Academic Year 2026-2027",
      dateRange: "10 Oct 2026 to 18 Oct 2026",
      candidateCount: students.length,
      blockCount: blocks.length,
      status: "DRAFT",
    },
  ]);

  // Filtered plans
  const filteredPlans = createdPlans.filter(
    (p) =>
      p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.session.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.status.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const activePlan = createdPlans.find((p) => p.id === selectedExamPlan) || createdPlans[0];

  const totalSeatsAllocated = blocks.reduce((sum, b) => sum + b.allocations.length, 0);

  return (
    <div className="space-y-4 animate-fadeIn">
      {/* 1. TOP HEADER CARD: Exact matching layout & action button */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Exam Planning
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Plan exam calendar, allocate rooms/blocks &amp; calculate manpower
          </p>
        </div>

        <button
          onClick={() => setIsCreatingPlanModalOpen(true)}
          className="self-start sm:self-auto flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#d96b27] to-[#c73e1d] hover:opacity-95 text-white text-xs md:text-sm font-semibold shadow-xs transition transform active:scale-95"
        >
          <Plus size={15} />
          <span>Create Exam Plan</span>
        </button>
      </div>

      {/* 2. UNIVERSAL SEARCH INPUT CARD */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-2 shadow-xs">
        <div className="relative">
          <input
            type="text"
            placeholder="Search by exam name, status, room, course, student name, or PRN..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-3 pr-8 py-2 text-xs text-slate-700 bg-transparent placeholder-slate-400 outline-none"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* 3. SELECT EXAM DROPDOWN & LIVE STAT BADGES */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5 flex-1 max-w-xl">
          <label className="text-[10px] font-bold text-slate-400 tracking-wider uppercase">
            SELECT EXAM
          </label>
          <div className="relative">
            <select
              value={selectedExamPlan}
              onChange={(e) => setSelectedExamPlan(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-150 border border-slate-200 text-xs font-semibold text-slate-800 outline-none cursor-pointer appearance-none pr-8"
            >
              {createdPlans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
            <ChevronDown
              size={14}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none"
            />
          </div>
        </div>

        {/* Live Metrics: Plans, Blocks, Seats */}
        <div className="flex items-center gap-3 self-end md:self-auto">
          {/* Plans */}
          <div className="bg-blue-50/80 border border-blue-100 rounded-xl px-4 py-1.5 text-center min-w-[70px]">
            <div className="text-base font-bold text-blue-700 leading-tight">
              {createdPlans.length}
            </div>
            <div className="text-[10px] font-semibold text-blue-600 uppercase">
              Plans
            </div>
          </div>

          {/* Blocks */}
          <div className="bg-purple-50/80 border border-purple-100 rounded-xl px-4 py-1.5 text-center min-w-[70px]">
            <div className="text-base font-bold text-purple-700 leading-tight">
              {blocks.length}
            </div>
            <div className="text-[10px] font-semibold text-purple-600 uppercase">
              Blocks
            </div>
          </div>

          {/* Seats */}
          <div className="bg-emerald-50/80 border border-emerald-100 rounded-xl px-4 py-1.5 text-center min-w-[70px]">
            <div className="text-base font-bold text-emerald-700 leading-tight">
              {totalSeatsAllocated > 0 ? totalSeatsAllocated : students.length}
            </div>
            <div className="text-[10px] font-semibold text-emerald-600 uppercase">
              Seats
            </div>
          </div>
        </div>
      </div>

      {/* 4. SUB-TAB PILLS NAVIGATION */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 select-none">
        <button
          onClick={() => setActiveTab("plans")}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition whitespace-nowrap ${
            activeTab === "plans"
              ? "bg-[#d96b27] text-white shadow-xs"
              : "bg-slate-100 hover:bg-slate-200 text-slate-600"
          }`}
        >
          Exam Plans
        </button>

        <button
          onClick={() => setActiveTab("blocks")}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition whitespace-nowrap ${
            activeTab === "blocks"
              ? "bg-[#d96b27] text-white shadow-xs"
              : "bg-slate-100 hover:bg-slate-200 text-slate-600"
          }`}
        >
          Block Allocation
        </button>

        <button
          onClick={() => setActiveTab("seating")}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition whitespace-nowrap ${
            activeTab === "seating"
              ? "bg-[#d96b27] text-white shadow-xs"
              : "bg-slate-100 hover:bg-slate-200 text-slate-600"
          }`}
        >
          Seating Arrangement
        </button>

        <button
          onClick={() => setActiveTab("staffing")}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition whitespace-nowrap ${
            activeTab === "staffing"
              ? "bg-[#d96b27] text-white shadow-xs"
              : "bg-slate-100 hover:bg-slate-200 text-slate-600"
          }`}
        >
          Staffing Calculation
        </button>

        <button
          onClick={() => setActiveTab("timetable")}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition whitespace-nowrap ${
            activeTab === "timetable"
              ? "bg-[#d96b27] text-white shadow-xs"
              : "bg-slate-100 hover:bg-slate-200 text-slate-600"
          }`}
        >
          Consolidated Timetable
        </button>

        <button
          onClick={() => setActiveTab("students")}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition whitespace-nowrap ${
            activeTab === "students"
              ? "bg-[#d96b27] text-white shadow-xs"
              : "bg-slate-100 hover:bg-slate-200 text-slate-600"
          }`}
        >
          Class-Wise Students
        </button>
      </div>

      {/* 5. TAB CONTENT CANVAS */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        {/* TAB 1: EXAM PLANS (Matches the screenshot overview / active plans) */}
        {activeTab === "plans" && (
          <div className="p-6 md:p-8 space-y-6">
            {filteredPlans.length === 0 ? (
              <div className="min-h-[300px] flex flex-col items-center justify-center text-center p-8 space-y-3">
                <div className="text-4xl font-bold text-slate-300">??</div>
                <h3 className="text-sm font-bold text-slate-800">
                  No exam plans created
                </h3>
                <p className="text-xs text-slate-400 max-w-sm">
                  Click 'Create Exam Plan' to start planning
                </p>
                <button
                  onClick={() => setIsCreatingPlanModalOpen(true)}
                  className="mt-2 px-4 py-2 rounded-xl bg-gradient-to-r from-[#d96b27] to-[#c73e1d] text-white text-xs font-semibold shadow-xs"
                >
                  + Create Exam Plan
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      Active Examination Plans ({filteredPlans.length})
                    </h2>
                    <p className="text-xs text-slate-500">
                      Center 0234 | Academic Year {academicYear}
                    </p>
                  </div>
                  <button
                    onClick={onGenerateSeating}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs"
                  >
                    <Sparkles size={13} />
                    <span>Run Anti-Collusion Allocation</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredPlans.map((plan) => (
                    <div
                      key={plan.id}
                      className={`p-5 rounded-2xl border transition ${
                        plan.id === selectedExamPlan
                          ? "border-[#d96b27] bg-amber-50/20 shadow-xs ring-1 ring-[#d96b27]/30"
                          : "border-slate-200 hover:border-slate-300 bg-white"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <span
                            className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full ${
                              plan.status === "READY"
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                : "bg-amber-50 text-amber-700 border border-amber-200"
                            }`}
                          >
                            ● {plan.status}
                          </span>
                          <h3 className="font-bold text-slate-900 text-sm mt-2">
                            {plan.title}
                          </h3>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {plan.session} • {plan.term}
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2 mt-4 pt-3 border-t border-slate-100 text-center">
                        <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
                          <div className="text-xs font-bold text-slate-800">
                            {plan.candidateCount}
                          </div>
                          <div className="text-[10px] text-slate-500">Students</div>
                        </div>
                        <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
                          <div className="text-xs font-bold text-slate-800">
                            {plan.blockCount}
                          </div>
                          <div className="text-[10px] text-slate-500">Blocks</div>
                        </div>
                        <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
                          <div className="text-xs font-bold text-slate-800">
                            {rooms.length}
                          </div>
                          <div className="text-[10px] text-slate-500">Rooms</div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 mt-4">
                        <span className="text-[11px] text-slate-500 flex items-center gap-1">
                          <Calendar size={12} className="text-slate-400" />
                          {plan.dateRange}
                        </span>

                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => {
                              setSelectedExamPlan(plan.id);
                              setActiveTab("seating");
                            }}
                            className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1 transition"
                          >
                            <span>Open Arrangement</span>
                            <ArrowRight size={12} />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: BLOCK ALLOCATION */}
        {activeTab === "blocks" && (
          <div className="p-4 md:p-6">
            {renderBenchVisualizerSection()}
          </div>
        )}

        {/* TAB 3: SEATING ARRANGEMENT */}
        {activeTab === "seating" && (
          <div className="p-4 md:p-6">
            {renderSeatingSection()}
          </div>
        )}

        {/* TAB 4: STAFFING CALCULATION */}
        {activeTab === "staffing" && (
          <div className="p-4 md:p-6">
            {renderSupervisorRosterSection()}
          </div>
        )}

        {/* TAB 5: CONSOLIDATED TIMETABLE */}
        {activeTab === "timetable" && (
          <div className="p-4 md:p-6">
            {renderTimetableSection()}
          </div>
        )}

        {/* TAB 6: CLASS-WISE STUDENTS */}
        {activeTab === "students" && (
          <div className="p-4 md:p-6">
            {renderClassStudentsSection()}
          </div>
        )}
      </div>

      {/* MODAL: CREATE EXAM PLAN */}
      {isCreatingPlanModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl p-6 space-y-4 animate-fadeIn">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">
                Create New Examination Plan
              </h3>
              <button
                onClick={() => setIsCreatingPlanModalOpen(false)}
                className="p-1 rounded-md text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const formData = new FormData(e.currentTarget);
                const title = formData.get("title") as string;
                const session = formData.get("session") as string;
                const newPlan = {
                  id: `plan-${Date.now()}`,
                  title: title || "New Examination Schedule",
                  session: session || "Semester Examination",
                  term: `Academic Year ${academicYear}`,
                  dateRange: `${examDate} onwards`,
                  candidateCount: students.length,
                  blockCount: blocks.length,
                  status: "READY" as const,
                };
                setCreatedPlans((prev) => [newPlan, ...prev]);
                setSelectedExamPlan(newPlan.id);
                setIsCreatingPlanModalOpen(false);
              }}
              className="space-y-3"
            >
              <div>
                <label className="text-xs font-semibold text-slate-700">
                  Examination Plan Title
                </label>
                <input
                  name="title"
                  defaultValue={`SPPU Theory Exam - ${academicYear}`}
                  required
                  className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-800 outline-none focus:ring-2 focus:ring-amber-500/20"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700">
                  Session Type
                </label>
                <select
                  name="session"
                  className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-800 outline-none"
                >
                  <option value="Winter Session (Oct/Nov)">Winter Session (Oct/Nov)</option>
                  <option value="Summer Session (Mar/Apr)">Summer Session (Mar/Apr)</option>
                  <option value="Continuous Internal Assessment">Continuous Internal Assessment</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsCreatingPlanModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-medium hover:bg-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#d96b27] to-[#c73e1d] text-white text-xs font-semibold shadow-xs"
                >
                  Save &amp; Open Plan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
