// src/lib/duty-suggestion.ts
/**
 * Duty allocation suggestion.
 *
 * The exam cell must put one Junior Supervisor on every block and a reliever
 * for the session, with a fair share of duties and nobody over-loaded.
 * This module only SUGGESTS the allocation — the operator reviews it and
 * applies it explicitly (nothing is filled silently).
 */

import type { MasterStaff } from "./sample-data";
import { GeneratedBlock } from "./seating-engine";
import { safeStr } from "./safe";

export interface DutySuggestion {
  blockNumber: number;
  roomNumber: string;
  candidates: number;
  /** Staff member proposed for this block. */
  staffId: string;
  staffName: string;
  employeeCode: string;
  designation: string;
  department: string;
  role: "JUNIOR_SUPERVISOR";
  /** Duties this person would hold in total after applying. */
  totalDuties: number;
  /** Why this person was proposed (shown in the review table). */
  reason: string;
}

export interface DutySuggestionPlan {
  suggestions: DutySuggestion[];
  /** Staff eligible for block duty (internal teaching faculty). */
  eligibleStaff: MasterStaff[];
  /** People who cannot take duty (external / admin / non-teaching). */
  excluded: { name: string; reason: string }[];
  reliever?: { staffId: string; staffName: string; reason: string };
  /** Blocks that could not be covered. */
  uncoveredBlocks: number[];
  /** Blocks where every eligible person teaches one of the papers present. */
  ownSubjectConflicts: number[];
  /** True when there is not enough staff for every block. */
  shortfall: boolean;
  message: string;
}

/**
 * Builds a fair-share duty proposal.
 * `existingDuties` is the duty count per staff id (already assigned).
 */
export function suggestDutyAllocation(
  blocks: readonly GeneratedBlock[],
  staff: readonly MasterStaff[],
  existingDutyCount: Record<string, number> = {}
): DutySuggestionPlan {
  const eligible = staff.filter(
    (s) => !s.isExternal && s.category !== "NON_TEACHING" && s.category !== "ADMINISTRATIVE"
  );
  const excluded: { name: string; reason: string }[] = [];
  staff.forEach((s) => {
    if (s.isExternal) excluded.push({ name: safeStr(s.fullName), reason: "External (university appointee)" });
    else if (s.category === "ADMINISTRATIVE")
      excluded.push({ name: safeStr(s.fullName), reason: "Administrative staff" });
    else if (s.category === "NON_TEACHING")
      excluded.push({ name: safeStr(s.fullName), reason: "Non-teaching staff" });
  });

  const suggestions: DutySuggestion[] = [];
  const uncovered: number[] = [];
  const ownSubjectConflicts: number[] = [];
  const load = { ...existingDutyCount };

  if (eligible.length === 0) {
    return {
      suggestions: [],
      eligibleStaff: [],
      excluded,
      uncoveredBlocks: blocks.map((b) => b.blockNumber),
      ownSubjectConflicts: [],
      shortfall: blocks.length > 0,
      message:
        blocks.length === 0
          ? "No blocks to cover — run the seating arrangement first."
          : "No internal teaching faculty available for block duty.",
    };
  }

  blocks.forEach((blk) => {
    // No-own-subject rule: a supervisor should not invigilate a paper they
    // teach. Fall back to the full pool (flagged for review) only when every
    // eligible person teaches something in this block.
    const blockSubjects = new Set(
      blk.allocations
        .map((a) => String(a.subjectCode ?? "").trim().toUpperCase())
        .filter(Boolean)
    );
    const teachesHere = (person: MasterStaff) =>
      (person.subjectCodes ?? []).some((code) =>
        blockSubjects.has(code.trim().toUpperCase())
      );
    const preferred = eligible.filter((person) => !teachesHere(person));
    const pool = preferred.length > 0 ? preferred : eligible;
    if (preferred.length === 0 && blockSubjects.size > 0) {
      ownSubjectConflicts.push(blk.blockNumber);
    }

    // Fair share: the person carrying the fewest duties wins; ties broken by
    // employee code so the proposal is stable between runs.
    let best = pool[0];
    let bestLoad = (load[best.id] ?? 0) * 1000 + countIndex(pool, best);
    for (const person of pool) {
      const score = (load[person.id] ?? 0) * 1000 + countIndex(pool, person);
      if (score < bestLoad) {
        best = person;
        bestLoad = score;
      }
    }
    load[best.id] = (load[best.id] ?? 0) + 1;
    suggestions.push({
      blockNumber: blk.blockNumber,
      roomNumber: blk.roomNumber,
      candidates: blk.allocations.length,
      staffId: best.id,
      staffName: safeStr(best.fullName),
      employeeCode: safeStr(best.employeeCode),
      designation: safeStr(best.designation),
      department: safeStr(best.department),
      role: "JUNIOR_SUPERVISOR",
      totalDuties: load[best.id] ?? 1,
      reason:
        preferred.length > 0
          ? "Fewest duties so far (fair share; not their own subject)"
          : "Fewest duties so far (fair share) — all staff teach a paper in this block, review manually",
    });
  });

  // Reliever: the least loaded eligible person (or an external if none left).
  let reliever: DutySuggestionPlan["reliever"];
  if (blocks.length > 0) {
    const leastLoaded = eligible
      .slice()
      .sort(
        (a, b) =>
          (load[a.id] ?? 0) - (load[b.id] ?? 0) ||
          safeStr(a.employeeCode).localeCompare(safeStr(b.employeeCode))
      )[0];
    if (leastLoaded) {
      reliever = {
        staffId: leastLoaded.id,
        staffName: safeStr(leastLoaded.fullName),
        reason: "Reliever — lowest current duty load",
      };
    } else {
      const ext = staff.find((s) => s.isExternal);
      if (ext) {
        reliever = {
          staffId: ext.id,
          staffName: safeStr(ext.fullName),
          reason: "Reliever — external senior supervisor",
        };
      }
    }
  }

  const shortfall = suggestions.length < blocks.length;
  const message = shortfall
    ? `Only ${suggestions.length} of ${blocks.length} blocks can be covered with the current staff — an external supervisor must be appointed for the rest.`
    : ownSubjectConflicts.length > 0
      ? `All ${suggestions.length} blocks covered, but ${ownSubjectConflicts.length} block(s) have no supervisor free of their papers — review manually.`
      : `All ${suggestions.length} blocks covered with a fair share across ${eligible.length} faculty member(s), avoiding own subjects.`;

  return {
    suggestions,
    eligibleStaff: eligible,
    excluded,
    reliever,
    uncoveredBlocks: uncovered,
    ownSubjectConflicts,
    shortfall,
    message,
  };
}

function countIndex(list: readonly MasterStaff[], person: MasterStaff): number {
  return list.findIndex((p) => p.id === person.id);
}
