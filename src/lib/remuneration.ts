// src/lib/remuneration.ts
/**
 * Remuneration calculation (single source for the summary AND the printed
 * bill).
 *
 * The exam cell needs the money position before printing: who is owed what,
 * broken down by cadre and role. Both the on-screen summary and the A4
 * statement are computed here so they can never disagree.
 */

import type {
  DutyAssignmentRecord,
  MasterStaff,
  RemunerationRateMaster,
} from "./sample-data";
import { safeNum, safeStr } from "./safe";

export interface StaffBillRow {
  id: string;
  employeeCode: string;
  fullName: string;
  designation: string;
  department: string;
  category: string;
  roleCode: string;
  roleTitle: string;
  dutyCount: number;
  rate: number;
  remunerationAmount: number;
  ta: number;
  da: number;
  totalPayable: number;
  isExternal: boolean;
  externalCollege: string;
}

export interface RoleBreakdown {
  roleCode: string;
  roleTitle: string;
  staffCount: number;
  duties: number;
  amount: number;
}

export interface RemunerationSummary {
  rows: StaffBillRow[];
  byCadre: {
    TEACHING: number;
    NON_TEACHING: number;
    ADMINISTRATIVE: number;
  };
  byRole: RoleBreakdown[];
  totals: {
    staff: number;
    duties: number;
    remuneration: number;
    ta: number;
    da: number;
    payable: number;
  };
}

/** A rate that may carry the master's effective-dating fields. */
export interface DatedRate extends RemunerationRateMaster {
  effectiveFrom?: string;
  effectiveTo?: string;
  verified?: boolean;
}

/**
 * Picks the rate version in force on `onDate` for one role:
 * the latest `effectiveFrom <= onDate` whose `effectiveTo` has not passed.
 * Falls back to an undated (legacy) rate when the table has no versions.
 */
export function resolveEffectiveRate<T extends DatedRate>(
  rates: readonly T[],
  roleCode: string,
  onDate: string
): T | undefined {
  const forRole = rates.filter((r) => r.roleCode === roleCode);
  const inForce = forRole
    .filter(
      (r) =>
        !!r.effectiveFrom &&
        r.effectiveFrom <= onDate &&
        (!r.effectiveTo || onDate <= r.effectiveTo)
    )
    .sort((a, b) => String(b.effectiveFrom).localeCompare(String(a.effectiveFrom)));
  return inForce[0] ?? forRole.find((r) => !r.effectiveFrom);
}

/** Resolves the examination role of a staff member. */
function resolveRole(
  st: MasterStaff,
  duty: DutyAssignmentRecord | undefined
): { roleCode: string; isExternal: boolean; externalCollege: string; ta: number; da: number } {
  let roleCode = "JUNIOR_SUPERVISOR";
  let isExternal = !!st.isExternal;
  let externalCollege = st.collegeName ?? "";
  let ta = 0;
  let da = 0;

  if (duty) {
    roleCode = duty.role;
    isExternal = !!duty.isExternal;
    externalCollege = duty.externalCollegeName || st.collegeName || "";
    ta = safeNum(duty.taClaimed);
    da = safeNum(duty.daClaimed);
    return { roleCode, isExternal, externalCollege, ta, da };
  }

  const designation = safeStr(st.designation);
  if (designation.includes("Principal")) roleCode = "CENTER_INCHARGE";
  else if (designation.includes("CEO")) roleCode = "CEO";
  else if (isExternal) {
    roleCode = "SENIOR_SUPERVISOR_EXT";
    ta = 150;
    da = 150;
  } else if (designation.includes("Associate")) roleCode = "SENIOR_SUPERVISOR_INT";
  else if (designation.includes("Clerk")) roleCode = "EXAM_CLERK";
  else if (designation.includes("Peon") || designation.includes("Waterman"))
    roleCode = "WATERMAN_PEON";
  else if (designation.includes("Sweeper")) roleCode = "SWEEPER";

  return { roleCode, isExternal, externalCollege, ta, da };
}

/** Builds the per-staff bill rows. */
export function computeStaffBills(
  staffList: readonly MasterStaff[],
  dutyAssignments: readonly DutyAssignmentRecord[],
  remunerationRates: readonly DatedRate[],
  /** When given, the rate version effective on this date is used. */
  onDate?: string
): StaffBillRow[] {
  const rateMap = new Map<string, DatedRate>();
  if (onDate) {
    for (const roleCode of new Set(remunerationRates.map((r) => r.roleCode))) {
      const rate = resolveEffectiveRate(remunerationRates, roleCode, onDate);
      if (rate) rateMap.set(roleCode, rate);
    }
  } else {
    remunerationRates.forEach((r) => rateMap.set(r.roleCode, r));
  }

  return staffList.map((st) => {
    const duties = dutyAssignments.filter(
      (d) => d.staffId === st.id && d.attendanceStatus !== "ABSENT"
    );
    const dutyCount = duties.length > 0 ? duties.length : st.dutyCount || 1;
    const { roleCode, isExternal, externalCollege, ta, da } = resolveRole(
      st,
      duties[0]
    );

    const rateObj = rateMap.get(roleCode);
    const rate =
      rateObj?.sessionRate || (st.category === "NON_TEACHING" ? 60 : 150);
    const roleTitle = rateObj?.roleTitle || roleCode;
    const remunerationAmount = dutyCount * rate;
    const taTotal = ta * dutyCount;
    const daTotal = da * dutyCount;

    return {
      id: st.id,
      employeeCode: st.employeeCode,
      fullName: st.fullName,
      designation: st.designation,
      department: st.department,
      category:
        st.category ||
        (st.designation.includes("Professor") ? "TEACHING" : "NON_TEACHING"),
      roleCode,
      roleTitle,
      dutyCount,
      rate,
      remunerationAmount,
      ta: taTotal,
      da: daTotal,
      totalPayable: remunerationAmount + taTotal + daTotal,
      isExternal,
      externalCollege,
    };
  });
}

/** Full remuneration summary (rows + breakdowns + totals). */
export function computeRemunerationSummary(
  staffList: readonly MasterStaff[],
  dutyAssignments: readonly DutyAssignmentRecord[],
  remunerationRates: readonly DatedRate[],
  onDate?: string
): RemunerationSummary {
  const rows = computeStaffBills(staffList, dutyAssignments, remunerationRates, onDate);

  const byCadre = { TEACHING: 0, NON_TEACHING: 0, ADMINISTRATIVE: 0 };
  const roleMap = new Map<string, RoleBreakdown>();
  let duties = 0;
  let remuneration = 0;
  let ta = 0;
  let da = 0;

  for (const row of rows) {
    const cadre = (row.category ?? "NON_TEACHING") as keyof typeof byCadre;
    if (cadre in byCadre) byCadre[cadre] += row.totalPayable;

    duties += row.dutyCount;
    remuneration += row.remunerationAmount;
    ta += row.ta;
    da += row.da;

    const role = roleMap.get(row.roleCode) ?? {
      roleCode: row.roleCode,
      roleTitle: row.roleTitle,
      staffCount: 0,
      duties: 0,
      amount: 0,
    };
    role.staffCount += 1;
    role.duties += row.dutyCount;
    role.amount += row.totalPayable;
    roleMap.set(row.roleCode, role);
  }

  const byRole = Array.from(roleMap.values()).sort((a, b) => b.amount - a.amount);

  return {
    rows,
    byCadre,
    byRole,
    totals: {
      staff: rows.length,
      duties,
      remuneration,
      ta,
      da,
      payable: remuneration + ta + da,
    },
  };
}
