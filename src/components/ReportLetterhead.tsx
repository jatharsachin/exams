// src/components/ReportLetterhead.tsx
"use client";

import React from "react";
import CollegeLogo from "./CollegeLogo";
import SPPULogo from "./SPPULogo";
import { CollegeProfile } from "@/lib/sample-data";

/**
 * The official report letterhead — identical on EVERY printable:
 *
 *   DNYANESHWAR GRAMONNATI MANDAL'S
 *   HON. BALASAHEB JADHAV ARTS, COMMERCE & SCIENCE COLLEGE
 *   Ale, Tal. Junnar, Dist. Pune - 412411 | Center Code: 0234 | PunCode: CAAP014250 | Estd: 1993
 *
 * Trust/college/center all come from the editable College Profile, so one
 * edit in Masters updates every report.
 */
export default function ReportLetterhead({
  collegeProfile,
  className = "",
}: {
  collegeProfile: CollegeProfile;
  className?: string;
}) {
  const trust = collegeProfile.trustName.trim().toUpperCase();
  const trustLine = trust.endsWith("'S") ? trust : `${trust}'S`;
  return (
    <header
      className={`border-b-2 border-black pb-3 mb-4 print:border-black ${className}`}
    >
      <table className="w-full border-collapse" style={{ tableLayout: "fixed" }}>
        <tbody>
          <tr>
            <td className="w-20 align-middle text-left">
              <CollegeLogo size={64} className="inline-block" />
            </td>
            <td className="align-middle text-center">
              <p className="text-[10px] font-bold tracking-widest uppercase text-gray-700 print:text-black">
                {trustLine}
              </p>
              <h1 className="text-lg font-black tracking-wide uppercase leading-tight mt-0.5 print:text-black">
                {collegeProfile.collegeName}
              </h1>
              <p className="text-[11px] font-semibold text-gray-700 print:text-black">
                {collegeProfile.location} | Center Code: {collegeProfile.centerCode} |
                PunCode: {collegeProfile.punCode} | Estd: {collegeProfile.establishedYear}
              </p>
            </td>
            <td className="w-20 align-middle text-right">
              <SPPULogo size={60} className="inline-block" />
            </td>
          </tr>
        </tbody>
      </table>
    </header>
  );
}
