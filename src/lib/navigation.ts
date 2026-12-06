// src/lib/navigation.ts
/**
 * Single source of truth for the sidebar navigation.
 *
 * The menu follows the SPPU examination lifecycle in the order the exam
 * cell actually works through it:
 *
 *   1 Planning   — data intake -> timetable -> rosters -> seating
 *   2 Conduction — orders -> duty roster -> attendance -> strong room
 *   3 Evaluation — internal marks -> results -> remuneration
 *   4 Reports & Support — printables hub + grievance/result registers
 *   5 SPPU Links — external university portals
 *
 * Masters (institutional setup) live in the top-navbar Settings menu, not
 * the sidebar — the sidebar only carries day-to-day workflow screens.
 *
 * Both the Sidebar and the Dashboard workflow checklist read this map, so a
 * screen can never be reachable from one place and missing from the other.
 */

export type NavItemKey =
  | "masters-hub"
  | "dashboard"
  // Step 1 — Planning
  | "sppu-data"
  | "planning-timetable"
  | "planning-class-students"
  | "planning-seating"
  // Step 2 — Conduction
  | "exam-orders"
  | "execution-duties"
  | "conduction-liveblocks"
  | "audit-deadstock"
  // Step 3 — Evaluation
  | "evaluation-internal"
  | "evaluation-results"
  | "evaluation-remuneration"
  // Step 4 — Reports & Support
  | "reports-printables"
  | "reports-cycles"
  | "services-grievance"
  | "services-revaluation"
  | "services-unfairmeans"
  | "services-audit"
  // Legacy printable keys — still rendered by page.tsx for deep links from the
  // dashboard cards, but no longer separate sidebar entries (the Reports hub
  // covers all three in one place).
  | "planning-noticeboard"
  | "conduction-reports"
  | "conduction-cap-bundles";

/** Sidebar action items that are NOT nav keys (they open modals). */
export type NavActionKey = "masters";

export type NavEntryKey = NavItemKey | NavActionKey;

export interface NavEntry {
  key: NavEntryKey;
  label: string;
  /** Lucide icon NAME (resolved by the Sidebar so this file stays UI-free). */
  icon: string;
  isExternal?: boolean;
  externalUrl?: string;
  /**
   * Hidden entries keep their label (breadcrumb, search targets) but do not
   * appear in the sidebar — used when two screens are merged into one.
   */
  hidden?: boolean;
}

export interface NavGroup {
  id: string;
  title: string;
  /** Lifecycle step label, e.g. "Step 2 of 5" */
  step?: string;
  items: NavEntry[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    id: "masters",
    title: "Masters",
    items: [
      { key: "masters-hub", label: "Master Data Hub", icon: "Database" },
    ],
  },
  {
    id: "overview",
    title: "Overview",
    items: [
      { key: "dashboard", label: "Executive Dashboard", icon: "LayoutDashboard" },
    ],
  },
  {
    id: "planning",
    title: "Planning",
    step: "Step 1 of 5",
    items: [
      { key: "sppu-data", label: "SPPU Data & Records", icon: "FolderSync" },
      { key: "planning-timetable", label: "Consolidated Timetable", icon: "CalendarCheck" },
      { key: "planning-class-students", label: "Class-Wise Students", icon: "Users" },
      { key: "planning-seating", label: "Seating Arrangement", icon: "Layers" },
    ],
  },
  {
    id: "conduction",
    title: "Conduction",
    step: "Step 2 of 5",
    items: [
      {
        key: "execution-duties",
        label: "Duty Roster & Orders",
        icon: "Users",
      },
      {
        key: "exam-orders",
        label: "Duty Roster & Orders",
        icon: "ScrollText",
        // Merged into the screen above — kept only for labels / deep links.
        hidden: true,
      },
      { key: "conduction-liveblocks", label: "Live Block Attendance", icon: "CheckCircle2" },
      { key: "audit-deadstock", label: "Strong Room & Deadstock", icon: "Package" },
    ],
  },
  {
    id: "evaluation",
    title: "Evaluation & Marks",
    step: "Step 3 of 5",
    items: [
      { key: "evaluation-internal", label: "Internal Marks Ledger", icon: "Award" },
      { key: "evaluation-results", label: "SPPU Results", icon: "Trophy" },
    ],
  },
  {
    id: "reports",
    title: "Reports & Analysis",
    step: "Step 4 of 5",
    items: [
      { key: "reports-printables", label: "Reports & Printables", icon: "Printer" },
      { key: "reports-cycles", label: "Exam Cycle Dashboard", icon: "CalendarRange" },
      { key: "evaluation-remuneration", label: "Remuneration & Billing", icon: "DollarSign" },
    ],
  },
  {
    id: "records",
    title: "Registers & Records",
    step: "Step 5 of 5",
    items: [
      { key: "services-grievance", label: "Exam Grievance", icon: "MessageSquareWarning" },
      { key: "services-revaluation", label: "Photocopy & Revaluation", icon: "FileText" },
      { key: "services-unfairmeans", label: "Unfair Means Cases", icon: "ShieldAlert" },
      { key: "services-audit", label: "Audit Trail", icon: "History" },    ],
  },
  {
    id: "sppu-links",
    title: "SPPU Quick Links",
    items: [
      {
        key: "dashboard",
        label: "SPPU Exam Online",
        icon: "ExternalLink",
        isExternal: true,
        externalUrl: "https://exam.unipune.ac.in/",
      },
      {
        key: "dashboard",
        label: "SPPU Circulars & Forms",
        icon: "ExternalLink",
        isExternal: true,
        externalUrl: "https://exam.unipune.ac.in/Pages/Download_Circular.html",
      },
      {
        key: "dashboard",
        label: "SPPU Hall Tickets",
        icon: "ExternalLink",
        isExternal: true,
        externalUrl: "https://hallticketnew.unipune.ac.in/",
      },
      {
        key: "dashboard",
        label: "SPPU Online Results",
        icon: "ExternalLink",
        isExternal: true,
        externalUrl: "https://onlineresults.unipune.ac.in/Result/Dashboard/Default",
      },
    ],
  },
];

/** Flat list of every internal nav key, in sidebar order. */
export function allNavKeys(): NavItemKey[] {
  const keys: NavItemKey[] = [];
  for (const group of NAV_GROUPS) {
    for (const item of group.items) {
      if (!item.isExternal && item.key !== "masters") {
        keys.push(item.key as NavItemKey);
      }
    }
  }
  return keys;
}

/** The group a nav key belongs to (for active highlighting). */
export function groupForKey(key: NavItemKey): string | null {
  for (const group of NAV_GROUPS) {
    if (group.items.some((i) => i.key === key && !i.isExternal)) return group.id;
  }
  return null;
}

/** Human label of any nav key. */
export function labelForKey(key: NavItemKey): string {
  for (const group of NAV_GROUPS) {
    const found = group.items.find((i) => i.key === key && !i.isExternal);
    if (found) return found.label;
  }
  return key;
}

/**
 * Dashboard workflow checklist — the six lifecycle steps in order, each with
 * the nav key that completes it and a readiness predicate over live counts.
 * A step is "done" when its data exists; the first unfinished step is
 * highlighted as the next action.
 */
export interface WorkflowStep {
  id: string;
  label: string;
  detail: string;
  navKey: NavItemKey;
  isDone: (counts: WorkflowCounts) => boolean;
}

export interface WorkflowCounts {
  students: number;
  timetableEntries: number;
  blocks: number;
  duties: number;
  attendanceMarked: number;
  marks: number;
  unseated: number;
}

export const WORKFLOW_STEPS: WorkflowStep[] = [
  {
    id: "data",
    label: "Data Intake",
    detail: "Import SPPU namelist",
    navKey: "sppu-data",
    isDone: (c) => c.students > 0,
  },
  {
    id: "timetable",
    label: "Timetable",
    detail: "Consolidated schedule",
    navKey: "planning-timetable",
    isDone: (c) => c.timetableEntries > 0,
  },
  {
    id: "seating",
    label: "Seating",
    detail: "Bench allocation",
    navKey: "planning-seating",
    isDone: (c) => c.blocks > 0 && c.unseated === 0,
  },
  {
    id: "conduction",
    label: "Conduction",
    detail: "Orders, roster, attendance",
    navKey: "exam-orders",
    isDone: (c) => c.duties > 0 && c.attendanceMarked > 0,
  },
  {
    id: "marks",
    label: "Marks",
    detail: "Internal evaluation",
    navKey: "evaluation-internal",
    isDone: (c) => c.marks > 0,
  },
  {
    id: "reports",
    label: "Reports",
    detail: "Printables & dispatch",
    navKey: "reports-printables",
    isDone: (c) => c.blocks > 0,
  },
];

/** Index of the first unfinished step (-1 when every step is done). */
export function nextStepIndex(counts: WorkflowCounts): number {
  return WORKFLOW_STEPS.findIndex((s) => !s.isDone(counts));
}

/** Readiness for every step, in order. */
export function workflowStatus(counts: WorkflowCounts): boolean[] {
  return WORKFLOW_STEPS.map((s) => s.isDone(counts));
}
