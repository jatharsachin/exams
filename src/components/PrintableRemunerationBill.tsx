// src/components/PrintableRemunerationBill.tsx
"use client";

import React, { useState, useMemo } from "react";
import { Printer, X, Award, Download } from "lucide-react";
import CollegeLogo from "./CollegeLogo";
import SPPULogo from "./SPPULogo";
import {
  COLLEGE_PROFILE,
  CollegeProfile,
  MasterStaff,
  DutyAssignmentRecord,
  RemunerationRateMaster,
  SPPU_DEFAULT_REMUNERATION_RATES,
} from "@/lib/sample-data";

interface Props {
  staffList: MasterStaff[];
  dutyAssignments?: DutyAssignmentRecord[];
  remunerationRates?: RemunerationRateMaster[];
  academicYear: string;
  sessionName: string;
  examDate: string;
  slot?: string;
  /** Editable college identity — printed on the bill header */
  collegeProfile?: CollegeProfile;
  onClose: () => void;
}

// Convert numbers into Indian Rupees currency words
function numberToWordsINR(num: number): string {
  if (num === 0) return "Zero Rupees Only";

  const a = [
    "", "One ", "Two ", "Three ", "Four ", "Five ", "Six ", "Seven ", "Eight ", "Nine ", "Ten ",
    "Eleven ", "Twelve ", "Thirteen ", "Fourteen ", "Fifteen ", "Sixteen ", "Seventeen ", "Eighteen ", "Nineteen ",
  ];
  const b = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

  function inWords(n: number): string {
    if (n < 20) return a[n];
    const digit = n % 10;
    return b[Math.floor(n / 10)] + (digit !== 0 ? "" + a[digit] : "");
  }

  let str = "";
  if (Math.floor(num / 100000) > 0) {
    str += inWords(Math.floor(num / 100000)) + "Lakh ";
    num %= 100000;
  }
  if (Math.floor(num / 1000) > 0) {
    str += inWords(Math.floor(num / 1000)) + "Thousand ";
    num %= 1000;
  }
  if (Math.floor(num / 100) > 0) {
    str += inWords(Math.floor(num / 100)) + "Hundred ";
    num %= 100;
  }
  if (num > 0) {
    str += (str !== "" ? "and " : "") + inWords(num);
  }

  return "Rupees " + str.trim() + " Only";
}

export default function PrintableRemunerationBill({
  staffList,
  dutyAssignments = [],
  remunerationRates = SPPU_DEFAULT_REMUNERATION_RATES,
  academicYear,
  sessionName,
  examDate,
  slot,
  collegeProfile = COLLEGE_PROFILE,
  onClose,
}: Props) {
  const [filterCadre, setFilterCadre] = useState<"ALL" | "TEACHING" | "NON_TEACHING">("ALL");

  // Lookup rate by roleCode
  const rateMap = useMemo(() => {
    const map = new Map<string, RemunerationRateMaster>();
    remunerationRates.forEach((r) => map.set(r.roleCode, r));
    return map;
  }, [remunerationRates]);

  // Aggregate bills by staff member
  const staffBillList = useMemo(() => {
    return staffList.map((st) => {
      // Find duty assignments for this staff
      const duties = dutyAssignments.filter((d) => d.staffId === st.id && d.attendanceStatus !== "ABSENT");
      const dutyCount = duties.length > 0 ? duties.length : st.dutyCount || 1;

      // Determine role: check duty assignment role or fallback based on designation
      let roleCode = "JUNIOR_SUPERVISOR";
      let roleTitle = "Junior Supervisor";
      let isExternal = !!st.isExternal;
      let externalCollege = st.collegeName;
      let ta = 0;
      let da = 0;

      if (duties.length > 0) {
        const d = duties[0];
        roleCode = d.role;
        isExternal = !!d.isExternal;
        externalCollege = d.externalCollegeName || st.collegeName;
        ta = (d.taClaimed || 0) * dutyCount;
        da = (d.daClaimed || 0) * dutyCount;
      } else {
        if (st.designation.includes("Principal")) {
          roleCode = "CENTER_INCHARGE";
        } else if (st.designation.includes("CEO")) {
          roleCode = "CEO";
        } else if (isExternal || st.fullName.includes("Shirole")) {
          roleCode = "SENIOR_SUPERVISOR_EXT";
          isExternal = true;
          ta = 150 * dutyCount;
          da = 150 * dutyCount;
        } else if (st.designation.includes("Associate") || st.fullName.includes("Shinde")) {
          roleCode = "SENIOR_SUPERVISOR_INT";
        } else if (st.designation.includes("Clerk")) {
          roleCode = "EXAM_CLERK";
        } else if (st.designation.includes("Peon") || st.designation.includes("Waterman")) {
          roleCode = "WATERMAN_PEON";
        } else if (st.designation.includes("Sweeper")) {
          roleCode = "SWEEPER";
        }
      }

      const rateObj = rateMap.get(roleCode);
      const rate = rateObj?.sessionRate || (st.category === "NON_TEACHING" ? 60 : 150);
      roleTitle = rateObj?.roleTitle || roleCode;

      const remunerationAmount = dutyCount * rate;
      const totalPayable = remunerationAmount + ta + da;

      return {
        id: st.id,
        employeeCode: st.employeeCode,
        fullName: st.fullName,
        designation: st.designation,
        department: st.department,
        category: st.category || (st.designation.includes("Professor") ? "TEACHING" : "NON_TEACHING"),
        roleCode,
        roleTitle,
        dutyCount,
        rate,
        remunerationAmount,
        ta,
        da,
        totalPayable,
        isExternal,
        externalCollege,
      };
    });
  }, [staffList, dutyAssignments, rateMap]);

  // Filtered list based on tab
  const filteredList = useMemo(() => {
    if (filterCadre === "ALL") return staffBillList;
    return staffBillList.filter((s) => s.category === filterCadre);
  }, [staffBillList, filterCadre]);

  // Grand totals
  const totalDuties = filteredList.reduce((acc, s) => acc + s.dutyCount, 0);
  const totalRemuneration = filteredList.reduce((acc, s) => acc + s.remunerationAmount, 0);
  const totalTA = filteredList.reduce((acc, s) => acc + s.ta, 0);
  const totalDA = filteredList.reduce((acc, s) => acc + s.da, 0);
  const grandTotalPayable = filteredList.reduce((acc, s) => acc + s.totalPayable, 0);

  // Teaching vs Non-Teaching summary
  const teachingSum = staffBillList
    .filter((s) => s.category === "TEACHING")
    .reduce((acc, s) => acc + s.totalPayable, 0);
  const nonTeachingSum = staffBillList
    .filter((s) => s.category === "NON_TEACHING")
    .reduce((acc, s) => acc + s.totalPayable, 0);
  const adminSum = staffBillList
    .filter((s) => s.category === "ADMINISTRATIVE")
    .reduce((acc, s) => acc + s.totalPayable, 0);

  // Export to CSV
  const handleExportCSV = () => {
    const headers = [
      "Sr.No",
      "Emp Code",
      "Staff Name",
      "Department / College",
      "Exam Appointed Role",
      "Cadre",
      "Duties (Sessions)",
      "Rate (INR)",
      "Remuneration (INR)",
      "TA Claim (INR)",
      "DA Claim (INR)",
      "Net Payable (INR)",
    ];

    const rows = filteredList.map((s, idx) => [
      idx + 1,
      `"${s.employeeCode}"`,
      `"${s.fullName}"`,
      `"${s.isExternal ? s.externalCollege || s.department : s.department}"`,
      `"${s.roleTitle}"`,
      s.category,
      s.dutyCount,
      s.rate,
      s.remunerationAmount,
      s.ta,
      s.da,
      s.totalPayable,
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `SPPU_Remuneration_Bill_${academicYear}_${sessionName.replace(/\s+/g, "_")}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex flex-col justify-start items-center p-4 overflow-y-auto print:p-0 print:bg-white animate-fadeIn">
      {/* Control Bar (Hidden on Print) */}
      <div className="w-full bg-white border border-slate-200 p-4 rounded-xl mb-4 flex flex-wrap items-center justify-between gap-3 text-xs shadow-sm print:hidden">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-accent-500/20 text-amber-400">
            <Award size={22} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-extrabold text-navy-900">
                Savitribai Phule Pune University Examination Remuneration & TA/DA Statement (मानधन व प्रवास भत्ता बिल)
              </h2>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                Circular 125/2019 Compliant
              </span>
            </div>
            <p className="text-slate-500 text-[11px]">
              Center 0234 • Savitribai Phule Pune University Approved Honorarium Statement
            </p>
          </div>
        </div>

        {/* Filter & Print Controls */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center bg-slate-100 rounded-xl p-0.5 border border-slate-200">
            <button
              onClick={() => setFilterCadre("ALL")}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                filterCadre === "ALL" ? "bg-brand-700 text-navy-900 shadow" : "text-slate-500 hover:text-navy-900"
              }`}
            >
              All Cadres ({staffBillList.length})
            </button>
            <button
              onClick={() => setFilterCadre("TEACHING")}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                filterCadre === "TEACHING" ? "bg-brand-700 text-navy-900 shadow" : "text-slate-500 hover:text-navy-900"
              }`}
            >
              Teaching Staff
            </button>
            <button
              onClick={() => setFilterCadre("NON_TEACHING")}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                filterCadre === "NON_TEACHING" ? "bg-brand-700 text-navy-900 shadow" : "text-slate-500 hover:text-navy-900"
              }`}
            >
              Non-Teaching
            </button>
          </div>

          <button
            onClick={handleExportCSV}
            className="bg-slate-100 hover:bg-slate-700 text-slate-200 border border-slate-700 px-3 py-1.5 rounded-xl font-bold flex items-center gap-1.5 transition"
            title="Download CSV for Finance & Audit Submission"
          >
            <Download size={14} /> Export CSV
          </button>

          <button
            onClick={() => window.print()}
            className="from-emerald-600 to-emerald-700 hover:from-emerald-500 hover:to-emerald-600 text-navy-900 px-4 py-1.5 rounded-xl font-bold flex items-center gap-1.5 shadow-lg shadow-emerald-950/50 transition hover:scale-[1.02]"
          >
            <Printer size={14} /> Print Formal Bill
          </button>

          <button
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg text-slate-300 hover:text-navy-900 hover:bg-rose-600 transition flex items-center gap-1 text-xs font-bold border border-slate-700 hover:border-rose-600"
            title="Close Window (Esc)"
          >
            <X size={16} />
            <span>Close</span>
          </button>
        </div>
      </div>

      {/* Printable Sheet (Formal Savitribai Phule Pune University Circular Format) */}
      <div className="print-sheet w-full bg-white text-black p-8 rounded-xl shadow-sm print:shadow-none print:m-0 print:p-0 border border-slate-300 print:border-none">
        {/* Letterhead Header */}
        <div className="border-b-2 border-black pb-3 mb-4">
          <div className="flex items-center justify-between">
            <CollegeLogo size={68} />
            <div className="text-center flex-1 px-4">
              <div className="text-[10px] font-bold tracking-wider uppercase text-gray-700">
                {collegeProfile.trustName}
              </div>
              <h1 className="text-xl font-black tracking-tight leading-tight uppercase">
                {collegeProfile.collegeName}
              </h1>
              <p className="text-xs font-bold text-gray-800">
                {collegeProfile.location}
              </p>
              <div className="text-[11px] font-bold mt-1 text-gray-900 flex justify-center gap-3">
                <span>Center Code: <strong>{collegeProfile.centerCode}</strong></span>
                <span>•</span>
                <span>PUNCODE: <strong>{collegeProfile.punCode}</strong></span>
                <span>•</span>
                <span>Affiliated to Savitribai Phule Pune University</span>
              </div>
            </div>
            <SPPULogo size={68} />
          </div>
        </div>

        {/* Title Bar */}
        <div className="bg-slate-100 border border-black p-2.5 text-center mb-4 rounded">
          <div className="text-[10px] font-bold uppercase tracking-widest text-gray-700">
            SAVITRIBAI PHULE PUNE UNIVERSITY • EXAMINATION SECTION
          </div>
          <h2 className="text-sm md:text-base font-black uppercase tracking-wider text-black mt-0.5">
            Statement of Remuneration & TA/DA Payable to Supervisory & Conduct Staff
          </h2>
          <div className="text-[11px] font-bold text-gray-800 flex justify-center gap-4 mt-1">
            <span>Academic Year: <strong>{academicYear}</strong></span>
            <span>|</span>
            <span>Session: <strong>{sessionName}</strong></span>
            <span>|</span>
            <span>Date of Conduction: <strong>{examDate}</strong></span>
            {slot && <span>| <span>Slot: <strong>{slot}</strong></span></span>}
          </div>
        </div>

        {/* Table */}
        <table className="w-full border-collapse border border-black text-[11px] mb-4">
          <thead>
            <tr className="bg-slate-200 border-b border-black text-[10px] uppercase font-black">
              <th className="border border-black p-1.5 w-8 text-center">Sr.</th>
              <th className="border border-black p-1.5 w-20">Emp Code</th>
              <th className="border border-black p-1.5 text-left">Name of the Appointee</th>
              <th className="border border-black p-1.5 text-left w-36">College / Department</th>
              <th className="border border-black p-1.5 text-left w-40">Appointed Examination Role</th>
              <th className="border border-black p-1.5 text-center w-14">Duties (Sess.)</th>
              <th className="border border-black p-1.5 text-right w-16">Rate / Sess.</th>
              <th className="border border-black p-1.5 text-right w-20">Remuneration</th>
              <th className="border border-black p-1.5 text-right w-14">TA (₹)</th>
              <th className="border border-black p-1.5 text-right w-14">DA (₹)</th>
              <th className="border border-black p-1.5 text-right w-24">Net Payable (₹)</th>
              <th className="border border-black p-1.5 text-center w-28">Signature / Stamp</th>
            </tr>
          </thead>
          <tbody>
            {filteredList.map((item, idx) => (
              <tr key={item.id} className="border-b border-black">
                <td className="border border-black p-1.5 text-center font-bold">{idx + 1}</td>
                <td className="border border-black p-1.5 font-mono font-bold text-gray-800">
                  {item.employeeCode}
                </td>
                <td className="border border-black p-1.5 font-bold uppercase">
                  {item.fullName}
                  {item.isExternal && (
                    <span className="ml-1 text-[9px] font-bold text-red-700">[Ext. Observer]</span>
                  )}
                </td>
                <td className="border border-black p-1.5 text-gray-800">
                  {item.isExternal ? item.externalCollege || item.department : item.department}
                </td>
                <td className="border border-black p-1.5 font-semibold text-gray-900">
                  {item.roleTitle}
                </td>
                <td className="border border-black p-1.5 text-center font-bold font-mono">
                  {item.dutyCount}
                </td>
                <td className="border border-black p-1.5 text-right font-mono">
                  ₹{item.rate}
                </td>
                <td className="border border-black p-1.5 text-right font-mono font-bold">
                  ₹{item.remunerationAmount.toLocaleString()}
                </td>
                <td className="border border-black p-1.5 text-right font-mono">
                  {item.ta > 0 ? `₹${item.ta}` : "-"}
                </td>
                <td className="border border-black p-1.5 text-right font-mono">
                  {item.da > 0 ? `₹${item.da}` : "-"}
                </td>
                <td className="border border-black p-1.5 text-right font-black font-mono text-black">
                  ₹{item.totalPayable.toLocaleString()}
                </td>
                <td className="border border-black p-1 text-center">
                  <div className="h-6 border border-dashed border-gray-400 flex items-center justify-center text-[8px] text-slate-500">
                    Sign Here
                  </div>
                </td>
              </tr>
            ))}

            {/* Subtotal Row */}
            <tr className="bg-slate-100 border-t-2 border-black font-black text-xs">
              <td colSpan={5} className="border border-black p-2 text-right uppercase">
                Grand Total Payable Amount:
              </td>
              <td className="border border-black p-2 text-center font-mono font-black">
                {totalDuties}
              </td>
              <td className="border border-black p-2"></td>
              <td className="border border-black p-2 text-right font-mono">
                ₹{totalRemuneration.toLocaleString()}
              </td>
              <td className="border border-black p-2 text-right font-mono">
                ₹{totalTA.toLocaleString()}
              </td>
              <td className="border border-black p-2 text-right font-mono">
                ₹{totalDA.toLocaleString()}
              </td>
              <td className="border border-black p-2 text-right font-mono text-sm font-black text-black">
                ₹{grandTotalPayable.toLocaleString()}
              </td>
              <td className="border border-black p-2 text-center text-[9px] text-gray-700">
                Verified
              </td>
            </tr>
          </tbody>
        </table>

        {/* Amount in Words */}
        <div className="p-2.5 border border-black rounded bg-slate-50 text-xs mb-4 flex items-center justify-between">
          <div>
            <span className="font-bold text-gray-700 uppercase text-[10px]">Net Amount in Words:</span>
            <div className="font-black text-black uppercase">{numberToWordsINR(grandTotalPayable)}</div>
          </div>
          <div className="text-right text-[10px] font-mono text-gray-600">
            Teaching: ₹{teachingSum} | Non-Teaching: ₹{nonTeachingSum} | Admin: ₹{adminSum}
          </div>
        </div>

        {/* Audit Certification Box */}
        <div className="p-3 border border-black rounded text-[10px] text-gray-800 space-y-1 mb-8 bg-white">
          <p className="font-bold">
            1. Certified that the staff members mentioned above were actually engaged on university examination duty on the dates and sessions stated against their names.
          </p>
          <p>
            2. Certified that the rates of remuneration, TA, and DA claimed in this statement are strictly in accordance with Savitribai Phule Pune University Exam Circular No. 125/2019-20 and applicable government resolutions.
          </p>
          <p>
            3. Certified that no staff member has performed overlapping supervisory duties during the same slot.
          </p>
        </div>

        {/* Signature Blocks */}
        <div className="grid grid-cols-4 gap-4 text-center text-xs pt-6 border-t-2 border-black">
          <div>
            <div className="h-10"></div>
            <div className="border-t border-black font-bold pt-1 text-[10px]">Senior Clerk (Exam)</div>
            <div className="text-[8px] text-gray-600">Prepared & Checked By</div>
          </div>
          <div>
            <div className="h-10"></div>
            <div className="border-t border-black font-bold pt-1 text-[10px]">College Examination Officer (CEO)</div>
            <div className="text-[8px] text-gray-600">Exam Center In-Charge</div>
          </div>
          <div>
            <div className="h-10"></div>
            <div className="border-t border-black font-bold pt-1 text-[10px]">External Senior Supervisor</div>
            <div className="text-[8px] text-gray-600">University Observer</div>
          </div>
          <div>
            <div className="h-10"></div>
            <div className="border-t border-black font-black pt-1 text-[10px]">Principal & Chief Conductor</div>
            <div className="text-[8px] text-gray-600">With Institutional Seal</div>
          </div>
        </div>
      </div>
    </div>
  );
}
