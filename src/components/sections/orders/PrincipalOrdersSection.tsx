// src/components/sections/orders/PrincipalOrdersSection.tsx
"use client";

import React, { useMemo, useState } from "react";
import {
  ScrollText,
  Plus,
  Search,
  Printer,
  Stamp,
  RefreshCcw,
  CheckCircle2,
} from "lucide-react";
import {
  ExamOrderRecord,
  ExamOrderType,
  ExamCycle,
  CollegeProfile,
  MasterStaff,
  DutyAssignmentRecord,
  StockReceiptRecord,
  StockIssueRecord,
  ExamScheduleEntry,
} from "@/lib/sample-data";
import { GeneratedBlock, StudentCandidate } from "@/lib/seating-engine";
import {
  EXAM_ORDER_TYPES,
  nextOrderNumber,
  buildOrderBody,
  orderTypeLabel,
  pendingOrders,
  cycleTag,
  deriveCyclesFromTimetable,
  formatCycleRange,
  cycleContainsDate,
} from "@/lib/exam-order-utils";
import BulkActionBar from "@/components/BulkActionBar";
import SubTabBar from "@/components/ui/SubTabBar";
import PrintableExamOrder from "@/components/PrintableExamOrder";

interface PrincipalOrdersSectionProps {
  orders: ExamOrderRecord[];
  onUpdateOrders: (orders: ExamOrderRecord[]) => void;
  cycles: ExamCycle[];
  onUpdateCycles: (cycles: ExamCycle[]) => void;
  collegeProfile: CollegeProfile;
  academicYear: string;
  sessionName: string;
  examDate: string;
  slot: string;
  timetable: ExamScheduleEntry[];
  /** Seating blocks generated for EVERY exam date of the session */
  blocksByDate: Record<string, GeneratedBlock[]>;
  duties: DutyAssignmentRecord[];
  staff: MasterStaff[];
  students: StudentCandidate[];
  receipts: StockReceiptRecord[];
  issues: StockIssueRecord[];
}

export default function PrincipalOrdersSection({
  orders,
  onUpdateOrders,
  cycles,
  onUpdateCycles,
  collegeProfile,
  academicYear,
  sessionName,
  examDate,
  slot,
  timetable,
  blocksByDate,
  duties,
  staff,
  students,
  receipts,
  issues,
}: PrincipalOrdersSectionProps) {
  const [tab, setTab] = useState<"cycles" | "draft" | "records">("cycles");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [preview, setPreview] = useState<ExamOrderRecord | null>(null);

  const emptyDraft = (cycle?: ExamCycle): ExamOrderRecord => {
    const tag = cycle ? cycleTag(cycle.name) : undefined;
    return {
      id: `ord-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      orderNo: nextOrderNumber(orders, academicYear, "BJCA", tag),
      orderType: "DUTY",
      orderDate: new Date().toISOString().slice(0, 10),
      academicYear,
      sessionName,
      cycleId: cycle?.id,
      cycleName: cycle?.name,
      cycleRange: cycle ? formatCycleRange(cycle) : undefined,
      subject: "Examination duty and arrangements",
      body: "",
      issuedBy: collegeProfile.principalName,
      countersignedBy: collegeProfile.ceoName,
      status: "DRAFT",
      createdAt: new Date().toISOString(),
    };
  };

  const [draft, setDraft] = useState<ExamOrderRecord>(emptyDraft);

  /** Blocks + duties belonging to a cycle (used by the cycle-scoped orders). */
  const contextForCycle = useMemo(() => {
    const build = (cycle?: ExamCycle) => {
      const inCycle = (d: string) => (cycle ? cycleContainsDate(cycle, d) : false);
      const cycleBlocks = Object.entries(blocksByDate)
        .filter(([date]) => inCycle(date))
        .flatMap(([, list]) =>
          list.map((b) => ({
            blockNumber: b.blockNumber,
            roomNumber: b.roomNumber,
            candidates: b.totalAllocated,
            papers: b.subjectSummary.map((s) => s.subjectCode),
          }))
        );
      const cycleDuties = duties
        .filter((d) => inCycle(d.examDate))
        .map((d) => ({
          role: d.role.replace(/_/g, " "),
          staffName: d.staffName,
          blockNumber: d.assignedBlockNumber,
        }));
      return { cycleBlocks, cycleDuties };
    };
    return build;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blocksByDate, duties, cycles]);

  /** Live data snapshot used to draft the order text with real numbers. */
  const draftContext = useMemo(() => {
    const byBlock = new Map<number, string[]>();
    duties.forEach((d) => {
      if (d.assignedBlockNumber) {
        byBlock.set(d.assignedBlockNumber, [
          ...(byBlock.get(d.assignedBlockNumber) ?? []),
          d.staffName,
        ]);
      }
    });

    const receivedMap = new Map<string, number>();
    receipts.forEach((r) =>
      receivedMap.set(r.itemType, (receivedMap.get(r.itemType) ?? 0) + r.quantity)
    );
    const issuedMap = new Map<string, { qty: number; to: Set<string> }>();
    issues.forEach((i) => {
      const cur = issuedMap.get(i.itemType) ?? { qty: 0, to: new Set<string>() };
      cur.qty += i.quantity;
      cur.to.add(i.issuedToName);
      issuedMap.set(i.itemType, cur);
    });

    return {
      academicYear,
      sessionName,
      examDate,
      slot,
      principalName: collegeProfile.principalName,
      collegeName: collegeProfile.collegeName,
      centerCode: collegeProfile.centerCode,
      blocks: (blocksByDate[examDate] ?? []).map((b) => ({
        blockNumber: b.blockNumber,
        roomNumber: b.roomNumber,
        candidates: b.totalAllocated,
        papers: b.subjectSummary.map((s) => s.subjectCode),
      })),
      duties: duties.map((d) => ({
        role: d.role.replace(/_/g, " "),
        staffName: d.staffName,
        blockNumber: d.assignedBlockNumber,
      })),
      receivedItems: Array.from(receivedMap.entries()).map(([item, quantity]) => ({
        item,
        quantity,
      })),
      issuedItems: Array.from(issuedMap.entries()).map(([item, v]) => ({
        item,
        quantity: v.qty,
        to: Array.from(v.to).join(", ") || "staff",
      })),
      grievanceCount: students.length,
      // reference kept for future use; keeps the roster/duty join explicit
      _staffCount: staff.length,
      _byBlock: byBlock.size,
    };
  }, [
    academicYear,
    sessionName,
    examDate,
    slot,
    collegeProfile,
    blocksByDate,
    duties,
    staff,
    students,
    receipts,
    issues,
  ]);

  const regenerateBody = (type: ExamOrderType, cycle?: ExamCycle) => {
    const t = EXAM_ORDER_TYPES.find((x) => x.key === type);
    const scoped = cycle
      ? { ...draftContext, blocks: contextForCycle(cycle).cycleBlocks, duties: contextForCycle(cycle).cycleDuties }
      : draftContext;
    setDraft((d) => ({
      ...d,
      orderType: type,
      subject: t?.label ?? d.subject,
      body: buildOrderBody(type, scoped),
    }));
  };

  /**
   * Issues the standard set of orders for a cycle in one action — this is what
   * the exam cell repeats at the start of every 10-12 day phase.
   */
  const issueCycleOrders = (cycle: ExamCycle) => {
    const tag = cycleTag(cycle.name);
    const { cycleBlocks, cycleDuties } = contextForCycle(cycle);
    const scoped = { ...draftContext, blocks: cycleBlocks, duties: cycleDuties };
    const types: ExamOrderType[] = ["DUTY", "SEATING", "STRONG_ROOM"];
    const created: ExamOrderRecord[] = [];
    types.forEach((type) => {
      const meta = EXAM_ORDER_TYPES.find((t) => t.key === type);
      created.push({
        id: `ord-${Date.now()}-${type}`,
        orderNo: nextOrderNumber([...orders, ...created], academicYear, "BJCA", tag),
        orderType: type,
        orderDate: new Date().toISOString().slice(0, 10),
        academicYear,
        sessionName,
        cycleId: cycle.id,
        cycleName: cycle.name,
        cycleRange: formatCycleRange(cycle),
        subject: `${cycle.name} — ${meta?.label ?? type}`,
        body: buildOrderBody(type, scoped),
        issuedBy: collegeProfile.principalName,
        countersignedBy: collegeProfile.ceoName,
        status: "ISSUED",
        createdAt: new Date().toISOString(),
      });
    });
    onUpdateOrders([...created, ...orders]);
    setPreview(created[0]);
  };

  const saveDraft = (status: "DRAFT" | "ISSUED") => {
    const record: ExamOrderRecord = {
      ...draft,
      body: draft.body.trim() || buildOrderBody(draft.orderType, draftContext),
      status,
    };
    onUpdateOrders([
      record,
      ...orders.filter((o) => o.id !== record.id),
    ]);
    setPreview(record);
    setDraft(emptyDraft());
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders
      .filter((o) =>
        !q
          ? true
          : [o.orderNo, o.subject, orderTypeLabel(o.orderType), o.issuedBy]
              .join(" ")
              .toLowerCase()
              .includes(q)
      )
      .sort((a, b) => b.orderDate.localeCompare(a.orderDate));
  }, [orders, search]);

  const pendingCount = pendingOrders(orders).length;

  return (
    <div className="space-y-4 animate-fadeIn">
      <SubTabBar
        tabs={[
          {
            key: "cycles",
            label: "Cycles (10-12 Day Phases)",
            count: cycles.length,
            mode: "Session Planning",
          },
          { key: "draft", label: "Main (Draft Order)", mode: "Order Drafting" },
          {
            key: "records",
            label: "Records (Issued Orders)",
            count: orders.length,
            mode: "Records Ledger",
          },
        ]}
        active={tab}
        onChange={setTab}
      />

      {/* KPI + actions */}
      <div className="p-5 rounded-xl border border-slate-200 bg-white shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-brand-50 text-brand-700">
              <ScrollText size={22} />
            </div>
            <div>
              <h2 className="text-base font-black text-navy-900">
                Principal&apos;s Examination Orders
              </h2>
              <p className="text-xs text-slate-500 max-w-2xl">
                Every exam order of the college is issued under the signature of
                the Principal / Chief Conductor. Draft the order here with live
                data (blocks, duty roster, stationery), print it, obtain the
                signature and keep it on record.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold">
              Awaiting signature: {pendingCount}
            </span>
            <button
              onClick={() => setDraft(emptyDraft())}
              className="px-3.5 py-2 rounded-xl bg-brand-700 hover:bg-brand-800 text-white text-xs font-black flex items-center gap-1.5"
            >
              <Plus size={14} /> New Order
            </button>
          </div>
        </div>
      </div>

      {/* ---------------- CYCLES TAB ---------------- */}
      {tab === "cycles" && (
        <div className="space-y-3">
          <div className="p-4 rounded-xl border border-slate-200 bg-white flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shadow-sm">
            <p className="text-xs text-slate-600 max-w-2xl">
              A winter / summer session runs about three months and is split
              into phases of roughly 10-12 days. <strong>
                Fresh orders must be issued at the start of every phase
              </strong>{" "}
              — this screen derives the phases from your published timetable and
              issues the complete duty + seating + strong-room set in one click.
            </p>
            <button
              onClick={() => {
                const derived = deriveCyclesFromTimetable(timetable, sessionName, 12);
                if (derived.length === 0) {
                  return;
                }
                onUpdateCycles(derived);
              }}
              className="px-3.5 py-2 rounded-xl bg-brand-700 hover:bg-brand-800 text-white text-xs font-black flex items-center gap-1.5 shrink-0"
            >
              <RefreshCcw size={14} /> Derive Phases from Timetable
            </button>
          </div>

          {cycles.length === 0 ? (
            <div className="p-10 text-center text-slate-400 text-xs rounded-xl border border-slate-200 bg-white">
              No phases yet. Import the consolidated timetable first, then click{" "}
              <strong>Derive Phases from Timetable</strong>.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {cycles.map((c) => {
                const cycleOrders = orders.filter(
                  (o) => o.cycleId === c.id
                );
                const days =
                  Math.round(
                    (new Date(c.endDate).getTime() -
                      new Date(c.startDate).getTime()) /
                      86_400_000
                  ) + 1;
                const { cycleBlocks, cycleDuties } = contextForCycle(c);
                return (
                  <div
                    key={c.id}
                    className="p-4 rounded-xl border border-slate-200 bg-white shadow-sm space-y-3 flex flex-col"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-black text-navy-900">
                          {c.name}
                        </h3>
                        <p className="text-[11px] text-slate-500 font-mono">
                          {formatCycleRange(c)} · {days} day{days === 1 ? "" : "s"}
                        </p>
                      </div>
                      <span className="px-2 py-0.5 rounded-md bg-brand-50 text-brand-700 border border-brand-200 text-[10px] font-black">
                        {cycleTag(c.name)}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="py-1.5 rounded-lg bg-slate-50 border border-slate-200">
                        <p className="text-sm font-black text-navy-900 font-mono">
                          {cycleBlocks.length}
                        </p>
                        <p className="text-[9px] font-bold uppercase text-slate-400">
                          Blocks
                        </p>
                      </div>
                      <div className="py-1.5 rounded-lg bg-slate-50 border border-slate-200">
                        <p className="text-sm font-black text-navy-900 font-mono">
                          {cycleDuties.length}
                        </p>
                        <p className="text-[9px] font-bold uppercase text-slate-400">
                          Duties
                        </p>
                      </div>
                      <div className="py-1.5 rounded-lg bg-slate-50 border border-slate-200">
                        <p className="text-sm font-black text-navy-900 font-mono">
                          {cycleOrders.length}
                        </p>
                        <p className="text-[9px] font-bold uppercase text-slate-400">
                          Orders
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        onClick={() => issueCycleOrders(c)}
                        className="flex-1 px-3 py-1.5 rounded-lg bg-brand-700 hover:bg-brand-800 text-white text-[11px] font-black flex items-center justify-center gap-1"
                      >
                        <Stamp size={12} /> Issue All Orders
                      </button>
                      <button
                        onClick={() => {
                          setDraft(emptyDraft(c));
                          regenerateBody("DUTY", c);
                          setTab("draft");
                        }}
                        className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold"
                      >
                        Draft One
                      </button>
                    </div>

                    {cycleOrders.length > 0 && (
                      <div className="pt-2 border-t border-slate-100 space-y-1">
                        {cycleOrders.map((o) => (
                          <button
                            key={o.id}
                            onClick={() => setPreview(o)}
                            className="w-full text-left flex items-center justify-between gap-2 px-2 py-1 rounded-md hover:bg-slate-50 text-[11px]"
                          >
                            <span className="font-mono font-bold text-navy-900 truncate">
                              {o.orderNo}
                            </span>
                            <span className="text-slate-500 truncate">
                              {o.cycleName} · {orderTypeLabel(o.orderType)}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ---------------- DRAFT TAB ---------------- */}
      {tab === "draft" && (
        <div className="grid grid-cols-1 xl:grid-cols-5 gap-4">
          {/* Draft form */}
          <div className="xl:col-span-2 p-5 rounded-xl border border-slate-200 bg-white shadow-sm space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Order No.
                </span>
                <input
                  type="text"
                  value={draft.orderNo}
                  onChange={(e) => setDraft({ ...draft, orderNo: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-mono font-bold text-navy-900 outline-none focus:border-brand-600"
                />
              </label>
              <label className="block">
                <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Order Date
                </span>
                <input
                  type="date"
                  value={draft.orderDate}
                  onChange={(e) => setDraft({ ...draft, orderDate: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-navy-900 outline-none focus:border-brand-600"
                />
              </label>
            </div>

            <label className="block">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                Order Type
              </span>
              <select
                value={draft.orderType}
                onChange={(e) => regenerateBody(e.target.value as ExamOrderType)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs outline-none focus:border-brand-600"
              >
                {EXAM_ORDER_TYPES.map((t) => (
                  <option key={t.key} value={t.key}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                Subject Line
              </span>
              <input
                type="text"
                value={draft.subject}
                onChange={(e) => setDraft({ ...draft, subject: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-navy-900 outline-none focus:border-brand-600"
              />
            </label>

            <label className="block">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1 flex items-center justify-between">
                <span>Order Text</span>
                <button
                  type="button"
                  onClick={() => regenerateBody(draft.orderType)}
                  className="text-[10px] font-black text-brand-700 hover:underline flex items-center gap-1"
                >
                  <RefreshCcw size={11} /> Fill from live data
                </button>
              </span>
              <textarea
                rows={16}
                value={draft.body}
                onChange={(e) => setDraft({ ...draft, body: e.target.value })}
                placeholder="Order text is drafted automatically from the current blocks, duty roster and stationery registers — or type it yourself."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-[11px] leading-relaxed text-navy-900 outline-none focus:border-brand-600 font-mono"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Issued By (Principal)
                </span>
                <input
                  type="text"
                  value={draft.issuedBy}
                  onChange={(e) => setDraft({ ...draft, issuedBy: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-navy-900 outline-none focus:border-brand-600"
                />
              </label>
              <label className="block">
                <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Countersigned By (CEO)
                </span>
                <input
                  type="text"
                  value={draft.countersignedBy ?? ""}
                  onChange={(e) =>
                    setDraft({ ...draft, countersignedBy: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-navy-900 outline-none focus:border-brand-600"
                />
              </label>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                onClick={() => saveDraft("ISSUED")}
                className="px-4 py-2 rounded-xl bg-brand-700 hover:bg-brand-800 text-white text-xs font-black flex items-center gap-1.5"
              >
                <Stamp size={14} /> Save as Issued &amp; Print
              </button>
              <button
                onClick={() => saveDraft("DRAFT")}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
              >
                Save as Draft
              </button>
            </div>
          </div>

          {/* Live preview */}
          <div className="xl:col-span-3">
            <PrintableExamOrder
              order={{
                ...draft,
                body:
                  draft.body.trim() ||
                  buildOrderBody(draft.orderType, draftContext),
              }}
              collegeProfile={collegeProfile}
              isInline
            />
          </div>
        </div>
      )}

      {/* ---------------- RECORDS TAB ---------------- */}
      {tab === "records" && (
        <div className="space-y-3">
          <BulkActionBar
            selectedCount={selectedIds.length}
            totalCount={filtered.length}
            noun="order"
            isAllSelected={
              filtered.length > 0 && selectedIds.length === filtered.length
            }
            onSelectAll={() =>
              setSelectedIds(
                selectedIds.length === filtered.length
                  ? []
                  : filtered.map((o) => o.id)
              )
            }
            actions={[
              {
                key: "sign",
                label: "Mark Signed",
                icon: CheckCircle2,
                variant: "brand",
                onClick: () => {
                  onUpdateOrders(
                    orders.map((o) =>
                      selectedIds.includes(o.id)
                        ? { ...o, status: "ISSUED" }
                        : o
                    )
                  );
                  setSelectedIds([]);
                },
              },
              {
                key: "print",
                label: "Print Selected",
                icon: Printer,
                variant: "neutral",
                onClick: () => {
                  const first = orders.find((o) => o.id === selectedIds[0]);
                  if (first) setPreview(first);
                },
              },
            ]}
            confirmDelete={() => {
              onUpdateOrders(orders.filter((o) => !selectedIds.includes(o.id)));
              setSelectedIds([]);
            }}
            onClearSelection={() => setSelectedIds([])}
            deleteLabel="Delete Orders"
          />

          <div className="flex items-center justify-end gap-2">
            <div className="relative">
              <Search
                size={13}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search order no / subject..."
                className="pl-8 pr-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs text-navy-900 outline-none focus:border-brand-600 w-full sm:w-64"
              />
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            {filtered.length === 0 ? (
              <div className="p-10 text-center text-slate-400 text-xs">
                No orders issued yet. Draft one from the Main tab.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50">
                    <tr className="border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px] tracking-wider">
                      <th className="py-3 px-3 w-10" />
                      <th className="py-3 px-3">Order No.</th>
                      <th className="py-3 px-3">Type</th>
                      <th className="py-3 px-3">Subject</th>
                      <th className="py-3 px-3">Date</th>
                      <th className="py-3 px-3">Issued By</th>
                      <th className="py-3 px-3 text-center">Status</th>
                      <th className="py-3 px-3 text-center">Print</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((o) => (
                      <tr
                        key={o.id}
                        className={`border-b border-slate-100 ${
                          selectedIds.includes(o.id) ? "bg-brand-50/50" : ""
                        }`}
                      >
                        <td className="py-2.5 px-3">
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(o.id)}
                            onChange={() =>
                              setSelectedIds((prev) =>
                                prev.includes(o.id)
                                  ? prev.filter((x) => x !== o.id)
                                  : [...prev, o.id]
                              )
                            }
                            className="rounded border-slate-300 text-brand-700"
                          />
                        </td>
                        <td className="py-2.5 px-3 font-mono font-bold text-navy-900">
                          {o.orderNo}
                        </td>
                        <td className="py-2.5 px-3 text-slate-600">
                          {orderTypeLabel(o.orderType)}
                        </td>
                        <td className="py-2.5 px-3 text-slate-700 max-w-[240px] truncate">
                          {o.subject}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-600">
                          {o.orderDate}
                        </td>
                        <td className="py-2.5 px-3 text-slate-700">{o.issuedBy}</td>
                        <td className="py-2.5 px-3 text-center">
                          {o.status === "ISSUED" ? (
                            <span className="px-2 py-1 rounded border bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px] font-bold">
                              SIGNED
                            </span>
                          ) : (
                            <span className="px-2 py-1 rounded border bg-amber-50 text-amber-700 border-amber-200 text-[10px] font-bold">
                              AWAITING SIGNATURE
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <button
                            onClick={() => setPreview(o)}
                            className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600"
                            title="Open printable order"
                          >
                            <Printer size={13} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Print preview overlay */}
      {preview && (
        <div className="fixed inset-0 z-[70] bg-black/80 backdrop-blur-sm overflow-y-auto p-6 print:p-0 print:bg-white">
          <PrintableExamOrder
            order={preview}
            collegeProfile={collegeProfile}
            onClose={() => setPreview(null)}
          />
        </div>
      )}
    </div>
  );
}