// src/lib/qp-ab-balance.ts
/**
 * Question-paper (QP) and answer-book (AB) balancing for one exam session.
 *
 * At the end of every paper the strong room and the Junior Supervisor must
 * agree on where every QP packet and every answer book went:
 *
 *   QP: received = opened (one per candidate) + returned (unopened) + spare
 *   AB: issued   = used (collected) + spoiled + returned (unused)
 *
 * Anything left over or missing is a variance that must be written down and
 * countersigned before the session is closed. Pure: no storage, no UI.
 */

export interface SessionKitCounts {
  subjectCode: string;
  /** Candidates seated for this paper. */
  candidates: number;
  /** QPs received from the university / strong room. */
  qpReceived: number;
  /** QP packets opened for the candidates. */
  qpOpened: number;
  /** Unopened QPs returned to the strong room. */
  qpReturned: number;
  /** Spare QPs kept sealed for emergencies. */
  qpSpare: number;
  /** Answer books handed to the block (by serial). */
  abIssued: number;
  /** Answer books collected from the candidates. */
  abUsed: number;
  /** Damaged / cancelled answer books (kept, not destroyed). */
  abSpoiled: number;
  /** Unused answer books returned to the strong room. */
  abReturned: number;
}

export interface SessionKitBalance {
  subjectCode: string;
  /** opened + returned + spare */
  qpAccounted: number;
  /** received − accounted (positive = short, negative = excess) */
  qpVariance: number;
  /** used + spoiled + returned */
  abAccounted: number;
  /** issued − accounted (positive = missing, negative = extra) */
  abVariance: number;
  /** True when both accounts balance and no count is negative. */
  ok: boolean;
  findings: string[];
}

function isNegative(value: number): boolean {
  return Number.isFinite(value) && value < 0;
}

export function balanceSessionKit(counts: SessionKitCounts): SessionKitBalance {
  const {
    subjectCode,
    candidates,
    qpReceived,
    qpOpened,
    qpReturned,
    qpSpare,
    abIssued,
    abUsed,
    abSpoiled,
    abReturned,
  } = counts;

  const qpAccounted = qpOpened + qpReturned + qpSpare;
  const qpVariance = qpReceived - qpAccounted;
  const abAccounted = abUsed + abSpoiled + abReturned;
  const abVariance = abIssued - abAccounted;

  const findings: string[] = [];
  if (qpVariance > 0) findings.push(`${qpVariance} question paper(s) received but not accounted for`);
  if (qpVariance < 0) findings.push(`${-qpVariance} more QPs accounted than received`);
  if (abVariance > 0) findings.push(`${abVariance} answer book(s) issued but not collected/returned`);
  if (abVariance < 0) findings.push(`${-abVariance} more answer books accounted than issued`);
  if (qpOpened !== candidates) findings.push(`QP opened ${qpOpened} ≠ candidates ${candidates}`);
  if (abUsed > abIssued) findings.push(`Answer books collected ${abUsed} exceed issued ${abIssued}`);

  const negatives = [
    ["QP received", qpReceived],
    ["QP opened", qpOpened],
    ["QP returned", qpReturned],
    ["QP spare", qpSpare],
    ["AB issued", abIssued],
    ["AB used", abUsed],
    ["AB spoiled", abSpoiled],
    ["AB returned", abReturned],
  ].filter(([, value]) => isNegative(Number(value)));
  for (const [label] of negatives) findings.push(`${label} cannot be negative`);

  return {
    subjectCode,
    qpAccounted,
    qpVariance,
    abAccounted,
    abVariance,
    ok: findings.length === 0,
    findings,
  };
}
