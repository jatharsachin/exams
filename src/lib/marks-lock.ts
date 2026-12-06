// src/lib/marks-lock.ts
/**
 * Marks lock workflow (pure helpers).
 *
 * A marks row is keyed by (seat number, subject code) — never by seat alone,
 * because one candidate can appear for several papers. Locked rows are
 * "submitted to the SPPU portal": they must not be edited or deleted until a
 * clerk explicitly unlocks them, and every refusal is visible to the caller.
 */

export interface LockableMark {
  seatNo: string;
  subjectCode: string;
  isLocked: boolean;
}

export function markKey(mark: Pick<LockableMark, "seatNo" | "subjectCode">): string {
  return `${mark.seatNo.trim()}|${mark.subjectCode.trim().toUpperCase()}`;
}

export function findMark<T extends LockableMark>(
  marks: readonly T[],
  seatNo: string,
  subjectCode: string
): T | undefined {
  const key = markKey({ seatNo, subjectCode });
  return marks.find((mark) => markKey(mark) === key);
}

export function isMarkLocked(
  marks: readonly LockableMark[],
  seatNo: string,
  subjectCode: string
): boolean {
  return !!findMark(marks, seatNo, subjectCode)?.isLocked;
}

export interface MarkPatchResult<T> {
  marks: T[];
  /** True when the row was found, unlocked and patched. */
  changed: boolean;
  /** True when the row exists but is locked. */
  blocked: boolean;
}

/** Applies `patch` only when the row exists and is not locked. */
export function patchUnlockedMark<T extends LockableMark>(
  marks: readonly T[],
  seatNo: string,
  subjectCode: string,
  patch: (mark: T) => T
): MarkPatchResult<T> {
  const key = markKey({ seatNo, subjectCode });
  let changed = false;
  let blocked = false;
  const next = marks.map((mark) => {
    if (markKey(mark) !== key) return mark;
    if (mark.isLocked) {
      blocked = true;
      return mark;
    }
    changed = true;
    return patch(mark);
  });
  return { marks: next, changed, blocked };
}

export interface MarkLockResult<T> {
  marks: T[];
  found: boolean;
  locked: boolean;
}

export function toggleMarkLock<T extends LockableMark>(
  marks: readonly T[],
  seatNo: string,
  subjectCode: string
): MarkLockResult<T> {
  const key = markKey({ seatNo, subjectCode });
  let found = false;
  let locked = false;
  const next = marks.map((mark) => {
    if (markKey(mark) !== key) return mark;
    found = true;
    locked = !mark.isLocked;
    return { ...mark, isLocked: locked };
  });
  return { marks: next as T[], found, locked };
}
