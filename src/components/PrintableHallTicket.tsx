// src/components/PrintableHallTicket.tsx
"use client";

import React from "react";
import { Printer, X } from "lucide-react";
import { CollegeProfile } from "@/lib/sample-data";
import { StudentCandidate } from "@/lib/seating-engine";

interface Props {
  student: StudentCandidate;
  collegeProfile: CollegeProfile;
  sessionName: string;
  academicYear: string;
  onClose?: () => void;
  isInline?: boolean;
}

/**
 * Printable A4 hall ticket slip.
 * SPPU now treats the PRN as the permanent seat number, so the slip shows
 * PRN = Seat No. — one ticket works for every semester.
 */
export default function PrintableHallTicket({
  student,
  collegeProfile,
  sessionName,
  academicYear,
  onClose,
  isInline = false,
}: Props) {
  const subjectLine = student.subjectCode
    ? `${student.subjectCode} — ${student.subjectName ?? student.subjectCode}`
    : "As per University timetable";
  return (
    <div className="print-sheet mx-auto">
      {!isInline && (
        <div className="print:hidden mb-3 flex items-center justify-between gap-3 p-3 rounded-xl bg-white border border-slate-200 shadow-sm">
          <div>
            <h3 className="text-sm font-bold text-navy-900">
              Hall Ticket — Seat {student.seatNumber}
            </h3>
            <p className="text-[11px] text-slate-500">
              Print and issue to the candidate
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => window.print()}
              className="px-3.5 py-1.5 rounded-xl bg-brand-700 hover:bg-brand-800 text-white text-xs font-black flex items-center gap-1.5"
            >
              <Printer size={14} /> Print
            </button>
            {onClose && (
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600"
              >
                <X size={15} />
              </button>
            )}
          </div>
        </div>
      )}

      <article className="bg-white text-black p-8 border border-slate-300 print:border-none print:p-0">
        <header className="text-center border-b-2 border-black pb-3 mb-4">
          <p className="text-[10px] font-bold tracking-widest uppercase text-gray-700">
            {collegeProfile.trustName}
          </p>
          <h1 className="text-lg font-black tracking-wide uppercase leading-tight mt-0.5">
            {collegeProfile.collegeName}
          </h1>
          <p className="text-[11px] font-semibold text-gray-700">
            {collegeProfile.location}
          </p>
          <p className="text-[10px] font-bold text-gray-800 mt-0.5">
            Center Code: {collegeProfile.centerCode} • PUNCODE:{" "}
            {collegeProfile.punCode} • Affiliated to{" "}
            {collegeProfile.affiliatedUniversity}
          </p>
        </header>

        <h2 className="text-center text-sm font-black tracking-widest uppercase border border-black py-2 mb-4">
          Hall Ticket
        </h2>

        <table className="w-full text-sm mb-4">
          <tbody>
            <tr>
              <td className="py-1.5 font-bold w-1/3">University PRN</td>
              <td className="py-1.5 font-mono font-black text-base">
                {student.prnNumber}
              </td>
            </tr>
            <tr>
              <td className="py-1.5 font-bold">Seat Number</td>
              <td className="py-1.5 font-mono font-black text-base">
                {student.seatNumber}
              </td>
            </tr>
            <tr>
              <td className="py-1.5 font-bold">Candidate Name</td>
              <td className="py-1.5 font-bold uppercase">{student.studentName}</td>
            </tr>
            <tr>
              <td className="py-1.5 font-bold">Course / Class</td>
              <td className="py-1.5">
                {student.courseCode}
                {student.classCode ? ` — ${student.classCode}` : ""}
              </td>
            </tr>
            <tr>
              <td className="py-1.5 font-bold">Examination</td>
              <td className="py-1.5">
                {sessionName} (AY {academicYear})
              </td>
            </tr>
            <tr>
              <td className="py-1.5 font-bold">Subject / Paper</td>
              <td className="py-1.5">{subjectLine}</td>
            </tr>
            {student.concessionType && (
              <tr>
                <td className="py-1.5 font-bold">Concession</td>
                <td className="py-1.5">
                  {student.concessionType}
                  {student.concessionNote ? ` — ${student.concessionNote}` : ""}
                </td>
              </tr>
            )}
          </tbody>
        </table>

        <div className="text-[11px] leading-relaxed text-gray-800 space-y-1 mt-4">
          <p className="font-bold">Instructions to the candidate:</p>
          <p>
            1. Carry this hall ticket and your University ID card to every
            examination. Entry without a hall ticket will not be permitted.
          </p>
          <p>
            2. Reach the examination hall 30 minutes before the session. Late
            entry after 30 minutes from the start will not be allowed.
          </p>
          <p>
            3. Mobile phones, smart watches and any electronic gadgets are
            strictly prohibited inside the hall. Unfair means will invite
            action under SPPU Ordinance 0.259.
          </p>
          <p>
            4. Your PRN number is your permanent seat number for all
            semesters — quote it in every correspondence with the university.
          </p>
        </div>

        <div className="flex items-end justify-between mt-10 text-xs font-bold">
          <div className="text-center">
            <div className="border-t-2 border-black w-40 pt-1">
              Signature of the Candidate
            </div>
          </div>
          <div className="text-center">
            <div className="border-t-2 border-black w-40 pt-1">
              Signature of the Exam Clerk
            </div>
          </div>
          <div className="text-center">
            <div className="border-t-2 border-black w-40 pt-1">
              Principal / CEO
            </div>
          </div>
        </div>

        <p className="text-[9px] text-center text-gray-600 mt-6">
          This is a college copy generated from the SPPU candidate registry.
          The official hall ticket is issued by Savitribai Phule Pune
          University (hallticketnew.unipune.ac.in).
        </p>
      </article>
    </div>
  );
}
