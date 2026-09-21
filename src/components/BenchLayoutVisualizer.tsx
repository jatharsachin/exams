// src/components/BenchLayoutVisualizer.tsx
"use client";

import React from "react";
import { GeneratedBlock, BenchSeat } from "@/lib/seating-engine";

interface Props {
  block: GeneratedBlock;
  isDarkMode: boolean;
  onToggleAttendance: (registrationId: string) => void;
}

export default function BenchLayoutVisualizer({
  block,
  isDarkMode,
  onToggleAttendance,
}: Props) {
  // Group seats by benchNumber
  const benchesMap = new Map<number, { left?: BenchSeat; right?: BenchSeat }>();

  block.allocations.forEach((seat) => {
    const bench = benchesMap.get(seat.benchNumber) || {};
    if (seat.positionOnBench === 1) bench.left = seat;
    else bench.right = seat;
    benchesMap.set(seat.benchNumber, bench);
  });

  const benchEntries = Array.from(benchesMap.entries()).sort(([a], [b]) => a - b);

  return (
    <div className="space-y-4">
      {/* Teacher / Supervisor Podium Representation */}
      <div
        className={`w-full py-2 text-center rounded border font-black uppercase text-[11px] tracking-widest ${
          isDarkMode
            ? "bg-[#161b22] border-[#30363d] text-emerald-400"
            : "bg-slate-200 border-slate-300 text-emerald-800"
        }`}
      >
        [ FRONT OF HALL: JUNIOR SUPERVISOR PODIUM & BLACKBOARD ]
      </div>

      {/* 2D Bench Grid (3 columns of benches, like a classroom aisle) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {benchEntries.map(([benchNum, pair]) => (
          <div
            key={benchNum}
            className={`p-2 rounded border transition ${
              isDarkMode
                ? "bg-[#0d1117] border-[#21262d] hover:border-[#388bfd]"
                : "bg-white border-slate-300 hover:border-blue-600 shadow-xs"
            }`}
          >
            <div className="flex justify-between items-center pb-1 mb-1.5 border-b border-inherit text-[10px]">
              <span className="font-extrabold text-gray-400">BENCH #{benchNum}</span>
              <span className="text-[9px] text-gray-500 font-semibold">2-SEATER DESK</span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {/* Left Seat (Position 1) */}
              {pair.left ? (
                <div
                  className={`p-2 rounded border flex flex-col justify-between text-[10px] ${
                    pair.left.attendance === "ABSENT"
                      ? "bg-rose-950/20 border-rose-800 text-rose-300"
                      : isDarkMode
                      ? "bg-[#161b22] border-cyan-800/40 text-slate-200"
                      : "bg-cyan-50/50 border-cyan-300 text-slate-900"
                  }`}
                >
                  <div>
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-cyan-400">POS 1 (L)</span>
                      <span
                        onClick={() => onToggleAttendance(pair.left!.registrationId)}
                        className={`cursor-pointer px-1 py-0.2 rounded text-[8px] font-bold ${
                          pair.left.attendance === "PRESENT"
                            ? "bg-emerald-950 text-emerald-400"
                            : "bg-rose-950 text-rose-400"
                        }`}
                      >
                        {pair.left.attendance}
                      </span>
                    </div>
                    <div className="font-mono font-extrabold text-amber-400 text-xs mt-0.5">
                      {pair.left.seatNumber}
                    </div>
                    <div className="truncate font-medium text-[9px] uppercase mt-0.5">
                      {pair.left.studentName}
                    </div>
                  </div>
                  <div className="mt-2 pt-1 border-t border-inherit/30 flex justify-between items-center text-[9px]">
                    <span className="font-semibold text-purple-400">{pair.left.subjectCode}</span>
                    <span className="text-gray-400">{pair.left.courseCode}</span>
                  </div>
                </div>
              ) : (
                <div className="p-2 border border-dashed rounded text-center text-gray-600 flex items-center justify-center text-[10px]">
                  EMPTY
                </div>
              )}

              {/* Right Seat (Position 2) */}
              {pair.right ? (
                <div
                  className={`p-2 rounded border flex flex-col justify-between text-[10px] ${
                    pair.right.attendance === "ABSENT"
                      ? "bg-rose-950/20 border-rose-800 text-rose-300"
                      : isDarkMode
                      ? "bg-[#161b22] border-amber-800/40 text-slate-200"
                      : "bg-amber-50/50 border-amber-300 text-slate-900"
                  }`}
                >
                  <div>
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-amber-400">POS 2 (R)</span>
                      <span
                        onClick={() => onToggleAttendance(pair.right!.registrationId)}
                        className={`cursor-pointer px-1 py-0.2 rounded text-[8px] font-bold ${
                          pair.right.attendance === "PRESENT"
                            ? "bg-emerald-950 text-emerald-400"
                            : "bg-rose-950 text-rose-400"
                        }`}
                      >
                        {pair.right.attendance}
                      </span>
                    </div>
                    <div className="font-mono font-extrabold text-amber-400 text-xs mt-0.5">
                      {pair.right.seatNumber}
                    </div>
                    <div className="truncate font-medium text-[9px] uppercase mt-0.5">
                      {pair.right.studentName}
                    </div>
                  </div>
                  <div className="mt-2 pt-1 border-t border-inherit/30 flex justify-between items-center text-[9px]">
                    <span className="font-semibold text-purple-400">{pair.right.subjectCode}</span>
                    <span className="text-gray-400">{pair.right.courseCode}</span>
                  </div>
                </div>
              ) : (
                <div className="p-2 border border-dashed rounded text-center text-gray-600 flex items-center justify-center text-[10px]">
                  EMPTY
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
