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

  // Divide into two streams (Left Stream A and Right Stream B)
  const streamA: StudentCandidate[] = [];
  const streamB: StudentCandidate[] = [];

  let toggle = true;
  for (const [, candidates] of sortedSubjects) {
    for (const cand of candidates) {
      if (toggle) streamA.push(cand);
      else streamB.push(cand);
      toggle = !toggle;
    }
  }

  const generatedBlocks: GeneratedBlock[] = [];
  let currentBlockNum = startBlockNumber;

  for (const room of rooms) {
    if (streamA.length === 0 && streamB.length === 0) break;

    const allocations: BenchSeat[] = [];
    const benchCount = room.benchCount;

    for (let bench = 1; bench <= benchCount; bench++) {
      // Allocate Position 1 (Left)
      const leftCand = streamA.shift() || streamB.shift();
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

      // Allocate Position 2 (Right)
      const rightCand = streamB.shift() || streamA.shift();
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

      if (streamA.length === 0 && streamB.length === 0) break;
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

  const unallocated = [...streamA, ...streamB];
  return { blocks: generatedBlocks, unallocated };
}
