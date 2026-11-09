// src/components/sections/services/RevaluationSection.tsx
"use client";

/**
 * Photocopy & Revaluation RECORD register.
 *
 * SPPU itself accepts, processes and decides photocopy/revaluation forms —
 * the college only keeps an inward record here (what came in, for whom, how
 * much was paid, and where it stands). Collected from `students` by PRN, so
 * seat, name and subject always match the university registry.
 */

import React, { useMemo, useState } from "react";
import { FileSearch, Plus, Download, Search, Pencil } from "lucide-react";
import BulkActionBar from "@/components/BulkActionBar";
import { MasterSubject, RevaluationRecord } from "@/lib/sample-data";
import { StudentCandidate } from "@/lib/seating-engine";
import { identityFromMaster } from "@/lib/data-service";
import { recordsToCsv, downloadCsv } from "@/lib/csv-export";
import {
  REVALUATION_STATUS_LABELS,
  REVALUATION_TYPE_LABELS,
  pendingRevaluations,
} from "@/lib/post-exam-utils";

interface Props {
  records: RevaluationRecord[];
  onUpdateRecords: (records: RevaluationRecord[]) => void;
  students: StudentCandidate[];
  subjects: MasterSubject[];
}

const STATUS_STYLES: Record<RevaluationRecord["status"], string> = {
  INWARDED: "bg-brand-50 text-brand-700 border-brand-200",
  SENT_TO_UNIVERSITY: "bg-amber-50 text-amber-700 border-amber-200",
  RESULT_AWAITED: "bg-amber-50 text-amber-700 border-amber-200",
  RETURNED: "bg-emerald-50 text-emerald-700 border-emerald-200",
};

const EMPTY: Partial<RevaluationRecord> = {
  formType: "BOTH",
  status: "INWARDED",
  amountPaid: 0,
  inwardDate: new Date().toISOString().slice(0, 10),
};

export default function RevaluationSection({
  records,
  onUpdateRecords,
  students,
  subjects,
}: Props) {
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "PENDING">("ALL");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [form, setForm] = useState<Partial<RevaluationRecord>>(EMPTY);
  const [error, setError] = useState("");

  const pending = pendingRevaluations(records).length;
  const feesCollected = records.reduce((sum, r) => sum + (r.amountPaid || 0), 0);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records
      .filter((r) => (statusFilter === "PENDING" ? pendingRevaluations([r]).length > 0 : true))
      .filter((r) =>
        !q
          ? true
          : [r.prnNumber, r.seatNumber, r.studentName, r.subjectCode, r.formNumber]
              .filter(Boolean)
              .some((v) => String(v).toLowerCase().includes(q))
      )
      .sort((a, b) => b.inwardDate.localeCompare(a.inwardDate));
  }, [records, search, statusFilter]);

  /** PRN hi seat number hai — PRN type karo, seat + naam master se bhar jayenge. */
  const fillFromPrn = () => {
    const val = (form.prnNumber ?? "").trim();
    if (!val) return;
    const id = identityFromMaster(students, val, { exact: true });
    if (id) {
      setForm((f) => ({
        ...f,
        seatNumber: id.seatNumber,
        studentName: id.studentName,
      }));
    }
  };

  const handleSubmit = () => {
    if (!form.prnNumber?.trim() || !form.studentName?.trim() || !form.subjectCode?.trim()) {
      setError("PRN, student name and subject are required.");
      return;
    }
    const clean: RevaluationRecord = {
      id: editingId ?? `rev-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      prnNumber: form.prnNumber.trim(),
      seatNumber: form.seatNumber?.trim(),
      studentName: form.studentName.trim().toUpperCase(),
      subjectCode: form.subjectCode.trim(),
      formType: form.formType ?? "BOTH",
      formNumber: form.formNumber?.trim() || undefined,
      amountPaid: Number(form.amountPaid) || 0,
      inwardDate: form.inwardDate || new Date().toISOString().slice(0, 10),
      status: form.status ?? "INWARDED",
      resultDate: form.resultDate?.trim() || undefined,
      remarks: form.remarks?.trim() || undefined,
    };
    onUpdateRecords(
      editingId ? records.map((r) => (r.id === editingId ? clean : r)) : [clean, ...records]
    );
    setForm({ ...EMPTY, inwardDate: new Date().toISOString().slice(0, 10) });
    setEditingId(null);
    setShowForm(false);
    setError("");
  };

  const startEdit = (r: RevaluationRecord) => {
    setForm({ ...r });
    setEditingId(r.id);
    setShowForm(true);
    setError("");
  };

  const exportCsv = () => {
    downloadCsv(
      `Photocopy_Revaluation_Register.csv`,
      recordsToCsv(filtered, [
        { header: "PRN", get: (r) => r.prnNumber },
        { header: "Seat No", get: (r) => r.seatNumber ?? "" },
        { header: "Student Name", get: (r) => r.studentName },
        { header: "Subject", get: (r) => r.subjectCode },
        { header: "Form Type", get: (r) => REVALUATION_TYPE_LABELS[r.formType] },
        { header: "Form No", get: (r) => r.formNumber ?? "" },
        { header: "Amount Paid", get: (r) => r.amountPaid },
        { header: "Inward Date", get: (r) => r.inwardDate },
        { header: "Status", get: (r) => REVALUATION_STATUS_LABELS[r.status] },
        { header: "Result Date", get: (r) => r.resultDate ?? "" },
        { header: "Remarks", get: (r) => r.remarks ?? "" },
      ])
    );
  };

  const [rowLimit, setRowLimit] = useState(200);
  const visible = filtered.slice(0, rowLimit);

  return (
    <div className="space-y-4 animate-fadeIn">
      <div className="p-5 rounded-xl border border-slate-200 bg-white space-y-4 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-brand-50 text-brand-700">
              <FileSearch size={22} />
            </div>
            <div>
              <h2 className="text-base font-black text-navy-900">
                Photocopy &amp; Revaluation Register
              </h2>
              <p className="text-xs text-slate-500 max-w-2xl">
                SPPU accepts and decides photocopy/revaluation forms itself —
                this register only tracks what the college inwarded, for whom,
                and where each form stands.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setForm({ ...EMPTY, inwardDate: new Date().toISOString().slice(0, 10) });
                setEditingId(null);
                setShowForm((v) => !v);
                setError("");
              }}
              className="px-3.5 py-2 rounded-xl bg-brand-700 hover:bg-brand-800 text-white text-xs font-black flex items-center gap-1.5 transition"
            >
              <Plus size={14} />
              <span>{showForm ? "Close Form" : "Record Form"}</span>
            </button>
            <button
              onClick={exportCsv}
              disabled={filtered.length === 0}
              className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold border border-slate-200 flex items-center gap-1.5 transition disabled:opacity-40"
            >
              <Download size={14} />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { label: "Forms Recorded", value: records.length, style: "bg-slate-50" },
            { label: "Pending Result", value: pending, style: "bg-amber-50 border-amber-200" },
            { label: "Fees Collected", value: `₹${feesCollected.toLocaleString("en-IN")}`, style: "bg-brand-50 border-brand-200" },
            { label: "Returned", value: records.filter((r) => r.status === "RETURNED").length, style: "bg-emerald-50 border-emerald-200" },
          ].map((kpi) => (
            <div key={kpi.label} className={`p-3 rounded-xl border border-slate-200 ${kpi.style}`}>
              <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">{kpi.label}</span>
              <div className="text-lg font-black text-navy-900 font-mono">{kpi.value}</div>
            </div>
          ))}
        </div>
      </div>

      {showForm && (
        <div className="p-5 rounded-xl border border-brand-200 bg-brand-50/40 space-y-3 shadow-sm">
          <h3 className="text-sm font-bold text-navy-900">
            {editingId ? "Update Record" : "New Photocopy / Revaluation Record"}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <label className="block">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">PRN (= Seat No) *</span>
              <input
                type="text"
                value={form.prnNumber ?? ""}
                onChange={(e) => setForm({ ...form, prnNumber: e.target.value })}
                onBlur={fillFromPrn}
                inputMode="numeric"
                placeholder="1202100450"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-mono outline-none focus:border-brand-600"
              />
            </label>
            <label className="block">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">Seat No</span>
              <input
                type="text"
                value={form.seatNumber ?? ""}
                onChange={(e) => setForm({ ...form, seatNumber: e.target.value })}
                inputMode="numeric"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-mono outline-none focus:border-brand-600"
              />
            </label>
            <label className="block">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">Student Name *</span>
              <input
                type="text"
                value={form.studentName ?? ""}
                onChange={(e) => setForm({ ...form, studentName: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-bold uppercase outline-none focus:border-brand-600"
              />
            </label>
            <label className="block">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">Subject *</span>
              <select
                value={form.subjectCode ?? ""}
                onChange={(e) => setForm({ ...form, subjectCode: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs outline-none focus:border-brand-600"
              >
                <option value="">— Choose subject —</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.subjectCode}>
                    {s.subjectCode} — {s.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">Form Type</span>
              <select
                value={form.formType}
                onChange={(e) => setForm({ ...form, formType: e.target.value as RevaluationRecord["formType"] })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs outline-none focus:border-brand-600"
              >
                {Object.entries(REVALUATION_TYPE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">Form No</span>
              <input
                type="text"
                value={form.formNumber ?? ""}
                onChange={(e) => setForm({ ...form, formNumber: e.target.value })}
                placeholder="SPPU form / challan no"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-mono outline-none focus:border-brand-600"
              />
            </label>
            <label className="block">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">Amount Paid (₹)</span>
              <input
                type="number"
                min={0}
                value={form.amountPaid ?? 0}
                onChange={(e) => setForm({ ...form, amountPaid: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs outline-none focus:border-brand-600"
              />
            </label>
            <label className="block">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">Inward Date</span>
              <input
                type="date"
                value={form.inwardDate ?? ""}
                onChange={(e) => setForm({ ...form, inwardDate: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs outline-none focus:border-brand-600"
              />
            </label>
            <label className="block">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">Status</span>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as RevaluationRecord["status"] })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs outline-none focus:border-brand-600"
              >
                {Object.entries(REVALUATION_STATUS_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">Result Date</span>
              <input
                type="date"
                value={form.resultDate ?? ""}
                onChange={(e) => setForm({ ...form, resultDate: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs outline-none focus:border-brand-600"
              />
            </label>
            <label className="block sm:col-span-2 lg:col-span-2">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">Remarks</span>
              <input
                type="text"
                value={form.remarks ?? ""}
                onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                placeholder="University challan, refund, result summary..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs outline-none focus:border-brand-600"
              />
            </label>
          </div>
          {error && <p className="text-xs font-bold text-rose-600">{error}</p>}
          <div className="flex items-center gap-2">
            <button onClick={handleSubmit} className="px-4 py-2 rounded-xl bg-brand-700 hover:bg-brand-800 text-white text-xs font-black transition">
              {editingId ? "Update Record" : "Add Record"}
            </button>
            <button
              onClick={() => { setForm(EMPTY); setEditingId(null); setShowForm(false); }}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <h3 className="text-sm font-bold text-navy-900">Photocopy / Revaluation Register</h3>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setStatusFilter(statusFilter === "ALL" ? "PENDING" : "ALL")}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border transition ${
                statusFilter === "PENDING"
                  ? "bg-brand-700 text-white border-brand-700"
                  : "bg-slate-100 text-slate-600 border-slate-200"
              }`}
            >
              {statusFilter === "PENDING" ? "Showing Pending Only" : "All Records"}
            </button>
            <div className="relative">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search PRN / name / subject..."
                className="pl-8 pr-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs text-navy-900 outline-none focus:border-brand-600 w-full sm:w-64"
              />
            </div>
          </div>
        </div>

        <div className="px-4 pb-3">
          <BulkActionBar
            selectedCount={selectedIds.length}
            totalCount={filtered.length}
            noun="record"
            isAllSelected={filtered.length > 0 && selectedIds.length === filtered.length}
            onSelectAll={() =>
              setSelectedIds(selectedIds.length === filtered.length ? [] : filtered.map((r) => r.id))
            }
            actions={[
              {
                key: "edit",
                label: "Edit Selected",
                icon: Pencil,
                variant: "neutral",
                onClick: () => {
                  const rec = records.find((r) => r.id === selectedIds[0]);
                  if (rec) startEdit(rec);
                },
              },
            ]}
            confirmDelete={() => {
              onUpdateRecords(records.filter((r) => !selectedIds.includes(r.id)));
              setSelectedIds([]);
            }}
            onClearSelection={() => setSelectedIds([])}
            deleteLabel="Delete Records"
          />
        </div>

        {filtered.length === 0 ? (
          <div className="p-10 text-center text-slate-400 text-xs">
            No photocopy/revaluation forms recorded yet. Record a form above — the
            university handles the actual application.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50">
                <tr className="border-b border-slate-200">
                  {["", "PRN / Seat", "Student", "Subject", "Form", "Inward", "Fees", "Status"].map(
                    (h) => (
                      <th key={h} className="px-3 py-2.5 text-left text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                        {h}
                      </th>
                    )
                  )}
                </tr>
              </thead>
              <tbody>
                {visible.map((r) => (
                  <tr key={r.id} className="border-b border-slate-100 hover:bg-slate-50/60">
                    <td className="px-3 py-2.5">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(r.id)}
                        onChange={() =>
                          setSelectedIds((prev) =>
                            prev.includes(r.id) ? prev.filter((x) => x !== r.id) : [...prev, r.id]
                          )
                        }
                        className="rounded border-slate-300 text-brand-700"
                      />
                    </td>
                    <td className="px-3 py-2.5 font-mono text-brand-800 font-bold">
                      {r.prnNumber}
                      {r.seatNumber && (
                        <span className="block text-[10px] text-slate-400 font-normal">Seat {r.seatNumber}</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 font-bold text-navy-900 uppercase">{r.studentName}</td>
                    <td className="px-3 py-2.5 font-mono text-slate-600">{r.subjectCode}</td>
                    <td className="px-3 py-2.5 text-slate-600">
                      {REVALUATION_TYPE_LABELS[r.formType]}
                      {r.formNumber && <span className="block text-[10px] text-slate-400 font-mono">{r.formNumber}</span>}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-slate-600">{r.inwardDate}</td>
                    <td className="px-3 py-2.5 font-mono text-slate-700">₹{r.amountPaid.toLocaleString("en-IN")}</td>
                    <td className="px-3 py-2.5">
                      <span className={`px-2 py-1 rounded border text-[10px] font-bold ${STATUS_STYLES[r.status]}`}>
                        {REVALUATION_STATUS_LABELS[r.status]}
                      </span>
                    </td>
                  </tr>
                ))}
                {visible.length < filtered.length && (
                  <tr>
                    <td colSpan={8} className="px-4 py-3 text-center">
                      <button
                        type="button"
                        onClick={() => setRowLimit((l) => l + 500)}
                        className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-navy-900 transition"
                      >
                        Showing {visible.length} of {filtered.length} — Load next 500
                      </button>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
