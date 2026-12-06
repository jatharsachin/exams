// src/lib/store/ems-store.ts
/**
 * Zustand store for the examination data slices migrated out of page.tsx.
 *
 * The store keeps the EXACT same record shapes as DatabaseState; the existing
 * persistence layer (persistDatabaseState / loadDatabaseState) remains the
 * only writer, called from the same autosave path in page.tsx.
 */

import { create } from "zustand";
import type { StudentCandidate } from "../seating-engine";
import { SPPU_DEFAULT_REMUNERATION_RATES } from "../sample-data";
import type {
  DutyAssignmentRecord,
  ExamResultRecord,
  PracticalMarkRecord,
  RemunerationRateMaster,
} from "../sample-data";

/** React-style setter: a value or an updater function. */
export type StateUpdater<T> = T | ((prev: T) => T);

export function applyUpdater<T>(current: T, updater: StateUpdater<T>): T {
  return typeof updater === "function"
    ? (updater as (prev: T) => T)(current)
    : updater;
}

// --- Slice 1: students + import -------------------------------------------
interface StudentsSlice {
  students: StudentCandidate[];
  setStudents: (updater: StateUpdater<StudentCandidate[]>) => void;
}

// --- Slice 2: attendance + seating ----------------------------------------
interface SeatingSlice {
  selectedBlockIdx: number;
  seatLeftoverAlone: boolean;
  isLayoutSaved: boolean;
  isAttendanceSaved: boolean;
  setSelectedBlockIdx: (idx: number) => void;
  setSeatLeftoverAlone: (value: boolean) => void;
  setIsLayoutSaved: (value: boolean) => void;
  setIsAttendanceSaved: (value: boolean) => void;
}

// --- Slice 3: duties + remuneration ---------------------------------------
interface DutiesSlice {
  dutyAssignments: DutyAssignmentRecord[];
  remunerationRates: RemunerationRateMaster[];
  isRosterSaved: boolean;
  setDutyAssignments: (updater: StateUpdater<DutyAssignmentRecord[]>) => void;
  setRemunerationRates: (updater: StateUpdater<RemunerationRateMaster[]>) => void;
  setIsRosterSaved: (value: boolean) => void;
}

// --- Slice 4: marks + results ----------------------------------------------
interface MarksSlice {
  practicalMarks: PracticalMarkRecord[];
  examResults: ExamResultRecord[];
  isMarksSaved: boolean;
  setPracticalMarks: (updater: StateUpdater<PracticalMarkRecord[]>) => void;
  setExamResults: (updater: StateUpdater<ExamResultRecord[]>) => void;
  setIsMarksSaved: (value: boolean) => void;
}

export type EmsStore = StudentsSlice & SeatingSlice & DutiesSlice & MarksSlice;

export const useEmsStore = create<EmsStore>((set) => ({
  students: [],
  setStudents: (updater) =>
    set((state) => ({ students: applyUpdater(state.students, updater) })),

  selectedBlockIdx: 0,
  seatLeftoverAlone: false,
  isLayoutSaved: true,
  isAttendanceSaved: true,
  setSelectedBlockIdx: (selectedBlockIdx) => set({ selectedBlockIdx }),
  setSeatLeftoverAlone: (seatLeftoverAlone) => set({ seatLeftoverAlone }),
  setIsLayoutSaved: (isLayoutSaved) => set({ isLayoutSaved }),
  setIsAttendanceSaved: (isAttendanceSaved) => set({ isAttendanceSaved }),

  dutyAssignments: [],
  remunerationRates: SPPU_DEFAULT_REMUNERATION_RATES,
  isRosterSaved: true,
  setDutyAssignments: (updater) =>
    set((state) => ({
      dutyAssignments: applyUpdater(state.dutyAssignments, updater),
    })),
  setRemunerationRates: (updater) =>
    set((state) => ({
      remunerationRates: applyUpdater(state.remunerationRates, updater),
    })),
  setIsRosterSaved: (isRosterSaved) => set({ isRosterSaved }),

  practicalMarks: [],
  examResults: [],
  isMarksSaved: true,
  setPracticalMarks: (updater) =>
    set((state) => ({
      practicalMarks: applyUpdater(state.practicalMarks, updater),
    })),
  setExamResults: (updater) =>
    set((state) => ({ examResults: applyUpdater(state.examResults, updater) })),
  setIsMarksSaved: (isMarksSaved) => set({ isMarksSaved }),
}));
