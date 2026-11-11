// src/lib/session-store.ts
/**
 * External store for the signed-in session.
 *
 * The session lives in sessionStorage, i.e. OUTSIDE React. Reading it inside
 * a `useState` initialiser made the server render the LockScreen while the
 * client rendered the dashboard — a hydration mismatch on every reload.
 *
 * `useSyncExternalStore` is the React-sanctioned way to read an external
 * store: the server snapshot is used for SSR and the first client render, and
 * React re-renders (without a hydration error) as soon as the real client
 * snapshot differs.
 */

import { SESSION_KEY, Session } from "./auth";

const listeners = new Set<() => void>();

function emit(): void {
  listeners.forEach((l) => l());
}

/** Called by login/logout so React re-reads the store. */
export function notifySessionChanged(): void {
  emit();
}

export function subscribeSession(callback: () => void): () => void {
  listeners.add(callback);
  // A second tab signing out must also update this tab.
  const onStorage = (e: StorageEvent) => {
    if (e.key === SESSION_KEY) callback();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(callback);
    window.removeEventListener("storage", onStorage);
  };
}

/** Client snapshot — the raw session JSON (stable string). */
export function getSessionSnapshot(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.sessionStorage.getItem(SESSION_KEY) ?? "";
  } catch {
    return "";
  }
}

/** Server snapshot — always empty (no session on the server). */
export function getServerSessionSnapshot(): string {
  return "";
}

/** Parses the snapshot into a Session (null when signed out). */
export function parseSession(snapshot: string): Session | null {
  if (!snapshot) return null;
  try {
    const parsed = JSON.parse(snapshot) as Session;
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}
