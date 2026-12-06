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

export type EmsStore = StudentsSlice;

export const useEmsStore = create<EmsStore>((set) => ({
  students: [],
  setStudents: (updater) =>
    set((state) => ({ students: applyUpdater(state.students, updater) })),
}));
