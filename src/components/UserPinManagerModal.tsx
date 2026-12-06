// src/components/UserPinManagerModal.tsx
"use client";

/**
 * Administrator-only PIN manager. Resetting a PIN clears the stored hash so
 * the user must choose a new PIN at their next sign-in (they are never
 * silently locked out).
 */

import React, { useEffect, useState } from "react";
import { KeyRound, ShieldCheck, X, RotateCcw } from "lucide-react";
import {
  getUsers,
  resetUserPin,
  ROLE_LABELS,
  UserRecord,
} from "@/lib/auth";

interface Props {
  isOpen: boolean;
  currentUserId?: string;
  onClose: () => void;
}

export default function UserPinManagerModal({
  isOpen,
  currentUserId,
  onClose,
}: Props) {
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (isOpen) {
      setUsers(getUsers());
      setConfirmingId(null);
      setNotice("");
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleReset = (user: UserRecord) => {
    if (resetUserPin(user.id)) {
      setUsers(getUsers());
      setNotice(
        `${user.username}: PIN cleared. The user must set a new PIN at next sign-in.`
      );
    }
    setConfirmingId(null);
  };

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-2xl p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-brand-50 text-brand-700 border border-brand-200">
              <KeyRound size={16} />
            </span>
            <div>
              <h2 className="text-sm font-black text-navy-900">User PINs</h2>
              <p className="text-[11px] text-slate-500">
                Reset a PIN if an operator forgets it. No default PIN is shipped.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:bg-slate-100"
            aria-label="Close"
          >
            <X size={15} />
          </button>
        </div>

        <div className="rounded-xl border border-slate-200 overflow-hidden">
          {users.map((user) => (
            <div
              key={user.id}
              className="flex items-center justify-between gap-3 px-3 py-2.5 border-b border-slate-100 last:border-b-0"
            >
              <div className="min-w-0">
                <p className="text-xs font-bold text-navy-900 truncate">
                  {user.username}
                  {user.id === currentUserId && (
                    <span className="ml-1.5 text-[9px] font-black uppercase text-brand-700">
                      (you)
                    </span>
                  )}
                </p>
                <p className="text-[10px] text-slate-400 truncate">
                  {user.name} · {ROLE_LABELS[user.role]}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span
                  className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase border ${
                    user.pinHash
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : "bg-amber-50 text-amber-700 border-amber-200"
                  }`}
                >
                  {user.pinHash ? (
                    <span className="flex items-center gap-1">
                      <ShieldCheck size={10} /> Set
                    </span>
                  ) : (
                    "Setup pending"
                  )}
                </span>
                {confirmingId === user.id ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setConfirmingId(null)}
                      autoFocus
                      className="px-2 py-1 rounded-lg border border-slate-200 text-[10px] font-bold text-slate-600 hover:bg-slate-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReset(user)}
                      className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[10px] font-black hover:bg-rose-700"
                    >
                      Confirm reset
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmingId(user.id)}
                    className="flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 text-[10px] font-bold text-slate-600 hover:bg-slate-50"
                  >
                    <RotateCcw size={10} />
                    Reset PIN
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {notice && (
          <p className="text-[11px] font-semibold text-brand-800 bg-brand-50 border border-brand-200 rounded-xl px-3 py-2">
            {notice}
          </p>
        )}

        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-xl bg-brand-700 hover:bg-brand-800 text-white text-xs font-bold"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
