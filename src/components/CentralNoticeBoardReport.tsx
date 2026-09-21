// src/components/CentralNoticeBoardReport.tsx
"use client";

import React from "react";
import { GeneratedBlock } from "@/lib/seating-engine";
import CollegeLogo from "./CollegeLogo";
import SPPULogo from "./SPPULogo";

interface Props {
  blocks: GeneratedBlock[];
  sessionName: string;
  examDate: string;
  slot: string;
  onClose: () => void;
}

export default function CentralNoticeBoardReport({
  blocks,
  sessionName,
  examDate,
  slot,
  onClose,
}: Props) {
  // Aggregate ranges per block and subject
  const blockSummaries = blocks.map((blk) => {
    // Group seat numbers by subject
    const subjectRanges: {
      subjectCode: string;
      course: string;
      startSeat: string;
      endSeat: string;
      count: number;
    }[] = [];

    const subMap = new Map<string, typeof blk.allocations>();
    blk.allocations.forEach((a) => {
      const list = subMap.get(a.subjectCode) || [];
      list.push(a);
      subMap.set(a.subjectCode, list);
    });

    subMap.forEach((seats, subCode) => {
      const sorted = [...seats].sort((a, b) =>
        a.seatNumber.localeCompare(b.seatNumber, undefined, { numeric: true })
      );
      subjectRanges.push({
        subjectCode: subCode,
        course: sorted[0]?.courseCode || "",
        startSeat: sorted[0]?.seatNumber || "-",
        endSeat: sorted[sorted.length - 1]?.seatNumber || "-",
        count: sorted.length,
      });
    });

    return {
      blockNumber: blk.blockNumber,
      roomNumber: blk.roomNumber,
      totalStudents: blk.totalAllocated,
      subjectRanges,
    };
  });

  return (
    <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white text-black w-full max-w-4xl p-8 rounded shadow-2xl print:p-0 print:m-0 print:shadow-none font-sans text-xs">
        {/* Print Bar Actions */}
        <div className="flex justify-between items-center mb-6 pb-2 border-b border-gray-300 print:hidden">
          <div className="font-bold text-sm text-gray-800">
            Print Preview: Central Entrance Seating Chart
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => window.print()}
              className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-1.5 rounded font-semibold text-xs transition"
            >
              Print Notice (Ctrl+P)
            </button>
            <button
              onClick={onClose}
              className="bg-gray-200 hover:bg-gray-300 text-gray-800 px-4 py-1.5 rounded font-semibold text-xs transition"
            >
              Close
            </button>
          </div>
        </div>

        {/* SPPU College Notice Board Header */}
        <div className="border-b-2 border-black pb-3 mb-4 flex items-center justify-between gap-4">
          <div className="shrink-0">
            <CollegeLogo size={68} />
          </div>
          <div className="text-center flex-1">
            <p className="text-[10px] font-bold tracking-widest uppercase text-gray-700">
              Dnyaneshwar Gramonnati Mandal's
            </p>
            <h1 className="text-lg font-black tracking-wide uppercase text-black">
              Hon. Balasaheb Jadhav Arts, Commerce & Science College
            </h1>
            <p className="text-[11px] font-semibold text-gray-700">
              Ale, Tal. Junnar, Dist. Pune - 412411 | Center Code: 0234 | Estd: 1993
            </p>
            <p className="text-xs font-bold text-gray-900 mt-1 uppercase">
              Savitribai Phule Pune University Theory Examination - {sessionName}
            </p>
            <div className="inline-block bg-black text-white px-4 py-1 text-xs font-black mt-2 uppercase tracking-wider">
              STUDENT SEATING ARRANGEMENT (MAIN ENTRANCE NOTICE BOARD)
            </div>
          </div>
          <div className="shrink-0">
            <SPPULogo size={68} />
          </div>
        </div>

        {/* Exam Timing Stripe */}
        <div className="flex justify-between items-center border border-black p-2.5 mb-4 bg-gray-100 font-bold text-xs">
          <div>DATE OF EXAMINATION: <span className="underline">{examDate}</span></div>
          <div>SESSION / TIMING: <span className="underline">{slot}</span></div>
          <div>TOTAL CANDIDATES: <span className="underline">{blocks.reduce((acc, b) => acc + b.totalAllocated, 0)}</span></div>
        </div>

        {/* Master Notice Board Table */}
        <table className="w-full border-collapse border border-black text-[11px] mb-6">
          <thead>
            <tr className="bg-gray-200 text-black border-b border-black">
              <th className="border border-black p-2 text-center w-14">Block #</th>
              <th className="border border-black p-2 text-center w-28">Hall / Room No.</th>
              <th className="border border-black p-2 text-left">Course & Subject</th>
              <th className="border border-black p-2 text-center w-28">Seat Range (From)</th>
              <th className="border border-black p-2 text-center w-28">Seat Range (To)</th>
              <th className="border border-black p-2 text-center w-20">Count</th>
            </tr>
          </thead>
          <tbody>
            {blockSummaries.map((b) => (
              <React.Fragment key={b.blockNumber}>
                {b.subjectRanges.map((sub, sIdx) => (
                  <tr key={`${b.blockNumber}-${sIdx}`} className="border-b border-gray-400">
                    {sIdx === 0 && (
                      <>
                        <td
                          rowSpan={b.subjectRanges.length}
                          className="border border-black p-2 text-center font-extrabold text-sm align-middle"
                        >
                          #{b.blockNumber}
                        </td>
                        <td
                          rowSpan={b.subjectRanges.length}
                          className="border border-black p-2 text-center font-bold text-sm align-middle bg-gray-50"
                        >
                          {b.roomNumber}
                        </td>
                      </>
                    )}
                    <td className="border border-black p-2">
                      <span className="font-bold">{sub.course}</span> -{" "}
                      <span className="font-semibold text-gray-800">{sub.subjectCode}</span>
                    </td>
                    <td className="border border-black p-2 text-center font-bold text-sm tracking-wider">
                      {sub.startSeat}
                    </td>
                    <td className="border border-black p-2 text-center font-bold text-sm tracking-wider">
                      {sub.endSeat}
                    </td>
                    <td className="border border-black p-2 text-center font-bold">
                      {sub.count}
                    </td>
                  </tr>
                ))}
              </React.Fragment>
            ))}
          </tbody>
        </table>

        {/* Instructions for Students */}
        <div className="border border-black p-3 mb-8 text-[11px] bg-gray-50">
          <div className="font-bold underline mb-1 uppercase">Important Notice for Candidates:</div>
          <ol className="list-decimal pl-4 space-y-0.5">
            <li>Candidates must occupy their assigned bench at least 20 minutes before the commencement of the exam.</li>
            <li>Mobile phones, smartwatches, and programmable calculators are strictly prohibited in the exam block.</li>
            <li>Check that the Barcode sticker pasted on your main answer book matches your seat number.</li>
            <li>Do not write anything on the question paper except your SPPU Seat Number.</li>
          </ol>
        </div>

        {/* Signatures */}
        <div className="flex justify-between items-end pt-6 font-bold text-xs">
          <div>
            <div>Date: {examDate}</div>
            <div>Place: Ale (Junnar)</div>
          </div>
          <div className="text-center">
            <div className="mb-6">____________________________________</div>
            <div>Senior Supervisor (Internal)</div>
          </div>
          <div className="text-center">
            <div className="mb-6">____________________________________</div>
            <div>College Examination Officer (CEO) / Principal</div>
          </div>
        </div>
      </div>
    </div>
  );
}
