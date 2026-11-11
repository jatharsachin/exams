// src/components/sections/audit/StationeryAuditSection.tsx
"use client";

import React, { useMemo, useState } from "react";
import SubTabBar from "@/components/ui/SubTabBar";
import { reconcileStock } from "@/lib/stock-reconciliation";
import PrintableStockReconciliation from "@/components/PrintableStockReconciliation";
import {
  Package,
  Save,
  Check,
  Plus,
  Download,
  Printer,
  AlertTriangle,
} from "lucide-react";
import {
  COLLEGE_PROFILE,
  InventoryRecord,
  StockReceiptRecord,
  StockIssueRecord,
  CollegeProfile,
} from "@/lib/sample-data";
import BulkActionBar from "@/components/BulkActionBar";
import { exportStockRegisters } from "@/lib/post-exam-utils";

interface StationeryAuditSectionProps {
  inventory: InventoryRecord[];
  onSaveInventory?: () => void;
  isInventorySaved?: boolean;
  receipts: StockReceiptRecord[];
  onUpdateReceipts: (records: StockReceiptRecord[]) => void;
  issues: StockIssueRecord[];
  onUpdateIssues: (records: StockIssueRecord[]) => void;
  collegeProfile?: CollegeProfile;
  /** Candidates -> block/room context for the handover register */
  blocks: { blockNumber: number; roomNumber: string }[];
  /** Live session (for the reconciliation sheet header). */
  examDate?: string;
  slot?: string;
  /** Candidate count -> how much stationery the live exam needs. */
  candidatesCount?: number;
}

type Tab = "ledger" | "reconciliation" | "receipts" | "issues";

const ITEM_TYPES = [
  "32-Page Main Answer Book (Savitribai Phule Pune University)",
  "24-Page Main Answer Book (Savitribai Phule Pune University)",
  "Savitribai Phule Pune University Barcode Stickers (Identity Mask)",
  "Savitribai Phule Pune University Hollow Craft Stickers (Black)",
  "OMR Sheet",
  "Other",
];

const SOURCES = [
  "Savitribai Phule Pune University Godown (examinward.unipune.ac.in/Godown)",
  "Savitribai Phule Pune University University Examination Department",
  "Savitribai Phule Pune University Central Office / Store",
  "Printed locally at college",
  "Other",
];

const emptyReceipt: Partial<StockReceiptRecord> = {
  receiptDate: new Date().toISOString().slice(0, 10),
  itemType: ITEM_TYPES[0],
  quantity: 0,
  source: SOURCES[0],
  receiptNo: "",
  receivedBy: "",
};

const emptyIssue: Partial<StockIssueRecord> = {
  issueDate: new Date().toISOString().slice(0, 10),
  itemType: ITEM_TYPES[0],
  quantity: 0,
  issuedToName: "",
  issuedBy: "",
};

export default function StationeryAuditSection({
  inventory,
  onSaveInventory,
  isInventorySaved = true,
  receipts,
  onUpdateReceipts,
  issues,
  onUpdateIssues,
  collegeProfile,
  blocks,
  examDate = "",
  slot = "",
  candidatesCount = 0,
}: StationeryAuditSectionProps) {
  const [tab, setTab] = useState<Tab>("ledger");
  const [selectedReceipts, setSelectedReceipts] = useState<string[]>([]);
  const [selectedIssues, setSelectedIssues] = useState<string[]>([]);
  const [receiptForm, setReceiptForm] = useState<Partial<StockReceiptRecord>>(emptyReceipt);
  const [showReceiptForm, setShowReceiptForm] = useState(false);
  const [issueForm, setIssueForm] = useState<Partial<StockIssueRecord>>(emptyIssue);
  const [showIssueForm, setShowIssueForm] = useState(false);
  const [formError, setFormError] = useState("");
  const [showReconciliationPrint, setShowReconciliationPrint] = useState(false);


  /** Register totals reconciled against the ledger, item by item. */
  const reconciliation = useMemo(() => {
    const received = new Map<string, number>();
    const issued = new Map<string, number>();
    receipts.forEach((r) =>
      received.set(r.itemType, (received.get(r.itemType) ?? 0) + (r.quantity || 0))
    );
    issues.forEach((i) =>
      issued.set(i.itemType, (issued.get(i.itemType) ?? 0) + (i.quantity || 0))
    );
    return { received, issued };
  }, [receipts, issues]);

  /** Physical-vs-record reconciliation of the strong room. */
  const stockRec = useMemo(
    () =>
      reconcileStock(inventory, receipts, issues, candidatesCount, blocks?.length ?? 0),
    [inventory, receipts, issues, candidatesCount, blocks]
  );

  const totalReceived = receipts.reduce((s, r) => s + (r.quantity || 0), 0);
  const totalIssued = issues.reduce((s, i) => s + (i.quantity || 0), 0);
  const totalReturned = issues.reduce(
    (s, i) => s + (i.returnedQuantity || 0),
    0
  );

  const toggleOne = (
    id: string,
    list: string[],
    setter: (v: string[]) => void
  ) => {
    setter(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  };

  const saveReceipt = () => {
    if (!receiptForm.receiptNo?.trim() || !receiptForm.receivedBy?.trim()) {
      setFormError("Receipt/challan number and received-by are required.");
      return;
    }
    if (!receiptForm.quantity || receiptForm.quantity <= 0) {
      setFormError("Quantity received must be greater than zero.");
      return;
    }
    const rec: StockReceiptRecord = {
      id: receiptForm.id ?? `rcp-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      receiptDate: receiptForm.receiptDate ?? new Date().toISOString().slice(0, 10),
      itemType: receiptForm.itemType ?? ITEM_TYPES[0],
      quantity: Number(receiptForm.quantity),
      serialFrom: receiptForm.serialFrom?.trim(),
      serialTo: receiptForm.serialTo?.trim(),
      source: receiptForm.source ?? SOURCES[0],
      receiptNo: receiptForm.receiptNo.trim(),
      vehicleNo: receiptForm.vehicleNo?.trim(),
      receivedBy: receiptForm.receivedBy.trim(),
      remarks: receiptForm.remarks?.trim(),
    };
    onUpdateReceipts(
      receiptForm.id
        ? receipts.map((r) => (r.id === receiptForm.id ? rec : r))
        : [rec, ...receipts]
    );
    setShowReceiptForm(false);
    setFormError("");
  };

  const saveIssue = () => {
    if (!issueForm.issuedToName?.trim() || !issueForm.issuedBy?.trim()) {
      setFormError("Issued-to and issued-by are required.");
      return;
    }
    if (!issueForm.quantity || issueForm.quantity <= 0) {
      setFormError("Quantity handed over must be greater than zero.");
      return;
    }
    const rec: StockIssueRecord = {
      id: issueForm.id ?? `iss-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      issueDate: issueForm.issueDate ?? new Date().toISOString().slice(0, 10),
      examDate: issueForm.examDate ?? "",
      slot: issueForm.slot ?? "",
      itemType: issueForm.itemType ?? ITEM_TYPES[0],
      quantity: Number(issueForm.quantity),
      serialFrom: issueForm.serialFrom?.trim(),
      serialTo: issueForm.serialTo?.trim(),
      blockNumber: issueForm.blockNumber,
      roomNumber: issueForm.roomNumber?.trim(),
      issuedToName: issueForm.issuedToName.trim(),
      issuedToCode: issueForm.issuedToCode?.trim(),
      issuedToRole: issueForm.issuedToRole?.trim(),
      issuedBy: issueForm.issuedBy.trim(),
      returnedQuantity: issueForm.returnedQuantity
        ? Number(issueForm.returnedQuantity)
        : undefined,
      returnedDate: issueForm.returnedDate?.trim(),
      remarks: issueForm.remarks?.trim(),
    };
    onUpdateIssues(
      issueForm.id
        ? issues.map((i) => (i.id === issueForm.id ? rec : i))
        : [rec, ...issues]
    );
    setShowIssueForm(false);
    setFormError("");
  };

  return (
    <div className="space-y-4 animate-fadeIn">
      {/* Header + tabs */}
      <div className="p-5 rounded-xl border border-slate-200 bg-white space-y-4 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-brand-50 text-brand-700">
              <Package size={22} />
            </div>
            <div>
              <h2 className="text-base font-black text-navy-900">
                Answer Sheets, Barcode &amp; Strong Room Register
              </h2>
              <p className="text-xs text-slate-500 max-w-2xl">
                What the university sends, how much was received, and exactly
                who carried which quantity into which exam block.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => exportStockRegisters(receipts, issues, collegeProfile)}
              disabled={receipts.length === 0 && issues.length === 0}
              className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold border border-slate-200 flex items-center gap-1.5 transition disabled:opacity-40"
            >
              <Download size={14} />
              <span>Export Both Registers</span>
            </button>
            {onSaveInventory && (
              <button
                onClick={onSaveInventory}
                className={`px-4 py-2 rounded-xl font-black text-xs flex items-center gap-1.5 transition ${
                  isInventorySaved
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                    : "bg-emerald-500 text-white animate-pulse"
                }`}
              >
                {isInventorySaved ? (
                  <>
                    <Check size={14} /> <span>Ledger Saved</span>
                  </>
                ) : (
                  <>
                    <Save size={14} /> <span>Save Ledger</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
              Received from University
            </span>
            <div className="text-lg font-black text-navy-900 font-mono">
              {totalReceived.toLocaleString()}
            </div>
            <div className="text-[10px] text-slate-400">
              across {receipts.length} inward entry/entries
            </div>
          </div>
          <div className="p-3 rounded-xl bg-brand-50 border border-brand-200">
            <span className="text-[10px] uppercase font-bold text-brand-700 tracking-wider">
              Handed Over at Exam
            </span>
            <div className="text-lg font-black text-brand-800 font-mono">
              {totalIssued.toLocaleString()}
            </div>
            <div className="text-[10px] text-brand-600">
              {issues.length} handover record(s)
            </div>
          </div>
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
            <span className="text-[10px] uppercase font-bold text-amber-700 tracking-wider">
              Returned Unused
            </span>
            <div className="text-lg font-black text-amber-800 font-mono">
              {totalReturned.toLocaleString()}
            </div>
            <div className="text-[10px] text-amber-600">
              back into strong room
            </div>
          </div>
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
            <span className="text-[10px] uppercase font-bold text-emerald-700 tracking-wider">
              Outstanding with Staff
            </span>
            <div className="text-lg font-black text-emerald-800 font-mono">
              {(totalIssued - totalReturned).toLocaleString()}
            </div>
            <div className="text-[10px] text-emerald-600">issued − returned</div>
          </div>
        </div>

        {/* Application-wide tab pattern (shared SubTabBar) */}
        <SubTabBar
          tabs={[
            { key: "ledger", label: "Stock Ledger", mode: "Stock Summary" },
            {
              key: "reconciliation",
              label: "Reconciliation",
              mode: "Physical vs Record",
            },
            {
              key: "receipts",
              label: "Goods Inward from University",
              count: receipts.length,
              mode: "Inward Register",
            },
            {
              key: "issues",
              label: "Handover to Staff",
              count: issues.length,
              mode: "Handover Register",
            },
          ]}
          active={tab}
          onChange={setTab}
        />
      </div>

      {/* ---------------- RECONCILIATION TAB ---------------- */}
      {tab === "reconciliation" && (
        <div className="space-y-3">
          <div className="rounded-xl border border-slate-200 bg-white shadow-sm p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-navy-900">
                Strong Room Reconciliation
              </h3>
              <p className="text-[11px] text-slate-500">
                Inward register vs handover register vs ledger — the physical
                balance of the strong room, item by item.
              </p>
            </div>
            <button
              onClick={() => setShowReconciliationPrint(true)}
              className="px-3.5 py-2 rounded-xl bg-brand-700 hover:bg-brand-800 text-white text-xs font-black flex items-center gap-1.5 transition"
            >
              <Printer size={14} />
              Print Reconciliation Sheet
            </button>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            {[
              { label: "Inwarded (University)", value: stockRec.totalReceived },
              { label: "Issued to Staff", value: stockRec.totalIssued },
              { label: "Returned Unused", value: stockRec.totalReturned },
              {
                label: "Expected in Strong Room",
                value: stockRec.totalExpected,
                tone: "text-brand-700 bg-brand-50 border-brand-200",
              },
              {
                label: "Variance (Physical − Record)",
                value: stockRec.totalVariance,
                tone:
                  stockRec.totalVariance !== 0
                    ? "text-rose-700 bg-rose-50 border-rose-200"
                    : "text-emerald-700 bg-emerald-50 border-emerald-200",
              },
            ].map((k) => (
              <div
                key={k.label}
                className={`p-3 rounded-xl border border-slate-200 ${
                  (k as { tone?: string }).tone ?? "bg-slate-50"
                }`}
              >
                <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">
                  {k.label}
                </span>
                <div className="text-lg font-black text-navy-900 font-mono">
                  {k.value.toLocaleString("en-IN")}
                </div>
              </div>
            ))}
          </div>

          {stockRec.discrepancies > 0 && (
            <div className="p-3 rounded-xl border border-rose-200 bg-rose-50 text-rose-800 text-xs font-semibold flex items-center gap-2">
              <AlertTriangle size={15} />
              {stockRec.discrepancies} item type(s) show a difference between the
              physical count and the recorded balance — please physically recount
              and correct the ledger.
            </div>
          )}

          <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50">
                  <tr className="border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px] tracking-wider">
                    <th className="py-3 px-3">Item</th>
                    <th className="py-3 px-3 text-right">Received</th>
                    <th className="py-3 px-3 text-right">Issued</th>
                    <th className="py-3 px-3 text-right">Returned</th>
                    <th className="py-3 px-3 text-right">With Staff</th>
                    <th className="py-3 px-3 text-right">Expected</th>
                    <th className="py-3 px-3 text-right">Ledger</th>
                    <th className="py-3 px-3 text-right">Variance</th>
                    <th className="py-3 px-3 text-right">Short for Exam</th>
                    <th className="py-3 px-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {stockRec.lines.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="p-8 text-center text-slate-400">
                        No stock records yet — inward the university material
                        first.
                      </td>
                    </tr>
                  ) : (
                    stockRec.lines.map((l) => (
                      <tr
                        key={l.itemType}
                        className={`border-b border-slate-100 ${
                          l.status === "SHORTAGE"
                            ? "bg-rose-50/40"
                            : l.status === "SURPLUS"
                              ? "bg-amber-50/40"
                              : ""
                        }`}
                      >
                        <td className="py-2.5 px-3">
                          <span className="font-bold text-navy-900">{l.itemType}</span>
                          {l.description && (
                            <span className="block text-[10px] text-slate-500">
                              {l.description}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono">{l.received.toLocaleString()}</td>
                        <td className="py-2.5 px-3 text-right font-mono">{l.issued.toLocaleString()}</td>
                        <td className="py-2.5 px-3 text-right font-mono text-emerald-700">
                          {l.returned.toLocaleString()}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-amber-700">
                          {l.outWithStaff.toLocaleString()}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-brand-700">
                          {l.expectedBalance.toLocaleString()}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono">{l.ledgerBalance.toLocaleString()}</td>
                        <td
                          className={`py-2.5 px-3 text-right font-mono font-black ${
                            l.variance === 0
                              ? "text-slate-500"
                              : l.variance > 0
                                ? "text-amber-700"
                                : "text-rose-700"
                          }`}
                        >
                          {l.variance > 0 ? "+" : ""}
                          {l.variance.toLocaleString()}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-rose-700">
                          {l.shortage > 0 ? l.shortage.toLocaleString() : "—"}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <span
                            className={`px-2 py-0.5 rounded border text-[10px] font-black ${
                              l.status === "BALANCED"
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : l.status === "SURPLUS"
                                  ? "bg-amber-50 text-amber-700 border-amber-200"
                                  : "bg-rose-50 text-rose-700 border-rose-200"
                            }`}
                          >
                            {l.status}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {showReconciliationPrint && (
        <div className="fixed inset-0 z-[60] bg-black/50 backdrop-blur-sm flex items-start justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-4xl bg-white rounded-xl shadow-2xl my-6">
            <PrintableStockReconciliation
              reconciliation={stockRec}
              collegeProfile={collegeProfile ?? COLLEGE_PROFILE}
              examDate={examDate}
              slot={slot}
              isInline={true}
              onClose={() => setShowReconciliationPrint(false)}
            />
          </div>
        </div>
      )}
      {/* ---------------- LEDGER TAB ---------------- */}
      {tab === "ledger" && (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50">
                <tr className="border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px] tracking-wider">
                  <th className="py-3 px-3">Item Description</th>
                  <th className="py-3 px-3">Specification / Code</th>
                  <th className="py-3 px-3 text-right">Received (Register)</th>
                  <th className="py-3 px-3 text-right">Issued (Register)</th>
                  <th className="py-3 px-3 text-right">Used in Blocks</th>
                  <th className="py-3 px-3 text-right">Damaged / Spoiled</th>
                  <th className="py-3 px-3 text-right">Balance in Strong Room</th>
                </tr>
              </thead>
              <tbody>
                {inventory.map((item) => (
                  <tr
                    key={item.id}
                    className="border-b border-slate-100 text-slate-700"
                  >
                    <td className="py-2.5 px-3 font-bold text-navy-900">
                      {item.itemType}
                    </td>
                    <td className="py-2.5 px-3 text-slate-500">
                      {item.description}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-brand-700 font-bold">
                      {(reconciliation.received.get(item.itemType) ?? 0).toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-brand-700 font-bold">
                      {(reconciliation.issued.get(item.itemType) ?? 0).toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-amber-600 font-bold">
                      {item.used.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-rose-700">
                      {item.spoiled.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-emerald-700 font-black text-sm">
                      {item.balanceStock.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="p-3 text-[11px] text-slate-500 border-t border-slate-100">
            The first two columns are now derived from the inward &amp; handover
            registers — enter a receipt once and every report, audit and stock
            statement stays in step.
          </p>
        </div>
      )}

      {/* ---------------- GOODS INWARD TAB ---------------- */}
      {tab === "receipts" && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <BulkActionBar
              selectedCount={selectedReceipts.length}
              totalCount={receipts.length}
              noun="receipt"
              isAllSelected={
                receipts.length > 0 && selectedReceipts.length === receipts.length
              }
              onSelectAll={() =>
                setSelectedReceipts(
                  selectedReceipts.length === receipts.length ? [] : receipts.map((r) => r.id)
                )
              }
              actions={[
                {
                  key: "edit",
                  label: "Edit Selected",
                  icon: undefined,
                  variant: "neutral",
                  onClick: () => {
                    const rec = receipts.find((r) => r.id === selectedReceipts[0]);
                    if (rec) {
                      setReceiptForm({ ...rec });
                      setShowReceiptForm(true);
                    }
                    if (selectedReceipts.length > 1)
                      setFormError("Edit works on one receipt at a time.");
                  },
                },
              ]}
              confirmDelete={() => {
                onUpdateReceipts(
                  receipts.filter((r) => !selectedReceipts.includes(r.id))
                );
                setSelectedReceipts([]);
              }}
              onClearSelection={() => setSelectedReceipts([])}
              deleteLabel="Delete Receipts"
            />
            <button
              onClick={() => {
                setReceiptForm({ ...emptyReceipt });
                setShowReceiptForm(true);
                setFormError("");
              }}
              className="px-3.5 py-2 rounded-xl bg-brand-700 hover:bg-brand-800 text-white text-xs font-black flex items-center gap-1.5 shrink-0"
            >
              <Plus size={14} /> Record Inward
            </button>
          </div>

          {showReceiptForm && (
            <div className="p-5 rounded-xl border border-brand-200 bg-brand-50/40 space-y-3">
              <h3 className="text-sm font-bold text-navy-900">
                {receiptForm.id ? "Update inward entry" : "New goods inward entry"}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {(
                  [
                    ["receiptDate", "Received On", "date"],
                    ["receiptNo", "Challan / Receipt No. *", "text"],
                    ["quantity", "Quantity Received *", "number"],
                    ["vehicleNo", "Vehicle / Transport", "text"],
                    ["serialFrom", "Serial From", "text"],
                    ["serialTo", "Serial To", "text"],
                    ["receivedBy", "Received By (staff) *", "text"],
                  ] as const
                ).map(([key, label, type]) => (
                  <label key={key} className="block">
                    <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      {label}
                    </span>
                    <input
                      type={type}
                      value={String(receiptForm[key] ?? "")}
                      onChange={(e) =>
                        setReceiptForm({
                          ...receiptForm,
                          [key]:
                            type === "number"
                              ? e.target.value === ""
                                ? undefined
                                : Number(e.target.value)
                              : e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-navy-900 outline-none focus:border-brand-600"
                    />
                  </label>
                ))}
                <label className="block">
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Item Type
                  </span>
                  <select
                    value={receiptForm.itemType}
                    onChange={(e) =>
                      setReceiptForm({ ...receiptForm, itemType: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs outline-none focus:border-brand-600"
                  >
                    {ITEM_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block sm:col-span-2">
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Received From
                  </span>
                  <select
                    value={receiptForm.source}
                    onChange={(e) =>
                      setReceiptForm({ ...receiptForm, source: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs outline-none focus:border-brand-600"
                  >
                    {SOURCES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block sm:col-span-2 lg:col-span-4">
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Remarks
                  </span>
                  <input
                    type="text"
                    value={receiptForm.remarks ?? ""}
                    onChange={(e) =>
                      setReceiptForm({ ...receiptForm, remarks: e.target.value })
                    }
                    placeholder="Condition on receipt, shortage, seal number, etc."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs outline-none focus:border-brand-600"
                  />
                </label>
              </div>
              {formError && <p className="text-xs font-bold text-rose-600">{formError}</p>}
              <div className="flex items-center gap-2">
                <button
                  onClick={saveReceipt}
                  className="px-4 py-2 rounded-xl bg-brand-700 hover:bg-brand-800 text-white text-xs font-black"
                >
                  {receiptForm.id ? "Update Entry" : "Add Inward Entry"}
                </button>
                <button
                  onClick={() => {
                    setShowReceiptForm(false);
                    setFormError("");
                  }}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-sm">
            {receipts.length === 0 ? (
              <div className="p-10 text-center text-slate-400 text-xs">
                No inward entries yet. Record what the university hands over —
                answer sheets and security barcodes with their serial range.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-50">
                    <tr className="border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px] tracking-wider">
                      <th className="py-3 px-3 w-10" />
                      <th className="py-3 px-3">Date</th>
                      <th className="py-3 px-3">Item</th>
                      <th className="py-3 px-3 text-right">Qty</th>
                      <th className="py-3 px-3">Serial Range</th>
                      <th className="py-3 px-3">Received From</th>
                      <th className="py-3 px-3">Challan No.</th>
                      <th className="py-3 px-3">Received By</th>
                    </tr>
                  </thead>
                  <tbody>
                    {receipts.map((r) => (
                      <tr
                        key={r.id}
                        className={`border-b border-slate-100 ${
                          selectedReceipts.includes(r.id) ? "bg-brand-50/50" : ""
                        }`}
                      >
                        <td className="py-2.5 px-3">
                          <input
                            type="checkbox"
                            checked={selectedReceipts.includes(r.id)}
                            onChange={() =>
                              toggleOne(r.id, selectedReceipts, setSelectedReceipts)
                            }
                            className="rounded border-slate-300 text-brand-700"
                          />
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-600">
                          {r.receiptDate}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-navy-900">
                          {r.itemType}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-black text-brand-700">
                          {r.quantity.toLocaleString()}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-600">
                          {r.serialFrom || r.serialTo
                            ? `${r.serialFrom ?? "—"} → ${r.serialTo ?? "—"}`
                            : "—"}
                        </td>
                        <td className="py-2.5 px-3 text-slate-500 max-w-[220px]">
                          {r.source}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-700">
                          {r.receiptNo}
                        </td>
                        <td className="py-2.5 px-3 text-slate-700">
                          {r.receivedBy}
                          {r.vehicleNo && (
                            <span className="block text-[10px] text-slate-400">
                              Vehicle {r.vehicleNo}
                            </span>
                          )}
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

      {/* ---------------- HANDOVER TAB ---------------- */}
      {tab === "issues" && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <BulkActionBar
              selectedCount={selectedIssues.length}
              totalCount={issues.length}
              noun="handover"
              isAllSelected={
                issues.length > 0 && selectedIssues.length === issues.length
              }
              onSelectAll={() =>
                setSelectedIssues(
                  selectedIssues.length === issues.length ? [] : issues.map((i) => i.id)
                )
              }
              actions={[
                {
                  key: "edit",
                  label: "Edit Selected",
                  variant: "neutral",
                  onClick: () => {
                    const rec = issues.find((i) => i.id === selectedIssues[0]);
                    if (rec) {
                      setIssueForm({ ...rec });
                      setShowIssueForm(true);
                    }
                    if (selectedIssues.length > 1)
                      setFormError("Edit works on one handover at a time.");
                  },
                },
              ]}
              confirmDelete={() => {
                onUpdateIssues(
                  issues.filter((i) => !selectedIssues.includes(i.id))
                );
                setSelectedIssues([]);
              }}
              onClearSelection={() => setSelectedIssues([])}
              deleteLabel="Delete Handovers"
            />
            <button
              onClick={() => {
                setIssueForm({ ...emptyIssue });
                setShowIssueForm(true);
                setFormError("");
              }}
              className="px-3.5 py-2 rounded-xl bg-brand-700 hover:bg-brand-800 text-white text-xs font-black flex items-center gap-1.5 shrink-0"
            >
              <Plus size={14} /> Record Handover
            </button>
          </div>

          {showIssueForm && (
            <div className="p-5 rounded-xl border border-brand-200 bg-brand-50/40 space-y-3">
              <h3 className="text-sm font-bold text-navy-900">
                {issueForm.id ? "Update handover" : "New exam-time handover"}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {(
                  [
                    ["issueDate", "Handover Date", "date"],
                    ["examDate", "Exam Date", "date"],
                    ["quantity", "Quantity Handed Over *", "number"],
                    ["serialFrom", "Serial From", "text"],
                    ["serialTo", "Serial To", "text"],
                    ["issuedToName", "Handed Over To *", "text"],
                    ["issuedToCode", "Employee Code", "text"],
                    ["issuedToRole", "Designation", "text"],
                    ["issuedBy", "Issued By (store) *", "text"],
                    ["returnedQuantity", "Returned Qty", "number"],
                    ["returnedDate", "Returned On", "date"],
                  ] as const
                ).map(([key, label, type]) => (
                  <label key={key} className="block">
                    <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      {label}
                    </span>
                    <input
                      type={type}
                      value={String(issueForm[key] ?? "")}
                      onChange={(e) =>
                        setIssueForm({
                          ...issueForm,
                          [key]:
                            type === "number"
                              ? e.target.value === ""
                                ? undefined
                                : Number(e.target.value)
                              : e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-navy-900 outline-none focus:border-brand-600"
                    />
                  </label>
                ))}
                <label className="block">
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Item Type
                  </span>
                  <select
                    value={issueForm.itemType}
                    onChange={(e) =>
                      setIssueForm({ ...issueForm, itemType: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs outline-none focus:border-brand-600"
                  >
                    {ITEM_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Block
                  </span>
                  <select
                    value={issueForm.blockNumber ?? ""}
                    onChange={(e) => {
                      const blkNo = e.target.value === "" ? undefined : Number(e.target.value);
                      const blk = blocks.find((b) => b.blockNumber === blkNo);
                      setIssueForm({
                        ...issueForm,
                        blockNumber: blkNo,
                        roomNumber: blk?.roomNumber,
                      });
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs outline-none focus:border-brand-600"
                  >
                    <option value="">— Select block —</option>
                    {blocks.map((b) => (
                      <option key={b.blockNumber} value={b.blockNumber}>
                        Block #{b.blockNumber} ({b.roomNumber})
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Slot
                  </span>
                  <select
                    value={issueForm.slot}
                    onChange={(e) => setIssueForm({ ...issueForm, slot: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs outline-none focus:border-brand-600"
                  >
                    <option value="">— Select —</option>
                    <option>MORNING (10:00 - 13:00)</option>
                    <option>AFTERNOON (14:00 - 17:00)</option>
                  </select>
                </label>
                <label className="block">
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Room
                  </span>
                  <input
                    type="text"
                    value={issueForm.roomNumber ?? ""}
                    onChange={(e) =>
                      setIssueForm({ ...issueForm, roomNumber: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs outline-none focus:border-brand-600"
                  />
                </label>
                <label className="block sm:col-span-2 lg:col-span-4">
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Remarks
                  </span>
                  <input
                    type="text"
                    value={issueForm.remarks ?? ""}
                    onChange={(e) =>
                      setIssueForm({ ...issueForm, remarks: e.target.value })
                    }
                    placeholder="Signature obtained, seal, shortage note, etc."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs outline-none focus:border-brand-600"
                  />
                </label>
              </div>
              {formError && <p className="text-xs font-bold text-rose-600">{formError}</p>}
              <div className="flex items-center gap-2">
                <button
                  onClick={saveIssue}
                  className="px-4 py-2 rounded-xl bg-brand-700 hover:bg-brand-800 text-white text-xs font-black"
                >
                  {issueForm.id ? "Update Handover" : "Add Handover"}
                </button>
                <button
                  onClick={() => {
                    setShowIssueForm(false);
                    setFormError("");
                  }}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-sm">
            {issues.length === 0 ? (
              <div className="p-10 text-center text-slate-400 text-xs">
                No handovers recorded. At exam time, enter who carried how many
                answer sheets / barcodes to which block — the audit trail Savitribai Phule Pune University
                asks for in the strong room inspection.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-50">
                    <tr className="border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px] tracking-wider">
                      <th className="py-3 px-3 w-10" />
                      <th className="py-3 px-3">Handover</th>
                      <th className="py-3 px-3">Exam Date / Block</th>
                      <th className="py-3 px-3">Item</th>
                      <th className="py-3 px-3 text-right">Qty</th>
                      <th className="py-3 px-3">Serial Range</th>
                      <th className="py-3 px-3">Handed To</th>
                      <th className="py-3 px-3">Issued By</th>
                      <th className="py-3 px-3 text-right">Returned</th>
                    </tr>
                  </thead>
                  <tbody>
                    {issues.map((i) => (
                      <tr
                        key={i.id}
                        className={`border-b border-slate-100 ${
                          selectedIssues.includes(i.id) ? "bg-brand-50/50" : ""
                        }`}
                      >
                        <td className="py-2.5 px-3">
                          <input
                            type="checkbox"
                            checked={selectedIssues.includes(i.id)}
                            onChange={() =>
                              toggleOne(i.id, selectedIssues, setSelectedIssues)
                            }
                            className="rounded border-slate-300 text-brand-700"
                          />
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-600">
                          {i.issueDate}
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="font-semibold text-navy-900">
                            {i.blockNumber ? `Block #${i.blockNumber}` : "—"}
                            {i.roomNumber ? ` (${i.roomNumber})` : ""}
                          </span>
                          <span className="block text-[10px] text-slate-500">
                            {i.examDate || "Exam date —"} ·{" "}
                            {i.slot?.startsWith("MORNING") ? "Morning" : i.slot ? "Afternoon" : "Slot —"}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-navy-900 max-w-[200px]">
                          {i.itemType}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-black text-brand-700">
                          {i.quantity.toLocaleString()}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-600">
                          {i.serialFrom || i.serialTo
                            ? `${i.serialFrom ?? "—"} → ${i.serialTo ?? "—"}`
                            : "—"}
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="font-bold text-navy-900">
                            {i.issuedToName}
                          </span>
                          <span className="block text-[10px] text-slate-500">
                            {i.issuedToRole || "—"}
                            {i.issuedToCode ? ` • ${i.issuedToCode}` : ""}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-slate-600">
                          {i.issuedBy}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-emerald-700 font-bold">
                          {i.returnedQuantity !== undefined
                            ? i.returnedQuantity.toLocaleString()
                            : "—"}
                          {i.returnedDate && (
                            <span className="block text-[10px] text-slate-400 font-normal">
                              {i.returnedDate}
                            </span>
                          )}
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
    </div>
  );
}
