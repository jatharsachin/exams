// src/lib/seating-engine.ts

/** Attendance of a candidate. NOT_MARKED is the only default for new rows. */
export type AttendanceStatus =
  | "NOT_MARKED"
  | "PRESENT"
  | "ABSENT"
  | "UNFAIR_MEANS";

export interface StudentCandidate {
  registrationId: string;
  seatNumber: string;
  prnNumber: string;
  studentName: string;
  courseCode: string;
  classCode?: string;
  subjectCode: string;
  subjectName: string;
  attendance?: AttendanceStatus;
  mainAnswerBookNum?: string;
  /** Distribution tracking for SPPU hall tickets (hallticketnew.unipune.ac.in) */
  hallTicketDistributed?: boolean;
  /** Exam concession per SPPU Circular 446-2025 (divyang / medical-ground eligible) */
  concessionType?: "DIVYANG" | "MEDICAL";
  /** Concession facility details, e.g. "Writer + extra time, ground floor bench" */
  concessionNote?: string;
  /**
   * College exam-form inward status (examinward.unipune.ac.in). Lets the exam
   * cell reconcile the forms it holds against the SPPU candidate count before
   * the exam. Undefined = not tracked yet (treated as received).
   */
  formStatus?: "RECEIVED" | "PENDING";
}

export interface ClassroomCapacity {
  id: string;
  roomNumber: string;
  building?: string;
  benchCount: number;
  studentsPerBench: number; // typically 2 in SPPU
}

export interface BenchSeat {
  benchNumber: number;
  positionOnBench: 1 | 2; // 1 = Left, 2 = Right
  registrationId: string;
  seatNumber: string;
  prnNumber: string;
  studentName: string;
  courseCode: string;
  classCode?: string;
  subjectCode: string;
  subjectName: string;
  attendance: AttendanceStatus;
  mainAnswerBookNum?: string;
  /** Exam concession per SPPU Circular 446-2025 (shown on Supervisor Form 1) */
  concessionType?: "DIVYANG" | "MEDICAL";
  concessionNote?: string;
}

export interface GeneratedBlock {
  blockNumber: number;
  classroomId: string;
  roomNumber: string;
  totalAllocated: number;
  maxCapacity: number;
  allocations: BenchSeat[];
  subjectSummary: { subjectCode: string; count: number }[];
}

/** A bench where both seats carry the same paper (anti-collusion failure). */
export interface SeatingWarning {
  blockNumber: number;
  benchNumber: number;
  subjectCode: string;
  seatNumbers: string[];
}

/**
 * Deterministic seating allocator with Anti-Collusion Interleaving.
 * Places different courses/subjects on Left and Right of each bench.
 *
 * Options:
 *  - `maxCandidatesPerBlock`: SPPU allots a maximum of 30 candidates per exam
 *    block (1 junior supervisor per 30). A room larger than that is therefore
 *    split into multiple consecutive blocks instead of one oversized block,
 *    which keeps Form 1, the duty roster and remuneration bills correct.
 *  - `subjectCodes`: restrict allocation to the papers scheduled on a given
 *    exam date + slot, so a multi-day chart never mixes other days' papers.
 *  - `seatLeftoverAlone`: when the only candidate left for the second seat of
 *    a bench belongs to the same paper as the first seat, leave that seat
 *    empty instead of pairing the same paper together.
 */
export function generateSeatingArrangement(
  students: StudentCandidate[],
  rooms: ClassroomCapacity[],
  startBlockNumber = 1,
  options: {
    maxCandidatesPerBlock?: number;
    subjectCodes?: string[];
    seatLeftoverAlone?: boolean;
  } = {}
): { blocks: GeneratedBlock[]; unallocated: StudentCandidate[]; warnings: SeatingWarning[] } {
  const maxPerBlock = Math.max(1, options.maxCandidatesPerBlock ?? 30);
  const scope = options.subjectCodes
    ? new Set(options.subjectCodes.map((c) => c.trim().toUpperCase()))
    : null;

  // 1. Group candidates by subjectCode (optionally scoped to one exam session)
  const subjectPools = new Map<string, StudentCandidate[]>();
  for (const s of students) {
    const code = (s.subjectCode || "").trim();
    if (scope && !scope.has(code.toUpperCase())) continue;
    const key = code.toUpperCase();
    const list = subjectPools.get(key) || [];
    list.push(s);
    subjectPools.set(key, list);
  }

  // Sort each pool numerically by Seat Number
  for (const [, list] of subjectPools) {
    list.sort((a, b) => a.seatNumber.localeCompare(b.seatNumber, undefined, { numeric: true }));
  }

  // Sort subjects descending by candidate count, then by code for determinism
  const sortedSubjects = Array.from(subjectPools.entries()).sort(
    (a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0])
  );

  // Round-robin subject rotation.
  //
  // The previous implementation alternated every CANDIDATE between two flat
  // streams. With an even-sized subject pool each stream received half of that
  // pool, so bench #1 pulled CS-351 candidate #1 (left) and CS-351 candidate #2
  // (right) — i.e. the SAME paper sat together, defeating the advertised
  // "Anti-Collusion Interleaving". Drawing instead from rotating subject pools
  // guarantees that the two positions of a bench belong to different papers
  // whenever more than one subject is present.
  const pools: StudentCandidate[][] = sortedSubjects.map(([, list]) => [...list]);
  const cursors = pools.map(() => 0);
  let rrIndex = 0;

  const remainingCount = (): number =>
    pools.reduce((sum, list, i) => sum + (list.length - cursors[i]), 0);

  const nextCandidate = (): StudentCandidate | null => {
    if (pools.length === 0) return null;
    for (let step = 0; step < pools.length; step++) {
      const idx = (rrIndex + step) % pools.length;
      if (cursors[idx] < pools[idx].length) {
        const candidate = pools[idx][cursors[idx]];
        cursors[idx] += 1;
        // Resume from the NEXT pool so the paired bench seat is a different paper.
        rrIndex = (idx + 1) % pools.length;
        return candidate;
      }
    }
    return null;
  };

  /** Same choice as nextCandidate(), without advancing any cursor. */
  const peekCandidate = (): StudentCandidate | null => {
    if (pools.length === 0) return null;
    for (let step = 0; step < pools.length; step++) {
      const idx = (rrIndex + step) % pools.length;
      if (cursors[idx] < pools[idx].length) return pools[idx][cursors[idx]];
    }
    return null;
  };

  const generatedBlocks: GeneratedBlock[] = [];
  let currentBlockNum = startBlockNumber;

  const toBenchSeat = (
    cand: StudentCandidate,
    benchNumber: number,
    positionOnBench: 1 | 2
  ): BenchSeat => ({
    benchNumber,
    positionOnBench,
    registrationId: cand.registrationId,
    seatNumber: cand.seatNumber,
    prnNumber: cand.prnNumber,
    studentName: cand.studentName,
    courseCode: cand.courseCode,
    classCode: cand.classCode,
    subjectCode: cand.subjectCode,
    subjectName: cand.subjectName,
    // New/unset rows start as NOT_MARKED. An already recorded value is copied
    // exactly as stored (never rewritten by seating generation).
    attendance: cand.attendance ?? "NOT_MARKED",
    mainAnswerBookNum: cand.mainAnswerBookNum || "",
    concessionType: cand.concessionType,
    concessionNote: cand.concessionNote,
  });

  for (const room of rooms) {
    if (remainingCount() === 0) break;

    const roomCapacity = room.benchCount * room.studentsPerBench;
    // A room can host several SPPU blocks (max 30 candidates per block).
    const blockCapacity = Math.min(roomCapacity, maxPerBlock);
    let allocations: BenchSeat[] = [];

    const flushBlock = () => {
      if (allocations.length === 0) return;
      const subMap: Record<string, number> = {};
      allocations.forEach((a) => {
        subMap[a.subjectCode] = (subMap[a.subjectCode] || 0) + 1;
      });
      generatedBlocks.push({
        blockNumber: currentBlockNum++,
        classroomId: room.id,
        roomNumber: room.roomNumber,
        totalAllocated: allocations.length,
        maxCapacity: blockCapacity,
        allocations,
        subjectSummary: Object.entries(subMap).map(
          ([subjectCode, count]) => ({ subjectCode, count })
        ),
      });
      allocations = [];
    };

    for (let bench = 1; bench <= room.benchCount; bench++) {
      if (remainingCount() === 0) break;

      // Position 1 (Left) then Position 2 (Right) — different subject when available
      const leftCand = nextCandidate();
      if (leftCand) allocations.push(toBenchSeat(leftCand, bench, 1));

      // Optional: rather than pairing the same paper (anti-collusion failure),
      // leave the right seat empty and carry the candidate to the next bench.
      const peekedRight = peekCandidate();
      const samePaperPair =
        !!options.seatLeftoverAlone &&
        !!leftCand &&
        !!peekedRight &&
        peekedRight.subjectCode.trim().toUpperCase() ===
          leftCand.subjectCode.trim().toUpperCase();
      const rightCand = samePaperPair ? null : nextCandidate();
      if (rightCand) allocations.push(toBenchSeat(rightCand, bench, 2));

      // SPPU block ceiling reached — close this block and open the next one
      if (allocations.length >= blockCapacity) flushBlock();
    }

    flushBlock();
  }

  const unallocated: StudentCandidate[] = [];
  pools.forEach((list, i) => {
    unallocated.push(...list.slice(cursors[i]));
  });

  // Post-generation audit: a bench holding two candidates of the same paper
  // defeats the anti-collusion interleaving and must be surfaced, not hidden.
  const warnings: SeatingWarning[] = [];
  for (const block of generatedBlocks) {
    const byBench = new Map<number, BenchSeat[]>();
    for (const alloc of block.allocations) {
      const list = byBench.get(alloc.benchNumber) ?? [];
      list.push(alloc);
      byBench.set(alloc.benchNumber, list);
    }
    for (const [benchNumber, seats] of byBench) {
      if (
        seats.length === 2 &&
        seats[0].subjectCode.trim().toUpperCase() ===
          seats[1].subjectCode.trim().toUpperCase()
      ) {
        warnings.push({
          blockNumber: block.blockNumber,
          benchNumber,
          subjectCode: seats[0].subjectCode,
          seatNumbers: seats.map((s) => s.seatNumber),
        });
      }
    }
  }

  return { blocks: generatedBlocks, unallocated, warnings };
}
