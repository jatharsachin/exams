// src/app/page.tsx
"use client";

import React, { useState, useMemo, useRef, useEffect, useCallback } from "react";
import {
  Printer,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  Award,
  ExternalLink,
} from "lucide-react";

import {
  SAMPLE_COURSES,
  SAMPLE_SUBJECTS,
  SAMPLE_ROOMS,
  SAMPLE_STAFF,
  SAMPLE_INVENTORY,
  SAMPLE_DEPARTMENTS,
  SAMPLE_CLASSES,
  SPPU_DEFAULT_REMUNERATION_RATES,
  SAMPLE_EXAM_TIMETABLE,
  generateSampleDuties,
  generateSampleStudents,
  generateSamplePracticalMarks,
  MasterDepartment,
  MasterCourse,
  MasterClass,
  MasterSubject,
  MasterStaff,
  RemunerationRateMaster,
  DutyAssignmentRecord,
  ExamScheduleEntry,
  InventoryRecord,
  PracticalMarkRecord,
  PaperSummaryRecord,
  ExamResultRecord,
  AcademicYearString,
  UniversitySessionType,
  DailySlotType,
  deduplicateCandidates,
} from "@/lib/sample-data";

import {
  generateSeatingArrangement,
  StudentCandidate,
  ClassroomCapacity,
  GeneratedBlock,
} from "@/lib/seating-engine";

import Sidebar, { NavItemKey } from "@/components/Sidebar";
import TopNavbar from "@/components/TopNavbar";
import DashboardView from "@/components/DashboardView";
import ConfirmationModal, { ConfirmationVariant } from "@/components/ConfirmationModal";
import UnifiedCrudModal, { FormFieldDef } from "@/components/UnifiedCrudModal";
import MasterSettingsModal from "@/components/MasterSettingsModal";
import DependencyBlockedModal from "@/components/DependencyBlockedModal";
import {
  checkStudentDependency,
  DependencyCheckResult,
  DependencyContext,
} from "@/lib/dependency-checker";
import StudentSeatFinderModal from "@/components/StudentSeatFinderModal";
import BenchLayoutVisualizer from "@/components/BenchLayoutVisualizer";
import PrintableBlockReport from "@/components/PrintableBlockReport";
import CentralNoticeBoardReport from "@/components/CentralNoticeBoardReport";
import PrintableCAPBundleSlip from "@/components/PrintableCAPBundleSlip";
import PrintableRemunerationBill from "@/components/PrintableRemunerationBill";

// Modular Section Components
import SPPUImportSection from "@/components/sections/import/SPPUImportSection";
import ExamTimetableSection from "@/components/sections/planning/ExamTimetableSection";
import ClassWiseStudentsSection from "@/components/sections/planning/ClassWiseStudentsSection";
import PaperSummarySection from "@/components/sections/planning/PaperSummarySection";
import SeatingPlanningSection from "@/components/sections/planning/SeatingPlanningSection";
import SupervisorRosterSection from "@/components/sections/planning/SupervisorRosterSection";
import LiveAttendanceSection from "@/components/sections/conduction/LiveAttendanceSection";
import HallTicketSection from "@/components/sections/conduction/HallTicketSection";
import InternalMarksSection from "@/components/sections/evaluation/InternalMarksSection";
import PortalExportSection from "@/components/sections/evaluation/PortalExportSection";
import ResultsSection from "@/components/sections/evaluation/ResultsSection";
import StationeryAuditSection from "@/components/sections/audit/StationeryAuditSection";
import ExamPlanningHubView from "@/components/sections/planning/ExamPlanningHubView";

import {
  persistDatabaseState,
  loadDatabaseState,
  exportDatabaseBackup,
  importDatabaseBackup,
} from "@/lib/storage-utils";

import {
  parseSPPUUpload,
  exportSPPUMarksCSV,
  downloadSPPUSampleTemplate,
  buildImportDiff,
  applyImportDiff,
  ImportDiff,
} from "@/lib/sppu-file-utils";
import ImportDiffPreviewModal from "@/components/ImportDiffPreviewModal";

export default function ModernSPPUTerminalApp() {
  // Theme & Layout (Dark Theme by default)
  // Single light theme (SPPU BOD Online style). The former dark theme and its
  // toggle have been removed from the application.
  const isDarkMode = false;
  const [sidebarOpen, setSidebarOpen] = useState(true);

  // Dynamic Responsive Layout (Auto-adjusts for mobile, tablet, split-screen, and desktop)
  useEffect(() => {
    const handleResize = () => {
      if (typeof window !== "undefined") {
        if (window.innerWidth < 1024) {
          setSidebarOpen(false);
        } else {
          setSidebarOpen(true);
        }
      }
    };
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Active Workflow Navigation (Default: Executive Dashboard)
  const [activeNavKey, setActiveNavKey] = useState<NavItemKey>("dashboard");

  // Academic Term & Slots (Starting from 2026-2027)
  const [academicYear, setAcademicYear] = useState<AcademicYearString>("2026-2027");
  const [examSession, setExamSession] = useState<UniversitySessionType>("WINTER_OCT_NOV");
  const [examDate, setExamDate] = useState("2026-11-20");
  const [slot, setSlot] = useState<DailySlotType>("MORNING (10:00 - 13:00)");
  const activeYear = examDate ? examDate.split("-")[0] : academicYear.split("-")[0];
  const sessionLabel =
    examSession === "WINTER_OCT_NOV"
      ? `Winter Session (Oct/Nov ${activeYear})`
      : `Summer Session (Mar/Apr ${activeYear})`;

  // Candidates & Seating State
  const [students, setStudents] = useState<StudentCandidate[]>(generateSampleStudents());
  const [rooms, setRooms] = useState<ClassroomCapacity[]>(SAMPLE_ROOMS);
  const [selectedBlockIdx, setSelectedBlockIdx] = useState<number>(0);
  const [searchQuery, setSearchQuery] = useState("");

  // Institutional Masters State
  const [departments, setDepartments] = useState<MasterDepartment[]>(SAMPLE_DEPARTMENTS);
  const [courses, setCourses] = useState<MasterCourse[]>(SAMPLE_COURSES);
  const [classes, setClasses] = useState<MasterClass[]>(SAMPLE_CLASSES);
  const [subjects, setSubjects] = useState<MasterSubject[]>(SAMPLE_SUBJECTS);
  const [staff, setStaff] = useState<MasterStaff[]>(SAMPLE_STAFF);
  const [inventory, setInventory] = useState<InventoryRecord[]>(SAMPLE_INVENTORY);
  const [practicalMarks, setPracticalMarks] = useState<PracticalMarkRecord[]>(
    generateSamplePracticalMarks()
  );
  const [remunerationRates, setRemunerationRates] = useState<RemunerationRateMaster[]>(
    SPPU_DEFAULT_REMUNERATION_RATES
  );
  const [dutyAssignments, setDutyAssignments] = useState<DutyAssignmentRecord[]>(
    generateSampleDuties()
  );
  const [timetable, setTimetable] = useState<ExamScheduleEntry[]>(SAMPLE_EXAM_TIMETABLE);
  const [paperSummary, setPaperSummary] = useState<PaperSummaryRecord[]>([]);
  const [examResults, setExamResults] = useState<ExamResultRecord[]>([]);

  // Save Status Flags for Visual Feedback
  const [isLayoutSaved, setIsLayoutSaved] = useState(true);
  const [isAttendanceSaved, setIsAttendanceSaved] = useState(true);
  const [isMarksSaved, setIsMarksSaved] = useState(true);
  const [isRosterSaved, setIsRosterSaved] = useState(true);
  const [isInventorySaved, setIsInventorySaved] = useState(true);

  // Toast Feedback State
  const [integrityToast, setIntegrityToast] = useState<{
    message: string;
    type: "success" | "error" | "info";
  } | null>(null);

  const showToast = (message: string, type: "success" | "error" | "info" = "success") => {
    setIntegrityToast({ message, type });
    setTimeout(() => setIntegrityToast(null), 4000);
  };

  // Confirmation Modal State
  const [confirmDialog, setConfirmDialog] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    subMessage?: string;
    confirmLabel?: string;
    variant?: ConfirmationVariant;
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: "",
    message: "",
    onConfirm: () => {},
  });

  const closeConfirmDialog = () => {
    setConfirmDialog((prev) => ({ ...prev, isOpen: false }));
  };

  // Modals Visibility
  const [candidateModalOpen, setCandidateModalOpen] = useState(false);
  const [candidateModalMode, setCandidateModalMode] = useState<"add" | "edit">("add");
  const [selectedCandidate, setSelectedCandidate] = useState<StudentCandidate | null>(null);

  const [markModalOpen, setMarkModalOpen] = useState(false);
  const [markModalMode, setMarkModalMode] = useState<"add" | "edit">("add");
  const [selectedMark, setSelectedMark] = useState<PracticalMarkRecord | null>(null);

  const [printBlock, setPrintBlock] = useState<GeneratedBlock | null>(null);
  const [showCentralNotice, setShowCentralNotice] = useState<boolean>(false);
  const [showMasterSettings, setShowMasterSettings] = useState<boolean>(false);
  const [showCAPBundleModal, setShowCAPBundleModal] = useState<boolean>(false);
  const [showRemunerationModal, setShowRemunerationModal] = useState<boolean>(false);
  const [showSeatFinderModal, setShowSeatFinderModal] = useState<boolean>(false);

  // Referential Integrity Dependency Blocked Modal State
  const [dependencyBlockedResult, setDependencyBlockedResult] = useState<DependencyCheckResult | null>(null);

  // File Upload State
  const backupFileInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadMessage, setUploadMessage] = useState<string | null>(null);

  // Dynamic Room Capacity Calculations
  const totalClassroomCapacity = useMemo(() => {
    return rooms.reduce((acc, r) => acc + r.benchCount * r.studentsPerBench, 0);
  }, [rooms]);

  const capacityShortfall = useMemo(() => {
    return Math.max(0, students.length - totalClassroomCapacity);
  }, [students.length, totalClassroomCapacity]);

  // Standard Enterprise Global Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // 1. ESCAPE: Close topmost open modal or report overlay
      if (e.key === "Escape") {
        if (confirmDialog.isOpen) {
          closeConfirmDialog();
          return;
        }
        if (candidateModalOpen) {
          setCandidateModalOpen(false);
          setSelectedCandidate(null);
          return;
        }
        if (markModalOpen) {
          setMarkModalOpen(false);
          setSelectedMark(null);
          return;
        }
        if (dependencyBlockedResult) {
          setDependencyBlockedResult(null);
          return;
        }
        if (showMasterSettings) {
          setShowMasterSettings(false);
          return;
        }
        if (showSeatFinderModal) {
          setShowSeatFinderModal(false);
          return;
        }
        if (showCAPBundleModal) {
          setShowCAPBundleModal(false);
          return;
        }
        if (showRemunerationModal) {
          setShowRemunerationModal(false);
          return;
        }
        if (printBlock) {
          setPrintBlock(null);
          return;
        }
        if (showCentralNotice) {
          setShowCentralNotice(false);
          return;
        }
      }

      // 2. Ctrl + K / Cmd + K: Focus Universal Search Bar
      if ((e.ctrlKey || e.metaKey) && (e.key === "k" || e.key === "K")) {
        e.preventDefault();
        const searchInput = document.getElementById("universal-search-input") as HTMLInputElement;
        if (searchInput) {
          searchInput.focus();
          searchInput.select();
        }
      }

      // 3. Ctrl + / : Quick PRN Kiosk / Student Seat Finder
      if ((e.ctrlKey || e.metaKey) && e.key === "/") {
        e.preventDefault();
        setShowSeatFinderModal((prev) => !prev);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    confirmDialog.isOpen,
    candidateModalOpen,
    markModalOpen,
    dependencyBlockedResult,
    showMasterSettings,
    showSeatFinderModal,
    showCAPBundleModal,
    showRemunerationModal,
    printBlock,
    showCentralNotice,
  ]);

  // Load Database State on Mount
  const hasHydratedRef = useRef(false);
  useEffect(() => {
    async function hydrateStorage() {
      try {
        const saved = await loadDatabaseState();
        if (saved) {
          // Truthiness (not `.length`) so a deliberately EMPTIED collection stays empty
          // after reload — `.length` silently resurrected the demo sample data
          // whenever the user had deleted every record of that type.
          if (saved.departments) setDepartments(saved.departments);
          if (saved.courses) setCourses(saved.courses);
          if (saved.classes) setClasses(saved.classes);
          if (saved.students) setStudents(saved.students);
          if (saved.rooms) setRooms(saved.rooms);
          if (saved.subjects) setSubjects(saved.subjects);
          if (saved.staff) setStaff(saved.staff);
          if (saved.inventory) setInventory(saved.inventory);
          if (saved.practicalMarks) setPracticalMarks(saved.practicalMarks);
          if (saved.remunerationRates) setRemunerationRates(saved.remunerationRates);
          if (saved.dutyAssignments) setDutyAssignments(saved.dutyAssignments);
          if (saved.examTimetable) setTimetable(saved.examTimetable);
          if (saved.paperSummary) setPaperSummary(saved.paperSummary);
          if (saved.examResults) setExamResults(saved.examResults);
          if (saved.academicYear) setAcademicYear(saved.academicYear);
          if (saved.examSession) setExamSession(saved.examSession);
          if (saved.slot) setSlot(saved.slot);
          if (saved.examDate) setExamDate(saved.examDate);
        }
      } catch (err) {
        console.error("Storage hydration warning:", err);
      } finally {
        hasHydratedRef.current = true;
      }
    }
    hydrateStorage();
  }, []);

  // Auto-Persist Helper (memoized so the debounced auto-save effect always sees fresh state)
  const triggerDatabaseSave = useCallback(async () => {
    try {
      await persistDatabaseState({
        students,
        rooms,
        departments,
        courses,
        classes,
        subjects,
        staff,
        inventory,
        practicalMarks,
        remunerationRates,
        dutyAssignments,
        examTimetable: timetable,
        paperSummary,
        examResults,
        academicYear,
        examSession,
        slot,
        examDate,
        lastSavedAt: new Date().toISOString(),
      });
    } catch (err) {
      console.error("Error auto-saving state:", err);
    }
  }, [
    students,
    rooms,
    departments,
    courses,
    classes,
    subjects,
    staff,
    inventory,
    practicalMarks,
    remunerationRates,
    dutyAssignments,
    timetable,
    paperSummary,
    examResults,
    academicYear,
    examSession,
    slot,
    examDate,
  ]);

  // Debounced auto-save: every mutation (masters CRUD, candidate add/edit/delete,
  // timetable edits, marks, attendance, roster, inventory) is persisted ~750ms
  // after the user stops interacting — no data lost on reload. The explicit
  // "Save to Database" buttons remain as user-facing confirmation feedback.
  useEffect(() => {
    if (!hasHydratedRef.current) return;
    const timer = setTimeout(() => {
      void triggerDatabaseSave();
    }, 750);
    return () => clearTimeout(timer);
  }, [triggerDatabaseSave]);

  // Papers scheduled on the currently selected exam date + slot. Seating, duty
  // roster, Form 1 and the notice board all follow this scope, so a multi-day
  // exam never mixes another day's papers into the chart.
  const sessionSubjectCodes = useMemo(() => {
    const codes = timetable
      .filter((t) => t.examDate === examDate && t.slot === slot)
      .map((t) => (t.subjectCode || "").trim().toUpperCase())
      .filter(Boolean);
    return Array.from(new Set(codes));
  }, [timetable, examDate, slot]);

  // Falls back to ALL registered candidates when the selected date has no
  // timetable entry (e.g. before the schedule is imported).
  const isSeatingScoped = sessionSubjectCodes.length > 0;

  const scopedStudents = useMemo(() => {
    if (!isSeatingScoped) return students;
    return students.filter((s) =>
      sessionSubjectCodes.includes((s.subjectCode || "").trim().toUpperCase()),
    );
  }, [students, isSeatingScoped, sessionSubjectCodes]);

  // Seating Engine Calculation (Anti-Collusion Interleaving)
  const seatingResult = useMemo(() => {
    // Third argument is startBlockNumber — blocks must be numbered from 1.
    // (It previously received the block-size divisor 30, so every printed
    // Form 1 / notice board read "Block #30, #31, ...".)
    return generateSeatingArrangement(scopedStudents, rooms, 1, {
      // SPPU allots max 30 candidates per block (1 junior supervisor per 30),
      // so a 40-50 seat hall is split into consecutive blocks.
      maxCandidatesPerBlock: 30,
      subjectCodes: isSeatingScoped ? sessionSubjectCodes : undefined,
    });
  }, [scopedStudents, rooms, isSeatingScoped, sessionSubjectCodes]);

  const activeBlock = seatingResult.blocks[selectedBlockIdx] || seatingResult.blocks[0] || null;

  // The selected block index can go stale when the session scope shrinks the
  // block list. Derive a safe index instead of setting state inside an effect.
  const safeBlockIdx =
    seatingResult.blocks.length > 0
      ? Math.min(selectedBlockIdx, seatingResult.blocks.length - 1)
      : 0;

  // CONFIRMATION-WRAPPED HANDLERS
  // 1. Change Academic Year
  const handleRequestChangeAcademicYear = (newYear: AcademicYearString) => {
    if (newYear === academicYear) return;
    setConfirmDialog({
      isOpen: true,
      title: "Confirm Academic Year Switch",
      message: `Are you sure you want to change the active institutional term to ${newYear}?`,
      subMessage: "This will reload examination records for the selected academic year.",
      confirmLabel: "Switch Academic Year",
      variant: "warning",
      onConfirm: () => {
        setAcademicYear(newYear);
        closeConfirmDialog();
        showToast(`Academic Year switched to ${newYear}`, "success");
      },
    });
  };

  // 2. Change University Session (Winter / Summer)
  const handleRequestChangeExamSession = (newSession: UniversitySessionType) => {
    if (newSession === examSession) return;
    const label =
      newSession === "WINTER_OCT_NOV"
        ? `Winter Session (Oct/Nov ${activeYear})`
        : `Summer Session (Mar/Apr ${activeYear})`;
    setConfirmDialog({
      isOpen: true,
      title: "Confirm Examination Session Switch",
      message: `Are you sure you want to switch session to ${label}?`,
      subMessage: "Theory and practical schedules will adjust to the selected semester window.",
      confirmLabel: "Switch Session",
      variant: "warning",
      onConfirm: () => {
        setExamSession(newSession);
        closeConfirmDialog();
        showToast(`Exam Session switched to ${label}`, "success");
      },
    });
  };

  // Helper to build current context for referential integrity checks
  const getDependencyContext = (): DependencyContext => ({
    departments,
    courses,
    classes,
    subjects,
    rooms,
    staff,
    students,
    practicalMarks,
    blocks: seatingResult.blocks,
  });

  // 3. Delete Candidate Confirmation (Guarded by Referential Integrity)
  const handleRequestDeleteCandidate = (cand: StudentCandidate) => {
    // Check if marks or answer books depend on this candidate
    const depCheck = checkStudentDependency(cand, getDependencyContext(), "delete");
    if (depCheck.isBlocked) {
      setDependencyBlockedResult(depCheck);
      return;
    }

    setConfirmDialog({
      isOpen: true,
      title: "Confirm Candidate Removal",
      message: `Are you sure you want to permanently delete candidate ${cand.studentName}?`,
      subMessage: `Seat: ${cand.seatNumber} | PRN: ${cand.prnNumber} | Course: ${cand.courseCode}`,
      confirmLabel: "Delete Candidate",
      variant: "danger",
      onConfirm: () => {
        // Delete ONLY this paper-wise row. Deleting by seat/PRN also removed the
        // candidate's other papers (same seat + PRN per subject in SPPU data).
        setStudents((prev) =>
          prev.filter((s) => s.registrationId !== cand.registrationId)
        );
        closeConfirmDialog();
        showToast(
          `Candidate ${cand.studentName} removed for paper ${cand.subjectCode}`,
          "info",
        );
      },
    });
  };

  // 4. Delete Practical Mark Confirmation (Guarded by Lock Protection)
  const handleRequestDeleteMark = (mark: PracticalMarkRecord) => {
    if (mark.isLocked) {
      setDependencyBlockedResult({
        isBlocked: true,
        action: "delete",
        entityType: "Practical / Internal Mark Record",
        entityName: `${mark.studentName} (Seat: ${mark.seatNo}, Subject: ${mark.subjectCode})`,
        entityId: mark.seatNo,
        reasons: [
          "This marks record is officially LOCKED for SPPU University Portal submission.",
          "Locked evaluation records cannot be deleted to maintain examination audit trails.",
        ],
        dependentItems: [
          {
            category: "Locked Continuous Evaluation Entry",
            count: 1,
            examples: [
              `In-Sem: ${mark.internalTest}/15 | Practical/Viva: ${mark.practicalExam}/35 | Total: ${mark.total}/50`,
            ],
          },
        ],
        guidance:
          "To delete or edit this evaluation mark, first unlock the record in the Continuous Internal Evaluation table.",
      });
      return;
    }

    setConfirmDialog({
      isOpen: true,
      title: "Confirm Marks Record Deletion",
      message: `Delete internal continuous evaluation marks for ${mark.studentName}?`,
      subMessage: `Seat: ${mark.seatNo} | PRN: ${mark.prnNumber} | Subject: ${mark.subjectCode}`,
      confirmLabel: "Delete Record",
      variant: "danger",
      onConfirm: () => {
        // Remove only this candidate's record for this paper.
        setPracticalMarks((prev) =>
          prev.filter(
            (m) =>
              m.seatNo !== mark.seatNo || m.subjectCode !== mark.subjectCode
          )
        );
        closeConfirmDialog();
        showToast(
          `Mark record for ${mark.studentName} (${mark.subjectCode}) deleted`,
          "info",
        );
      },
    });
  };

  // File Upload Handler — parses, then shows a reconciliation preview BEFORE
  // writing. Nothing is committed until the user picks Merge or Replace.
  const [pendingImport, setPendingImport] = useState<{
    fileName: string;
    parsed: StudentCandidate[];
    diff: ImportDiff;
  } | null>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const buffer = await file.arrayBuffer();
      const { students: parsedStudents, errors, duplicateCount } =
        parseSPPUUpload(buffer);
      if (parsedStudents.length === 0) {
        showToast(
          errors[0] || "No valid student records found in file",
          "error",
        );
        return;
      }

      setPendingImport({
        fileName: file.name,
        parsed: parsedStudents,
        diff: buildImportDiff(students, parsedStudents),
      });
      setUploadMessage(
        `Parsed ${parsedStudents.length.toLocaleString()} rows from ${file.name}` +
          (duplicateCount > 0 ? ` (${duplicateCount} in-file duplicate rows removed)` : "") +
          (errors.length ? ` · ${errors.length} warning(s)` : "") +
          " — review and confirm below.",
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to parse file", "error");
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleApplyImport = (mode: "MERGE" | "REPLACE") => {
    if (!pendingImport) return;
    const { students: nextStudents, applied, preserved } = applyImportDiff(
      students,
      pendingImport.parsed,
      mode,
    );
    setStudents(nextStudents);
    setSelectedBlockIdx(0);
    const diff = pendingImport.diff;
    setUploadMessage(
      mode === "MERGE"
        ? `Merged ${pendingImport.fileName}: ${diff.newCount} new, ${diff.updatedCount} updated, ${preserved} existing records preserved.`
        : `Replaced candidate list with ${pendingImport.fileName}: ${nextStudents.length.toLocaleString()} records active.`,
    );
    showToast(
      mode === "MERGE"
        ? `Merged ${applied} change(s); attendance & answer books preserved`
        : `Candidate list replaced (${nextStudents.length} records)`,
      "success",
    );
    setPendingImport(null);
    void triggerDatabaseSave();
  };

  // Attendance Toggle (PRESENT <-> ABSENT)
  const handleToggleAttendance = (registrationId: string) => {
    // UNFAIR_MEANS is a disciplinary record (SPPU Ordinance 0.259). The old
    // PRESENT<->ABSENT toggle silently overwrote it with PRESENT on first
    // click, erasing the copy-case record. It now requires an explicit edit.
    const target = students.find((s) => s.registrationId === registrationId);
    if (target?.attendance === "UNFAIR_MEANS") {
      showToast(
        `UNFAIR MEANS record for ${target.studentName} cannot be cleared here — change it from the candidate editor.`,
        "error",
      );
      return;
    }
    setStudents((prev) =>
      prev.map((s) => {
        if (s.registrationId === registrationId) {
          return {
            ...s,
            attendance: s.attendance === "PRESENT" ? "ABSENT" : "PRESENT",
          };
        }
        return s;
      })
    );
    setIsAttendanceSaved(false);
    setIsLayoutSaved(false);
  };

  // Mark all candidates in block as PRESENT
  const handleMarkBlockAttendanceAllPresent = (block: GeneratedBlock) => {
    const regIds = new Set(block.allocations.map((a) => a.registrationId));
    setStudents((prev) =>
      prev.map((s) => {
        if (regIds.has(s.registrationId)) {
          return { ...s, attendance: "PRESENT" };
        }
        return s;
      })
    );
    setIsAttendanceSaved(false);
    setIsLayoutSaved(false);
    showToast(`Marked all ${block.allocations.length} candidates in Block #${block.blockNumber} as PRESENT`, "success");
  };

  // Main Answer Book Barcode Assignment
  const handleUpdateAnswerBookNumber = (registrationId: string, bookNo: string) => {
    setStudents((prev) =>
      prev.map((s) => {
        if (s.registrationId === registrationId) {
          return { ...s, mainAnswerBookNum: bookNo };
        }
        return s;
      })
    );
    setIsAttendanceSaved(false);
    setIsLayoutSaved(false);
  };

  // Bulk-assign sequential SPPU 32-page answer-book serials to the candidates of
  // a block that have no serial yet. The starting serial continues from the
  // highest serial already issued anywhere in the center.
  const handleBulkAssignAnswerBooks = (block: GeneratedBlock) => {
    const pending = block.allocations.filter(
      (a) => !a.mainAnswerBookNum?.trim(),
    );
    if (pending.length === 0) {
      showToast("Every candidate in this block already has a serial.", "info");
      return;
    }

    // Highest numeric tail already in use (e.g. "32P-00123" -> 123)
    let maxSerial = 0;
    students.forEach((s) => {
      const m = (s.mainAnswerBookNum || "").match(/(\d+)\s*$/);
      if (m) maxSerial = Math.max(maxSerial, parseInt(m[1], 10));
    });

    const regIds = new Set(pending.map((a) => a.registrationId));
    const nextFor = new Map<string, string>();
    pending.forEach((a, i) => {
      const serial = maxSerial + i + 1;
      nextFor.set(a.registrationId, `32P-${String(serial).padStart(5, "0")}`);
    });

    setStudents((prev) =>
      prev.map((s) =>
        regIds.has(s.registrationId)
          ? { ...s, mainAnswerBookNum: nextFor.get(s.registrationId) }
          : s,
      ),
    );
    setIsAttendanceSaved(false);
    setIsLayoutSaved(false);
    showToast(
      `Assigned ${pending.length} answer-book serial(s) (${nextFor.get(pending[0].registrationId)} onwards).`,
      "success",
    );
  };

  // Practical Marks Entry Handlers
  // Marks rows are per (Seat, Subject) — matching on seat alone edited/locked
  // every paper of a multi-paper candidate at once.
  const handleMarkChange = (
    seatNo: string,
    subjectCode: string,
    field: "internalTest" | "practicalExam",
    val: number
  ) => {
    // Inline entry is also clamped to SPPU maxima (In-Sem 15, Practical 35).
    const max = field === "internalTest" ? 15 : 35;
    const safeVal = Math.min(Math.max(Number(val) || 0, 0), max);
    setPracticalMarks((prev) =>
      prev.map((m) => {
        if (m.seatNo === seatNo && m.subjectCode === subjectCode) {
          const updated = { ...m, [field]: safeVal };
          updated.total = updated.internalTest + updated.practicalExam;
          return updated;
        }
        return m;
      })
    );
    setIsMarksSaved(false);
  };

  const handleToggleLock = (seatNo: string, subjectCode: string) => {
    setPracticalMarks((prev) =>
      prev.map((m) => {
        if (m.seatNo === seatNo && m.subjectCode === subjectCode) {
          return { ...m, isLocked: !m.isLocked };
        }
        return m;
      })
    );
    setIsMarksSaved(false);
  };

  // EXPLICIT SAVE ACTION HANDLERS
  const handleSaveSeatingLayout = async () => {
    await triggerDatabaseSave();
    setIsLayoutSaved(true);
    showToast("Seating layout & block allocations saved to database", "success");
  };

  const handleSaveAttendance = async () => {
    await triggerDatabaseSave();
    setIsAttendanceSaved(true);
    showToast("Candidate attendance & barcode numbers saved to database", "success");
  };

  const handleSaveMarks = async () => {
    await triggerDatabaseSave();
    setIsMarksSaved(true);
    showToast("Internal evaluation marks saved to database", "success");
  };

  const handleSaveRoster = async () => {
    await triggerDatabaseSave();
    setIsRosterSaved(true);
    showToast("Supervisor duty roster saved to database", "success");
  };

  const handleSaveInventory = async () => {
    await triggerDatabaseSave();
    setIsInventorySaved(true);
    showToast("Answer book deadstock ledger saved to database", "success");
  };

  const handleGenerateSeating = () => {
    setSelectedBlockIdx(0);
    setIsLayoutSaved(false);
    showToast("Anti-collusion seating arrangement refreshed across all active rooms!", "success");
  };

  // Auto-Provision Classrooms
  const handleAutoProvisionRooms = () => {
    if (capacityShortfall <= 0) return;
    const additionalBenchesNeeded = Math.ceil(capacityShortfall / 2);
    const hallsToCreate = Math.ceil(additionalBenchesNeeded / 20);

    const newHalls: ClassroomCapacity[] = [];
    for (let i = 1; i <= hallsToCreate; i++) {
      const roomNum = `Hall-${rooms.length + i}`;
      newHalls.push({
        id: `room-prov-${Date.now()}-${i}`,
        roomNumber: roomNum,
        benchCount: 20,
        studentsPerBench: 2,
      });
    }

    setRooms((prev) => [...prev, ...newHalls]);
    showToast(`Auto-provisioned ${newHalls.length} halls (${newHalls.length * 40} seats)`, "success");
  };

  // Backup & Restore
  const handleExportBackup = () => {
    exportDatabaseBackup({
      students,
      rooms,
      departments,
      courses,
      classes,
      subjects,
      staff,
      inventory,
      practicalMarks,
      remunerationRates,
      dutyAssignments,
      examTimetable: timetable,
      paperSummary,
      examResults,
      academicYear,
      examSession,
      slot,
      examDate,
      lastSavedAt: new Date().toISOString(),
    });
    showToast("Database backup downloaded successfully", "success");
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const data = await importDatabaseBackup(file);
      if (data.departments) setDepartments(data.departments);
      if (data.courses) setCourses(data.courses);
      if (data.classes) setClasses(data.classes);
      if (data.students) setStudents(data.students);
      if (data.rooms) setRooms(data.rooms);
      if (data.subjects) setSubjects(data.subjects);
      if (data.staff) setStaff(data.staff);
      if (data.inventory) setInventory(data.inventory);
      if (data.practicalMarks) setPracticalMarks(data.practicalMarks);
      if (data.remunerationRates) setRemunerationRates(data.remunerationRates);
      if (data.dutyAssignments) setDutyAssignments(data.dutyAssignments);
      if (data.examTimetable) setTimetable(data.examTimetable);
      if (data.paperSummary) setPaperSummary(data.paperSummary);
      if (data.examResults) setExamResults(data.examResults);
      if (data.academicYear) setAcademicYear(data.academicYear);
      if (data.examSession) setExamSession(data.examSession);
      if (data.slot) setSlot(data.slot);
      if (data.examDate) setExamDate(data.examDate);

      showToast("Database restored successfully from backup", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to restore database", "error");
    } finally {
      if (backupFileInputRef.current) backupFileInputRef.current.value = "";
    }
  };

  // Candidate Form Definitions
  const candidateFormFields: FormFieldDef[] = [
    { key: "seatNumber", label: "University Seat Number", type: "text", required: true, placeholder: "e.g. 10001" },
    { key: "prnNumber", label: "10-Digit University PRN", type: "text", required: true, placeholder: "e.g. 1192100001" },
    { key: "studentName", label: "Full Candidate Name", type: "text", required: true, placeholder: "e.g. DESHMUKH AARAV VIKRAM" },
    {
      key: "courseCode",
      label: "Enrolled Course / Stream",
      type: "select",
      required: true,
      options: courses.map((c) => ({ label: `${c.shortName} - ${c.name}`, value: c.shortName })),
      defaultValue: courses[0]?.shortName || "TYBSc CS",
    },
    {
      key: "subjectCode",
      label: "Examination Subject / Paper",
      type: "select",
      required: true,
      options: subjects.map((s) => ({ label: `${s.subjectCode} - ${s.name} (${s.componentType})`, value: s.subjectCode })),
      defaultValue: subjects[0]?.subjectCode || "CS-351",
    },
    {
      key: "attendance",
      label: "Attendance Status",
      type: "select",
      required: true,
      options: [
        { value: "PRESENT", label: "✓ PRESENT (Appeared for Exam)" },
        { value: "ABSENT", label: "✗ ABSENT (Candidate Not Appeared)" },
        { value: "UNFAIR_MEANS", label: "⚠️ UNFAIR MEANS (Malpractice Case)" },
      ],
      defaultValue: "PRESENT",
    },
    {
      key: "concessionType",
      label: "Exam Concession (SPPU Circular 446-2025)",
      type: "select",
      options: [
        { value: "NONE", label: "— No Concession —" },
        { value: "DIVYANG", label: "DIVYANG (Specially-Abled Candidate)" },
        { value: "MEDICAL", label: "MEDICAL (Medical-Ground Eligible)" },
      ],
      defaultValue: "NONE",
    },
    {
      key: "concessionNote",
      label: "Concession Facility Details",
      type: "text",
      placeholder: "e.g. Writer / Scribe + extra time, ground floor bench",
    },
    {
      key: "formStatus",
      label: "Exam Form Inward Status (College)",
      type: "select",
      options: [
        { value: "RECEIVED", label: "RECEIVED (Form with the college)" },
        { value: "PENDING", label: "PENDING (Form not yet inwarded)" },
      ],
      defaultValue: "RECEIVED",
    },
  ];

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const handleCandidateSubmit = (formData: Record<string, any>) => {
    const matchedSubject = subjects.find((s) => s.subjectCode === formData.subjectCode);
    const subName = matchedSubject ? matchedSubject.name : (formData.subjectCode || "Standard Paper");

    if (candidateModalMode === "add") {
      const newCand: StudentCandidate = {
        seatNumber: formData.seatNumber.trim().toUpperCase(),
        prnNumber: formData.prnNumber.trim(),
        studentName: formData.studentName.trim().toUpperCase(),
        courseCode: formData.courseCode,
        subjectCode: formData.subjectCode,
        subjectName: subName,
        registrationId: `reg-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        attendance: formData.attendance || "PRESENT",
        concessionType:
          formData.concessionType && formData.concessionType !== "NONE"
            ? formData.concessionType
            : undefined,
        concessionNote: String(formData.concessionNote || "").trim() || undefined,
        formStatus: formData.formStatus === "PENDING" ? "PENDING" : "RECEIVED",
      };
      const { clean } = deduplicateCandidates([...students, newCand]);
      setStudents(clean);
      showToast(`Added candidate ${newCand.studentName}`, "success");
    } else if (candidateModalMode === "edit" && selectedCandidate) {
      const seatChanged = formData.seatNumber.trim().toUpperCase() !== selectedCandidate.seatNumber.trim().toUpperCase();
      const subjectChanged = formData.subjectCode.trim().toUpperCase() !== selectedCandidate.subjectCode.trim().toUpperCase();
      const prnChanged = formData.prnNumber.trim() !== selectedCandidate.prnNumber.trim();

      if (seatChanged || subjectChanged || prnChanged) {
        const depCheck = checkStudentDependency(selectedCandidate, getDependencyContext(), "edit");
        if (depCheck.isBlocked) {
          setCandidateModalOpen(false);
          setDependencyBlockedResult({
            ...depCheck,
            action: "edit",
            guidance: `Cannot alter Seat Number, PRN, or Subject for candidate ${selectedCandidate.studentName} because continuous evaluation marks or answer books are already registered under this candidate. Reassign or remove marks first before modifying key examination identifiers.`,
          });
          return;
        }
      }

      setStudents((prev) =>
        prev.map((s) => {
          if (s.registrationId === selectedCandidate.registrationId) {
            return {
              ...s,
              seatNumber: formData.seatNumber.trim().toUpperCase(),
              prnNumber: formData.prnNumber.trim(),
              studentName: formData.studentName.trim().toUpperCase(),
              courseCode: formData.courseCode,
              subjectCode: formData.subjectCode,
              subjectName: subName,
              attendance: formData.attendance || s.attendance || "PRESENT",
              concessionType:
                formData.concessionType && formData.concessionType !== "NONE"
                  ? formData.concessionType
                  : undefined,
              concessionNote:
                String(formData.concessionNote || "").trim() || undefined,
              formStatus:
                formData.formStatus === "PENDING" ? "PENDING" : "RECEIVED",
            };
          }
          return s;
        })
      );
      showToast(`Updated candidate ${formData.studentName}`, "success");
    }
    setCandidateModalOpen(false);
    setSelectedCandidate(null);
  };

  return (
    <div
      className={`min-h-screen flex flex-col font-sans transition-colors duration-200 ${
        isDarkMode
          ? "bg-slate-100 text-slate-900 selection:bg-teal-700/30 selection:text-slate-900"
          : "bg-[#f4f6fb] text-slate-900 selection:bg-teal-500/20 selection:text-slate-900"
      }`}
    >
      {/* 1. SIDEBAR NAVIGATION */}
      <Sidebar
        activeKey={activeNavKey}
        onSelectKey={(key) => setActiveNavKey(key)}
        isDarkMode={isDarkMode}
        isOpen={sidebarOpen}
        onToggleOpen={() => setSidebarOpen(!sidebarOpen)}
        onOpenMasterSettings={() => setShowMasterSettings(true)}
      />

      {/* 2. MINIMALIST TOP NAVBAR */}
      <TopNavbar
        activeKey={activeNavKey}
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
        academicYear={academicYear}
        onChangeAcademicYear={handleRequestChangeAcademicYear}
        examSession={examSession}
        onChangeExamSession={handleRequestChangeExamSession}
        examDate={examDate}
        onChangeExamDate={setExamDate}
        slot={slot}
        onChangeSlot={setSlot}
        searchQuery={searchQuery}
        onChangeSearch={setSearchQuery}
        onOpenMasterSettings={() => setShowMasterSettings(true)}
        totalCandidates={students.length}
        onOpenSeatFinder={() => setShowSeatFinderModal(true)}
        onExportBackup={handleExportBackup}
        onImportBackup={() => backupFileInputRef.current?.click()}
        isSaved={isLayoutSaved}
        isDarkMode={isDarkMode}
      />

      <input
        ref={backupFileInputRef}
        type="file"
        accept=".json"
        onChange={handleImportBackup}
        className="hidden"
      />

      {/* 3. MAIN WORKFLOW CONTENT CANVAS */}
      <main
        className={`transition-all duration-300 p-3 sm:p-5 lg:p-6 space-y-4 max-w-full overflow-x-hidden min-h-[calc(100vh-4rem)] ${
          sidebarOpen ? "lg:ml-72 md:ml-20 ml-0" : "md:ml-20 ml-0"
        }`}
      >
        {/* GLOBAL INTEGRITY NOTIFICATION TOAST */}
        {integrityToast && (
          <div
            className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl shadow-sm border text-xs font-bold flex items-center gap-2 animate-fadeIn ${
              integrityToast.type === "error"
                ? "bg-rose-50 text-rose-800 border-rose-200"
                : integrityToast.type === "info"
                ? "bg-teal-50 text-blue-800 border-blue-200"
                : "bg-emerald-50 text-emerald-800 border-emerald-200"
            }`}
          >
            <CheckCircle2 size={16} className="shrink-0 text-emerald-600" />
            <span>{integrityToast.message}</span>
          </div>
        )}

        {/* ====================================================================
            EXECUTIVE DASHBOARD (MAIN HUB)
        ==================================================================== */}
        {activeNavKey === "dashboard" && (
          <DashboardView
            students={students}
            rooms={rooms}
            blocks={seatingResult.blocks}
            academicYear={academicYear}
            examSession={examSession}
            examDate={examDate}
            slot={slot}
            onNavigate={(key) => setActiveNavKey(key)}
            onOpenSeatFinder={() => setShowSeatFinderModal(true)}
            onOpenMasters={() => setShowMasterSettings(true)}
            onExportBackup={handleExportBackup}
            onImportBackup={() => backupFileInputRef.current?.click()}
            onAutoProvisionRooms={handleAutoProvisionRooms}
            onRequestChangeTerm={() =>
              handleRequestChangeAcademicYear(
                academicYear === "2026-2027" ? "2027-2028" : "2026-2027"
              )
            }
            capacityShortfall={capacityShortfall}
            isDarkMode={isDarkMode}
          />
        )}

        {/* WORKFLOW CAPACITY SHORTFALL ALERT (NON-DASHBOARD VIEWS) */}
        {activeNavKey !== "dashboard" && capacityShortfall > 0 && (
          <div className="p-4 rounded-xl border border-amber-300 bg-amber-50 text-amber-900 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 animate-fadeIn">
            <div className="flex items-start gap-3">
              <AlertTriangle size={22} className="text-amber-600 shrink-0 mt-0.5" />
              <div>
                <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                  <span>Classroom Capacity Shortfall Alert</span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-200 font-bold">
                    {capacityShortfall.toLocaleString()} Students Need Seats
                  </span>
                </h3>
                <p className="text-xs text-amber-800 mt-0.5">
                  Total enrolled candidates: <strong>{students.length.toLocaleString()}</strong> |
                  Available active room capacity:{" "}
                  <strong>{totalClassroomCapacity.toLocaleString()} seats</strong> across{" "}
                  {rooms.length} rooms.
                </p>
              </div>
            </div>
            <button
              onClick={handleAutoProvisionRooms}
              className="px-3.5 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-slate-900 font-semibold text-xs flex items-center gap-1.5 shadow-xs transition"
            >
              <Sparkles size={14} /> Auto-Provision Halls
            </button>
          </div>
        )}

        {/* ====================================================================
            WORKFLOW SECTION 1: SPPU UNIVERSITY SYNC
        ==================================================================== */}
        {activeNavKey === "import-hallticket" && (
          <SPPUImportSection
            fileInputRef={fileInputRef}
            uploadMessage={uploadMessage}
            onDismissUploadMessage={() => setUploadMessage(null)}
            onFileUpload={handleFileUpload}
            onDownloadSampleCSV={downloadSPPUSampleTemplate}
            onDownloadSampleXLSX={downloadSPPUSampleTemplate}
            onSwitchToPlanning={() => setActiveNavKey("planning-hub")}
            totalCandidates={students.length}
            isTemplateView={false}
          />
        )}

        {activeNavKey === "import-templates" && (
          <SPPUImportSection
            fileInputRef={fileInputRef}
            uploadMessage={uploadMessage}
            onDismissUploadMessage={() => setUploadMessage(null)}
            onFileUpload={handleFileUpload}
            onDownloadSampleCSV={downloadSPPUSampleTemplate}
            onDownloadSampleXLSX={downloadSPPUSampleTemplate}
            onSwitchToPlanning={() => setActiveNavKey("planning-hub")}
            totalCandidates={students.length}
            isTemplateView={true}
          />
        )}

        {/* ====================================================================
            WORKFLOW SECTION 2: PLANNING & OPERATIONS (EXAM PLANNING HUB)
        ==================================================================== */}
        {activeNavKey === "planning-hub" && (
          <ExamPlanningHubView
            students={students}
            rooms={rooms}
            blocks={seatingResult.blocks}
            timetable={timetable}
            dutyAssignments={dutyAssignments}
            classes={classes}
            courses={courses}
            subjects={subjects}
            staff={staff}
            academicYear={academicYear}
            examSession={examSession}
            examDate={examDate}
            slot={slot}
            onNavigate={(key) => setActiveNavKey(key)}
            onGenerateSeating={handleGenerateSeating}
            renderSeatingSection={() => (
              <SeatingPlanningSection
                blocks={seatingResult.blocks}
                selectedBlockIdx={safeBlockIdx}
                onSelectBlockIdx={setSelectedBlockIdx}
                onOpenAddCandidate={() => {
                  setSelectedCandidate(null);
                  setCandidateModalMode("add");
                  setCandidateModalOpen(true);
                }}
                onOpenEditCandidate={(cand) => {
                  setSelectedCandidate(cand);
                  setCandidateModalMode("edit");
                  setCandidateModalOpen(true);
                }}
                onRequestDeleteCandidate={handleRequestDeleteCandidate}
                onPrintBlock={(blk) => setPrintBlock(blk)}
                onOpenCentralNotice={() => setShowCentralNotice(true)}
                onToggleAttendance={handleToggleAttendance}
                onUpdateAnswerBookNumber={handleUpdateAnswerBookNumber}
                onSaveSeatingLayout={handleSaveSeatingLayout}
                isLayoutSaved={isLayoutSaved}
              />
            )}
            renderTimetableSection={() => (
              <ExamTimetableSection
                timetable={timetable}
                onUpdateTimetable={setTimetable}
                activeExamDate={examDate}
                activeSlot={slot}
                onSetActiveExamSession={(d, s) => {
                  setExamDate(d);
                  setSlot(s);
                  showToast(`Active session switched to ${d} (${s.startsWith("MORNING") ? "Morning" : "Afternoon"})`, "success");
                }}
                courses={courses}
                classes={classes}
                subjects={subjects}
                students={students}
                academicYear={academicYear}
                sessionName={sessionLabel}
                isDarkMode={isDarkMode}
              />
            )}
            renderClassStudentsSection={() => (
              <ClassWiseStudentsSection
                classes={classes}
                courses={courses}
                subjects={subjects}
                students={students}
                onUpdateStudents={setStudents}
                onOpenEditStudent={(cand) => {
                  setSelectedCandidate(cand);
                  setCandidateModalMode("edit");
                  setCandidateModalOpen(true);
                }}
                onRequestDeleteStudent={handleRequestDeleteCandidate}
              />
            )}
            renderSupervisorRosterSection={() => (
              <SupervisorRosterSection
                staff={staff}
                blocks={seatingResult.blocks}
                remunerationRates={remunerationRates}
                dutyAssignments={dutyAssignments}
                onUpdateDutyAssignments={setDutyAssignments}
                examDate={examDate}
                slot={slot}
                academicYear={academicYear}
                sessionName={sessionLabel}
                onOpenRemunerationBill={() => setShowRemunerationModal(true)}
                onSaveRoster={handleSaveRoster}
                isRosterSaved={isRosterSaved}
              />
            )}
            renderBenchVisualizerSection={() => (
              activeBlock ? (
                <BenchLayoutVisualizer
                  block={activeBlock}
                  isDarkMode={isDarkMode}
                  onToggleAttendance={handleToggleAttendance}
                />
              ) : (
                <div className="p-8 text-center text-slate-500 text-xs">
                  Generate seating blocks first to view classroom benches.
                </div>
              )
            )}
            isDarkMode={isDarkMode}
          />
        )}

        {(activeNavKey === "planning-timetable" || activeNavKey === "examtypes-university") && (
          <ExamTimetableSection
            timetable={timetable}
            onUpdateTimetable={setTimetable}
            activeExamDate={examDate}
            activeSlot={slot}
            onSetActiveExamSession={(d, s) => {
              setExamDate(d);
              setSlot(s);
              showToast(`Active session switched to ${d} (${s.startsWith("MORNING") ? "Morning" : "Afternoon"})`, "success");
            }}
            courses={courses}
            classes={classes}
            subjects={subjects}
            students={students}
            academicYear={academicYear}
            sessionName={sessionLabel}
            isDarkMode={isDarkMode}
          />
        )}

        {activeNavKey === "planning-class-students" && (
          <ClassWiseStudentsSection
            classes={classes}
            courses={courses}
            subjects={subjects}
            students={students}
            onUpdateStudents={setStudents}
            onOpenEditStudent={(cand) => {
              setSelectedCandidate(cand);
              setCandidateModalMode("edit");
              setCandidateModalOpen(true);
            }}
            onRequestDeleteStudent={handleRequestDeleteCandidate}
            isDarkMode={isDarkMode}
          />
        )}

        {activeNavKey === "planning-summary" && (
          <PaperSummarySection
            students={students}
            subjects={subjects}
            paperSummary={paperSummary}
            onUpdatePaperSummary={setPaperSummary}
          />
        )}

        {activeNavKey === "planning-seating" && (
          <SeatingPlanningSection
            blocks={seatingResult.blocks}
            unallocated={seatingResult.unallocated}
            scopeLabel={
              isSeatingScoped
                ? `${examDate} · ${slot} · ${sessionSubjectCodes.length} paper(s)`
                : `ALL registered papers (no timetable entry for ${examDate})`
            }
            scopedCandidateCount={scopedStudents.length}
            totalCandidateCount={students.length}
            selectedBlockIdx={safeBlockIdx}
            onSelectBlockIdx={setSelectedBlockIdx}
            onOpenAddCandidate={() => {
              setSelectedCandidate(null);
              setCandidateModalMode("add");
              setCandidateModalOpen(true);
            }}
            onOpenEditCandidate={(cand) => {
              setSelectedCandidate(cand);
              setCandidateModalMode("edit");
              setCandidateModalOpen(true);
            }}
            onRequestDeleteCandidate={handleRequestDeleteCandidate}
            onPrintBlock={(blk) => setPrintBlock(blk)}
            onOpenCentralNotice={() => setShowCentralNotice(true)}
            onToggleAttendance={handleToggleAttendance}
            onUpdateAnswerBookNumber={handleUpdateAnswerBookNumber}
            onSaveSeatingLayout={handleSaveSeatingLayout}
            isLayoutSaved={isLayoutSaved}
          />
        )}

        {(activeNavKey === "planning-supervisors" || activeNavKey === "execution-duties") && (
          <SupervisorRosterSection
            staff={staff}
            blocks={seatingResult.blocks}
            remunerationRates={remunerationRates}
            dutyAssignments={dutyAssignments}
            onUpdateDutyAssignments={setDutyAssignments}
            examDate={examDate}
            slot={slot}
            academicYear={academicYear}
            sessionName={sessionLabel}
            onOpenRemunerationBill={() => setShowRemunerationModal(true)}
            onSaveRoster={handleSaveRoster}
            isRosterSaved={isRosterSaved}
          />
        )}

        {activeNavKey === "planning-noticeboard" && (
          <CentralNoticeBoardReport
            blocks={seatingResult.blocks}
            academicYear={academicYear}
            sessionName={sessionLabel}
            examDate={examDate}
            slot={slot}
            isInline={true}
          />
        )}

        {/* ====================================================================
            WORKFLOW SECTION 3: CONDUCTION DAY OPERATIONS
        ==================================================================== */}
        {activeNavKey === "conduction-liveblocks" && (
          <LiveAttendanceSection
            blocks={seatingResult.blocks}
            selectedBlockIdx={safeBlockIdx}
            onSelectBlockIdx={setSelectedBlockIdx}
            onToggleAttendance={handleToggleAttendance}
            onUpdateAnswerBookNumber={handleUpdateAnswerBookNumber}
            onPrintBlockReport={(blk) => setPrintBlock(blk)}
            onSaveAttendance={handleSaveAttendance}
            isAttendanceSaved={isAttendanceSaved}
            onMarkAllPresent={handleMarkBlockAttendanceAllPresent}
            onBulkAssignAnswerBooks={handleBulkAssignAnswerBooks}
            inventory={inventory}
          />
        )}

        {activeNavKey === "conduction-reports" && (
          <div className="space-y-4">
            {/* Quick Block Switcher Toolbar */}
            <div
              className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 shadow-xs ${
                isDarkMode ? "bg-slate-50 border-slate-200 text-slate-900" : "bg-white border-slate-200 text-slate-900"
              }`}
            >
              <div className="flex items-center gap-3">
                <span className={`text-xs font-bold uppercase tracking-wider ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}>
                  Select Block:
                </span>
                <select
                  value={selectedBlockIdx}
                  onChange={(e) => setSelectedBlockIdx(Number(e.target.value))}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-bold outline-none cursor-pointer ${
                    isDarkMode
                      ? "bg-slate-100 border-slate-200 text-slate-900"
                      : "bg-slate-50 border-slate-300 text-slate-900"
                  }`}
                >
                  {seatingResult.blocks.map((blk, idx) => (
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
                sessionName={sessionLabel}
                examDate={examDate}
                slot={slot}
                isInline={true}
              />
            ) : (
              <div className="p-8 text-center text-slate-500 text-xs">
                No active exam blocks found. Please run seating allocation first.
              </div>
            )}
          </div>
        )}

        {activeNavKey === "conduction-cap-bundles" && (
          <PrintableCAPBundleSlip
            blocks={seatingResult.blocks}
            academicYear={academicYear}
            sessionName={sessionLabel}
            examDate={examDate}
            slot={slot}
            isInline={true}
          />
        )}

        {activeNavKey === "conduction-halltickets" && (
          <HallTicketSection
            students={students}
            onUpdateStudents={setStudents}
          />
        )}

        {/* ====================================================================
            WORKFLOW SECTION 4: INTERNAL & PRACTICAL EXAMS
        ==================================================================== */}
        {(activeNavKey === "evaluation-internal" || activeNavKey === "examtypes-internal") && (
          <InternalMarksSection
            marks={practicalMarks}
            onMarkChange={handleMarkChange}
            onToggleLock={handleToggleLock}
            onOpenAddMark={() => {
              setSelectedMark(null);
              setMarkModalMode("add");
              setMarkModalOpen(true);
            }}
            onOpenEditMark={(m) => {
              setSelectedMark(m);
              setMarkModalMode("edit");
              setMarkModalOpen(true);
            }}
            onRequestDeleteMark={handleRequestDeleteMark}
            onExportSPPU={() => exportSPPUMarksCSV(practicalMarks)}
            onSaveMarks={handleSaveMarks}
            isMarksSaved={isMarksSaved}
          />
        )}

        {activeNavKey === "evaluation-export" && (
          <PortalExportSection
            marks={practicalMarks}
            onExportMarks={() => exportSPPUMarksCSV(practicalMarks)}
          />
        )}

        {activeNavKey === "evaluation-results" && (
          <ResultsSection
            students={students}
            examResults={examResults}
            onUpdateExamResults={setExamResults}
          />
        )}

        {(activeNavKey === "evaluation-remuneration" || activeNavKey === "finance-billing" || activeNavKey === "finance-budget" || activeNavKey === "finance-audit") && (
          <div className="max-w-xl mx-auto p-8 rounded-xl border border-slate-200/80 bg-white space-y-4 text-center shadow-xs">
            <div className="p-3 rounded-xl bg-amber-50 text-amber-600 inline-block">
              <Award size={32} />
            </div>
            <h2 className="text-base font-bold text-slate-900">Supervisory Staff Remuneration Bills (मानधन बिल)</h2>
            <p className="text-slate-500 text-xs">
              Auto-calculate duty allowances and generate signed remuneration payment vouchers as per Pune University approved rates.
            </p>
            <button
              onClick={() => setShowRemunerationModal(true)}
              className="px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-slate-900 font-semibold text-xs inline-flex items-center gap-2 shadow-xs transition"
            >
              <Printer size={15} />
              <span>Open Staff Remuneration Statement</span>
            </button>

            <div className="pt-4 border-t border-slate-200 space-y-2 text-left">
              <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                Official SPPU Bill &amp; Exam Forms (Download Circulars)
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { label: "TA / DA Form", url: "https://exam.unipune.ac.in/Docs/download_circular/TA-DA-Form.pdf" },
                  { label: "Local Conveyance", url: "https://exam.unipune.ac.in/Docs/download_circular/localConveyance.pdf" },
                  { label: "Remuneration Form", url: "https://exam.unipune.ac.in/Docs/download_circular/Remunaeartion.pdf" },
                  { label: "Godown Bill Forms", url: "https://exam.unipune.ac.in/Docs/download_circular/Exam_godown_26-3-14.pdf" },
                  { label: "Notification 20-12-2019 (Rates)", url: "https://exam.unipune.ac.in/Docs/download_circular/Notification%20(20-12-2019)%20Rates%20of%20Remuneration%20for%20Examination%20Work_20.122019.pdf" },
                  { label: "CAP Scheme (AY 2019-20)", url: "https://exam.unipune.ac.in/Docs/download_circular/2.%20%20Central%20Assessment%20Programme%20Scheme%20-W.E.F.%20AY%202019-20%20(New)_08.072019.pdf" },
                  { label: "Special Exam Form", url: "https://exam.unipune.ac.in/Docs/download_circular/Special%20Exam%20Form(1)_5-2-17.pdf" },
                  { label: "Circular 446-2025 (Concessions)", url: "https://exam.unipune.ac.in/Docs/download_circular/Circular%20No.%20446-2025,%20Ref.No.1181_04122025.pdf" },
                ].map((formLink) => (
                  <a
                    key={formLink.label}
                    href={formLink.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-slate-50 hover:bg-teal-50 border border-slate-200 hover:border-blue-300 text-[11px] font-bold text-slate-600 hover:text-teal-700 transition"
                  >
                    <ExternalLink size={12} className="shrink-0" />
                    <span className="truncate">{formLink.label}</span>
                  </a>
                ))}
              </div>
              <p className="text-[10px] text-slate-400">
                Honorarium rates as per SPPU Notification 20-12-2019 (Revised
                Rates of Remuneration for Examination Work, W.E.F. AY 2019-20).
              </p>
            </div>
          </div>
        )}

        {/* ====================================================================
            WORKFLOW SECTION 5: AUDITS & DEADSTOCK
        ==================================================================== */}
        {activeNavKey === "audit-deadstock" && (
          <StationeryAuditSection
            inventory={inventory}
            onSaveInventory={handleSaveInventory}
            isInventorySaved={isInventorySaved}
          />
        )}
      </main>

      {/* ====================================================================
          MODAL DIALOGS & OVERLAYS
      ==================================================================== */}
      {/* 1. Universal Confirmation Modal */}
      <ConfirmationModal
        isOpen={confirmDialog.isOpen}
        title={confirmDialog.title}
        message={confirmDialog.message}
        subMessage={confirmDialog.subMessage}
        confirmLabel={confirmDialog.confirmLabel}
        variant={confirmDialog.variant}
        onConfirm={confirmDialog.onConfirm}
        onCancel={closeConfirmDialog}
      />

      {/* 2. Candidate CRUD Modal */}
      <UnifiedCrudModal
        isOpen={candidateModalOpen}
        mode={candidateModalMode}
        title="Candidate Enrollment Record"
        fields={candidateFormFields}
        initialData={selectedCandidate || {}}
        onSave={handleCandidateSubmit}
        onClose={() => setCandidateModalOpen(false)}
        isDarkMode={isDarkMode}
      />

      {/* 3. Practical Marks CRUD Modal */}
      <UnifiedCrudModal
        isOpen={markModalOpen}
        mode={markModalMode}
        title="Internal Continuous Evaluation Mark"
        isDarkMode={isDarkMode}
        fields={[
          ...(markModalMode === "add" && students.length > 0
            ? [
                {
                  key: "candidateSelector",
                  label: "Select Enrolled Student (Auto-Fills Details)",
                  type: "select" as const,
                  options: [
                    { value: "", label: "-- Choose from Enrolled Students --" },
                    ...students.map((s) => ({
                      // Composite key: a candidate appears once per paper with the
                      // SAME seat number, so seat alone produced duplicate options.
                      value: `${s.seatNumber}|${s.subjectCode}`,
                      label: `Seat ${s.seatNumber} - ${s.studentName} (${s.prnNumber}) — ${s.subjectCode}`,
                    })),
                  ],
                  onChange: (val: unknown) => {
                    const matched = students.find(
                      (s) => `${s.seatNumber}|${s.subjectCode}` === val
                    );
                    if (matched) {
                      return {
                        seatNo: matched.seatNumber,
                        prnNumber: matched.prnNumber,
                        studentName: matched.studentName,
                        subjectCode: matched.subjectCode,
                      };
                    }
                  },
                },
              ]
            : []),
          { key: "seatNo", label: "Seat Number", type: "text" as const, required: true },
          { key: "prnNumber", label: "PRN Number", type: "text" as const, required: true },
          { key: "studentName", label: "Candidate Name", type: "text" as const, required: true },
          {
            key: "batch",
            label: "Laboratory / Practical Batch",
            type: "select" as const,
            required: true,
            options: [
              { value: "Batch B1", label: "Batch B1 (Roll 1 - 20)" },
              { value: "Batch B2", label: "Batch B2 (Roll 21 - 40)" },
              { value: "Batch B3", label: "Batch B3 (Roll 41 - 60)" },
              { value: "Batch B4", label: "Batch B4 (Backlog / Repeater)" },
              { value: "Regular All", label: "Regular All (Whole Class)" },
            ],
            defaultValue: "Batch B1",
          },
          {
            key: "subjectCode",
            label: "Examination Subject / Paper",
            type: "select" as const,
            required: true,
            options: subjects.map((s) => ({
              value: s.subjectCode,
              label: `${s.subjectCode} - ${s.name} (${s.componentType})`,
            })),
            defaultValue: subjects[0]?.subjectCode || "CS-351",
          },
          { key: "internalTest", label: "In-Sem Test Marks (Max 15)", type: "number" as const, required: true },
          { key: "practicalExam", label: "Practical/Viva Marks (Max 35)", type: "number" as const, required: true },
        ]}
        initialData={selectedMark || {}}
        onSave={(formData) => {
          // SPPU maxima: In-Sem 15, Practical/Viva 35. Out-of-range entries are
          // rejected by the university portal, so clamp before storing.
          const clamp = (value: unknown, max: number): number =>
            Math.min(Math.max(Number(value) || 0, 0), max);
          const intVal = clamp(formData.internalTest, 15);
          const pracVal = clamp(formData.practicalExam, 35);
          if (
            Number(formData.internalTest) !== intVal ||
            Number(formData.practicalExam) !== pracVal
          ) {
            showToast(
              "Marks adjusted to SPPU range (In-Sem 0-15, Practical 0-35).",
              "info",
            );
          }

          if (markModalMode === "add") {
            const newM: PracticalMarkRecord = {
              seatNo: formData.seatNo.trim().toUpperCase(),
              prnNumber: formData.prnNumber.trim(),
              studentName: formData.studentName.trim().toUpperCase(),
              batch: formData.batch.trim(),
              subjectCode: formData.subjectCode.trim(),
              internalTest: intVal,
              practicalExam: pracVal,
              total: intVal + pracVal,
              isLocked: false,
            };
            // Replace only the same candidate's record for the SAME paper.
            setPracticalMarks((prev) => [
              ...prev.filter(
                (m) =>
                  m.seatNo !== newM.seatNo ||
                  m.subjectCode !== newM.subjectCode
              ),
              newM,
            ]);
            showToast(`Added marks for ${newM.studentName}`, "success");
          } else if (markModalMode === "edit" && selectedMark) {
            setPracticalMarks((prev) =>
              prev.map((m) => {
                if (
                  m.seatNo === selectedMark.seatNo &&
                  m.subjectCode === selectedMark.subjectCode
                ) {
                  return {
                    ...m,
                    internalTest: intVal,
                    practicalExam: pracVal,
                    total: intVal + pracVal,
                    batch: formData.batch,
                  };
                }
                return m;
              })
            );
            showToast(
              `Updated marks for ${selectedMark.studentName} (${selectedMark.subjectCode})`,
              "success",
            );
          }
          setMarkModalOpen(false);
          setSelectedMark(null);
        }}
        onClose={() => setMarkModalOpen(false)}
      />

      {/* 4. One-Time Master Settings Modal */}
      <MasterSettingsModal
        isOpen={showMasterSettings}
        onClose={() => setShowMasterSettings(false)}
        departments={departments}
        setDepartments={setDepartments}
        courses={courses}
        setCourses={setCourses}
        classes={classes}
        setClasses={setClasses}
        subjects={subjects}
        setSubjects={setSubjects}
        rooms={rooms}
        setRooms={setRooms}
        staff={staff}
        setStaff={setStaff}
        students={students}
        blocks={seatingResult.blocks}
        practicalMarks={practicalMarks}
        remunerationRates={remunerationRates}
        setRemunerationRates={setRemunerationRates}
      />

      {/* 5. Entrance Seat Finder Kiosk */}
      <StudentSeatFinderModal
        isOpen={showSeatFinderModal}
        onClose={() => setShowSeatFinderModal(false)}
        blocks={seatingResult.blocks}
        examDate={examDate}
        slot={slot}
      />

      {/* 6. Printable Junior Supervisor Report Modal */}
      {printBlock && (
        <PrintableBlockReport
          block={printBlock}
          sessionName={sessionLabel}
          examDate={examDate}
          slot={slot}
          onClose={() => setPrintBlock(null)}
        />
      )}

      {/* 7. Central Notice Board Print Preview Modal */}
      {showCentralNotice && (
        <CentralNoticeBoardReport
          blocks={seatingResult.blocks}
          sessionName={sessionLabel}
          examDate={examDate}
          slot={slot}
          onClose={() => setShowCentralNotice(false)}
        />
      )}

      {/* 8. CAP Center Bundle Packing Slip Modal */}
      {showCAPBundleModal && (
        <PrintableCAPBundleSlip
          blocks={seatingResult.blocks}
          academicYear={academicYear}
          sessionName={sessionLabel}
          examDate={examDate}
          slot={slot}
          onClose={() => setShowCAPBundleModal(false)}
        />
      )}

      {/* 9. Staff Honorarium Remuneration Modal */}
      {pendingImport && (
        <ImportDiffPreviewModal
          isOpen={true}
          diff={pendingImport.diff}
          fileName={pendingImport.fileName}
          onApply={handleApplyImport}
          onCancel={() => setPendingImport(null)}
        />
      )}

      {showRemunerationModal && (
        <PrintableRemunerationBill
          staffList={staff}
          dutyAssignments={dutyAssignments}
          remunerationRates={remunerationRates}
          academicYear={academicYear}
          sessionName={sessionLabel}
          examDate={examDate}
          slot={slot}
          onClose={() => setShowRemunerationModal(false)}
        />
      )}

      {/* 10. Referential Integrity Dependency Blocked Modal */}
      <DependencyBlockedModal
        isOpen={!!dependencyBlockedResult}
        result={dependencyBlockedResult}
        onClose={() => setDependencyBlockedResult(null)}
      />
    </div>
  );
}
