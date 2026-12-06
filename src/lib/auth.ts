// src/lib/auth.ts
/**
 * Local user accounts + PIN lock for the examination cell.
 *
 * Accounts and PIN hashes live in localStorage; the PIN is a salted
 * PBKDF2-SHA256 digest (100k iterations). This is still a local lock screen,
 * not a server security boundary, but no default PIN is shipped: a fresh
 * install has accounts without a PIN and the first sign-in forces the
 * operator to choose one.
 *
 * Existing installations are never locked out:
 *   - stored users are read exactly as they are,
 *   - a legacy hash is verified with the old algorithm and transparently
 *     re-hashed with a new random salt on the next successful login.
 */

import { notifySessionChanged } from "./session-store";

export type UserRole =
  | "PRINCIPAL"
  | "CEO"
  | "EXAM_CLERK"
  | "HOD"
  | "TEACHER"
  | "SUPERVISOR"
  | "ACCOUNTS"
  // Legacy roles from older installs: still readable, never rewritten.
  | "ADMIN"
  | "CLERK";

export interface UserRecord {
  id: string;
  username: string;
  name: string;
  role: UserRole;
  /** "" = PIN not set yet (first run / admin reset). */
  pinHash: string;
  salt: string;
  /** Set for seeded/reset accounts: the next login must choose a new PIN. */
  mustChangePin?: boolean;
}

export interface Session {
  userId: string;
  username: string;
  name: string;
  role: UserRole;
  at: string;
}

const USERS_KEY = "sppu_ems_users";
const GUARD_KEY = "sppu_ems_login_guard";
export const SESSION_KEY = "sppu_ems_session";

const MAX_ATTEMPTS = 5;
const LOCKOUT_MS = 5 * 60 * 1000;
const PBKDF2_ITERATIONS = 100_000;

export const ROLE_LABELS: Record<UserRole, string> = {
  PRINCIPAL: "Principal",
  CEO: "College Examination Officer (CEO)",
  EXAM_CLERK: "Exam Clerk",
  HOD: "Head of Department",
  TEACHER: "Teacher",
  SUPERVISOR: "Junior Supervisor",
  ACCOUNTS: "Accounts Officer",
  ADMIN: "Administrator (legacy)",
  CLERK: "Exam Clerk (legacy)",
};

// ---------------------------------------------------------------------------
// Hashing
// ---------------------------------------------------------------------------

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Cryptographically random salt (falls back only if WebCrypto is absent). */
function randomSalt(): string {
  try {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    return toHex(bytes);
  } catch {
    return `s${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
  }
}

/** Legacy FNV-1a digest from older builds — verification only. */
function legacyHashPin(pin: string, salt: string): string {
  const text = `${salt}::${pin.trim()}`;
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `h${(hash >>> 0).toString(36)}${text.length.toString(36)}`;
}

function isLegacyHash(hash: string): boolean {
  return !!hash && !hash.startsWith("pbkdf2$") && !hash.startsWith("fnv2$");
}

/** Hashes a PIN with PBKDF2-SHA256 (or a salted fallback without WebCrypto). */
async function digestPin(pin: string, salt: string): Promise<string> {
  const normalized = pin.trim();
  if (
    typeof crypto !== "undefined" &&
    crypto.subtle &&
    typeof TextEncoder !== "undefined"
  ) {
    try {
      const key = await crypto.subtle.importKey(
        "raw",
        new TextEncoder().encode(normalized),
        "PBKDF2",
        false,
        ["deriveBits"]
      );
      const bits = await crypto.subtle.deriveBits(
        {
          name: "PBKDF2",
          salt: new TextEncoder().encode(salt),
          iterations: PBKDF2_ITERATIONS,
          hash: "SHA-256",
        },
        key,
        256
      );
      return `pbkdf2$${PBKDF2_ITERATIONS}$${toHex(new Uint8Array(bits))}`;
    } catch {
      /* fall through to the salted fallback */
    }
  }
  let hash = legacyHashPin(normalized, salt);
  for (let i = 0; i < 5000; i++) hash = legacyHashPin(hash, `${salt}:${i}`);
  return `fnv2$5000$${hash}`;
}

/** Produces a hash with a new random salt (unless a salt is supplied). */
export async function hashPin(
  pin: string,
  salt?: string
): Promise<{ hash: string; salt: string }> {
  const s = salt ?? randomSalt();
  return { hash: await digestPin(pin, s), salt: s };
}

async function verifyPin(user: UserRecord, pin: string): Promise<boolean> {
  if (isLegacyHash(user.pinHash)) {
    return legacyHashPin(pin, user.salt) === user.pinHash;
  }
  return (await digestPin(pin, user.salt)) === user.pinHash;
}

// ---------------------------------------------------------------------------
// Users
// ---------------------------------------------------------------------------

function makeUser(
  id: string,
  username: string,
  name: string,
  role: UserRole
): UserRecord {
  return {
    id,
    username,
    name,
    role,
    pinHash: "",
    salt: randomSalt(),
    mustChangePin: true,
  };
}

/** Seeded accounts carry NO PIN: first sign-in forces one to be chosen. */
export function defaultUsers(): UserRecord[] {
  return [
    makeUser("u-admin", "admin", "Administrator", "CEO"),
    makeUser("u-clerk", "clerk", "Exam Clerk", "EXAM_CLERK"),
    makeUser("u-sup", "supervisor", "Junior Supervisor", "SUPERVISOR"),
  ];
}

function saveUsers(users: UserRecord[]): void {
  try {
    window.localStorage.setItem(USERS_KEY, JSON.stringify(users));
  } catch {
    /* storage unavailable */
  }
}

/** Reads stored users; seeds the PIN-less defaults only on first run. */
export function getUsers(): UserRecord[] {
  if (typeof window === "undefined") return defaultUsers();
  try {
    const raw = window.localStorage.getItem(USERS_KEY);
    if (!raw) {
      const seed = defaultUsers();
      window.localStorage.setItem(USERS_KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw) as UserRecord[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : defaultUsers();
  } catch {
    return defaultUsers();
  }
}

// ---------------------------------------------------------------------------
// Failed-attempt lockout
// ---------------------------------------------------------------------------

interface GuardEntry {
  failures: number;
  lockedUntil: number;
}

function readGuard(): Record<string, GuardEntry> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(GUARD_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, GuardEntry>) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function saveGuard(guard: Record<string, GuardEntry>): void {
  try {
    window.localStorage.setItem(GUARD_KEY, JSON.stringify(guard));
  } catch {
    /* ignore */
  }
}

/** Milliseconds left before this username may try again (0 = unlocked). */
export function msUntilUnlock(username: string): number {
  const entry = readGuard()[username.trim().toLowerCase()];
  if (!entry) return 0;
  return Math.max(0, entry.lockedUntil - Date.now());
}

function registerFailure(username: string): number {
  const key = username.trim().toLowerCase();
  const guard = readGuard();
  const entry = guard[key] ?? { failures: 0, lockedUntil: 0 };
  entry.failures += 1;
  if (entry.failures >= MAX_ATTEMPTS) {
    entry.lockedUntil = Date.now() + LOCKOUT_MS;
    entry.failures = 0;
  }
  guard[key] = entry;
  saveGuard(guard);
  return entry.lockedUntil;
}

function clearFailures(username: string): void {
  const key = username.trim().toLowerCase();
  const guard = readGuard();
  if (guard[key]) {
    delete guard[key];
    saveGuard(guard);
  }
}

// ---------------------------------------------------------------------------
// Login
// ---------------------------------------------------------------------------

export type LoginResult =
  | { status: "ok"; session: Session }
  | { status: "setup"; user: UserRecord }
  | { status: "change-pin"; user: UserRecord; session: Session }
  | { status: "invalid" }
  | { status: "locked"; lockedUntil: number };

function makeSession(user: UserRecord): Session {
  return {
    userId: user.id,
    username: user.username,
    name: user.name,
    role: user.role,
    at: new Date().toISOString(),
  };
}

/** Stores the session and tells React about it (call after any PIN change). */
export function activateSession(session: Session): void {
  try {
    window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    /* session storage unavailable */
  }
  notifySessionChanged();
}

/** Verifies a PIN. Legacy hashes are upgraded in place after success. */
export async function login(username: string, pin: string): Promise<LoginResult> {
  const users = getUsers();
  const idx = users.findIndex(
    (u) => u.username.toLowerCase() === username.trim().toLowerCase()
  );
  if (idx < 0) return { status: "invalid" };

  const user = users[idx];
  const lockedUntil = readGuard()[user.username.toLowerCase()]?.lockedUntil ?? 0;
  if (lockedUntil > Date.now()) return { status: "locked", lockedUntil };

  if (!user.pinHash) return { status: "setup", user };

  const valid = await verifyPin(user, pin);
  if (!valid) {
    const nextLock = registerFailure(user.username);
    return nextLock > Date.now()
      ? { status: "locked", lockedUntil: nextLock }
      : { status: "invalid" };
  }
  clearFailures(user.username);

  // Transparent upgrade: same PIN, new random salt + strong hash.
  let upgraded = user;
  if (isLegacyHash(user.pinHash)) {
    const { hash, salt } = await hashPin(pin);
    upgraded = {
      ...user,
      pinHash: hash,
      salt,
      mustChangePin:
        user.mustChangePin || user.salt.startsWith("salt-u-"), // old seeded accounts
    };
    users[idx] = upgraded;
    saveUsers(users);
  }

  const session = makeSession(upgraded);
  if (upgraded.mustChangePin) {
    // Do NOT activate the session yet: the PIN change screen must finish first.
    return { status: "change-pin", user: upgraded, session };
  }
  activateSession(session);
  return { status: "ok", session };
}

export function logout(): void {
  try {
    window.sessionStorage.removeItem(SESSION_KEY);
  } catch {
    /* ignore */
  }
  notifySessionChanged();
}

export function currentSession(): Session | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// PIN management
// ---------------------------------------------------------------------------

/** Sets a PIN (first run or change). Returns false for a too-short PIN. */
export async function setPin(userId: string, newPin: string): Promise<boolean> {
  if (newPin.trim().length < 4) return false;
  const users = getUsers();
  const idx = users.findIndex((u) => u.id === userId);
  if (idx < 0) return false;
  const { hash, salt } = await hashPin(newPin);
  users[idx] = { ...users[idx], pinHash: hash, salt, mustChangePin: false };
  saveUsers(users);
  return true;
}

/** Backwards-compatible name for setPin. */
export const changePin = setPin;

/** Admin action: clears a user's PIN so their next login must set a new one. */
export function resetUserPin(userId: string): boolean {
  const users = getUsers();
  const idx = users.findIndex((u) => u.id === userId);
  if (idx < 0) return false;
  users[idx] = {
    ...users[idx],
    pinHash: "",
    salt: randomSalt(),
    mustChangePin: true,
  };
  saveUsers(users);
  return true;
}

// ---------------------------------------------------------------------------
// Permissions
// ---------------------------------------------------------------------------

export type Permission =
  | "masters"
  | "backup"
  | "delete"
  | "attendance"
  | "financials"
  | "audit-clear"
  | "orders"
  | "marks-entry"
  | "verify"
  | "approve"
  | "unlock"
  | "results"
  | "users";

/**
 * Permission matrix across the exam-cell roles. Legacy ADMIN keeps full
 * access so an existing install is never locked out; legacy CLERK maps to an
 * exam clerk and SUPERVISOR stays attendance-only.
 */
const PERMISSIONS: Record<Permission, UserRole[]> = {
  masters: ["PRINCIPAL", "CEO", "EXAM_CLERK", "ADMIN", "CLERK"],
  backup: ["PRINCIPAL", "CEO", "EXAM_CLERK", "ADMIN", "CLERK"],
  delete: ["PRINCIPAL", "CEO", "ADMIN", "CLERK"],
  attendance: ["PRINCIPAL", "CEO", "EXAM_CLERK", "SUPERVISOR", "ADMIN", "CLERK"],
  financials: ["PRINCIPAL", "CEO", "ACCOUNTS", "ADMIN", "CLERK"],
  "audit-clear": ["PRINCIPAL", "ADMIN"],
  orders: ["PRINCIPAL", "CEO", "EXAM_CLERK", "ADMIN", "CLERK"],
  "marks-entry": ["TEACHER", "HOD", "EXAM_CLERK", "ADMIN", "CLERK"],
  verify: ["HOD", "PRINCIPAL", "CEO", "ADMIN"],
  approve: ["PRINCIPAL", "CEO", "ADMIN"],
  unlock: ["PRINCIPAL", "CEO", "ADMIN"],
  results: ["PRINCIPAL", "CEO", "EXAM_CLERK", "ADMIN", "CLERK"],
  users: ["PRINCIPAL", "CEO", "ADMIN"],
};

export function can(session: Session | null, permission: Permission): boolean {
  if (!session) return false;
  return PERMISSIONS[permission].includes(session.role);
}
