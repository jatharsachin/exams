// src/lib/print-stamp-store.ts
/**
 * External store for the "printed on" stamp.
 *
 * The stamp is stamped at the exact moment printing starts. Keeping it in an
 * external store (instead of a `useState(() => new Date())` initialiser)
 * keeps the server and client markup identical, so React never reports a
 * hydration mismatch.
 */

const listeners = new Set<() => void>();
let stamp = "";

export function subscribePrintStamp(callback: () => void): () => void {
  listeners.add(callback);
  return () => {
    listeners.delete(callback);
  };
}

/** Client snapshot — the stamp text (empty until the first print). */
export function getPrintStampSnapshot(): string {
  return stamp;
}

/** Server snapshot — always empty, so SSR and the first client render match. */
export function getServerPrintStampSnapshot(): string {
  return "";
}

/** Sets the stamp and notifies React (called on `beforeprint`). */
export function setPrintStamp(next: string): void {
  if (stamp === next) return;
  stamp = next;
  listeners.forEach((l) => l());
}
