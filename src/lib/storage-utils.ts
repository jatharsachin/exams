// src/lib/storage-utils.ts
/**
 * Public storage API of the examination system.
 *
 * The implementation lives in `src/lib/db/`:
 *   - db/schema.ts  — one IndexedDB object store per collection + indexes
 *   - db/diff.ts    — incremental write planner (only changed rows are saved)
 *   - db/idb.ts     — open/upgrade/migrate + legacy (v1) blob migration
 *   - db/persist.ts — load/save/health/reset with a serialised write queue
 *
 * This module keeps the historical import path (`@/lib/storage-utils`)
 * working and adds the JSON backup helpers on top of it.
 */

import { DatabaseState } from "./db/schema";
import { sanitizeDatabaseState, isValidBackupShape } from "./db/validate";
import {
  loadDatabaseState,
  persistDatabaseState,
  getDatabaseHealth,
  resetDatabase,
  DatabaseHealth,
} from "./db/persist";

export type { DatabaseState };
export {
  loadDatabaseState,
  persistDatabaseState,
  getDatabaseHealth,
  resetDatabase,
};
export type { DatabaseHealth };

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
        if (!isValidBackupShape(parsed)) {
          throw new Error("Invalid backup file: missing student candidates array.");
        }
        // Sanitise: a hand-edited / older backup must never crash the app.
        resolve(sanitizeDatabaseState(parsed));
      } catch (err) {
        reject(
          new Error(
            `Failed to parse backup JSON: ${err instanceof Error ? err.message : String(err)}`
          )
        );
      }
    };
    reader.onerror = () => reject(new Error("File reading error."));
    reader.readAsText(file);
  });
}

/**
 * Generates an ultra-large, firm dataset of up to 10,000 students for testing scale and stress testing.
 */
export function generateLargeScaleStudentDataset(targetCount: number = 2000): import("./seating-engine").StudentCandidate[] {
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

  const students: import("./seating-engine").StudentCandidate[] = [];
  const basePRN = 1202100000;

  for (let i = 0; i < targetCount; i++) {
    const stream = streams[i % streams.length];
    const fn = firstNames[i % firstNames.length];
    const ln = lastNames[(i * 3) % lastNames.length];
    const mn = middleNames[(i * 7) % middleNames.length];

    students.push({
      registrationId: `dyn-reg-${i + 1}`,
      // PRN hi seat number hai (SPPU rule) — dono ek hi value rakhe hain.
      seatNumber: String(basePRN + i + 1),
      prnNumber: String(basePRN + i + 1), // 10-digit SPPU PRN
      studentName: `${ln} ${fn} ${mn}`,
      courseCode: stream.code,
      subjectCode: stream.subCode,
      subjectName: stream.subName,
    });
  }

  return students;
}
