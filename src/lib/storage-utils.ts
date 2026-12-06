// src/lib/storage-utils.ts
/**
 * Public storage API of the examination system.
 *
 * As of D11 the legacy `DatabaseState` is persisted THROUGH the repository
 * layer (`src/data/legacy-state.ts`), not by talking to IndexedDB directly:
 *   - first run: the old database is copied read-only into the new engine
 *     (verified; on failure the old database stays active),
 *   - every collection is stored as `legacy<Store>` rows with the standard
 *     envelope, scalars/profile in `appSetting`,
 *   - saves are incremental and removals are soft deletes.
 *
 * This module keeps the historical import path (`@/lib/storage-utils`)
 * working and adds the JSON backup helpers on top of it.
 */

import { DatabaseState } from "./db/schema";
import { sanitizeDatabaseState, isValidBackupShape } from "./db/validate";
import {
  loadDatabaseState as loadOldDatabaseState,
  persistDatabaseState as persistOldDatabaseState,
  getDatabaseHealth as getOldDatabaseHealth,
  resetDatabase as resetOldDatabase,
  DatabaseHealth,
} from "./db/persist";
import { getRepository } from "@/data";
import { isIndexedDbAvailable } from "@/data/dexie-driver";
import {
  legacyStateStats,
  loadLegacyState,
  resetLegacyState,
  saveLegacyState,
} from "@/data/legacy-state";
import {
  legacyDatabaseExists,
  migrateLegacyDatabase,
} from "@/data/legacy-idb";

export type { DatabaseState };
export type { DatabaseHealth };

/** Fired when the old database could not be verified; the old one stays active. */
export const MIGRATION_FAILURE_EVENT = "sppu:migration-failed";

/**
 * Loads the application state. On first run it migrates the old database into
 * the new engine (verified). If verification fails the OLD database keeps
 * being used and a failure event is fired for the red banner.
 */
export async function loadDatabaseState(): Promise<DatabaseState | null> {
  if (typeof window === "undefined" || !isIndexedDbAvailable()) {
    return loadOldDatabaseState();
  }
  const repo = getRepository();
  const fromRepository = await loadLegacyState(repo);
  if (fromRepository) return fromRepository;

  if (await legacyDatabaseExists()) {
    const report = await migrateLegacyDatabase({ repo, actor: "migration" });
    if (report && !report.ok) {
      window.dispatchEvent(
        new CustomEvent(MIGRATION_FAILURE_EVENT, { detail: report })
      );
      return loadOldDatabaseState();
    }
    const migrated = await loadLegacyState(repo);
    if (migrated) return migrated;
  }
  // Fresh install: start empty on the new engine (demo/live chooser seeds it).
  return null;
}

/** Saves through the repository (incremental, soft deletes, audited). */
export async function persistDatabaseState(
  state: DatabaseState
): Promise<boolean> {
  if (typeof window === "undefined" || !isIndexedDbAvailable()) {
    return persistOldDatabaseState(state);
  }
  try {
    await saveLegacyState(getRepository(), state);
    return true;
  } catch (err) {
    console.error("Repository save failed", err);
    return false;
  }
}

export async function getDatabaseHealth(
  state?: DatabaseState
): Promise<DatabaseHealth | null> {
  if (typeof window !== "undefined" && isIndexedDbAvailable()) {
    try {
      const repo = getRepository();
      const stores = await legacyStateStats(repo);
      let quota: DatabaseHealth["quota"];
      if (typeof navigator !== "undefined" && navigator.storage?.estimate) {
        const est = await navigator.storage.estimate();
        quota = {
          usageMB: Math.round(((est.usage ?? 0) / 1048576) * 100) / 100,
          quotaMB: Math.round(((est.quota ?? 0) / 1048576) * 100) / 100,
        };
      }
      const scalars = await repo.get<EntityRowLike>("appSetting", "cfg:scalars");
      return {
        schemaVersion: 1,
        stores,
        totalRecords: stores
          .filter((s) => s.store !== "config")
          .reduce((sum, s) => sum + s.count, 0),
        approxSizeMB: state
          ? Math.round((JSON.stringify(state).length / 1048576) * 100) / 100
          : 0,
        quota,
        lastSavedAt:
          scalars && typeof scalars.value === "object" && scalars.value
            ? String((scalars.value as Record<string, unknown>).lastSavedAt ?? "")
            : undefined,
      };
    } catch {
      /* fall through to the old database health */
    }
  }
  return getOldDatabaseHealth(state);
}

interface EntityRowLike {
  id: string;
  value?: unknown;
}

/** Full reset after a backup (repository rows are soft-deleted). */
export async function resetDatabase(): Promise<void> {
  if (typeof window !== "undefined" && isIndexedDbAvailable()) {
    await resetLegacyState(getRepository());
    return;
  }
  return resetOldDatabase();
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
