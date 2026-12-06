// src/components/LockScreen.tsx
"use client";

/**
 * PIN lock screen. Accounts ship without a PIN; the first sign-in (or an
 * admin reset) forces the operator to choose one. Five wrong attempts lock
 * that username for five minutes. No default PIN is displayed or shipped.
 */

import React, { useEffect, useState } from "react";
import { Lock, User, ShieldAlert, KeyRound } from "lucide-react";
import CollegeLogo from "./CollegeLogo";
import SPPULogo from "./SPPULogo";
import {
  activateSession,
  getUsers,
  login,
  ROLE_LABELS,
  Session,
  setPin as savePin,
  UserRecord,
} from "@/lib/auth";

interface Props {
  onUnlocked: (session: Session) => void;
}

type PendingPin =
  | { kind: "setup"; user: UserRecord }
  | { kind: "change"; user: UserRecord; session: Session };

function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export default function LockScreen({ onUnlocked }: Props) {
  const [username, setUsername] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [users] = useState(getUsers);
  const [busy, setBusy] = useState(false);
  const [lockedUntil, setLockedUntil] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [pending, setPending] = useState<PendingPin | null>(null);
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");

  // Live countdown while locked.
  useEffect(() => {
    if (lockedUntil <= Date.now()) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [lockedUntil]);

  const lockRemaining = Math.max(0, lockedUntil - now);
  const isLocked = lockRemaining > 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await login(username, pin);
      switch (result.status) {
        case "ok":
          onUnlocked(result.session);
          break;
        case "setup":
          setPending({ kind: "setup", user: result.user });
          setPin("");
          break;
        case "change-pin":
          setPending({ kind: "change", user: result.user, session: result.session });
          setPin("");
          break;
        case "locked":
          setLockedUntil(result.lockedUntil);
          setError("Too many wrong attempts. This user is locked for 5 minutes.");
          break;
        default:
          setError("Invalid username or PIN. Try again.");
      }
    } finally {
      setBusy(false);
    }
  };

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pending || busy) return;
    setError("");
    if (newPin.trim().length < 4) {
      setError("PIN must be at least 4 characters.");
      return;
    }
    if (newPin !== confirmPin) {
      setError("PIN and confirmation do not match.");
      return;
    }
    setBusy(true);
    try {
      const ok = await savePin(pending.user.id, newPin);
      if (!ok) {
        setError("Could not save the new PIN. Try again.");
        return;
      }
      if (pending.kind === "change") {
        activateSession(pending.session);
        onUnlocked(pending.session);
        return;
      }
      // Setup: sign in again with the freshly chosen PIN.
      const result = await login(pending.user.username, newPin);
      if (result.status === "ok") onUnlocked(result.session);
      else if (result.status === "change-pin") {
        activateSession(result.session);
        onUnlocked(result.session);
      } else {
        setError("PIN saved, but sign-in failed. Enter it on the login screen.");
        setPending(null);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-brand-50/80 backdrop-blur-md p-4">
      <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl p-8 space-y-6 animate-fadeIn">
        <div className="text-center space-y-2">
          <div className="flex items-center justify-center -space-x-2">
            <CollegeLogo size={44} />
            <SPPULogo size={38} />
          </div>
          <h1 className="text-lg font-black text-navy-900 tracking-tight">
            Exam Management
          </h1>
          <p className="text-[11px] font-semibold text-slate-500">
            B.J. College, Ale • Savitribai Phule Pune University Affiliated • Center 0234
          </p>
        </div>

        <div className="p-3 rounded-xl bg-brand-50 border border-brand-200 flex items-center gap-2 justify-center text-brand-800">
          {pending ? <KeyRound size={15} /> : <Lock size={15} />}
          <span className="text-xs font-black uppercase tracking-wider">
            {pending
              ? pending.kind === "setup"
                ? "Choose your PIN"
                : "PIN change required"
              : "Sign in to start the session"}
          </span>
        </div>

        {pending ? (
          <form onSubmit={handlePinSubmit} className="space-y-3">
            <p className="text-[11px] text-slate-500 font-medium">
              Signed in as <strong>{pending.user.name}</strong> ({ROLE_LABELS[pending.user.role]}).
              {pending.kind === "setup"
                ? " This account has no PIN yet."
                : " This PIN was reset and must be replaced."}
            </p>
            <label className="block">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                New PIN (min 4 characters)
              </span>
              <input
                type="password"
                inputMode="numeric"
                autoComplete="new-password"
                value={newPin}
                onChange={(e) => setNewPin(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-mono font-bold tracking-widest outline-none focus:border-brand-600"
              />
            </label>
            <label className="block">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                Confirm PIN
              </span>
              <input
                type="password"
                inputMode="numeric"
                autoComplete="new-password"
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-mono font-bold tracking-widest outline-none focus:border-brand-600"
              />
            </label>
            {error && <p className="text-xs font-bold text-rose-600">{error}</p>}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setPending(null);
                  setNewPin("");
                  setConfirmPin("");
                  setError("");
                }}
                className="px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={busy || newPin.length < 4 || newPin !== confirmPin}
                className="flex-1 py-2.5 rounded-xl bg-brand-700 hover:bg-brand-800 disabled:opacity-40 text-white text-xs font-black transition"
              >
                {pending.kind === "setup" ? "Set PIN & sign in" : "Change PIN & sign in"}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            <label className="block">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                User
              </span>
              <div className="relative">
                <User size={14} className="absolute left-3 top-3 text-slate-400" />
                <select
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-bold outline-none focus:border-brand-600"
                >
                  <option value="">— Choose user —</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.username}>
                      {u.name} ({ROLE_LABELS[u.role]})
                    </option>
                  ))}
                </select>
              </div>
            </label>
            <label className="block">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                PIN
              </span>
              <input
                type="password"
                inputMode="numeric"
                autoComplete="off"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="Enter PIN"
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-mono font-bold tracking-widest outline-none focus:border-brand-600"
              />
            </label>
            {isLocked && (
              <p className="text-xs font-bold text-amber-700 flex items-center gap-1.5">
                <ShieldAlert size={13} />
                Locked. Try again in {formatCountdown(lockRemaining)}.
              </p>
            )}
            {error && <p className="text-xs font-bold text-rose-600">{error}</p>}
            <button
              type="submit"
              disabled={!username || pin.length < 1 || busy || isLocked}
              className="w-full py-2.5 rounded-xl bg-brand-700 hover:bg-brand-800 disabled:opacity-40 text-white text-xs font-black transition"
            >
              {busy ? "Checking…" : "Unlock"}
            </button>
          </form>
        )}

        <p className="text-[10px] text-slate-400 text-center leading-relaxed">
          First sign-in sets your PIN. Forgotten PIN? Ask the Administrator to
          reset it from Settings → User PINs.
        </p>
      </div>
    </div>
  );
}
