// src/lib/seating-engine.ts

export interface StudentCandidate {
  registrationId: string;
  seatNumber: string;
  prnNumber: string;
  studentName: string;
  courseCode: string;
  classCode?: string;
  subjectCode: string;
  subjectName: string;
  attendance?: "PRESENT" | "ABSENT" | "UNFAIR_MEANS";
  mainAnswerBookNum?: string;
  /** Distribution tracking for SPPU hall tickets (hallticketnew.unipune.ac.in) */
  hallTicketDistributed?: boolean;
  /** Exam concession per SPPU Circular 446-2025 (divyang / medical-ground eligible) */
  concessionType?: "DIVYANG" | "MEDICAL";
  /** Concession facility details, e.g. "Writer + extra time, ground floor bench" */
  concessionNote?: string;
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
  attendance: "PRESENT" | "ABSENT" | "UNFAIR_MEANS";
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

/**
 * Deterministic seating allocator with Anti-Collusion Interleaving.
 * Places different courses/subjects on Left and Right of each bench.
 */
export function generateSeatingArrangement(
  students: StudentCandidate[],
  rooms: ClassroomCapacity[],
  startBlockNumber = 1
): { blocks: GeneratedBlock[]; unallocated: StudentCandidate[] } {
  // 1. Group candidates by subjectCode
  const subjectPools = new Map<string, StudentCandidate[]>();
  for (const s of students) {
    const list = subjectPools.get(s.subjectCode) || [];
    list.push(s);
    subjectPools.set(s.subjectCode, list);
  }

  // Sort each pool numerically by Seat Number
  for (const [, list] of subjectPools) {
    list.sort((a, b) => a.seatNumber.localeCompare(b.seatNumber, undefined, { numeric: true }));
  }

  // Sort subjects descending by candidate count
  const sortedSubjects = Array.from(subjectPools.entries()).sort(
    (a, b) => b[1].length - a[1].length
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

  const generatedBlocks: GeneratedBlock[] = [];
  let currentBlockNum = startBlockNumber;

  for (const room of rooms) {
    if (remainingCount() === 0) break;

    const allocations: BenchSeat[] = [];
    const benchCount = room.benchCount;

    for (let bench = 1; bench <= benchCount; bench++) {
      // Allocate Position 1 (Left)
      const leftCand = nextCandidate();
      if (leftCand) {
        allocations.push({
          benchNumber: bench,
          positionOnBench: 1,
          registrationId: leftCand.registrationId,
          seatNumber: leftCand.seatNumber,
          prnNumber: leftCand.prnNumber,
          studentName: leftCand.studentName,
          courseCode: leftCand.courseCode,
          classCode: leftCand.classCode,
          subjectCode: leftCand.subjectCode,
          subjectName: leftCand.subjectName,
          attendance: leftCand.attendance || "PRESENT",
          mainAnswerBookNum: leftCand.mainAnswerBookNum || "",
          concessionType: leftCand.concessionType,
          concessionNote: leftCand.concessionNote,
        });
      }

      // Allocate Position 2 (Right) — different subject when available
      const rightCand = nextCandidate();
      if (rightCand) {
        allocations.push({
          benchNumber: bench,
          positionOnBench: 2,
          registrationId: rightCand.registrationId,
          seatNumber: rightCand.seatNumber,
          prnNumber: rightCand.prnNumber,
          studentName: rightCand.studentName,
          courseCode: rightCand.courseCode,
          classCode: rightCand.classCode,
          subjectCode: rightCand.subjectCode,
          subjectName: rightCand.subjectName,
          attendance: rightCand.attendance || "PRESENT",
          mainAnswerBookNum: rightCand.mainAnswerBookNum || "",
          concessionType: rightCand.concessionType,
          concessionNote: rightCand.concessionNote,
        });
      }

      if (leftCand == null && rightCand == null) break;
      if (remainingCount() === 0) break;
    }

    if (allocations.length > 0) {
      // Compute summary
      const subMap: Record<string, number> = {};
      allocations.forEach((a) => {
        subMap[a.subjectCode] = (subMap[a.subjectCode] || 0) + 1;
      });

      generatedBlocks.push({
        blockNumber: currentBlockNum++,
        classroomId: room.id,
        roomNumber: room.roomNumber,
        totalAllocated: allocations.length,
        maxCapacity: room.benchCount * room.studentsPerBench,
        allocations,
        subjectSummary: Object.entries(subMap).map(([subjectCode, count]) => ({ subjectCode, count })),
      });
    }
  }

  const unallocated: StudentCandidate[] = [];
  pools.forEach((list, i) => {
    unallocated.push(...list.slice(cursors[i]));
  });
  return { blocks: generatedBlocks, unallocated };
}
