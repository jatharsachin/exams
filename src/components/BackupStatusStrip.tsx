// src/components/BackupStatusStrip.tsx
"use client";

/**
 * Thin backup-health strip under the navbar: green under 12h, amber 12-24h,
 * red over 24h (or when no backup was ever taken).
 */

import React, { useEffect, useState } from "react";
import { DatabaseBackup, ShieldCheck, ShieldAlert, ShieldX } from "lucide-react";
import { backupAgeLevel, BackupAgeLevel } from "@/lib/backup";

function ageLabel(lastBackupAt: string | null, now: Date): string {
  if (!lastBackupAt) return "No backup taken yet";
  const then = new Date(lastBackupAt);
  if (Number.isNaN(then.getTime())) return "No backup taken yet";
  const minutes = Math.max(0, Math.floor((now.getTime() - then.getTime()) / 60_000));
  if (minutes < 60) return `Last backup: ${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `Last backup: ${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `Last backup: ${days}d ${hours % 24}h ago`;
}

const STYLES: Record<
  BackupAgeLevel,
  { bar: string; icon: React.ReactNode; hint: string }
> = {
  ok: {
    bar: "bg-emerald-50 text-emerald-800 border-emerald-200",
    icon: <ShieldCheck size={13} />,
    hint: "Backup is current",
  },
  warn: {
    bar: "bg-amber-50 text-amber-900 border-amber-200",
    icon: <ShieldAlert size={13} />,
    hint: "Backup due soon",
  },
  overdue: {
    bar: "bg-rose-50 text-rose-800 border-rose-200",
    icon: <ShieldX size={13} />,
    hint: "Backup overdue",
  },
};

interface Props {
  lastBackupAt: string | null;
  folderName?: string | null;
  onBackupNow: () => void;
}

export default function BackupStatusStrip({
  lastBackupAt,
  folderName,
  onBackupNow,
}: Props) {
  // Re-render every minute so the age/colour stay truthful without a reload.
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);

  const level = backupAgeLevel(lastBackupAt, now);
  const style = STYLES[level];

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-2 px-3 sm:px-5 py-1.5 border-b text-[10px] sm:text-[11px] font-semibold print:hidden ${style.bar}`}
    >
      <div className="flex items-center gap-1.5">
        {style.icon}
        <span className="font-black uppercase tracking-wide">{style.hint}</span>
        <span className="opacity-80">·</span>
        <span>{ageLabel(lastBackupAt, now)}</span>
        <span className="hidden sm:inline opacity-70">
          · Auto-backup: {folderName ? `${folderName} (folder)` : "download"}
        </span>
      </div>
      <button
        type="button"
        onClick={onBackupNow}
        className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/70 hover:bg-white border border-current/30 font-black uppercase tracking-wide"
      >
        <DatabaseBackup size={11} />
        Backup now
      </button>
    </div>
  );
}
