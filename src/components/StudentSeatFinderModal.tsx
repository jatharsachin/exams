// src/components/StudentSeatFinderModal.tsx
"use client";

import React, { useState, useMemo, useEffect } from "react";
import { Search, X, CheckCircle2, AlertCircle, User } from "lucide-react";
import { GeneratedBlock } from "@/lib/seating-engine";
import CollegeLogo from "./CollegeLogo";

interface Props {
  blocks: GeneratedBlock[];
  isOpen: boolean;
  onClose: () => void;
  examDate: string;
  slot: string;
}

export default function StudentSeatFinderModal({
  blocks,
  isOpen,
  onClose,
  examDate,
  slot,
}: Props) {
  const [query, setQuery] = useState("");

  // Flatten all allocations across blocks
  const allAllocations = useMemo(() => {
    return blocks.flatMap((b) =>
      b.allocations.map((a) => ({
        ...a,
        blockNum: b.blockNumber,
        roomNum: b.roomNumber,
      }))
    );
  }, [blocks]);

  const result = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return null;
    return (
      allAllocations.find(
        (a) =>
          a.seatNumber.toLowerCase() === q ||
          a.prnNumber.toLowerCase() === q ||
          a.studentName.toLowerCase().includes(q)
      ) || null
    );
  }, [allAllocations, query]);

  // Standard ESC key listener
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-white border border-teal-300 rounded-xl shadow-sm overflow-hidden animate-fadeIn"
      >
        {/* Header */}
        <div className="p-4 bg-white border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <CollegeLogo size={36} />
            <div>
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-teal-700">
                Entrance Porch Digital Kiosk
              </span>
              <h2 className="text-base font-black text-slate-900">Student Exam Seat & Hall Finder</h2>
            </div>
          </div>
          <button
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-600 hover:text-slate-900 hover:bg-rose-600 hover:border-rose-600 transition flex items-center gap-1 text-xs font-bold"
            title="Close (Esc)"
          >
            <X size={15} />
            <span>Close</span>
          </button>
        </div>

        {/* Search Bar */}
        <div className="p-6 space-y-4">
          <div className="relative">
            <Search className="absolute left-4 top-3.5 text-teal-700" size={20} />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Enter your 10-Digit PRN (e.g. 1202100401) or Seat No (e.g. 12401)..."
              className="w-full pl-12 pr-4 py-3.5 rounded-xl border-2 border-cyan-500/50 bg-slate-50 text-slate-900 placeholder-gray-500 text-sm font-bold outline-none focus:border-teal-400 focus:ring-2 focus:ring-cyan-500/30 transition shadow-inner font-mono"
            />
            {query && (
              <button
                onClick={() => setQuery("")}
                className="absolute right-3.5 top-3.5 text-slate-500 hover:text-slate-900 text-xs font-bold px-2 py-0.5 rounded bg-slate-100"
              >
                Clear
              </button>
            )}
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-500 px-1">
            <span>Exam Date: <strong className="text-slate-900">{examDate}</strong></span>
            <span>Session Slot: <strong className="text-amber-600">{slot}</strong></span>
          </div>

          {/* Search Result Display */}
          {result ? (
            <div className="rounded-xl p-5 border border-emerald-500/40 bg-white text-slate-900 shadow-sm space-y-4 animate-scaleUp">
              <div className="flex items-start justify-between border-b border-emerald-200 pb-3">
                <div>
                  <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-700 border border-emerald-200 uppercase tracking-wider">
                    Candidate Located
                  </span>
                  <h3 className="text-lg font-black text-slate-900 mt-1 uppercase">
                    {result.studentName}
                  </h3>
                  <div className="flex gap-3 text-xs font-mono text-emerald-700 mt-0.5">
                    <span>Seat No: <strong className="text-amber-700 font-bold text-sm">{result.seatNumber}</strong></span>
                    <span>•</span>
                    <span>PRN: <strong className="text-teal-700">{result.prnNumber}</strong></span>
                  </div>
                </div>

                <div className="text-right">
                  <span className="text-[10px] uppercase font-bold text-slate-500">Course & Subject</span>
                  <div className="font-bold text-teal-700 text-xs">{result.courseCode}</div>
                  <div className="font-mono text-indigo-700 text-xs font-bold">{result.subjectCode}</div>
                </div>
              </div>

              {/* Wayfinding Cards */}
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="p-3 rounded-xl bg-slate-50/80 border border-emerald-200">
                  <div className="text-[10px] uppercase font-extrabold text-slate-500">Classroom / Hall</div>
                  <div className="text-2xl font-black text-teal-700 mt-1 font-mono">
                    Room {result.roomNum}
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5 font-medium">Main Building</div>
                </div>

                <div className="p-3 rounded-xl bg-slate-50/80 border border-emerald-200">
                  <div className="text-[10px] uppercase font-extrabold text-slate-500">Exam Block</div>
                  <div className="text-2xl font-black text-amber-600 mt-1 font-mono">
                    Block #{result.blockNum}
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5 font-medium">Junior Supervisor Hall</div>
                </div>

                <div className="p-3 rounded-xl bg-slate-50/80 border border-emerald-200">
                  <div className="text-[10px] uppercase font-extrabold text-slate-500">Bench & Position</div>
                  <div className="text-2xl font-black text-emerald-700 mt-1 font-mono">
                    Bench #{result.benchNumber}
                  </div>
                  <div className="text-[10px] font-bold mt-0.5 text-teal-700">
                    {result.positionOnBench === 1 ? "LEFT SIDE (L)" : "RIGHT SIDE (R)"}
                  </div>
                </div>
              </div>

              <div className="p-2.5 rounded-lg bg-emerald-50/60 border border-emerald-200 text-[11px] text-emerald-700 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CheckCircle2 size={15} className="shrink-0 text-emerald-700" />
                  <span>Report to Room {result.roomNum} at least 15 minutes before exam start time.</span>
                </div>
                <span className="font-bold text-slate-900">Center: 0234</span>
              </div>
            </div>
          ) : query.trim() ? (
            <div className="p-6 rounded-xl border border-rose-200/40 bg-[#1f0b0e] text-center space-y-2">
              <AlertCircle size={32} className="mx-auto text-rose-700" />
              <p className="font-black text-sm text-slate-900">No Candidate Found for &quot;{query}&quot;</p>
              <p className="text-xs text-rose-700">
                Please verify your 10-digit SPPU PRN or Seat Number on your university hall ticket, or report to the Examination Control Room.
              </p>
            </div>
          ) : (
            <div className="p-8 rounded-xl border border-[#1e293b] bg-slate-50/50 text-center space-y-2">
              <User size={36} className="mx-auto text-slate-500" />
              <p className="text-xs font-bold text-slate-600">
                Type your PRN or Seat Number to instantly see your Room, Block, and Bench allocation
              </p>
              <p className="text-[10px] text-slate-500">
                Supports all Arts, Commerce, and Science undergraduate and postgraduate streams.
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-3 bg-[#0a0f17] border-t border-[#1e293b] flex items-center justify-between text-[11px] text-slate-500">
          <span>SPPU Examination Center 0234 • BJ College Ale</span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-slate-100 text-slate-900 hover:bg-[#2d3748] font-bold transition"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
