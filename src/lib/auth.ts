// src/lib/auth.ts
/**
 * Local user accounts + PIN lock for the examination cell.
 *
 * Single-operator client build: accounts and PINs live in localStorage and
 * the PIN is a keyed FNV digest (a lock-screen deterrent, NOT a security
 * boundary — real access control needs the server build). Roles still gate
 * every destructive action in the UI so an accidental click by the wrong
 * operator is impossible.
 *
 * Default accounts (change the PINs after first sign-in):
 *   admin       / 1234   — Administrator (everything)
 *   bhosale     / 2345   — Smt. Asha Bhosale, Exam Clerk
 *   supervisor  / 0000   — Junior Supervisor (attendance only)
 */

export type UserRole = "ADMIN" | "CLERK" | "SUPERVISOR";
import { notifySessionChanged } from "./session-store";
export interface UserRecord {
  id: string;
  username: string;
  name: string;
  role: UserRole;
  pinHash: string;
  salt: string;
}

export interface Session {
  userId: string;
  username: string;
  name: string;
  role: UserRole;
  at: string;
}

const USERS_KEY = "sppu_ems_users";
export const SESSION_KEY = "sppu_ems_session";

export const ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: "Administrator",
  CLERK: "Exam Clerk",
  SUPERVISOR: "Junior Supervisor",
};

/** FNV-1a digest — fast, deterministic, good enough for a local lock screen. */
export function hashPin(pin: string, salt: string): string {
  const text = `${salt}::${pin.trim()}`;
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `h${(hash >>> 0).toString(36)}${text.length.toString(36)}`;
}

function makeUser(
  id: string,
  username: string,
  name: string,
  role: UserRole,
  pin: string
): UserRecord {
  const salt = `salt-${id}`;
  return { id, username, name, role, salt, pinHash: hashPin(pin, salt) };
}

export function defaultUsers(): UserRecord[] {
  return [
    makeUser("u-admin", "admin", "Administrator", "ADMIN", "1234"),
    makeUser("u-clerk", "bhosale", "Smt. Asha Bhosale", "CLERK", "2345"),
    makeUser("u-sup", "supervisor", "Junior Supervisor", "SUPERVISOR", "0000"),
  ];
}

/** Reads stored users, seeding the defaults on first run. */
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

/** Verifies a PIN; returns the session on success, null otherwise. */
export function login(username: string, pin: string): Session | null {
  const user = getUsers().find(
    (u) => u.username.toLowerCase() === username.trim().toLowerCase()
  );
  if (!user) return null;
  if (hashPin(pin, user.salt) !== user.pinHash) return null;

  const session: Session = {
    userId: user.id,
    username: user.username,
    name: user.name,
    role: user.role,
    at: new Date().toISOString(),
  };
  try {
    window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    /* session storage unavailable — still return the session */
  }
  notifySessionChanged();
  return session;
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

/** Changes a user's PIN (records the audit trail in the caller). */
export function changePin(userId: string, newPin: string): boolean {
  const users = getUsers();
  const idx = users.findIndex((u) => u.id === userId);
  if (idx < 0 || newPin.trim().length < 4) return false;
  users[idx] = { ...users[idx], pinHash: hashPin(newPin, users[idx].salt) };
  window.localStorage.setItem(USERS_KEY, JSON.stringify(users));
  return true;
}

export type Permission =
  | "masters"
  | "backup"
  | "delete"
  | "attendance"
  | "financials"
  | "audit-clear"
  | "orders";

/**
 * Permission matrix. Supervisor can only take attendance and view seating /
 * reports; every destructive or financial action needs Clerk or Admin.
 */
const PERMISSIONS: Record<Permission, UserRole[]> = {
  masters: ["ADMIN", "CLERK"],
  backup: ["ADMIN", "CLERK"],
  delete: ["ADMIN", "CLERK"],
  attendance: ["ADMIN", "CLERK", "SUPERVISOR"],
  financials: ["ADMIN", "CLERK"],
  "audit-clear": ["ADMIN"],
  orders: ["ADMIN", "CLERK"],
};

export function can(session: Session | null, permission: Permission): boolean {
  if (!session) return false;
  return PERMISSIONS[permission].includes(session.role);
}
