// src/components/TodayStrip.tsx
"use client";

/**
 * Dashboard "Today" strip: the exam-day essentials at a glance.
 * Display only - every tile is a shortcut, it never edits data.
 */

import React from "react";
import {
  CalendarDays,
  Layers,
  Users,
  ClipboardX,
  BookOpenCheck,
  ShieldCheck,
  ShieldAlert,
  ShieldX,
} from "lucide-react";
import type { BackupAgeLevel } from "@/lib/backup";

export type TodayTarget =
  | "papers"
  | "blocks"
  | "candidates"
  | "attendance"
  | "answerbooks"
  | "backup";

interface Props {
  examDate: string;
  slot: string;
  papers: number;
  blocks: number;
  expectedCandidates: number;
  attendanceNotMarked: number;
  answerBooksPending: number;
  backupLevel: BackupAgeLevel;
  onOpen: (target: TodayTarget) => void;
}

export default function TodayStrip({
  examDate,
  slot,
  papers,
  blocks,
  expectedCandidates,
  attendanceNotMarked,
  answerBooksPending,
  backupLevel,
  onOpen,
}: Props) {
  const backupTone =
    backupLevel === "ok"
      ? "emerald"
      : backupLevel === "warn"
        ? "amber"
        : "rose";
  const BackupIcon =
    backupLevel === "ok" ? ShieldCheck : backupLevel === "warn" ? ShieldAlert : ShieldX;

  const tiles: {
    key: TodayTarget;
    label: string;
    value: string;
    hint: string;
    icon: React.ReactNode;
    tone: "brand" | "amber" | "rose" | "emerald" | "slate";
  }[] = [
    {
      key: "papers",
      label: "Papers",
      value: String(papers),
      hint: `${examDate} · ${slot.split(" ")[0]}`,
      icon: <CalendarDays size={13} />,
      tone: papers > 0 ? "brand" : "slate",
    },
    {
      key: "blocks",
      label: "Blocks",
      value: String(blocks),
      hint: "generated for today",
      icon: <Layers size={13} />,
      tone: blocks > 0 ? "brand" : "slate",
    },
    {
      key: "candidates",
      label: "Expected",
      value: expectedCandidates.toLocaleString("en-IN"),
      hint: "candidates in session",
      icon: <Users size={13} />,
      tone: "slate",
    },
    {
      key: "attendance",
      label: "Not marked",
      value: attendanceNotMarked.toLocaleString("en-IN"),
      hint: attendanceNotMarked > 0 ? "attendance pending" : "all marked",
      icon: <ClipboardX size={13} />,
      tone: attendanceNotMarked > 0 ? "rose" : "emerald",
    },
    {
      key: "answerbooks",
      label: "Answer books",
      value: answerBooksPending.toLocaleString("en-IN"),
      hint: "barcodes pending",
      icon: <BookOpenCheck size={13} />,
      tone: answerBooksPending > 0 ? "amber" : "emerald",
    },
    {
      key: "backup",
      label: "Backup",
      value: backupLevel === "ok" ? "Current" : backupLevel === "warn" ? "Due" : "Overdue",
      hint: "click to back up now",
      icon: <BackupIcon size={13} />,
      tone: backupTone,
    },
  ];

  const toneClasses: Record<string, string> = {
    brand: "border-brand-200 bg-brand-50/60 text-brand-800 hover:bg-brand-50",
    amber: "border-amber-200 bg-amber-50/60 text-amber-800 hover:bg-amber-50",
    rose: "border-rose-200 bg-rose-50/60 text-rose-800 hover:bg-rose-50",
    emerald: "border-emerald-200 bg-emerald-50/60 text-emerald-800 hover:bg-emerald-50",
    slate: "border-slate-200 bg-slate-50/60 text-slate-700 hover:bg-slate-50",
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-xs p-3 space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">
          Today
        </span>
        <span className="text-[10px] font-semibold text-slate-400">
          {examDate} · {slot}
        </span>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
        {tiles.map((tile) => (
          <button
            key={tile.key}
            type="button"
            onClick={() => onOpen(tile.key)}
            className={`text-left px-2.5 py-2 rounded-lg border transition ${toneClasses[tile.tone]}`}
          >
            <div className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-wider opacity-80">
              {tile.icon}
              {tile.label}
            </div>
            <div className="text-base font-black font-mono leading-tight mt-0.5">
              {tile.value}
            </div>
            <div className="text-[9px] font-medium opacity-70 truncate">{tile.hint}</div>
          </button>
        ))}
      </div>
    </div>
  );
}
