// src/components/LockScreen.tsx
"use client";

/**
 * PIN lock screen — shown on load when no session exists.
 * Pick a user, enter the PIN, start the day. PINs are stored locally;
 * defaults are on the screen for first sign-in (change them afterwards).
 */

import React, { useState } from "react";
import { Lock, User } from "lucide-react";
import CollegeLogo from "./CollegeLogo";
import SPPULogo from "./SPPULogo";
import { getUsers, login, ROLE_LABELS, Session } from "@/lib/auth";

interface Props {
  onUnlocked: (session: Session) => void;
}

export default function LockScreen({ onUnlocked }: Props) {
  const [username, setUsername] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [users] = useState(getUsers);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const session = login(username, pin);
    if (!session) {
      setError("Invalid username or PIN. Try again.");
      return;
    }
    onUnlocked(session);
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
          <Lock size={15} />
          <span className="text-xs font-black uppercase tracking-wider">
            Sign in to start the session
          </span>
        </div>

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
          {error && (
            <p className="text-xs font-bold text-rose-600">{error}</p>
          )}
          <button
            type="submit"
            disabled={!username || pin.length < 4}
            className="w-full py-2.5 rounded-xl bg-brand-700 hover:bg-brand-800 disabled:opacity-40 text-white text-xs font-black transition"
          >
            Unlock
          </button>
        </form>

        <p className="text-[10px] text-slate-400 text-center leading-relaxed">
          First sign-in defaults: admin / 1234 · bhosale / 2345 · supervisor /
          0000. Change them from Masters → Database after logging in.
        </p>
      </div>
    </div>
  );
}
