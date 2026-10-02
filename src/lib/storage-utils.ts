// src/lib/storage-utils.ts
/**
 * Enterprise-grade IndexedDB + LocalStorage storage layer.
 * Capable of storing 10,000+ student records, master records, and configuration
 * with instant indexing, backup export, and JSON restore.
 */

import { StudentCandidate, ClassroomCapacity } from "./seating-engine";
import {
  MasterCourse,
  MasterSubject,
  MasterStaff,
  MasterDepartment,
  MasterClass,
  InventoryRecord,
  PracticalMarkRecord,
  AcademicYearString,
  UniversitySessionType,
  DailySlotType,
  RemunerationRateMaster,
  DutyAssignmentRecord,
  ExamScheduleEntry,
  PaperSummaryRecord,
  ExamResultRecord,
  CollegeProfile,
  ExamGrievanceRecord,
  ExamOrderRecord,
  ExamCycle,
  RevaluationRecord,
  UnfairMeansCase,
  StockReceiptRecord,
  StockIssueRecord,
} from "./sample-data";

const DB_NAME = "SPPU_EMS_DATABASE";
const DB_VERSION = 1;
const STORE_NAME = "ems_state";

export interface DatabaseState {
  academicYear: AcademicYearString;
  examSession: UniversitySessionType;
  slot: DailySlotType;
  examDate: string;
  students: StudentCandidate[];
  rooms: ClassroomCapacity[];
  courses: MasterCourse[];
  subjects: MasterSubject[];
  departments?: MasterDepartment[];
  classes?: MasterClass[];
  staff: MasterStaff[];
  inventory: InventoryRecord[];
  practicalMarks: PracticalMarkRecord[];
  remunerationRates?: RemunerationRateMaster[];
  dutyAssignments?: DutyAssignmentRecord[];
  examTimetable?: ExamScheduleEntry[];
  collegeProfile?: CollegeProfile;
  grievances?: ExamGrievanceRecord[];
  examOrders?: ExamOrderRecord[];
examCycles?: ExamCycle[];
  stockReceipts?: StockReceiptRecord[];
  stockIssues?: StockIssueRecord[];
  revaluations?: RevaluationRecord[];
  unfairMeansCases?: UnfairMeansCase[];
  paperSummary?: PaperSummaryRecord[];
  examResults?: ExamResultRecord[];
  lastSavedAt: string;
}

// Open or create IndexedDB
function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !window.indexedDB) {
      reject(new Error("IndexedDB is not supported in this environment."));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/**
 * Save complete application state to IndexedDB with LocalStorage fallback.
 */
export async function persistDatabaseState(state: DatabaseState): Promise<boolean> {
  state.lastSavedAt = new Date().toISOString();

  try {
    const db = await openDB();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(state, "current_state");
      req.onsuccess = () => resolve(true);
      req.onerror = () => resolve(false);
    });
  } catch {
    // Fallback to localStorage if IndexedDB is unavailable
    try {
      if (typeof window !== "undefined") {
        window.localStorage.setItem("sppu_ems_fallback", JSON.stringify(state));
        return true;
      }
    } catch (e) {
      console.warn("Storage quota exceeded in localStorage fallback", e);
    }
    return false;
  }
}

/**
 * Load application state from IndexedDB or LocalStorage.
 */
export async function loadDatabaseState(): Promise<DatabaseState | null> {
  try {
    const db = await openDB();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const req = store.get("current_state");
      req.onsuccess = () => {
        if (req.result) {
          resolve(req.result as DatabaseState);
        } else {
          // Check localStorage fallback
          const fb = window.localStorage.getItem("sppu_ems_fallback");
          resolve(fb ? JSON.parse(fb) : null);
        }
      };
      req.onerror = () => resolve(null);
    });
  } catch {
    if (typeof window !== "undefined") {
      const fb = window.localStorage.getItem("sppu_ems_fallback");
      if (fb) return JSON.parse(fb);
    }
    return null;
  }
}

/**
 * Exports complete database to a downloadable JSON file.
 */
export function exportDatabaseBackup(state: DatabaseState) {
  const jsonString = JSON.stringify(state, null, 2);
  const blob = new Blob([jsonString], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  a.href = url;
  a.download = `SPPU_EMS_Backup_${state.academicYear}_${state.examSession}_${timestamp}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Imports and parses a backup JSON file.
 */
export function importDatabaseBackup(file: File): Promise<DatabaseState> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const parsed = JSON.parse(e.target?.result as string);
        if (!parsed.students || !Array.isArray(parsed.students)) {
          throw new Error("Invalid backup file: missing student candidates array.");
        }
        resolve(parsed as DatabaseState);
      } catch (err) {
        reject(new Error(`Failed to parse backup JSON: ${err instanceof Error ? err.message : String(err)}`));
      }
    };
    reader.onerror = () => reject(new Error("File reading error."));
    reader.readAsText(file);
  });
}

/**
 * Generates an ultra-large, firm dataset of up to 10,000 students for testing scale and stress testing.
 */
export function generateLargeScaleStudentDataset(targetCount: number = 2000): StudentCandidate[] {
  const streams = [
    { code: "TYBSc CS", subCode: "CS-351", subName: "Operating Systems - I" },
    { code: "TYBCom", subCode: "BC-301", subName: "Business Regulatory Framework" },
    { code: "SYBSc", subCode: "CH-201", subName: "Physical & Analytical Chemistry" },
    { code: "TYBA", subCode: "ENG-301", subName: "Compulsory English Literature" },
    { code: "BCA Science", subCode: "BCA-301", subName: "Data Structures Using C++" },
    { code: "M.Com", subCode: "MC-101", subName: "Management Accounting" },
  ];

  const firstNames = [
    "ADITYA", "PRIYANKA", "SNEHAL", "AKSHAY", "ROHAN", "POOJA", "OMKAR", "TEJAS",
    "RUTUJA", "SAGAR", "NEHA", "SURAJ", "VAISHNAVI", "ANIKET", "SWAPNIL", "PRIYA",
    "ABHIJEET", "SAKSHI", "PRANAV", "DIKSHA", "HARSHAL", "MAYUR", "SHITAL", "PRATIK",
    "ROHIT", "GANESH", "ANKITA", "VISHAL", "SHUBHAM", "POONAM", "PRAVIN", "NITIN",
    "SHWETA", "AMIT", "MONIKA", "KOMAL", "TUSHAR", "MANISHA", "SUMIT", "PRAJAKTA"
  ];

  const lastNames = [
    "SHINDE", "JADHAV", "PAWAR", "GHODE", "TAMBE", "KADAM", "DESHMUKH", "WAGH",
    "CHAVAN", "BORHADE", "DHUMAL", "GAIKWAD", "KALE", "AUTI", "KANDEKAR", "LOHAR",
    "MUNDE", "NIKAM", "RAUT", "SANGLE", "SHELKE", "SHIRORE", "SURVE", "UNDE",
    "THORAT", "MORE", "SHETE", "BANKAR", "BIDVE", "CHAUDHARI", "DOKE", "EKHANDE",
    "FUND", "GORE", "HULAWALE", "INGALE", "JOGDAND", "KAPASE", "LANDE", "MHASKE"
  ];

  const middleNames = [
    "RAMESH", "SUNIL", "DINKAR", "VISHNU", "SANTOSH", "SANJAY", "ANIL", "DNYANESHWAR",
    "ASHOK", "BALASAHEB", "DILIP", "SUBHASH", "MARUTI", "KISAN", "PRAKASH", "VIKRAM",
    "BHAGWAN", "RAMDAS", "POPAT", "SURESH", "KASHINATH", "RAJENDRA", "DATTATRAY",
    "GORAKH", "SOMNATH", "TUKARAM", "CHANDRAKANT", "BABAN", "SHIVAJI", "MOHAN"
  ];

  const students: StudentCandidate[] = [];
  const baseSeat = 10001;
  const basePRN = 1202100000;

  for (let i = 0; i < targetCount; i++) {
    const stream = streams[i % streams.length];
    const fn = firstNames[i % firstNames.length];
    const ln = lastNames[(i * 3) % lastNames.length];
    const mn = middleNames[(i * 7) % middleNames.length];

    students.push({
      registrationId: `dyn-reg-${i + 1}`,
      seatNumber: String(baseSeat + i),
      prnNumber: String(basePRN + i + 1), // 10-digit SPPU PRN
      studentName: `${ln} ${fn} ${mn}`,
      courseCode: stream.code,
      subjectCode: stream.subCode,
      subjectName: stream.subName,
    });
  }

  return students;
}
