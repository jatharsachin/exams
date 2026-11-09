// src/components/sections/services/UnfairMeansSection.tsx
"use client";

/**
 * Unfair Means (UM) case RECORD register.
 *
 * The case itself is decided by the university under SPPU Ordinance 0.259 —
 * the college records the incident (who, which paper, which block, what
 * action was taken on the spot) and tracks the reference number so the
 * file can be produced on demand.
 */

import React, { useMemo, useState } from "react";
import { ShieldAlert, Plus, Download, Search, Pencil } from "lucide-react";
import BulkActionBar from "@/components/BulkActionBar";
import { MasterSubject, UnfairMeansCase } from "@/lib/sample-data";
import { StudentCandidate } from "@/lib/seating-engine";
import { identityFromMaster } from "@/lib/data-service";
import { recordsToCsv, downloadCsv } from "@/lib/csv-export";
import {
  UNFAIR_MEANS_NATURE_LABELS,
  UNFAIR_MEANS_STATUS_LABELS,
} from "@/lib/post-exam-utils";

interface Props {
  cases: UnfairMeansCase[];
  onUpdateCases: (cases: UnfairMeansCase[]) => void;
  students: StudentCandidate[];
  subjects: MasterSubject[];
}

const STATUS_STYLES: Record<UnfairMeansCase["status"], string> = {
  REPORTED: "bg-rose-50 text-rose-700 border-rose-200",
  INQUIRY: "bg-amber-50 text-amber-700 border-amber-200",
  FORWARDED_TO_UNIVERSITY: "bg-brand-50 text-brand-700 border-brand-200",
  CLOSED: "bg-emerald-50 text-emerald-700 border-emerald-200",
};

const EMPTY: Partial<UnfairMeansCase> = {
  nature: "COPYING",
  status: "REPORTED",
  slot: "MORNING (10:00 - 13:00)",
  examDate: new Date().toISOString().slice(0, 10),
  reportedDate: new Date().toISOString().slice(0, 10),
};

export default function UnfairMeansSection({
  cases,
  onUpdateCases,
  students,
  subjects,
}: Props) {
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "OPEN_ONLY">("ALL");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [form, setForm] = useState<Partial<UnfairMeansCase>>(EMPTY);
  const [error, setError] = useState("");

  const openCount = cases.filter((c) => c.status !== "CLOSED").length;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cases
      .filter((c) => (statusFilter === "OPEN_ONLY" ? c.status !== "CLOSED" : true))
      .filter((c) =>
        !q
          ? true
          : [c.prnNumber, c.seatNumber, c.studentName, c.subjectCode, c.referenceNo]
              .filter(Boolean)
              .some((v) => String(v).toLowerCase().includes(q))
      )
      .sort((a, b) => b.examDate.localeCompare(a.examDate));
  }, [cases, search, statusFilter]);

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
    if (!form.reportedBy?.trim() || !form.referenceNo?.trim()) {
      setError("Reported by and reference number are required (Ordinance 0.259 file).");
      return;
    }
    const clean: UnfairMeansCase = {
      id: editingId ?? `um-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      prnNumber: form.prnNumber.trim(),
      seatNumber: form.seatNumber?.trim(),
      studentName: form.studentName.trim().toUpperCase(),
      subjectCode: form.subjectCode.trim(),
      blockNumber: form.blockNumber ? Number(form.blockNumber) : undefined,
      examDate: form.examDate || new Date().toISOString().slice(0, 10),
      slot: form.slot || "MORNING (10:00 - 13:00)",
      nature: form.nature ?? "COPYING",
      reportedBy: form.reportedBy.trim(),
      actionTaken: form.actionTaken?.trim() || "Paper seized and candidate reported",
      referenceNo: form.referenceNo.trim(),
      reportedDate: form.reportedDate || new Date().toISOString().slice(0, 10),
      status: form.status ?? "REPORTED",
    };
    onUpdateCases(
      editingId ? cases.map((c) => (c.id === editingId ? clean : c)) : [clean, ...cases]
    );
    setForm({ ...EMPTY, examDate: new Date().toISOString().slice(0, 10), reportedDate: new Date().toISOString().slice(0, 10) });
    setEditingId(null);
    setShowForm(false);
    setError("");
  };

  const startEdit = (c: UnfairMeansCase) => {
    setForm({ ...c });
    setEditingId(c.id);
    setShowForm(true);
    setError("");
  };

  const exportCsv = () => {
    downloadCsv(
      "Unfair_Means_Register.csv",
      recordsToCsv(filtered, [
        { header: "PRN", get: (c) => c.prnNumber },
        { header: "Seat No", get: (c) => c.seatNumber ?? "" },
        { header: "Student Name", get: (c) => c.studentName },
        { header: "Subject", get: (c) => c.subjectCode },
        { header: "Block No", get: (c) => c.blockNumber ?? "" },
        { header: "Exam Date", get: (c) => c.examDate },
        { header: "Slot", get: (c) => c.slot },
        { header: "Nature", get: (c) => UNFAIR_MEANS_NATURE_LABELS[c.nature] },
        { header: "Reported By", get: (c) => c.reportedBy },
        { header: "Action Taken", get: (c) => c.actionTaken },
        { header: "Reference No", get: (c) => c.referenceNo },
        { header: "Reported Date", get: (c) => c.reportedDate },
        { header: "Status", get: (c) => UNFAIR_MEANS_STATUS_LABELS[c.status] },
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
            <div className="p-2.5 rounded-xl bg-rose-50 text-rose-700">
              <ShieldAlert size={22} />
            </div>
            <div>
              <h2 className="text-base font-black text-navy-900">
                Unfair Means Case Register
              </h2>
              <p className="text-xs text-slate-500 max-w-2xl">
                Cases under SPPU Ordinance 0.259. The university decides the
                punishment — the college records the incident so the file (paper
                seized, reporting supervisor, reference number) is complete.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setForm({ ...EMPTY, examDate: new Date().toISOString().slice(0, 10), reportedDate: new Date().toISOString().slice(0, 10) });
                setEditingId(null);
                setShowForm((v) => !v);
                setError("");
              }}
              className="px-3.5 py-2 rounded-xl bg-brand-700 hover:bg-brand-800 text-white text-xs font-black flex items-center gap-1.5 transition"
            >
              <Plus size={14} />
              <span>{showForm ? "Close Form" : "Record Case"}</span>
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
            { label: "Cases Recorded", value: cases.length },
            { label: "Open", value: openCount },
            { label: "Forwarded", value: cases.filter((c) => c.status === "FORWARDED_TO_UNIVERSITY").length },
            { label: "Closed", value: cases.filter((c) => c.status === "CLOSED").length },
          ].map((kpi) => (
            <div key={kpi.label} className="p-3 rounded-xl border border-slate-200 bg-slate-50">
              <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">{kpi.label}</span>
              <div className="text-lg font-black text-navy-900 font-mono">{kpi.value}</div>
            </div>
          ))}
        </div>
      </div>

      {showForm && (
        <div className="p-5 rounded-xl border border-brand-200 bg-brand-50/40 space-y-3 shadow-sm">
          <h3 className="text-sm font-bold text-navy-900">
            {editingId ? "Update Case" : "New Unfair Means Case"}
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
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">Block No</span>
              <input
                type="number"
                min={1}
                value={form.blockNumber ?? ""}
                onChange={(e) => setForm({ ...form, blockNumber: e.target.value ? Number(e.target.value) : undefined })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs outline-none focus:border-brand-600"
              />
            </label>
            <label className="block">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">Exam Date</span>
              <input
                type="date"
                value={form.examDate ?? ""}
                onChange={(e) => setForm({ ...form, examDate: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs outline-none focus:border-brand-600"
              />
            </label>
            <label className="block">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">Slot</span>
              <select
                value={form.slot}
                onChange={(e) => setForm({ ...form, slot: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs outline-none focus:border-brand-600"
              >
                <option value="MORNING (10:00 - 13:00)">Morning (10:00 – 13:00)</option>
                <option value="AFTERNOON (14:00 - 17:00)">Afternoon (14:00 – 17:00)</option>
              </select>
            </label>
            <label className="block">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">Nature</span>
              <select
                value={form.nature}
                onChange={(e) => setForm({ ...form, nature: e.target.value as UnfairMeansCase["nature"] })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs outline-none focus:border-brand-600"
              >
                {Object.entries(UNFAIR_MEANS_NATURE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">Reported By *</span>
              <input
                type="text"
                value={form.reportedBy ?? ""}
                onChange={(e) => setForm({ ...form, reportedBy: e.target.value })}
                placeholder="Supervisor name"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs outline-none focus:border-brand-600"
              />
            </label>
            <label className="block">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">Reference No *</span>
              <input
                type="text"
                value={form.referenceNo ?? ""}
                onChange={(e) => setForm({ ...form, referenceNo: e.target.value })}
                placeholder="UM case / report no"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-mono outline-none focus:border-brand-600"
              />
            </label>
            <label className="block">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">Status</span>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as UnfairMeansCase["status"] })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs outline-none focus:border-brand-600"
              >
                {Object.entries(UNFAIR_MEANS_STATUS_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">Reported Date</span>
              <input
                type="date"
                value={form.reportedDate ?? ""}
                onChange={(e) => setForm({ ...form, reportedDate: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs outline-none focus:border-brand-600"
              />
            </label>
            <label className="block sm:col-span-2 lg:col-span-4">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">Action Taken</span>
              <input
                type="text"
                value={form.actionTaken ?? ""}
                onChange={(e) => setForm({ ...form, actionTaken: e.target.value })}
                placeholder="Paper seized, candidate reported, forwarded to university..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs outline-none focus:border-brand-600"
              />
            </label>
          </div>
          {error && <p className="text-xs font-bold text-rose-600">{error}</p>}
          <div className="flex items-center gap-2">
            <button onClick={handleSubmit} className="px-4 py-2 rounded-xl bg-brand-700 hover:bg-brand-800 text-white text-xs font-black transition">
              {editingId ? "Update Case" : "Add Case"}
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
          <h3 className="text-sm font-bold text-navy-900">Unfair Means Register</h3>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setStatusFilter(statusFilter === "ALL" ? "OPEN_ONLY" : "ALL")}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border transition ${
                statusFilter === "OPEN_ONLY"
                  ? "bg-brand-700 text-white border-brand-700"
                  : "bg-slate-100 text-slate-600 border-slate-200"
              }`}
            >
              {statusFilter === "OPEN_ONLY" ? "Showing Open Only" : "All Records"}
            </button>
            <div className="relative">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search PRN / name / ref no..."
                className="pl-8 pr-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs text-navy-900 outline-none focus:border-brand-600 w-full sm:w-64"
              />
            </div>
          </div>
        </div>

        <div className="px-4 pb-3">
          <BulkActionBar
            selectedCount={selectedIds.length}
            totalCount={filtered.length}
            noun="case"
            isAllSelected={filtered.length > 0 && selectedIds.length === filtered.length}
            onSelectAll={() =>
              setSelectedIds(selectedIds.length === filtered.length ? [] : filtered.map((c) => c.id))
            }
            actions={[
              {
                key: "edit",
                label: "Edit Selected",
                icon: Pencil,
                variant: "neutral",
                onClick: () => {
                  const rec = cases.find((c) => c.id === selectedIds[0]);
                  if (rec) startEdit(rec);
                },
              },
            ]}
            confirmDelete={() => {
              onUpdateCases(cases.filter((c) => !selectedIds.includes(c.id)));
              setSelectedIds([]);
            }}
            onClearSelection={() => setSelectedIds([])}
            deleteLabel="Delete Cases"
          />
        </div>

        {filtered.length === 0 ? (
          <div className="p-10 text-center text-slate-400 text-xs">
            No unfair means cases recorded. Record one above — the register keeps
            the Ordinance 0.259 file complete.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50">
                <tr className="border-b border-slate-200">
                  {["", "PRN / Seat", "Student", "Subject", "Exam", "Nature", "Action Taken", "Ref No", "Status"].map(
                    (h) => (
                      <th key={h} className="px-3 py-2.5 text-left text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                        {h}
                      </th>
                    )
                  )}
                </tr>
              </thead>
              <tbody>
                {visible.map((c) => (
                  <tr key={c.id} className="border-b border-slate-100 hover:bg-slate-50/60">
                    <td className="px-3 py-2.5">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(c.id)}
                        onChange={() =>
                          setSelectedIds((prev) =>
                            prev.includes(c.id) ? prev.filter((x) => x !== c.id) : [...prev, c.id]
                          )
                        }
                        className="rounded border-slate-300 text-brand-700"
                      />
                    </td>
                    <td className="px-3 py-2.5 font-mono text-brand-800 font-bold">
                      {c.prnNumber}
                      {c.seatNumber && (
                        <span className="block text-[10px] text-slate-400 font-normal">Seat {c.seatNumber}</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 font-bold text-navy-900 uppercase">{c.studentName}</td>
                    <td className="px-3 py-2.5 font-mono text-slate-600">{c.subjectCode}</td>
                    <td className="px-3 py-2.5 text-slate-600">
                      {c.examDate}
                      {c.blockNumber && <span className="block text-[10px] text-slate-400">Block {c.blockNumber}</span>}
                    </td>
                    <td className="px-3 py-2.5 text-slate-600">{UNFAIR_MEANS_NATURE_LABELS[c.nature]}</td>
                    <td className="px-3 py-2.5 text-slate-600 max-w-[220px] truncate">
                      {c.actionTaken}
                      <span className="block text-[10px] text-slate-400">By {c.reportedBy}</span>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-slate-600">{c.referenceNo}</td>
                    <td className="px-3 py-2.5">
                      <span className={`px-2 py-1 rounded border text-[10px] font-bold ${STATUS_STYLES[c.status]}`}>
                        {UNFAIR_MEANS_STATUS_LABELS[c.status]}
                      </span>
                    </td>
                  </tr>
                ))}
                {visible.length < filtered.length && (
                  <tr>
                    <td colSpan={9} className="px-4 py-3 text-center">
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
