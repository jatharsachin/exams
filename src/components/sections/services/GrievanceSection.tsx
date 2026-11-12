// src/components/sections/services/GrievanceSection.tsx
"use client";

import React, { useMemo, useState } from "react";
import {
  MessageSquareWarning,
  Plus,
  Download,
  Search,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Pencil,
} from "lucide-react";
import BulkActionBar from "@/components/BulkActionBar";
import { ExamGrievanceRecord } from "@/lib/sample-data";
import { StudentCandidate } from "@/lib/seating-engine";
import {
  grievanceSla,
  GRIEVANCE_SLA_DAYS,
  GRIEVANCE_CATEGORY_LABELS,
  exportGrievanceRegister,
} from "@/lib/post-exam-utils";
import { safeUpper } from "@/lib/safe";
import {
  ScreenHeader,
  Toolbar,
  Field,
  KpiStrip,
  btn,
} from "@/components/ui/ScreenKit";

interface GrievanceSectionProps {
  grievances: ExamGrievanceRecord[];
  onUpdateGrievances: (records: ExamGrievanceRecord[]) => void;
  students: StudentCandidate[];
}

const STATUS_STYLES: Record<ExamGrievanceRecord["status"], string> = {
  OPEN: "bg-rose-50 text-rose-700 border-rose-200",
  IN_PROGRESS: "bg-amber-50 text-amber-700 border-amber-200",
  RESOLVED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  REJECTED: "bg-slate-100 text-slate-600 border-slate-300",
};

const EMPTY: Partial<ExamGrievanceRecord> = {
  category: "MARKS_MISMATCH",
  status: "OPEN",
  faculty: "Arts",
  year: "UG - FIRST YEAR",
};

export default function GrievanceSection({
  grievances,
  onUpdateGrievances,
  students,
}: GrievanceSectionProps) {
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "OPEN_ONLY">("ALL");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [form, setForm] = useState<Partial<ExamGrievanceRecord>>(EMPTY);
  const [error, setError] = useState("");

  const openCount = grievances.filter(
    (g) => g.status === "OPEN" || g.status === "IN_PROGRESS"
  ).length;
  const overdueCount = grievances.filter((g) => grievanceSla(g).overdue).length;
  const resolvedCount = grievances.filter(
    (g) => g.status === "RESOLVED" || g.status === "REJECTED"
  ).length;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return grievances
      .filter((g) =>
        statusFilter === "OPEN_ONLY"
          ? g.status === "OPEN" || g.status === "IN_PROGRESS"
          : true,
      )
      .filter((g) =>
        !q
          ? true
          : [
              g.studentName,
              g.prnNumber,
              g.description,
              g.category,
            ]
              .filter(Boolean)
              .some((v) => String(v).toLowerCase().includes(q)),
      )
      .sort((a, b) => {
        // Overdue first, then newest
        const ao = grievanceSla(a).overdue ? 0 : 1;
        const bo = grievanceSla(b).overdue ? 0 : 1;
        return ao - bo || b.receivedDate.localeCompare(a.receivedDate);
      });
  }, [grievances, search, statusFilter]);

  const handleSubmit = () => {
    if (!form.prnNumber?.trim() || !form.studentName?.trim() || !form.description?.trim()) {
      setError("PRN, student name and problem description are required.");
      return;
    }
    const clean: ExamGrievanceRecord = {
      id: editingId ?? `grv-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      prnNumber: form.prnNumber.trim(),
      seatNumber: form.seatNumber?.trim(),
      studentName: safeUpper(form.studentName),
      faculty: form.faculty || "Arts",
      year: form.year || "UG - FIRST YEAR",
      category: form.category ?? "MARKS_MISMATCH",
      description: form.description.trim(),
      receivedDate: form.receivedDate || new Date().toISOString().slice(0, 10),
      status: form.status ?? "OPEN",
      assignedTo: form.assignedTo?.trim(),
      resolutionNote: form.resolutionNote?.trim(),
      resolvedDate:
        form.status === "RESOLVED" || form.status === "REJECTED"
          ? (form.resolvedDate || new Date().toISOString().slice(0, 10))
          : undefined,
    };
    onUpdateGrievances(
      editingId
        ? grievances.map((g) => (g.id === editingId ? clean : g))
        : [clean, ...grievances],
    );
    setForm(EMPTY);
    setEditingId(null);
    setShowForm(false);
    setError("");
  };

  const startEdit = (g: ExamGrievanceRecord) => {
    setForm({ ...g });
    setEditingId(g.id);
    setShowForm(true);
    setError("");
  };

  /** Pull identity straight from the candidate master (PRN is the seat). */
  const fillFromRegistry = () => {
    const val = (form.prnNumber ?? "").trim();
    if (!val) return;
    const match = students.find((s) => s.prnNumber === val);
    if (match) {
      setForm((f) => ({
        ...f,
        studentName: match.studentName,
      }));
    }
  };

  return (
    <div className="space-y-2.5 animate-fadeIn">
      {/* Header */}
      <ScreenHeader
        icon={<MessageSquareWarning className="h-5 w-5" />}
        title="Exam Grievance Register"
        badge={`${GRIEVANCE_SLA_DAYS}d SLA`}
        badgeTone="amber"
        subtitle="Grievances received through the college grievance form must be resolved within the SLA in consultation with the Principal and the University Examination Department. Overdue items are flagged automatically."
      />

      <Toolbar
        className="print:hidden"
        filters={
          <>
            <button
              type="button"
              onClick={() => setStatusFilter(statusFilter === "ALL" ? "OPEN_ONLY" : "ALL")}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition ${
                statusFilter === "OPEN_ONLY"
                  ? "bg-brand-700 text-white border-brand-700"
                  : "bg-white text-slate-600 border-slate-300 hover:bg-slate-100"
              }`}
            >
              {statusFilter === "OPEN_ONLY" ? "Showing Open Only" : "All Records"}
            </button>
            <Field icon={<Search size={13} />}>
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search PRN / name / problem..."
                className="w-48 bg-transparent outline-none text-xs text-navy-900 placeholder-slate-400"
              />
            </Field>
          </>
        }
        actions={
          <>
            <button
              type="button"
              onClick={() => {
                setForm(EMPTY);
                setEditingId(null);
                setShowForm((v) => !v);
                setError("");
              }}
              className={btn.primary}
            >
              <Plus size={14} />
              <span>{showForm ? "Close Form" : "Register Grievance"}</span>
            </button>
            <button
              type="button"
              onClick={() => exportGrievanceRegister(grievances)}
              disabled={grievances.length === 0}
              className={btn.secondary}
            >
              <Download size={14} />
              <span>Export Register</span>
            </button>
          </>
        }
      />

      <KpiStrip
        className="print:hidden"
        items={[
          { label: "Total Grievances", value: grievances.length, tone: "slate" },
          { label: "Open / In Progress", value: openCount, tone: "brand" },
          {
            label: `Overdue (${GRIEVANCE_SLA_DAYS}d SLA)`,
            value: overdueCount,
            tone: overdueCount > 0 ? "rose" : "slate",
          },
          { label: "Resolved", value: resolvedCount, tone: "emerald" },
        ]}
      />

      {/* Entry form */}
      {showForm && (
        <div className="p-5 rounded-xl border border-brand-200 bg-brand-50/40 space-y-3 shadow-sm">
          <h3 className="text-sm font-bold text-navy-900">
            {editingId ? "Update Grievance" : "New Grievance Entry"}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <label className="block">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                PRN No. *
              </span>
              <input
                type="text"
                value={form.prnNumber ?? ""}
                onChange={(e) => setForm({ ...form, prnNumber: e.target.value })}
                onBlur={fillFromRegistry}
                placeholder="1202100455"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-mono outline-none focus:border-brand-600"
              />
            </label>
            <label className="block">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                Student Name *
              </span>
              <input
                type="text"
                value={form.studentName ?? ""}
                onChange={(e) => setForm({ ...form, studentName: e.target.value })}
                placeholder="SHINDE ADITYA RAMESH"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-bold uppercase outline-none focus:border-brand-600"
              />
            </label>
            <label className="block">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                Grievance Type
              </span>
              <select
                value={form.category}
                onChange={(e) =>
                  setForm({ ...form, category: e.target.value as ExamGrievanceRecord["category"] })
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs outline-none focus:border-brand-600"
              >
                {Object.entries(GRIEVANCE_CATEGORY_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                Faculty
              </span>
              <select
                value={form.faculty}
                onChange={(e) => setForm({ ...form, faculty: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs outline-none focus:border-brand-600"
              >
                {["Arts", "Commerce", "Science", "BBA(CA)", "BBA(IB)", "BCA", "B.Voc."].map(
                  (f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ),
                )}
              </select>
            </label>
            <label className="block">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                Year
              </span>
              <select
                value={form.year}
                onChange={(e) => setForm({ ...form, year: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs outline-none focus:border-brand-600"
              >
                {[
                  "UG - FIRST YEAR",
                  "UG - SECOND YEAR",
                  "UG - THIRD YEAR",
                  "PG - FIRST YEAR",
                  "PG - SECOND YEAR",
                ].map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                Received On
              </span>
              <input
                type="date"
                value={form.receivedDate ?? new Date().toISOString().slice(0, 10)}
                onChange={(e) => setForm({ ...form, receivedDate: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs outline-none focus:border-brand-600"
              />
            </label>
            <label className="block">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                Status
              </span>
              <select
                value={form.status}
                onChange={(e) =>
                  setForm({ ...form, status: e.target.value as ExamGrievanceRecord["status"] })
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs outline-none focus:border-brand-600"
              >
                <option value="OPEN">Open</option>
                <option value="IN_PROGRESS">In Progress</option>
                <option value="RESOLVED">Resolved</option>
                <option value="REJECTED">Rejected</option>
              </select>
            </label>
            <label className="block sm:col-span-2">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                Assigned To
              </span>
              <input
                type="text"
                value={form.assignedTo ?? ""}
                onChange={(e) => setForm({ ...form, assignedTo: e.target.value })}
                placeholder="e.g. Exam Cell / Smt. Asha Bhosale"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs outline-none focus:border-brand-600"
              />
            </label>
            <label className="block sm:col-span-2 lg:col-span-4">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                Problem Description *
              </span>
              <textarea
                rows={2}
                value={form.description ?? ""}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="e.g. Marks in CS-351 not reflected on the portal"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs outline-none focus:border-brand-600"
              />
            </label>
            <label className="block sm:col-span-2 lg:col-span-4">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                Resolution / Reply
              </span>
              <textarea
                rows={2}
                value={form.resolutionNote ?? ""}
                onChange={(e) => setForm({ ...form, resolutionNote: e.target.value })}
                placeholder="Action taken / reply given to the student"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs outline-none focus:border-brand-600"
              />
            </label>
          </div>
          {error && <p className="text-xs font-bold text-rose-600">{error}</p>}
          <div className="flex items-center gap-2">
            <button
              onClick={handleSubmit}
              className="px-4 py-2 rounded-xl bg-brand-700 hover:bg-brand-800 text-white text-xs font-black transition"
            >
              {editingId ? "Update Grievance" : "Add Grievance"}
            </button>
            <button
              onClick={() => {
                setForm(EMPTY);
                setEditingId(null);
                setShowForm(false);
              }}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Register */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="p-3 border-b border-slate-200">
          <h3 className="text-[11px] font-black uppercase tracking-wider text-navy-900">
            Grievance Register ({filtered.length})
          </h3>
        </div>

        {/* Common (non per-row) actions for the selected grievances */}
        <div className="px-4 pb-3">
          <BulkActionBar
            selectedCount={selectedIds.length}
            totalCount={filtered.length}
            noun="grievance"
            isAllSelected={
              filtered.length > 0 && selectedIds.length === filtered.length
            }
            onSelectAll={() =>
              setSelectedIds(
                selectedIds.length === filtered.length ? [] : filtered.map((g) => g.id)
              )
            }
            actions={[
              {
                key: "edit",
                label: "Edit Selected",
                icon: Pencil,
                variant: "neutral",
                onClick: () => {
                  const rec = grievances.find((g) => g.id === selectedIds[0]);
                  if (rec) startEdit(rec);
                },
              },
            ]}
            confirmDelete={() => {
              onUpdateGrievances(
                grievances.filter((g) => !selectedIds.includes(g.id))
              );
              setSelectedIds([]);
            }}
            onClearSelection={() => setSelectedIds([])}
            deleteLabel="Delete Grievances"
          />
        </div>

        {filtered.length === 0 ? (
          <div className="p-10 text-center text-slate-400 text-xs">
            No grievances recorded yet. Register one using the button above — the
            form matches the college&apos;s published grievance fields (PRN,
            faculty, year, problem).
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50">
                <tr className="border-b border-slate-200">
                  {["", "PRN", "Student", "Type", "Received", "SLA", "Status"].map(
                    (h) => (
                      <th
                        key={h}
                        className="px-3 py-2.5 text-left text-[10px] font-bold text-slate-500 uppercase tracking-wider"
                      >
                        {h}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {filtered.map((g) => {
                  const sla = grievanceSla(g);
                  return (
                    <tr
                      key={g.id}
                      className={`border-b border-slate-100 ${
                        sla.overdue ? "bg-rose-50/60" : ""
                      }`}
                    >
                      <td className="px-3 py-2.5 font-mono text-brand-800 font-bold">
                        {g.prnNumber}
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="font-bold text-navy-900 uppercase">
                          {g.studentName}
                        </span>
                        <span className="block text-[10px] text-slate-500">
                          {g.faculty} • {g.year}
                        </span>
                        <span className="block text-[10px] text-slate-500 max-w-[240px] truncate">
                          {g.description}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">
                        {GRIEVANCE_CATEGORY_LABELS[g.category]}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-slate-600">
                        {g.receivedDate}
                      </td>
                      <td className="px-3 py-2.5">
                        {sla.overdue ? (
                          <span className="px-2 py-1 rounded border bg-rose-50 text-rose-700 border-rose-200 text-[10px] font-black inline-flex items-center gap-1">
                            <AlertTriangle size={10} />
                            OVERDUE {Math.abs(sla.daysLeft)}d
                          </span>
                        ) : sla.resolvedOnTime === true ? (
                          <span className="px-2 py-1 rounded border bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px] font-bold inline-flex items-center gap-1">
                            <CheckCircle2 size={10} /> IN TIME
                          </span>
                        ) : (
                          <span className="px-2 py-1 rounded border bg-brand-50 text-brand-700 border-brand-200 text-[10px] font-bold inline-flex items-center gap-1">
                            <Clock size={10} /> {sla.daysLeft}d left
                          </span>
                        )}
                        <span className="block text-[10px] text-slate-400 mt-0.5">
                          {sla.daysOpen} day(s) open
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`px-2 py-1 rounded border text-[10px] font-bold ${STATUS_STYLES[g.status]}`}
                        >
                          {g.status.replace("_", " ")}
                        </span>
                        {g.assignedTo && (
                          <span className="block text-[10px] text-slate-500 mt-0.5">
                            {g.assignedTo}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(g.id)}
                          onChange={() =>
                            setSelectedIds((prev) =>
                              prev.includes(g.id)
                                ? prev.filter((x) => x !== g.id)
                                : [...prev, g.id]
                            )
                          }
                          className="rounded border-slate-300 text-brand-700"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
