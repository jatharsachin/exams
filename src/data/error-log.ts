// src/data/error-log.ts
/**
 * Error log (X6).
 *
 * Captures uncaught errors and unhandled promise rejections into a small
 * ring buffer (200 entries) in localStorage, so a clerk can open
 * Masters → Error Log and send ONE copyable diagnostic block to support.
 * Nothing is sent anywhere automatically.
 */

export type ErrorKind = "error" | "unhandledrejection" | "worker" | "manual";

export interface ErrorLogEntry {
  id: string;
  at: string;
  kind: ErrorKind;
  message: string;
  stack?: string;
  source?: string;
  url?: string;
  userAgent?: string;
}

export const ERROR_LOG_KEY = "sppu_ems_error_log";
export const ERROR_LOG_LIMIT = 200;

/** Minimal Storage surface (localStorage in the app, a fake in tests). */
export interface LogStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function storageOrDefault(storage?: LogStorage): LogStorage | null {
  if (storage) return storage;
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function readErrorLog(storage?: LogStorage): ErrorLogEntry[] {
  const target = storageOrDefault(storage);
  if (!target) return [];
  try {
    const raw = target.getItem(ERROR_LOG_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as ErrorLogEntry[]) : [];
  } catch {
    return [];
  }
}

function writeErrorLog(entries: ErrorLogEntry[], storage?: LogStorage): void {
  const target = storageOrDefault(storage);
  if (!target) return;
  try {
    target.setItem(ERROR_LOG_KEY, JSON.stringify(entries.slice(0, ERROR_LOG_LIMIT)));
  } catch {
    /* storage full or blocked */
  }
}

export function clearErrorLog(storage?: LogStorage): void {
  storageOrDefault(storage)?.removeItem(ERROR_LOG_KEY);
}

let counter = 0;

export interface RecordErrorInput {
  kind?: ErrorKind;
  message: string;
  stack?: string;
  source?: string;
  url?: string;
  storage?: LogStorage;
  userAgent?: string;
  at?: string;
}

/** Appends one entry (newest first) and trims to the ring-buffer limit. */
export function recordError(input: RecordErrorInput): ErrorLogEntry {
  const entry: ErrorLogEntry = {
    id: `${Date.now().toString(36)}-${(counter++).toString(36)}`,
    at: input.at ?? new Date().toISOString(),
    kind: input.kind ?? "manual",
    message: input.message || "(no message)",
    stack: input.stack,
    source: input.source,
    url:
      input.url ??
      (typeof window !== "undefined" ? window.location?.href : undefined),
    userAgent:
      input.userAgent ??
      (typeof navigator !== "undefined" ? navigator.userAgent : undefined),
  };
  writeErrorLog([entry, ...readErrorLog(input.storage)], input.storage);
  return entry;
}

export interface ErrorEventTarget {
  addEventListener(type: string, listener: (event: unknown) => void): void;
  removeEventListener(type: string, listener: (event: unknown) => void): void;
}

/**
 * Installs global error capture. Returns the cleanup function.
 * Safe to call once from a client effect.
 */
export function installErrorLogging(
  options: { storage?: LogStorage; target?: ErrorEventTarget } = {}
): () => void {
  const target =
    options.target ??
    (typeof window !== "undefined" ? (window as unknown as ErrorEventTarget) : undefined);
  if (!target) return () => undefined;

  const onError = (event: unknown) => {
    const e = event as ErrorEvent;
    recordError({
      kind: "error",
      message: e.message ?? String(e.error ?? "Uncaught error"),
      stack: e.error instanceof Error ? e.error.stack : undefined,
      source: e.filename ? `${e.filename}:${e.lineno ?? 0}:${e.colno ?? 0}` : undefined,
      storage: options.storage,
    });
  };
  const onRejection = (event: unknown) => {
    const e = event as PromiseRejectionEvent;
    const reason = e.reason;
    recordError({
      kind: "unhandledrejection",
      message:
        reason instanceof Error
          ? reason.message
          : typeof reason === "string"
            ? reason
            : JSON.stringify(reason ?? "Unhandled rejection"),
      stack: reason instanceof Error ? reason.stack : undefined,
      storage: options.storage,
    });
  };

  target.addEventListener("error", onError);
  target.addEventListener("unhandledrejection", onRejection);
  return () => {
    target.removeEventListener("error", onError);
    target.removeEventListener("unhandledrejection", onRejection);
  };
}

export interface DiagnosticsContext {
  appVersion?: string;
  schemaVersion?: number;
  activeDatabase?: string;
  role?: string;
}

/** One copyable block for support. */
export function errorDiagnostics(
  entries: ErrorLogEntry[],
  context: DiagnosticsContext = {}
): string {
  const lines: string[] = [];
  lines.push("SPPU EMS diagnostics");
  lines.push(`Generated: ${new Date().toISOString()}`);
  if (context.appVersion) lines.push(`App: ${context.appVersion}`);
  if (context.schemaVersion !== undefined) lines.push(`Schema: v${context.schemaVersion}`);
  if (context.activeDatabase) lines.push(`Database: ${context.activeDatabase}`);
  if (context.role) lines.push(`Role: ${context.role}`);
  lines.push(`Browser: ${entries[0]?.userAgent ?? (typeof navigator !== "undefined" ? navigator.userAgent : "unknown")}`);
  lines.push(`Errors: ${entries.length}`);
  lines.push("");
  entries.forEach((entry, i) => {
    lines.push(`#${i + 1} [${entry.kind}] ${entry.at}`);
    lines.push(`  ${entry.message}`);
    if (entry.source) lines.push(`  at ${entry.source}`);
    if (entry.url) lines.push(`  page ${entry.url}`);
    if (entry.stack) {
      for (const line of entry.stack.split("\n").slice(0, 8)) lines.push(`  ${line.trim()}`);
    }
    lines.push("");
  });
  return lines.join("\n");
}
