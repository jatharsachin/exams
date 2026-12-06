// src/app/page.tsx
"use client";

import React, { useState, useMemo, useRef, useEffect, useCallback, useSyncExternalStore } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  LayoutDashboard,
  Menu,
  RefreshCw,
  Search,
  Users,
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
  CollegeProfile,
  COLLEGE_PROFILE,
  StockReceiptRecord,
  StockIssueRecord,
  ExamOrderRecord,
  ExamCycle,
  ExamGrievanceRecord,
  RevaluationRecord,
  UnfairMeansCase,
  AuditRecord,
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
  AttendanceStatus,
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
import PrintableBlockReport from "@/components/PrintableBlockReport";
import CentralNoticeBoardReport from "@/components/CentralNoticeBoardReport";
import PrintableCAPBundleSlip from "@/components/PrintableCAPBundleSlip";
import PrintableRemunerationBill from "@/components/PrintableRemunerationBill";

// Modular Section Components
import SPPUDataSection from "@/components/sections/data/SPPUDataSection";
import ExamTimetableSection from "@/components/sections/planning/ExamTimetableSection";
import ClassWiseStudentsSection from "@/components/sections/planning/ClassWiseStudentsSection";
import SeatingPlanningSection from "@/components/sections/planning/SeatingPlanningSection";
import LiveAttendanceSection from "@/components/sections/conduction/LiveAttendanceSection";
import InternalMarksSection from "@/components/sections/evaluation/InternalMarksSection";
import ResultsSection from "@/components/sections/evaluation/ResultsSection";
import DutyOrdersSection from "@/components/sections/conduction/DutyOrdersSection";
import StationeryAuditSection from "@/components/sections/audit/StationeryAuditSection";
import GrievanceSection from "@/components/sections/services/GrievanceSection";
import RevaluationSection from "@/components/sections/services/RevaluationSection";
import UnfairMeansSection from "@/components/sections/services/UnfairMeansSection";
import RemunerationSection from "@/components/sections/evaluation/RemunerationSection";
import RemunerationCirculars from "@/components/sections/evaluation/RemunerationCirculars";
import AuditTrailSection from "@/components/sections/services/AuditTrailSection";
import ReportsHubSection from "@/components/sections/reports/ReportsHubSection";
import ExamCycleDashboard from "@/components/sections/reports/ExamCycleDashboard";
import GlobalSearch, { SearchRecord } from "@/components/GlobalSearch";
import MastersHubSection from "@/components/masters/MastersHubSection";

import {
  persistDatabaseState,
  loadDatabaseState,
  exportDatabaseBackup,
  importDatabaseBackup,
  MIGRATION_FAILURE_EVENT,
} from "@/lib/storage-utils";
import { setLegacyStateActor } from "@/data/legacy-state";
import { assertRatesVerified } from "@/data/masters";import { getRepository, browserStorage } from "@/data";
import { installErrorLogging } from "@/data/error-log";
import { toLocalIso, todayIST } from "@/lib/date-utils";import { serviceWorkerUrl } from "@/lib/build-info";
import { useEmsStore } from "@/lib/store/ems-store";
import { useHeavyTask } from "@/data/use-heavy-task";
import {
  EmsMode,
  buildDemoManifest,
  clearDemoManifest,
  decideBootMode,
  hasStoredRecords,
  readDemoManifest,
  readStoredMode,
  stripDemoRecords,
  writeDemoManifest,
  writeStoredMode,
} from "@/lib/app-mode";
import FirstRunSetup from "@/components/FirstRunSetup";
import DemoModeBanner from "@/components/DemoModeBanner";
import SwitchToLiveModal from "@/components/SwitchToLiveModal";
import SaveFailureBanner from "@/components/SaveFailureBanner";
import UserPinManagerModal from "@/components/UserPinManagerModal";
import BackupStatusStrip from "@/components/BackupStatusStrip";
import TodayStrip, { TodayTarget } from "@/components/TodayStrip";
import {
  backupAgeLevel,
  backupFileName,
  downloadBackupFile,
  ensureDirPermission,
  getLastBackupAt,
  pickBackupDirectory,
  readBackupDirHandle,
  requestPersistentStorage,
  serializeBackup,
  setLastBackupAt,
  shouldAutoBackup,
  storeBackupDirHandle,
  writeBackupToDirectory,
} from "@/lib/backup";
import { identityFromMaster, prnToSeat, seatToPrn } from "@/lib/data-service";
import { findMark, patchUnlockedMark, toggleMarkLock } from "@/lib/marks-lock";
import {
  createAuditRecord,
  trimAuditLog,
  classifyCollectionChange,
  AuditAction,
} from "@/lib/audit-utils";
import {
  logout as signOut,
  can,
  ROLE_LABELS,
} from "@/lib/auth";
import LockScreen from "@/components/LockScreen";
import HelpButton from "@/components/HelpButton";
import ShortcutsGuideModal from "@/components/ShortcutsGuideModal";
import { printFooterText } from "@/lib/print-utils";
import {
  subscribeSession,
  getSessionSnapshot,
  getServerSessionSnapshot,
  parseSession,
} from "@/lib/session-store";
import {
  subscribePrintStamp,
  getPrintStampSnapshot,
  getServerPrintStampSnapshot,
  setPrintStamp,
} from "@/lib/print-stamp-store";

import {
  parseSPPUUpload,
  exportSPPUMarksCSV,
  downloadSPPUSampleTemplate,
  buildImportDiff,
  applyImportDiff,
  ImportDiff,
} from "@/lib/sppu-file-utils";
import ImportDiffPreviewModal from "@/components/ImportDiffPreviewModal";
import { safeUpper } from "@/lib/safe";

/**
 * Picks the exam date for a timetable: the current date is kept when it has a
 * paper, otherwise the session's first exam date is used. A date without a
 * paper would seat EVERY paper of the session into one exam.
 */
function alignExamDate(
  entries: ExamScheduleEntry[],
  current: string
): { date: string; slot: string } | null {
  const dates = Array.from(new Set(entries.map((t) => t.examDate).filter(Boolean))).sort();
  if (dates.length === 0) return null;
  if (dates.includes(current)) return null;
  const first = entries.find((t) => t.examDate === dates[0]);
  return { date: dates[0], slot: first?.slot ?? "" };
}

export default function ModernSPPUTerminalApp() {
  // Stable empty object: `selectedCandidate || {}` created a NEW object on
  // every render, which re-initialised the CRUD modal (wiping typed data).
  const EMPTY_FORM_DATA = useMemo(() => ({}), []);

  // Theme & Layout (Dark Theme by default)
  // Single light theme (Savitribai Phule Pune University BOD Online style) — no theme state.
  const [sidebarOpen, setSidebarOpen] = useState(true);

  // Dynamic Responsive Layout: below the `lg` breakpoint (1024px) the sidebar
  // is an overlay drawer (opened from the hamburger); from `lg` up it is a
  // permanent rail. Previously the collapse happened at `md` (768px), which
  // squeezed the open sidebar to 80px on tablets — the labels were clipped
  // and the navigation was unusable.
  useEffect(() => {
    const handleResize = () => {
      if (typeof window !== "undefined") {
        setSidebarOpen(window.innerWidth >= 1024);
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
  const [examDate, setExamDate] = useState<string>(() =>
    // Local calendar day (never UTC): a date without a paper is corrected
    // against the timetable once one is imported.
    toLocalIso(new Date())
  );
  const [slot, setSlot] = useState<DailySlotType>("MORNING (10:00 - 13:00)");
  // Savitribai Phule Pune University naming: for AY 2026-2027 the winter (Oct/Nov) exam is held in 2026 and
  // the summer (Mar/Apr) exam in 2027 — so the session year comes from the
  // academic year, never from a combined "2026-2027" string.
  const [ayStartYear, ayEndYear] = academicYear.split("-");
  const sessionYear =
    examSession === "WINTER_OCT_NOV"
      ? ayStartYear
      : (ayEndYear ?? ayStartYear);
  const sessionLabel =
    examSession === "WINTER_OCT_NOV"
      ? `Winter Session (Oct/Nov ${sessionYear})`
      : `Summer Session (Mar/Apr ${sessionYear})`;

  // Candidates & Seating State. No sample data in the defaults: LIVE mode
  // starts empty, and DEMO mode seeds explicitly through applyDemoSeed().
  // Slices 1-2 of the Zustand migration: students, seating and attendance flags.
  const students = useEmsStore((s) => s.students);
  const setStudents = useEmsStore((s) => s.setStudents);
  const [rooms, setRooms] = useState<ClassroomCapacity[]>(SAMPLE_ROOMS);
  const selectedBlockIdx = useEmsStore((s) => s.selectedBlockIdx);
  const setSelectedBlockIdx = useEmsStore((s) => s.setSelectedBlockIdx);
  // Seating option: never pair the same paper on one bench when a leftover remains.
  const seatLeftoverAlone = useEmsStore((s) => s.seatLeftoverAlone);
  const setSeatLeftoverAlone = useEmsStore((s) => s.setSeatLeftoverAlone);
  const isLayoutSaved = useEmsStore((s) => s.isLayoutSaved);
  const setIsLayoutSaved = useEmsStore((s) => s.setIsLayoutSaved);
  const isAttendanceSaved = useEmsStore((s) => s.isAttendanceSaved);
  const setIsAttendanceSaved = useEmsStore((s) => s.setIsAttendanceSaved);
  const [searchQuery, setSearchQuery] = useState("");
  // Global command palette (Ctrl+K) — searches every register the exam cell owns
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState("");

  // Institutional Masters State (empty until the database or a demo seed loads)
  const [departments, setDepartments] = useState<MasterDepartment[]>([]);
  const [courses, setCourses] = useState<MasterCourse[]>([]);
  const [classes, setClasses] = useState<MasterClass[]>([]);
  const [subjects, setSubjects] = useState<MasterSubject[]>([]);
  const [staff, setStaff] = useState<MasterStaff[]>([]);
  // Slice 5 of the Zustand migration: stationery, services and audit.
  const inventory = useEmsStore((s) => s.inventory);
  const setInventory = useEmsStore((s) => s.setInventory);
  // Slice 4 of the Zustand migration: marks + results.
  const practicalMarks = useEmsStore((s) => s.practicalMarks);
  const setPracticalMarks = useEmsStore((s) => s.setPracticalMarks);
  const examResults = useEmsStore((s) => s.examResults);
  const setExamResults = useEmsStore((s) => s.setExamResults);
  // Slice 3 of the Zustand migration: duties + remuneration.
  const remunerationRates = useEmsStore((s) => s.remunerationRates);
  const setRemunerationRates = useEmsStore((s) => s.setRemunerationRates);
  const dutyAssignments = useEmsStore((s) => s.dutyAssignments);
  const setDutyAssignments = useEmsStore((s) => s.setDutyAssignments);
  const [timetable, setTimetable] = useState<ExamScheduleEntry[]>([]);
  const [paperSummary, setPaperSummary] = useState<PaperSummaryRecord[]>([]);
  // Editable college identity (Masters -> College Profile)
  const [collegeProfile, setCollegeProfile] = useState<CollegeProfile>({
    ...COLLEGE_PROFILE,
  });
  // Strong-room registers
  const [stockReceipts, setStockReceipts] = useState<StockReceiptRecord[]>([]);
  const [stockIssues, setStockIssues] = useState<StockIssueRecord[]>([]);
  // Principal-signed examination orders
  const [examOrders, setExamOrders] = useState<ExamOrderRecord[]>([]);
  const [examCycles, setExamCycles] = useState<ExamCycle[]>([]);
  // Exam grievance register (15-day SLA) — wired in end-to-end (persist + backup)
  const grievances = useEmsStore((s) => s.grievances);
  const setGrievances = useEmsStore((s) => s.setGrievances);
  // Photocopy / revaluation + unfair means records (Savitribai Phule Pune University decides; we track)
  const revaluations = useEmsStore((s) => s.revaluations);
  const setRevaluations = useEmsStore((s) => s.setRevaluations);
  const unfairMeansCases = useEmsStore((s) => s.unfairMeansCases);
  const setUnfairMeansCases = useEmsStore((s) => s.setUnfairMeansCases);
  // Audit trail — who changed what, when
  const auditLogs = useEmsStore((s) => s.auditLogs);
  const setAuditLogs = useEmsStore((s) => s.setAuditLogs);
  const appendAudit = useEmsStore((s) => s.appendAudit);

  // Sign-in session (PIN lock) — read from an EXTERNAL store so the server
  // and the client render the same tree (a useState initialiser caused a
  // hydration mismatch on every reload).
  const sessionJson = useSyncExternalStore(
    subscribeSession,
    getSessionSnapshot,
    getServerSessionSnapshot
  );
  const session = useMemo(() => parseSession(sessionJson), [sessionJson]);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [swUpdateReady, setSwUpdateReady] = useState(false);
  const [migrationFailure, setMigrationFailure] = useState<boolean>(false);

  // Global error capture for the support screen (X6).
  useEffect(() => installErrorLogging(), []);

  // A failed (unverified) migration keeps the OLD database active and raises
  // the red banner. Nothing was modified in the old database.
  useEffect(() => {
    const handler = () => setMigrationFailure(true);
    window.addEventListener(MIGRATION_FAILURE_EVENT, handler);
    return () => window.removeEventListener(MIGRATION_FAILURE_EVENT, handler);
  }, []);

  // Repository writes are attributed to the signed-in operator.
  useEffect(() => {
    setLegacyStateActor({
      name: session?.name ?? "Exam Clerk",
      role: session ? ROLE_LABELS[session.role] : undefined,
    });
  }, [session]);

  // Print stamp — external store, refreshed at the exact moment printing
  // starts, so every printed report carries "Printed on <time> • <user>".
  const printStampText = useSyncExternalStore(
    subscribePrintStamp,
    getPrintStampSnapshot,
    getServerPrintStampSnapshot
  );
  useEffect(() => {
    const stamp = () => {
      const now = new Date();
      // "Administrator (Administrator)" reads badly — only add the role when
      // it adds information.
      const roleLabel = session ? ROLE_LABELS[session.role] : "";
      const who = session
        ? session.name === roleLabel
          ? session.name
          : `${session.name} (${roleLabel})`
        : undefined;
      setPrintStamp(printFooterText(now, who));
      // Privacy (X4): every print is audited.
      void getRepository().writeAudit({
        user: session?.name ?? "Guest",
        role: session ? ROLE_LABELS[session.role] : undefined,
        action: "EXPORT",
        entity: "print",
        summary: `Printed ${activeNavKey}`,
      });
      // Keep the DOM in sync as well: browsers can snapshot the page before
      // React re-renders.
      const el = document.getElementById("print-timestamp");
      if (el) el.textContent = printFooterText(now, who);
    };
    window.addEventListener("beforeprint", stamp);
    return () => window.removeEventListener("beforeprint", stamp);
  }, [session, activeNavKey]);

  // PWA: register the offline service worker (production builds only).
  // The cache version comes from the build stamp in the registration URL, so
  // every build gets a fresh cache. When a NEW worker takes over an already
  // controlled page, offer a reload instead of mixing old/new bundles.
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
    const hadController = !!navigator.serviceWorker.controller;
    let cancelled = false;
    const onControllerChange = () => {
      if (!cancelled && hadController) setSwUpdateReady(true);
    };
    navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);
    navigator.serviceWorker
      .register(serviceWorkerUrl())
      .then((reg) => {
        void reg.update();
        if (reg.waiting && hadController) setSwUpdateReady(true);
        reg.addEventListener("updatefound", () => {
          const installing = reg.installing;
          installing?.addEventListener("statechange", () => {
            if (installing.state === "activated" && hadController) {
              setSwUpdateReady(true);
            }
          });
        });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      navigator.serviceWorker.removeEventListener(
        "controllerchange",
        onControllerChange
      );
    };
  }, []);

  // Backup safety on startup: ask the browser to keep IndexedDB data, restore
  // the last-backup time and the previously chosen backup folder.
  useEffect(() => {
    void requestPersistentStorage();
    setLastBackupAtState(getLastBackupAt());
    void readBackupDirHandle().then((handle) => {
      if (!handle) return;
      backupDirRef.current = handle;
      setBackupFolderName(handle.name);
    });
  }, []);

  /**
   * Appends one audit entry. Connected to the DB's incremental engine, so a
   * log entry costs a single row write — the trail survives restores because
   * it lives in its own store.
   */
  const logAudit = (
    action: AuditAction,
    entity: string,
    summary: string,
    entityId?: string,
    before?: unknown,
    after?: unknown
  ) => {
    appendAudit({
      action,
      entity,
      summary,
      entityId,
      user: session?.name,
      role: session ? ROLE_LABELS[session.role] : undefined,
      before,
      after,
    });
  };

  /**
   * Wrapper for registers whose sections replace the whole array: the count
   * change classifies the action (add = CREATE, remove = DELETE, else UPDATE).
   */
  const logCollectionChange = (
    entity: string,
    label: string,
    prevCount: number,
    nextCount: number
  ): AuditAction | null => {
    const action = classifyCollectionChange(prevCount, nextCount);
    if (!action) return null;
    logAudit(
      action,
      entity,
      `${label} — ${Math.abs(nextCount - prevCount) || 1} record(s) (${prevCount} → ${nextCount})`
    );
    return action;
  };

  // Immediate flush requested (backup restore / first-run seeding). The save
  // runs AFTER the state has been applied, so the fresh values are written.
  const [pendingFlush, setPendingFlush] = useState(false);

  // Save Status Flags for Visual Feedback
  const isMarksSaved = useEmsStore((s) => s.isMarksSaved);
  const setIsMarksSaved = useEmsStore((s) => s.setIsMarksSaved);
  const isRosterSaved = useEmsStore((s) => s.isRosterSaved);
  const setIsRosterSaved = useEmsStore((s) => s.setIsRosterSaved);
  const isInventorySaved = useEmsStore((s) => s.isInventorySaved);
  const setIsInventorySaved = useEmsStore((s) => s.setIsInventorySaved);

  // Toast Feedback State
  const [integrityToast, setIntegrityToast] = useState<{
    message: string;
    type: "success" | "error" | "info";
  } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Clear the pending toast timer when the app unmounts.
  useEffect(
    () => () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    },
    []
  );

  const showToast = (message: string, type: "success" | "error" | "info" = "success") => {
    setIntegrityToast({ message, type });
    // Clear the previous timer: an older timer used to wipe a NEWER toast.
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      toastTimerRef.current = null;
      setIntegrityToast(null);
    }, 4000);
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
  const [showPinManager, setShowPinManager] = useState<boolean>(false);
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
        // NOTE: the Masters modal handles its own Escape (it must not close
        // while a "deletion blocked" dialog is open), so the global handler
        // must NOT close it — otherwise the blocked guidance is lost.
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
        if (showShortcuts) {
          setShowShortcuts(false);
          return;
        }
      }

      // 2. Ctrl + K / Cmd + K: open the global search palette
      if ((e.ctrlKey || e.metaKey) && (e.key === "k" || e.key === "K")) {
        e.preventDefault();
        setPaletteOpen(true);
        return;
      }

      // 3. Ctrl + / : Quick PRN Kiosk / Student Seat Finder
      if ((e.ctrlKey || e.metaKey) && e.key === "/") {
        e.preventDefault();
        setShowSeatFinderModal((prev) => !prev);
      }

      const tag = (e.target as HTMLElement | null)?.tagName;
      const typing =
        tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (e.target as HTMLElement | null)?.isContentEditable;

      // 4. "/" : focus the universal search (or open the command palette)
      if (e.key === "/" && !typing && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        const input = document.getElementById("universal-search-input") as HTMLInputElement | null;
        if (input) input.focus();
        else setPaletteOpen(true);
        return;
      }

      // 5. "?" (Shift + /): open the shortcuts guide (outside text fields)
      if (e.key === "?" && !typing && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        setShowShortcuts((prev) => !prev);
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
    showShortcuts,
  ]);

  // Installation mode (DEMO vs LIVE) and first-run gate. The mode flag lives
  // outside the database, so choosing it never rewrites a stored record.
  const hasHydratedRef = useRef(false);
  const [bootState, setBootState] = useState<"checking" | "choose" | "ready">(
    "checking"
  );
  const [installMode, setInstallMode] = useState<EmsMode | null>(null);
  const [showSwitchLive, setShowSwitchLive] = useState(false);

  // Backup safety state (see src/lib/backup.ts)
  const [lastBackupAt, setLastBackupAtState] = useState<string | null>(null);
  const [backupFolderName, setBackupFolderName] = useState<string | null>(null);
  const backupDirRef = useRef<FileSystemDirectoryHandle | null>(null);
  const autoBackupBusyRef = useRef(false);
  const [lastSaveOkAt, setLastSaveOkAt] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<"saved" | "saving" | "failed">("saved");
  const [saveError, setSaveError] = useState<string | null>(null);

  /**
   * Seeds the fictional demo dataset AND records the natural keys of every
   * seeded row, so "Switch to live mode" can remove exactly these records.
   * Never called in live mode.
   */
  const applyDemoSeed = useCallback(() => {
    const seed = {
      students: generateSampleStudents(),
      rooms: SAMPLE_ROOMS,
      departments: SAMPLE_DEPARTMENTS,
      courses: SAMPLE_COURSES,
      classes: SAMPLE_CLASSES,
      subjects: SAMPLE_SUBJECTS,
      staff: SAMPLE_STAFF,
      inventory: SAMPLE_INVENTORY,
      practicalMarks: generateSamplePracticalMarks(),
      dutyAssignments: generateSampleDuties(),
      examTimetable: SAMPLE_EXAM_TIMETABLE,
    };
    setStudents(seed.students);
    setRooms(seed.rooms);
    setDepartments(seed.departments);
    setCourses(seed.courses);
    setClasses(seed.classes);
    setSubjects(seed.subjects);
    setStaff(seed.staff);
    setInventory(seed.inventory);
    setPracticalMarks(seed.practicalMarks);
    setDutyAssignments(seed.dutyAssignments);
    setTimetable(seed.examTimetable);
    setExamDate(seed.examTimetable[0]?.examDate || toLocalIso(new Date()));
    const storage = browserStorage();
    if (storage) writeDemoManifest(storage, buildDemoManifest(seed));
  }, []);

  const chooseDemoMode = () => {
    const storage = browserStorage();
    if (storage) writeStoredMode(storage, "demo");
    setInstallMode("demo");
    applyDemoSeed();
    setBootState("ready");
    hasHydratedRef.current = true;
    setPendingFlush(true);
  };

  const chooseLiveMode = () => {
    const storage = browserStorage();
    if (storage) writeStoredMode(storage, "live");
    setInstallMode("live");
    setBootState("ready");
    hasHydratedRef.current = true;
    setPendingFlush(true);
  };

  /**
   * Leaves DEMO mode: removes only the rows tracked in the demo manifest and
   * keeps every record the operator added. Without a manifest nothing is
   * removed (switching the flag is safer than guessing).
   */
  const handleSwitchToLive = () => {
    const storage = browserStorage();
    const manifest = (storage && readDemoManifest(storage)) ?? {};
    let removed = 0;
    const strip = <T,>(rows: T[], field: string): T[] => {
      const result = stripDemoRecords(rows, manifest[field]);
      removed += result.removed;
      return result.kept;
    };
    setStudents((prev) => strip(prev, "students"));
    setRooms((prev) => strip(prev, "rooms"));
    setDepartments((prev) => strip(prev, "departments"));
    setCourses((prev) => strip(prev, "courses"));
    setClasses((prev) => strip(prev, "classes"));
    setSubjects((prev) => strip(prev, "subjects"));
    setStaff((prev) => strip(prev, "staff"));
    setInventory((prev) => strip(prev, "inventory"));
    setPracticalMarks((prev) => strip(prev, "practicalMarks"));
    setDutyAssignments((prev) => strip(prev, "dutyAssignments"));
    setTimetable((prev) => strip(prev, "examTimetable"));

    if (storage) {
      clearDemoManifest(storage);
      writeStoredMode(storage, "live");
    }
    setInstallMode("live");
    setShowSwitchLive(false);
    setPendingFlush(true);
    showToast(
      removed > 0
        ? `Switched to live mode — removed ${removed} demo records`
        : "Switched to live mode",
      "success"
    );
  };

  // Load Database State on Mount
  useEffect(() => {
    async function hydrateStorage() {
      try {
        const saved = await loadDatabaseState();
        const existing = !!saved && hasStoredRecords(saved);
        const storage = browserStorage();
        const storedMode = storage ? readStoredMode(storage) : null;
        const decision = decideBootMode(existing, storedMode);

        if (existing && saved) {
          // A database with records is NEVER sent through the chooser and is
          // never altered here. Legacy installs without a mode flag silently
          // continue as LIVE.
          if (!storedMode && storage) writeStoredMode(storage, "live");
          // Truthiness (not `.length`) so a deliberately EMPTIED collection stays empty
          // after reload.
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
          if (saved.collegeProfile) setCollegeProfile(saved.collegeProfile);
          if (saved.stockReceipts) setStockReceipts(saved.stockReceipts);
          if (saved.stockIssues) setStockIssues(saved.stockIssues);
          if (saved.examOrders) setExamOrders(saved.examOrders);
          if (saved.examCycles) setExamCycles(saved.examCycles);
          if (saved.grievances) setGrievances(saved.grievances);
          if (saved.revaluations) setRevaluations(saved.revaluations);
          if (saved.unfairMeansCases) setUnfairMeansCases(saved.unfairMeansCases);
          if (saved.auditLogs) setAuditLogs(saved.auditLogs);
          if (saved.paperSummary) setPaperSummary(saved.paperSummary);
          if (saved.examResults) setExamResults(saved.examResults);
          if (saved.academicYear) setAcademicYear(saved.academicYear);
          if (saved.examSession) setExamSession(saved.examSession);
          if (saved.slot) setSlot(saved.slot);
          if (saved.examDate) setExamDate(saved.examDate);
          // The stored exam date must have a paper — otherwise the seating
          // engine would mix every paper of the session into one exam.
          if (saved.examTimetable?.length) {
            const aligned = alignExamDate(saved.examTimetable, saved.examDate ?? "");
            if (aligned) {
              setExamDate(aligned.date);
              if (aligned.slot) setSlot(aligned.slot as DailySlotType);
            }
          }
          setInstallMode(decision === "choose" ? "live" : decision);
          setBootState("ready");
          hasHydratedRef.current = true;
          return;
        }

        if (decision === "demo") {
          applyDemoSeed();
          setInstallMode("demo");
          setBootState("ready");
          hasHydratedRef.current = true;
          setPendingFlush(true);
        } else if (decision === "live") {
          setInstallMode("live");
          setBootState("ready");
          hasHydratedRef.current = true;
          setPendingFlush(true);
        } else {
          // Fresh empty database, no stored mode: block on the chooser. No
          // autosave runs until the operator decides.
          setBootState("choose");
        }
      } catch (err) {
        console.error("Storage hydration warning:", err);
        setBootState("choose");
      }
    }
    hydrateStorage();
  }, [applyDemoSeed]);

  // Global search index — every register the exam cell owns, searchable by
  // PRN, name, code or reference number.
  const searchRecords: SearchRecord[] = useMemo(() => {
    const out: SearchRecord[] = [];
    students.forEach((s) =>
      out.push({
        id: `stu-${s.registrationId}`,
        kind: "student",
        title: `${s.studentName} — ${s.prnNumber}`,
        subtitle: `${s.courseCode}${s.classCode ? ` · ${s.classCode}` : ""} · ${s.subjectCode}`,
        target: "planning-class-students",
        payload: s.prnNumber,
      })
    );
    staff.forEach((m) =>
      out.push({
        id: `stf-${m.id}`,
        kind: "staff",
        title: `${m.fullName} — ${m.employeeCode}`,
        subtitle: `${m.designation}${m.department ? ` · ${m.department}` : ""}`,
        target: "execution-duties",
      })
    );
    subjects.forEach((s) =>
      out.push({
        id: `sub-${s.id}`,
        kind: "subject",
        title: `${s.subjectCode} — ${s.name}`,
        subtitle: `${s.componentType} · ${s.courseCode}`,
        target: "planning-timetable",
      })
    );
    examOrders.forEach((o) =>
      out.push({
        id: `ord-${o.id}`,
        kind: "order",
        title: o.orderNo,
        subtitle: `${o.orderType} · ${o.sessionName} · ${o.status}`,
        target: "exam-orders",
      })
    );
    grievances.forEach((g) =>
      out.push({
        id: `grv-${g.id}`,
        kind: "grievance",
        title: `${g.prnNumber} — ${g.category.replace(/_/g, " ")}`,
        subtitle: `${g.studentName} · ${g.status}`,
        target: "services-grievance",
      })
    );
    timetable.forEach((t) =>
      out.push({
        id: `pap-${t.id}`,
        kind: "paper",
        title: `${t.subjectCode} — ${t.subjectName}`,
        subtitle: `${t.examDate} · ${t.slot} · ${t.courseCode}`,
        target: "planning-timetable",
      })
    );
    return out;
  }, [students, staff, subjects, examOrders, grievances, timetable]);

  // The exam date follows the timetable (aligned where the data arrives:
  // on hydrate and on a timetable import — never inside an effect).
  const handleScheduleImported = (entries: ExamScheduleEntry[]) => {
    const aligned = alignExamDate(entries, examDate);
    if (!aligned) return;
    setExamDate(aligned.date);
    if (aligned.slot) setSlot(aligned.slot as DailySlotType);
    showToast(
      `Exam date moved to ${aligned.date} — the previous date had no paper in the timetable.`,
      "info"
    );
  };

  // Auto-Persist Helper (memoized so the debounced auto-save effect always sees fresh state)
  const triggerDatabaseSave = useCallback(async (): Promise<boolean> => {
    setSaveStatus("saving");
    let lastError = "Could not write to browser storage.";
    // 3 attempts with backoff, then the persistent failure banner.
    for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const ok = await persistDatabaseState({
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
        collegeProfile,
        examOrders,
        examCycles,
        grievances,
        revaluations,
        unfairMeansCases,
        auditLogs,
        stockReceipts,
        stockIssues,
        academicYear,
        examSession,
        slot,
        examDate,
        lastSavedAt: new Date().toISOString(),
      });
      if (ok) {
        setSaveStatus("saved");
        setSaveError(null);
        setLastSaveOkAt(new Date().toISOString());
        return true;
      }
      lastError = "Browser storage refused the write (quota full or storage unavailable).";
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
      console.error(`Error auto-saving state (attempt ${attempt + 1}/3):`, err);
    }
    if (attempt < 2) {
      await new Promise((resolve) => setTimeout(resolve, [500, 1500, 3000][attempt]));
    }
    }
    setSaveStatus("failed");
    setSaveError(lastError);
    return false;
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
    collegeProfile,
    examOrders,
    examCycles,
    grievances,
    revaluations,
    unfairMeansCases,
    auditLogs,
    stockReceipts,
    stockIssues,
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

  // Immediate flush (backup restore / first-run seeding). It runs AFTER the
  // state was applied, so the fresh values are written — a direct call inside
  // the restore handler would have saved the PRE-restore state.
  useEffect(() => {
    if (!pendingFlush || !hasHydratedRef.current) return;
    void triggerDatabaseSave().then(() => setPendingFlush(false));
  }, [pendingFlush, triggerDatabaseSave]);

  // Ctrl + S / Cmd + S: Save everything to the database now
  useEffect(() => {
    const handleSaveKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === "s" || e.key === "S")) {
        e.preventDefault();
        void triggerDatabaseSave().then(() =>
          showToast("Saved to database", "success")
        );
      }
    };
    window.addEventListener("keydown", handleSaveKey);
    return () => window.removeEventListener("keydown", handleSaveKey);
  }, [triggerDatabaseSave]);

  // Idle auto-lock (10 minutes): flush the pending save FIRST, so unsaved work
  // is never lost when the lock screen replaces the app.
  useEffect(() => {
    if (!session) return;
    const IDLE_MS = 10 * 60 * 1000;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const lock = async () => {
      const saved = await triggerDatabaseSave();
      if (saved) signOut();
      else showToast("Auto-lock paused: save failed. Retry the save first.", "error");
    };
    const arm = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => void lock(), IDLE_MS);
    };
    const events = ["mousedown", "mousemove", "keydown", "touchstart", "scroll"];
    events.forEach((event) => window.addEventListener(event, arm));
    arm();
    return () => {
      if (timer) clearTimeout(timer);
      events.forEach((event) => window.removeEventListener(event, arm));
    };
  }, [session, triggerDatabaseSave, showToast]);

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
  //
  // At scale (D7) the allocation runs in a Web Worker with progress so the UI
  // never freezes; small sessions keep the synchronous engine (instant, no
  // worker round-trip). On worker failure we fall back to the in-page engine.
  const isHeavySession = scopedStudents.length > 5000;
  const heavySeating = useHeavyTask<ReturnType<typeof generateSeatingArrangement>>();
  const runHeavySeating = heavySeating.run;
  const cancelHeavySeating = heavySeating.cancel;

  useEffect(() => {
    if (!isHeavySession) {
      cancelHeavySeating();
      return;
    }
    runHeavySeating("seating", {
      students: scopedStudents,
      rooms,
      startBlockNumber: 1,
      options: {
        maxCandidatesPerBlock: 30,
        subjectCodes: isSeatingScoped ? sessionSubjectCodes : undefined,
        seatLeftoverAlone,
      },
    });
  }, [
    isHeavySession,
    scopedStudents,
    rooms,
    isSeatingScoped,
    sessionSubjectCodes,
    seatLeftoverAlone,
    runHeavySeating,
    cancelHeavySeating,
  ]);

  const syncSeating = useMemo(() => {
    if (isHeavySession && heavySeating.status !== "error") {
      return { blocks: [], unallocated: [], warnings: [] };
    }
    // Third argument is startBlockNumber — blocks must be numbered from 1.
    return generateSeatingArrangement(scopedStudents, rooms, 1, {
      // Savitribai Phule Pune University allots max 30 candidates per block (1 junior supervisor per 30),
      // so a 40-50 seat hall is split into consecutive blocks.
      maxCandidatesPerBlock: 30,
      subjectCodes: isSeatingScoped ? sessionSubjectCodes : undefined,
      seatLeftoverAlone,
    });
  }, [
    scopedStudents,
    rooms,
    isSeatingScoped,
    sessionSubjectCodes,
    seatLeftoverAlone,
    isHeavySession,
    heavySeating.status,
  ]);

  const seatingResult =
    isHeavySession && heavySeating.result ? heavySeating.result : syncSeating;

  /**
   * The block the operator is working on. `safeBlockIdx` is used everywhere
   * (the session scope can shrink the block list) so every screen shows the
   * SAME block — previously the Conduction report fell back to blocks[0]
   * while other screens showed the last one, printing the wrong Form 1.
   */
  // The selected block index can go stale when the session scope shrinks the
  // block list. Derive a safe index instead of setting state inside an effect.
  const safeBlockIdx =
    seatingResult.blocks.length > 0
      ? Math.min(selectedBlockIdx, seatingResult.blocks.length - 1)
      : 0;

  const activeBlock =
    seatingResult.blocks[safeBlockIdx] ?? seatingResult.blocks[0] ?? null;

  /**
   * Seating blocks for EVERY exam date of the session — the exam orders must
   * cover all dates of a 10-12 day phase, not only the date on the header.
   */
  const blocksByDate = useMemo(() => {
    const out: Record<string, GeneratedBlock[]> = {};
    const dates = Array.from(new Set(timetable.map((t) => t.examDate))).filter(
      Boolean
    );
    dates.forEach((date) => {
      const codes = Array.from(
        new Set(
          timetable
            .filter((t) => t.examDate === date)
            .map((t) => (t.subjectCode || "").trim().toUpperCase())
            .filter(Boolean)
        )
      );
      if (codes.length === 0) return;
      const scoped = students.filter((s) =>
        codes.includes((s.subjectCode || "").trim().toUpperCase())
      );
      out[date] = generateSeatingArrangement(scoped, rooms, 1, {
        maxCandidatesPerBlock: 30,
        subjectCodes: codes,
        seatLeftoverAlone,
      }).blocks;
    });
    return out;
  }, [timetable, students, rooms, seatLeftoverAlone]);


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
    const [startYear, endYear] = academicYear.split("-");
    const targetYear =
      newSession === "WINTER_OCT_NOV" ? startYear : (endYear ?? startYear);
    const label =
      newSession === "WINTER_OCT_NOV"
        ? `Winter Session (Oct/Nov ${targetYear})`
        : `Summer Session (Mar/Apr ${targetYear})`;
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
        // candidate's other papers (same seat + PRN per subject in Savitribai Phule Pune University data).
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
          "This marks record is officially LOCKED for Savitribai Phule Pune University University Portal submission.",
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
  // Mark all candidates in block as PRESENT
  const handleLock = () => {
    signOut();
  };

  const handleMarkRapidPresent = (registrationId: string) => {
    setStudents((prev) =>
      prev.map((s) => (s.registrationId === registrationId ? { ...s, attendance: "PRESENT" } : s))
    );
    setIsAttendanceSaved(false);
  };

  /** Exam-day mode: explicit PRESENT / ABSENT / UFM per candidate. */
  const handleSetAttendance = (
    registrationId: string,
    status: AttendanceStatus
  ) => {
    setStudents((prev) =>
      prev.map((s) =>
        s.registrationId === registrationId ? { ...s, attendance: status } : s
      )
    );
    setIsAttendanceSaved(false);
    setIsLayoutSaved(false);
    logAudit("UPDATE", "attendance", `Attendance ${status} for ${registrationId}`);
  };

  const handleUpdateExamResults = (records: ExamResultRecord[]) => {
    const today = todayIST();
    const stamped = records.map((r) => ({
      ...r,
      receivedDate: r.receivedDate || today,
    }));
    // MERGE (was REPLACE): uploading a supplementary result list used to wipe
    // the earlier full list — and the loss was persisted by the autosave.
    setExamResults((prev) => {
      const byPrn = new Map(prev.map((r) => [r.prnNumber, r]));
      for (const record of stamped) byPrn.set(record.prnNumber, record);
      return Array.from(byPrn.values());
    });
    logAudit("IMPORT", "examResults", `Result sheet imported (${stamped.length} records, merged)`);
  };

  /** Paper summary is merged per subject for the same reason. */
  const handleUpdatePaperSummary = (records: PaperSummaryRecord[]) => {
    setPaperSummary((prev) => {
      const bySubject = new Map(prev.map((r) => [r.subjectCode, r]));
      for (const record of records) bySubject.set(record.subjectCode, record);
      return Array.from(bySubject.values());
    });
    logAudit("IMPORT", "paperSummary", `Paper summary imported (${records.length} subjects, merged)`);
  };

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
    logAudit(
      "UPDATE",
      "attendance",
      `Marked all ${block.allocations.length} candidates PRESENT in Block #${block.blockNumber}`
    );
    logAudit(
      "UPDATE",
      "attendance",
      `Marked all ${block.allocations.length} candidates PRESENT in Block #${block.blockNumber}`
    );
    showToast(`Marked all ${block.allocations.length} candidates in Block #${block.blockNumber} as PRESENT`, "success");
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
    // Inline entry is also clamped to Savitribai Phule Pune University maxima (In-Sem 15, Practical 35).
    const max = field === "internalTest" ? 15 : 35;
    const safeVal = Math.min(Math.max(Number(val) || 0, 0), max);
    if (findMark(practicalMarks, seatNo, subjectCode)?.isLocked) {
      showToast(
        "Marks are locked for SPPU upload. Unlock this paper before editing.",
        "error"
      );
      return;
    }
    setPracticalMarks((prev) =>
      patchUnlockedMark(prev, seatNo, subjectCode, (m) => {
        const updated = { ...m, [field]: safeVal };
        updated.total = updated.internalTest + updated.practicalExam;
        return updated;
      }).marks
    );
    setIsMarksSaved(false);
    logAudit(
      "UPDATE",
      "practicalMarks",
      `Internal marks updated - ${seatNo} / ${subjectCode} / ${field} = ${safeVal}`
    );
  };

  const handleToggleLock = (seatNo: string, subjectCode: string) => {
    const result = toggleMarkLock(practicalMarks, seatNo, subjectCode);
    if (!result.found) return;
    setPracticalMarks(result.marks);
    setIsMarksSaved(false);
    logAudit(
      "UPDATE",
      "practicalMarks",
      `Mark lock ${result.locked ? "ON" : "OFF"} - ${seatNo} / ${subjectCode}`
    );
  };

  // EXPLICIT SAVE ACTION HANDLERS
  const handleSaveSeatingLayout = async () => {
    await triggerDatabaseSave();
    setIsLayoutSaved(true);
    logAudit("UPDATE", "seating", "Seating layout & block allocations saved");
    showToast("Seating layout & block allocations saved to database", "success");
  };

  const handleSaveAttendance = async () => {
    await triggerDatabaseSave();
    setIsAttendanceSaved(true);
    logAudit(
      "UPDATE",
      "attendance",
      `Attendance saved - ${examDate} ${slot}`
    );
    showToast("Candidate attendance & barcode numbers saved to database", "success");
  };

  const handleSaveMarks = async () => {
    await triggerDatabaseSave();
    setIsMarksSaved(true);
    logAudit(
      "UPDATE",
      "practicalMarks",
      `Internal evaluation marks saved (${practicalMarks.length} records)`
    );
    showToast("Internal evaluation marks saved to database", "success");
  };

  const handleSaveRoster = async () => {
    await triggerDatabaseSave();
    setIsRosterSaved(true);
    logAudit(
      "UPDATE",
      "dutyAssignments",
      `Duty roster saved (${dutyAssignments.length} assignments)`
    );
    showToast("Supervisor duty roster saved to database", "success");
  };

  const handleSaveInventory = async () => {
    await triggerDatabaseSave();
    setIsInventorySaved(true);
    logAudit("UPDATE", "inventory", "Answer book deadstock ledger saved");
    showToast("Answer book deadstock ledger saved to database", "success");
  };


  // Backup & Restore
  // One pure snapshot reused by manual export and daily auto-backup. It only
  // reads state; nothing here mutates a stored record.
  const backupSnapshot = useMemo(
    () => ({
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
      collegeProfile,
      examOrders,
      examCycles,
      grievances,
      revaluations,
      unfairMeansCases,
      auditLogs,
      stockReceipts,
      stockIssues,
      academicYear,
      examSession,
      slot,
      examDate,
    }),
    [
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
      collegeProfile,
      examOrders,
      examCycles,
      grievances,
      revaluations,
      unfairMeansCases,
      auditLogs,
      stockReceipts,
      stockIssues,
      academicYear,
      examSession,
      slot,
      examDate,
    ]
  );

  const markBackupTaken = useCallback(() => {
    const now = new Date().toISOString();
    setLastBackupAt(now);
    setLastBackupAtState(now);
  }, []);

  /**
   * Writes today's backup (ems-backup-YYYY-MM-DD.json) to the chosen folder,
   * or downloads it when no folder/permission is available. Manual runs may
   * ask for folder permission; the automatic run never prompts.
   */
  const runBackup = useCallback(
    async (manual: boolean) => {
      const json = serializeBackup({
        ...backupSnapshot,
        lastSavedAt: new Date().toISOString(),
      });
      const filename = backupFileName();
      const dir = backupDirRef.current;

      if (dir) {
        const permission = await ensureDirPermission(dir, manual);
        if (permission === "granted") {
          try {
            await writeBackupToDirectory(dir, filename, json);
            markBackupTaken();
            showToast(`Backup saved to ${dir.name}\\${filename}`, "success");
            return;
          } catch (err) {
            console.warn("Folder backup failed; falling back to download", err);
          }
        }
      }

      downloadBackupFile(json, filename);
      markBackupTaken();
      showToast(
        manual ? `Backup downloaded: ${filename}` : `Daily backup downloaded: ${filename}`,
        manual ? "success" : "info"
      );
    },
    [backupSnapshot, markBackupTaken, showToast]
  );

  // Daily auto-backup: runs after the first successful save of a new
  // Asia/Kolkata day. The busy ref prevents two saves racing the same backup.
  useEffect(() => {
    if (!lastSaveOkAt) return;
    if (!shouldAutoBackup(lastBackupAt, new Date(lastSaveOkAt))) return;
    if (autoBackupBusyRef.current) return;
    autoBackupBusyRef.current = true;
    void runBackup(false).finally(() => {
      autoBackupBusyRef.current = false;
    });
  }, [lastSaveOkAt, lastBackupAt, runBackup]);

  const handleChooseBackupFolder = async () => {
    const dir = await pickBackupDirectory();
    if (!dir) {
      showToast(
        "No folder chosen (or this browser does not support folder backups) — backups will download.",
        "info"
      );
      return;
    }
    backupDirRef.current = dir;
    setBackupFolderName(dir.name);
    await storeBackupDirHandle(dir);
    showToast(`Auto-backup folder set: ${dir.name}`, "success");
  };

  const handleExportBackup = () => {
    exportDatabaseBackup({
      ...backupSnapshot,
      lastSavedAt: new Date().toISOString(),
    });
    showToast("Database backup downloaded successfully", "success");
    logAudit("EXPORT", "backup", "Database backup exported (JSON)");
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!can(session, "backup")) {
      showToast("Only Administrator / Exam Clerk can restore a backup.", "error");
      return;
    }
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
      if (data.collegeProfile) setCollegeProfile(data.collegeProfile);
      if (data.stockReceipts) setStockReceipts(data.stockReceipts);
      if (data.stockIssues) setStockIssues(data.stockIssues);
      if (data.examOrders) setExamOrders(data.examOrders);
      if (data.examCycles) setExamCycles(data.examCycles);
      if (data.grievances) setGrievances(data.grievances);
      if (data.revaluations) setRevaluations(data.revaluations);
      if (data.unfairMeansCases) setUnfairMeansCases(data.unfairMeansCases);
      // The trail survives restores: a backup without a trail keeps the live one.
      if (data.auditLogs) {
        setAuditLogs(data.auditLogs);
      }
      logAudit("RESTORE", "backup", "Database restored from backup file");
      if (data.paperSummary) setPaperSummary(data.paperSummary);
      if (data.examResults) setExamResults(data.examResults);
      if (data.academicYear) setAcademicYear(data.academicYear);
      if (data.examSession) setExamSession(data.examSession);
      if (data.slot) setSlot(data.slot);
      if (data.examDate) setExamDate(data.examDate);

      showToast("Database restored successfully from backup", "success");
      // Flush the restore to disk: the 750 ms debounced autosave could lose it
      // if the tab was closed in that window.
      setPendingFlush(true);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to restore database", "error");
    } finally {
      if (backupFileInputRef.current) backupFileInputRef.current.value = "";
    }
  };

  // Candidate Form Definitions
  // Single-entry rule: seat / PRN / name are entered ONCE in the candidate
  // master — typing either number here re-derives the other two from it.
  const identityFromTypedNumber = useCallback((val: unknown) => {
    const id = identityFromMaster(students, String(val ?? ""), { exact: true });
    return id
      ? { seatNumber: id.seatNumber, prnNumber: id.prnNumber, studentName: id.studentName }
      : undefined;
  }, [students]);

  /**
   * PRN IS the seat number at this college: typing the PRN auto-fills the
   * seat, typing the seat auto-fills the PRN — both from the single master.
   * (Marks records call their seat field `seatNo`, so this variant returns
   * that exact key — the generic one above wrote `seatNumber` into the void.)
   */
  const identityForMarkForm = useCallback((val: unknown) => {
    const raw = String(val ?? "");
    const seat = prnToSeat(students, raw);
    if (seat) {
      const prn = seatToPrn(students, seat) ?? raw;
      const id = identityFromMaster(students, raw, { exact: true });
      return {
        seatNo: seat,
        prnNumber: prn,
        studentName: id?.studentName ?? undefined,
      };
    }
    const id = identityFromMaster(students, raw, { exact: true });
    return id
      ? { seatNo: id.seatNumber, prnNumber: id.prnNumber, studentName: id.studentName }
      : undefined;
  }, [students]);

  // Memoised: an unstable `fields` array made the CRUD modal re-initialise
  // (and wipe what the user had typed) on every parent render.
  const candidateFormFields: FormFieldDef[] = useMemo(
    () => [
    {
      key: "prnNumber",
      label: "10-Digit University PRN (= Seat Number)",
      type: "text",
      required: true,
      placeholder: "e.g. 1202100450",
      onChange: identityFromTypedNumber,
    },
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
        { value: "NOT_MARKED", label: "– NOT MARKED (Attendance pending)" },
        { value: "PRESENT", label: "✓ PRESENT (Appeared for Exam)" },
        { value: "ABSENT", label: "✗ ABSENT (Candidate Not Appeared)" },
        { value: "UNFAIR_MEANS", label: "⚠️ UNFAIR MEANS (Malpractice Case)" },
      ],
      defaultValue: "NOT_MARKED",
    },
    {
      key: "concessionType",
      label: "Exam Concession (Savitribai Phule Pune University Circular 446-2025)",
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
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [courses, subjects]
  );

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const handleCandidateSubmit = (formData: Record<string, any>) => {
    const matchedSubject = subjects.find((s) => s.subjectCode === formData.subjectCode);
    const subName = matchedSubject ? matchedSubject.name : (formData.subjectCode || "Standard Paper");

    if (candidateModalMode === "add") {
      const newCand: StudentCandidate = {
        // PRN hi seat number hai (Savitribai Phule Pune University rule).
        seatNumber: formData.prnNumber.trim(),
        prnNumber: formData.prnNumber.trim(),
        studentName: safeUpper(formData.studentName),
        courseCode: formData.courseCode,
        subjectCode: formData.subjectCode,
        subjectName: subName,
        registrationId: `reg-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        attendance: formData.attendance || "NOT_MARKED",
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
      // PRN hi seat number hai — sirf PRN / subject badalne par dependency check.
      const subjectChanged = safeUpper(formData.subjectCode) !== safeUpper(selectedCandidate.subjectCode);
      const prnChanged = formData.prnNumber.trim() !== selectedCandidate.prnNumber.trim();

      if (subjectChanged || prnChanged) {
        const depCheck = checkStudentDependency(selectedCandidate, getDependencyContext(), "edit");
        if (depCheck.isBlocked) {
          setCandidateModalOpen(false);
          setDependencyBlockedResult({
            ...depCheck,
            action: "edit",
            guidance: `Cannot alter PRN or Subject for candidate ${selectedCandidate.studentName} because continuous evaluation marks or answer books are already registered under this candidate. Reassign or remove marks first before modifying key examination identifiers.`,
          });
          return;
        }
      }

      setStudents((prev) =>
        prev.map((s) => {
          if (s.registrationId === selectedCandidate.registrationId) {
            return {
              ...s,
              seatNumber: formData.prnNumber.trim(),
              prnNumber: formData.prnNumber.trim(),
              studentName: safeUpper(formData.studentName),
              courseCode: formData.courseCode,
              subjectCode: formData.subjectCode,
              subjectName: subName,
              attendance: formData.attendance || s.attendance || "NOT_MARKED",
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

  // Memoised: an unstable `fields` array made the CRUD modal re-initialise
  // (and wipe what the user had typed) on every parent render.
  const markFormFields: FormFieldDef[] = useMemo(
    () => [
          ...(markModalMode === "add" && students.length > 0
            ? [
                {
                  key: "candidateSelector",
                  label: "Select Enrolled Student",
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
          { key: "prnNumber", label: "PRN Number", type: "text" as const, required: true, onChange: identityForMarkForm },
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
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [students, subjects, markModalMode]
  );

  if (!session) {
    return (
      <LockScreen
        onUnlocked={(s) => {
          logAudit("UPDATE", "config", `Signed in as ${s.name} (${ROLE_LABELS[s.role]})`);
        }}
      />
    );
  }

  // First-run gate: nothing renders (and nothing autosaves) until the operator
  // chooses DEMO or LIVE on a fresh database.
  if (bootState === "checking") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f2f5f9] text-xs font-bold text-slate-500">
        Loading examination database…
      </div>
    );
  }
  if (bootState === "choose") {
    return <FirstRunSetup onChooseDemo={chooseDemoMode} onChooseLive={chooseLiveMode} />;
  }

  const installStorage = typeof window !== "undefined" ? browserStorage() : null;
  const demoManifest =
    installMode === "demo" && installStorage
      ? readDemoManifest(installStorage)
      : null;
  const demoRecordCount = demoManifest
    ? Object.values(demoManifest).reduce((sum, keys) => sum + keys.length, 0)
    : 0;


  return (
    <div
      className={`min-h-screen flex flex-col font-sans transition-colors duration-200 ${
        "bg-[#f2f5f9] text-navy-900 selection:bg-brand-500/20 selection:text-navy-900"
      }`}
    >
      {/* 1. SIDEBAR NAVIGATION */}
      <Sidebar
        activeKey={activeNavKey}
        onSelectKey={(key) => setActiveNavKey(key)}
        isOpen={sidebarOpen}
        onToggleOpen={() => setSidebarOpen(!sidebarOpen)}
        onOpenMasterSettings={() => setShowMasterSettings(true)}
        user={session}
        onLock={handleLock}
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
        onChangeExamDate={(d) => setExamDate(d)}
        slot={slot}
        onChangeSlot={setSlot}
        searchQuery={searchQuery}
        onChangeSearch={(q) => {
          setSearchQuery(q);
          if (q.trim()) {
            setPaletteQuery(q);
            setPaletteOpen(true);
          }
        }}
        onOpenMasterSettings={() => setShowMasterSettings(true)}
        totalCandidates={students.length}
        onOpenSeatFinder={() => setShowSeatFinderModal(true)}
        onOpenShortcuts={() => setShowShortcuts(true)}
        onExportBackup={handleExportBackup}
        onImportBackup={() => backupFileInputRef.current?.click()}
        onNavigateDashboard={() => setActiveNavKey("dashboard")}
        isSaved={isLayoutSaved}
        installMode={installMode}
        onSwitchToLive={() => setShowSwitchLive(true)}
        backupFolderName={backupFolderName}
        onChooseBackupFolder={() => void handleChooseBackupFolder()}
        onManagePins={
          session.role === "ADMIN" ? () => setShowPinManager(true) : undefined
        }
        saveStatus={saveStatus}
        lastSavedAt={lastSaveOkAt}
      />

      <BackupStatusStrip
        lastBackupAt={lastBackupAt}
        folderName={backupFolderName}
        onBackupNow={() => void runBackup(true)}
      />

      {saveStatus === "failed" && (
        <SaveFailureBanner
          message={saveError}
          onRetry={() => void triggerDatabaseSave()}
          onBackup={handleExportBackup}
        />
      )}

      {installMode === "demo" && (
        <DemoModeBanner onSwitchToLive={() => setShowSwitchLive(true)} />
      )}

      <input
        ref={backupFileInputRef}
        type="file"
        accept=".json"
        onChange={handleImportBackup}
        className="hidden"
      />

      {/* Print timestamp — fixed bottom-right, repeats on every printed page */}
      <div
        aria-hidden
        id="print-timestamp"
        className="hidden print:block fixed bottom-1 right-1 z-0 text-[9pt] font-semibold text-black bg-transparent"
      >
        {printStampText}
      </div>

      {/* 3. MAIN WORKFLOW CONTENT CANVAS */}
      <main
        className={`transition-all duration-300 p-3 pb-16 sm:p-5 lg:p-6 md:pb-6 space-y-4 max-w-full overflow-x-hidden min-h-[calc(100vh-4rem)] ${
          sidebarOpen ? "lg:ml-72 ml-0" : "lg:ml-20 ml-0"
        }`}
      >
        {/* GLOBAL INTEGRITY NOTIFICATION TOAST */}
        {integrityToast && (
          <div
            className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl shadow-sm border text-xs font-bold flex items-center gap-2 animate-fadeIn ${
              integrityToast.type === "error"
                ? "bg-rose-50 text-rose-800 border-rose-200"
                : integrityToast.type === "info"
                ? "bg-brand-50 text-navy-800 border-brand-200"
                : "bg-emerald-50 text-emerald-800 border-emerald-200"
            }`}
          >
            <CheckCircle2 size={16} className="shrink-0 text-emerald-600" />
            <span>{integrityToast.message}</span>
          </div>
        )}

        {/* SERVICE WORKER UPDATE NOTICE */}
        {swUpdateReady && (
          <div className="fixed bottom-6 left-6 z-50 px-4 py-3 rounded-xl shadow-sm border text-xs font-bold flex items-center gap-2 animate-fadeIn bg-brand-50 text-navy-800 border-brand-200 print:hidden">
            <RefreshCw size={14} />
            <span>Update available – reload</span>
            <button
              onClick={() => window.location.reload()}
              className="ml-1 px-2 py-0.5 rounded-md bg-brand-700 hover:bg-brand-800 text-white text-[10px] font-black uppercase"
            >
              Reload
            </button>
          </div>
        )}

        {/* MIGRATION FAILURE BANNER (old database kept active) */}
        {migrationFailure && (
          <div className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-[11px] text-red-800 flex items-start gap-2 print:hidden">
            <AlertTriangle size={14} className="mt-0.5 shrink-0" />
            <div className="min-w-0">
              <p className="font-black">
                Old data could not be verified in the new storage engine.
              </p>
              <p className="mt-0.5">
                The old database is still active and was not modified or deleted.
                Open <strong>Masters → Migration</strong> for the report, or keep
                working on the old database.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setMigrationFailure(false)}
              className="ml-auto font-bold shrink-0"
            >
              ×
            </button>
          </div>
        )}

        {/* BACKGROUND HEAVY COMPUTATION (D7) */}
        {isHeavySession && heavySeating.status === "running" && (
          <div className="px-3 py-1.5 rounded-lg bg-brand-50 border border-brand-200 text-[11px] font-bold text-brand-800 flex items-center gap-2 print:hidden">
            <RefreshCw size={12} className="animate-spin" />
            Computing seating for {scopedStudents.length.toLocaleString("en-IN")} candidates in the background… {heavySeating.progress}%
          </div>
        )}
        {isHeavySession && heavySeating.status === "error" && (
          <div className="px-3 py-1.5 rounded-lg bg-red-50 border border-red-200 text-[11px] font-bold text-red-800 flex items-center gap-2 print:hidden">
            <AlertTriangle size={12} />
            Background seating failed ({heavySeating.error}) — using the in-page engine.
          </div>
        )}

        {/* ====================================================================
            MASTER DATA HUB (data foundation)
        ==================================================================== */}
        {activeNavKey === "masters-hub" && (
          <MastersHubSection
            actor={{
              name: session?.name ?? "Exam Clerk",
              role: session ? ROLE_LABELS[session.role] : "Exam Clerk",
            }}
          />
        )}

        {/* ====================================================================
            EXECUTIVE DASHBOARD (MAIN HUB)
        ==================================================================== */}
        {activeNavKey === "dashboard" && (
          <>
            <TodayStrip
              examDate={examDate}
              slot={slot}
              papers={sessionSubjectCodes.length}
              blocks={seatingResult.blocks.length}
              expectedCandidates={scopedStudents.length}
              attendanceNotMarked={
                scopedStudents.filter(
                  (s) => !s.attendance || s.attendance === "NOT_MARKED"
                ).length
              }
              answerBooksPending={seatingResult.blocks
                .flatMap((b) => b.allocations)
                .filter((a) => !a.mainAnswerBookNum).length}
              backupLevel={backupAgeLevel(lastBackupAt)}
              onOpen={(target: TodayTarget) => {
                switch (target) {
                  case "papers":
                    setActiveNavKey("planning-timetable");
                    break;
                  case "blocks":
                    setActiveNavKey("planning-seating");
                    break;
                  case "candidates":
                    setActiveNavKey("planning-class-students");
                    break;
                  case "attendance":
                  case "answerbooks":
                    setActiveNavKey("conduction-liveblocks");
                    break;
                  case "backup":
                    void runBackup(true);
                    break;
                }
              }}
            />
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
            capacityShortfall={capacityShortfall}
            collegeProfile={collegeProfile}
            workflowCounts={{
              students: students.length,
              timetableEntries: timetable.length,
              blocks: seatingResult.blocks.length,
              duties: dutyAssignments.length,
              attendanceMarked: students.filter((s) => s.attendance === "PRESENT").length,
              marks: practicalMarks.length,
              unseated: seatingResult.unallocated.length,
            }}
          />
          </>
        )}

        {/* WORKFLOW CAPACITY SHORTFALL ALERT (NON-DASHBOARD VIEWS) */}
        {activeNavKey !== "dashboard" && capacityShortfall > 0 && (
          <div className="p-4 rounded-xl border border-amber-300 bg-amber-50 text-amber-900 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 animate-fadeIn">
            <div className="flex items-start gap-3">
              <AlertTriangle size={22} className="text-amber-600 shrink-0 mt-0.5" />
              <div>
                <h3 className="font-bold text-sm text-navy-900 flex items-center gap-2">
                  <span>Classroom Capacity Shortfall Alert</span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-200 font-bold">
                    {capacityShortfall.toLocaleString()} Students Need Seats
                  </span>
                </h3>
                <p className="text-xs text-amber-800 mt-0.5">
                  Total enrolled candidates: <strong>{students.length.toLocaleString()}</strong> |
                  Available active room capacity:{""}
                  <strong>{totalClassroomCapacity.toLocaleString()} seats</strong> across{""}
                  {rooms.length} rooms.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* ====================================================================
            WORKFLOW SECTION 1: Savitribai Phule Pune University UNIVERSITY SYNC
        ==================================================================== */}
        {activeNavKey === "sppu-data" && (
          <SPPUDataSection
            fileInputRef={fileInputRef}
            uploadMessage={uploadMessage}
            onDismissUploadMessage={() => setUploadMessage(null)}
            onFileUpload={handleFileUpload}
            onDownloadSampleCSV={downloadSPPUSampleTemplate}
            onDownloadSampleXLSX={downloadSPPUSampleTemplate}
            onSwitchToPlanning={() => setActiveNavKey("planning-timetable")}
            students={students}
            subjects={subjects}
            paperSummary={paperSummary}
            onUpdatePaperSummary={handleUpdatePaperSummary}
            onUpdateStudents={setStudents}
            collegeProfile={collegeProfile}
            sessionName={sessionLabel}
            academicYear={academicYear}
          />
        )}


        {activeNavKey === "planning-timetable" && (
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
            collegeProfile={collegeProfile}
            onScheduleImported={handleScheduleImported}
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
          />
        )}

        {activeNavKey === "planning-seating" && (
          <SeatingPlanningSection
            blocks={seatingResult.blocks}
            unallocated={seatingResult.unallocated}
            warnings={seatingResult.warnings}
            seatLeftoverAlone={seatLeftoverAlone}
            onToggleSeatLeftoverAlone={setSeatLeftoverAlone}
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
            onSaveSeatingLayout={handleSaveSeatingLayout}
            isLayoutSaved={isLayoutSaved}
          />
        )}

        {(activeNavKey === "exam-orders" ||
          activeNavKey === "execution-duties") && (
          <DutyOrdersSection
            initialTab={activeNavKey === "exam-orders" ? "orders" : "roster"}            staff={staff}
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
            orders={examOrders}
            onUpdateOrders={setExamOrders}
            cycles={examCycles}
            onUpdateCycles={setExamCycles}
            collegeProfile={collegeProfile}
            timetable={timetable}
            blocksByDate={blocksByDate}
            students={students}
            receipts={stockReceipts}
            issues={stockIssues}
          />
        )}

        {activeNavKey === "planning-noticeboard" && (
          <CentralNoticeBoardReport
            blocks={seatingResult.blocks}
            academicYear={academicYear}
            sessionName={sessionLabel}
            examDate={examDate}
            slot={slot}
            collegeProfile={collegeProfile}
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
            onPrintBlockReport={(blk) => setPrintBlock(blk)}
            onSaveAttendance={handleSaveAttendance}
            isAttendanceSaved={isAttendanceSaved}
            onMarkAllPresent={handleMarkBlockAttendanceAllPresent}
            onMarkRapidPresent={handleMarkRapidPresent}
            onSetAttendance={handleSetAttendance}
            duties={dutyAssignments}
            examDate={examDate}
            slot={slot}
            hallTicketsCollected={students.filter((s) => s.hallTicketDistributed).length}
            hallTicketsTotal={students.length}
            formsPending={students.filter((s) => s.formStatus === "PENDING").length}
          />
        )}

        {activeNavKey === "conduction-reports" && (
          <div className="space-y-4">
            {/* Quick Block Switcher Toolbar */}
            <div
              className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 shadow-xs ${
                "bg-white border-slate-200 text-navy-900"
              }`}
            >
              <div className="flex items-center gap-3">
                <span className={`text-xs font-bold uppercase tracking-wider ${"text-slate-500"}`}>
                  Select Block:
                </span>
                <select
                  value={safeBlockIdx}
                  onChange={(e) => setSelectedBlockIdx(Number(e.target.value))}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-bold outline-none cursor-pointer ${
                    "bg-slate-50 border-slate-300 text-navy-900"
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
                collegeProfile={collegeProfile}
                isInline={true}
                isDemoMode={installMode === "demo"}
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
            collegeProfile={collegeProfile}
            isInline={true}
            isDemoMode={installMode === "demo"}
          />
        )}

        {/* ====================================================================
            WORKFLOW SECTION 4: INTERNAL & PRACTICAL EXAMS
        ==================================================================== */}
        {activeNavKey === "evaluation-internal" && (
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
            onExportSPPU={() =>
              exportSPPUMarksCSV(practicalMarks, {
                centerCode: collegeProfile.centerCode,
                punCode: collegeProfile.punCode,
              })
            }
            onSaveMarks={handleSaveMarks}
            isMarksSaved={isMarksSaved}
          />
        )}

        {activeNavKey === "evaluation-results" && (
          <ResultsSection
            students={students}
            examResults={examResults}
            onUpdateExamResults={handleUpdateExamResults}
            sessionName={sessionLabel}
            academicYear={academicYear}
          />
        )}

        {activeNavKey === "evaluation-remuneration" && (
          <div className="space-y-4">
            <RemunerationSection
              staff={staff}
              dutyAssignments={dutyAssignments}
              remunerationRates={remunerationRates}
              academicYear={academicYear}
              sessionName={sessionLabel}
              examDate={examDate}
              slot={slot}
              onOpenBill={() => {
                // Statutory print gate: no bill until the CEO has verified the
                // effective rate card against a SPPU circular.
                void assertRatesVerified(getRepository(), todayIST())
                  .then(() => setShowRemunerationModal(true))
                  .catch((err: unknown) =>
                    showToast(err instanceof Error ? err.message : String(err), "error")
                  );
              }}
            />
            <RemunerationCirculars />
          </div>
        )}

        {/* ====================================================================
            WORKFLOW SECTION 5: AUDITS & DEADSTOCK
        ==================================================================== */}
        {activeNavKey === "services-grievance" && (
          <GrievanceSection
            grievances={grievances}
            onUpdateGrievances={(next) => {
              logCollectionChange("grievances", "Grievance register", grievances.length, next.length);
              setGrievances(next);
            }}
            students={students}
          />
        )}

        {activeNavKey === "services-revaluation" && (
          <RevaluationSection
            records={revaluations}
            onUpdateRecords={(next) => {
              logCollectionChange("revaluations", "Photocopy/Revaluation register", revaluations.length, next.length);
              setRevaluations(next);
            }}
            students={students}
            subjects={subjects}
          />
        )}

        {activeNavKey === "services-unfairmeans" && (
          <UnfairMeansSection
            cases={unfairMeansCases}
            onUpdateCases={(next) => {
              logCollectionChange("unfairMeansCases", "Unfair Means register", unfairMeansCases.length, next.length);
              setUnfairMeansCases(next);
            }}
            students={students}
            subjects={subjects}
          />
        )}


        {activeNavKey === "services-audit" && (
          <AuditTrailSection
            logs={auditLogs}
            canClear={can(session, "audit-clear")}
            onUpdateLogs={(next) => {
              // Keep the evidence: the "cleared" record must survive, so it is
              // written in the SAME state update (a queued logAudit() call
              // used to be overwritten by setAuditLogs([])).
              if (next.length === 0 && auditLogs.length > 0) {
                const record = createAuditRecord({
                  action: "DELETE",
                  entity: "auditLogs",
                  summary: `Audit trail cleared (${auditLogs.length} entries removed)`,
                });
                setAuditLogs(trimAuditLog([record]));
              } else {
                setAuditLogs(next);
              }
            }}
          />
        )}

        {activeNavKey === "reports-cycles" && (
          <ExamCycleDashboard
            cycles={examCycles}
            onUpdateCycles={setExamCycles}
            timetable={timetable}
            students={students}
            blocks={seatingResult.blocks}
            duties={dutyAssignments}
            orders={examOrders}
            issues={stockIssues}
            collegeProfile={collegeProfile}
            academicYear={academicYear}
            sessionName={sessionLabel}
          />
        )}

        {activeNavKey === "reports-printables" && (
          <ReportsHubSection
            blocks={seatingResult.blocks}
            selectedBlockIdx={safeBlockIdx}
            onSelectBlockIdx={setSelectedBlockIdx}
            academicYear={academicYear}
            sessionName={sessionLabel}
            examDate={examDate}
            slot={slot}
            collegeProfile={collegeProfile}
          />
        )}

        {activeNavKey === "audit-deadstock" && (
          <StationeryAuditSection
            inventory={inventory}
            onSaveInventory={handleSaveInventory}
            isInventorySaved={isInventorySaved}
            receipts={stockReceipts}
            onUpdateReceipts={setStockReceipts}
            issues={stockIssues}
            onUpdateIssues={setStockIssues}
            blocks={seatingResult.blocks.map((b) => ({
              blockNumber: b.blockNumber,
              roomNumber: b.roomNumber,
            }))}
            examDate={examDate}
            slot={slot}
            candidatesCount={students.length}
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
        initialData={selectedCandidate ?? EMPTY_FORM_DATA}
        onSave={handleCandidateSubmit}
        onClose={() => setCandidateModalOpen(false)}
      />

      {/* Global command palette (Ctrl+K) */}
      {paletteOpen && (
      <GlobalSearch
        isOpen
        query={paletteQuery}
        onQueryChange={setPaletteQuery}
        records={searchRecords}
        onSelect={(record) => {
          setPaletteOpen(false);
          setPaletteQuery("");
          setSearchQuery(record.payload ?? record.title);
          setActiveNavKey(record.target as NavItemKey);
        }}
        onClose={() => {
          setPaletteOpen(false);
          setPaletteQuery("");
        }}
      />
      )}

      {/* Shortcuts Guide */}
      <ShortcutsGuideModal isOpen={showShortcuts} onClose={() => setShowShortcuts(false)} />

      {/* 3. Practical Marks CRUD Modal */}
      <UnifiedCrudModal
        isOpen={markModalOpen}
        mode={markModalMode}
        title="Internal Continuous Evaluation Mark"

        fields={markFormFields}
        initialData={selectedMark ?? EMPTY_FORM_DATA}
        onSave={(formData) => {
          // Savitribai Phule Pune University maxima: In-Sem 15, Practical/Viva 35. Out-of-range entries are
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
              "Marks adjusted to Savitribai Phule Pune University range (In-Sem 0-15, Practical 0-35).",
              "info",
            );
          }

          if (markModalMode === "add") {
            const newM: PracticalMarkRecord = {
              // PRN hi seat number hai — marks bhi PRN-indexed hain.
              seatNo: formData.prnNumber.trim(),
              prnNumber: formData.prnNumber.trim(),
              studentName: safeUpper(formData.studentName),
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
          collegeProfile={collegeProfile}
          setCollegeProfile={setCollegeProfile}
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
          isDemoMode={installMode === "demo"}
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
          collegeProfile={collegeProfile}
          isDemoMode={installMode === "demo"}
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
          collegeProfile={collegeProfile}
          onClose={() => setShowRemunerationModal(false)}
        />
      )}

      {/* 10. Referential Integrity Dependency Blocked Modal */}
      <DependencyBlockedModal
        isOpen={!!dependencyBlockedResult}
        result={dependencyBlockedResult}
        onClose={() => setDependencyBlockedResult(null)}
      />

      {/* Demo -> live switch (type DELETE) */}
      <SwitchToLiveModal
        isOpen={showSwitchLive}
        demoRecordCount={demoRecordCount}
        hasManifest={!!demoManifest}
        onConfirm={handleSwitchToLive}
        onCancel={() => setShowSwitchLive(false)}
      />

      {/* Administrator: reset a forgotten PIN */}
      <UserPinManagerModal
        isOpen={showPinManager}
        currentUserId={session.userId}
        onClose={() => setShowPinManager(false)}
      />

      {/* In-app help for the current screen (X6) */}
      <HelpButton screenKey={activeNavKey} />

      {/* Mobile quick bar (<768px): Today · Search · Attendance · More */}
      <nav
        aria-label="Quick navigation"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-slate-200 bg-white/95 backdrop-blur md:hidden print:hidden"
      >
        {[
          { key: "dashboard" as const, label: "Today", icon: LayoutDashboard },
          { key: "search" as const, label: "Search", icon: Search },
          { key: "conduction-liveblocks" as const, label: "Attendance", icon: Users },
          { key: "more" as const, label: "More", icon: Menu },
        ].map((entry) => {
          const active =
            entry.key !== "search" && entry.key !== "more" && activeNavKey === entry.key;
          const Icon = entry.icon;
          return (
            <button
              key={entry.key}
              type="button"
              onClick={() => {
                if (entry.key === "search") setPaletteOpen(true);
                else if (entry.key === "more") setSidebarOpen(true);
                else {
                  setActiveNavKey(entry.key);
                  window.scrollTo({ top: 0 });
                }
              }}
              className={`flex flex-col items-center gap-0.5 px-2 py-2 text-[10px] font-bold ${
                active ? "text-brand-700" : "text-slate-500"
              }`}
            >
              <Icon size={16} />
              {entry.label}
            </button>
          );
        })}
      </nav>

      {/* Diagonal DEMO watermark on every printed page (print-only CSS) */}
      {installMode === "demo" && (
        <div className="demo-watermark" aria-hidden="true">
          DEMO
        </div>
      )}
    </div>
  );
}
