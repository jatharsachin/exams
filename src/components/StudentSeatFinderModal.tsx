// src/components/StudentSeatFinderModal.tsx
"use client";

import React, { useState, useMemo, useEffect } from "react";
import { Search, X, MapPin, CheckCircle2, AlertCircle, ArrowRight, School, User } from "lucide-react";
import { GeneratedBlock } from "@/lib/seating-engine";
import CollegeLogo from "./CollegeLogo";
import SPPULogo from "./SPPULogo";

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
        className="w-full max-w-2xl bg-[#0d121c] border border-cyan-500/40 rounded-2xl shadow-2xl overflow-hidden animate-fadeIn"
      >
        {/* Header */}
        <div className="p-4 bg-gradient-to-r from-[#0f172a] via-[#111c38] to-[#0f172a] border-b border-[#1e293b] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <CollegeLogo size={36} />
            <div>
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-cyan-400">
                Entrance Porch Digital Kiosk
              </span>
              <h2 className="text-base font-black text-white">Student Exam Seat & Hall Finder</h2>
            </div>
          </div>
          <button
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-900 text-slate-300 hover:text-white hover:bg-rose-600 hover:border-rose-600 transition flex items-center gap-1 text-xs font-bold"
            title="Close (Esc)"
          >
            <X size={15} />
            <span>Close</span>
          </button>
        </div>

        {/* Search Bar */}
        <div className="p-6 space-y-4">
          <div className="relative">
            <Search className="absolute left-4 top-3.5 text-cyan-400" size={20} />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Enter your 10-Digit PRN (e.g. 1202100401) or Seat No (e.g. 12401)..."
              className="w-full pl-12 pr-4 py-3.5 rounded-xl border-2 border-cyan-500/50 bg-[#111827] text-white placeholder-gray-500 text-sm font-bold outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-500/30 transition shadow-inner font-mono"
            />
            {query && (
              <button
                onClick={() => setQuery("")}
                className="absolute right-3.5 top-3.5 text-gray-400 hover:text-white text-xs font-bold px-2 py-0.5 rounded bg-[#1e293b]"
              >
                Clear
              </button>
            )}
          </div>

          <div className="flex items-center justify-between text-[11px] text-gray-400 px-1">
            <span>Exam Date: <strong className="text-white">{examDate}</strong></span>
            <span>Session Slot: <strong className="text-amber-400">{slot}</strong></span>
          </div>

          {/* Search Result Display */}
          {result ? (
            <div className="rounded-2xl p-5 border border-emerald-500/40 bg-gradient-to-b from-[#0b1f1a] to-[#071311] text-white shadow-xl space-y-4 animate-scaleUp">
              <div className="flex items-start justify-between border-b border-emerald-500/30 pb-3">
                <div>
                  <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 uppercase tracking-wider">
                    Candidate Located
                  </span>
                  <h3 className="text-lg font-black text-white mt-1 uppercase">
                    {result.studentName}
                  </h3>
                  <div className="flex gap-3 text-xs font-mono text-emerald-300 mt-0.5">
                    <span>Seat No: <strong className="text-amber-300 font-bold text-sm">{result.seatNumber}</strong></span>
                    <span>•</span>
                    <span>PRN: <strong className="text-cyan-300">{result.prnNumber}</strong></span>
                  </div>
                </div>

                <div className="text-right">
                  <span className="text-[10px] uppercase font-bold text-gray-400">Course & Subject</span>
                  <div className="font-bold text-blue-400 text-xs">{result.courseCode}</div>
                  <div className="font-mono text-purple-300 text-xs font-bold">{result.subjectCode}</div>
                </div>
              </div>

              {/* Wayfinding Cards */}
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="p-3 rounded-xl bg-[#111827]/80 border border-emerald-500/30">
                  <div className="text-[10px] uppercase font-extrabold text-gray-400">Classroom / Hall</div>
                  <div className="text-2xl font-black text-cyan-400 mt-1 font-mono">
                    Room {result.roomNum}
                  </div>
                  <div className="text-[10px] text-gray-400 mt-0.5 font-medium">Main Building</div>
                </div>

                <div className="p-3 rounded-xl bg-[#111827]/80 border border-emerald-500/30">
                  <div className="text-[10px] uppercase font-extrabold text-gray-400">Exam Block</div>
                  <div className="text-2xl font-black text-amber-400 mt-1 font-mono">
                    Block #{result.blockNum}
                  </div>
                  <div className="text-[10px] text-gray-400 mt-0.5 font-medium">Junior Supervisor Hall</div>
                </div>

                <div className="p-3 rounded-xl bg-[#111827]/80 border border-emerald-500/30">
                  <div className="text-[10px] uppercase font-extrabold text-gray-400">Bench & Position</div>
                  <div className="text-2xl font-black text-emerald-400 mt-1 font-mono">
                    Bench #{result.benchNumber}
                  </div>
                  <div className="text-[10px] font-bold mt-0.5 text-cyan-300">
                    {result.positionOnBench === 1 ? "LEFT SIDE (L)" : "RIGHT SIDE (R)"}
                  </div>
                </div>
              </div>

              <div className="p-2.5 rounded-lg bg-emerald-950/60 border border-emerald-800 text-[11px] text-emerald-300 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CheckCircle2 size={15} className="shrink-0 text-emerald-400" />
                  <span>Report to Room {result.roomNum} at least 15 minutes before exam start time.</span>
                </div>
                <span className="font-bold text-white">Center: 0234</span>
              </div>
            </div>
          ) : query.trim() ? (
            <div className="p-6 rounded-xl border border-rose-800/40 bg-[#1f0b0e] text-center space-y-2">
              <AlertCircle size={32} className="mx-auto text-rose-400" />
              <p className="font-black text-sm text-white">No Candidate Found for "{query}"</p>
              <p className="text-xs text-rose-300">
                Please verify your 10-digit SPPU PRN or Seat Number on your university hall ticket, or report to the Examination Control Room.
              </p>
            </div>
          ) : (
            <div className="p-8 rounded-xl border border-[#1e293b] bg-[#111827]/50 text-center space-y-2">
              <User size={36} className="mx-auto text-gray-500" />
              <p className="text-xs font-bold text-gray-300">
                Type your PRN or Seat Number to instantly see your Room, Block, and Bench allocation
              </p>
              <p className="text-[10px] text-gray-500">
                Supports all Arts, Commerce, and Science undergraduate and postgraduate streams.
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-3 bg-[#0a0f17] border-t border-[#1e293b] flex items-center justify-between text-[11px] text-gray-500">
          <span>SPPU Examination Center 0234 • BJ College Ale</span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-[#1e293b] text-white hover:bg-[#2d3748] font-bold transition"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
