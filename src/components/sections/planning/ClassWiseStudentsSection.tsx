// src/components/sections/planning/ClassWiseStudentsSection.tsx
"use client";

import React, { useState, useMemo } from "react";
import {
  BookOpen,
  Edit2,
  CheckCircle2,
  Search,
  GraduationCap,
  Check,
  ClipboardCheck,
} from "lucide-react";
import {
  MasterClass,
  MasterCourse,
  MasterSubject,
} from "@/lib/sample-data";
import { StudentCandidate } from "@/lib/seating-engine";
import { SortIndicator } from "@/lib/table-sort";
import UnifiedCrudModal, { FormFieldDef } from "@/components/UnifiedCrudModal";
import { identityFromMaster } from "@/lib/data-service";
import SubTabBar from "@/components/ui/SubTabBar";
import BulkActionBar from "@/components/BulkActionBar";

interface ClassWiseStudentsSectionProps {
  classes: MasterClass[];
  courses: MasterCourse[];
  subjects: MasterSubject[];
  students: StudentCandidate[];
  onUpdateStudents: (students: StudentCandidate[]) => void;
  onOpenEditStudent?: (student: StudentCandidate) => void;
}

export default function ClassWiseStudentsSection({
  classes,
  courses,
  subjects,
  students,
  onUpdateStudents,
  }: ClassWiseStudentsSectionProps) {
  // Selected Class
  const [selectedClassCode, setSelectedClassCode] = useState<string>(
    classes[0]?.code || "TYBSC-CS-A"
  );
  const [selectedSubjectFilter, setSelectedSubjectFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);

  // Sorting
  const [sortKey, setSortKey] = useState<string>("seatNumber");
  const [sortDir, setSortDir] = useState<"asc" | "desc" | null>("asc");

  // 2-Tab Navigation: "records" (Class Student Roster) | "main" (Candidate Enrollment Form)
  const [subTab, setSubTab] = useState<"records" | "main">("records");
  const [enrollForm, setEnrollForm] = useState({
    seatNumber: "",
    prnNumber: "",
    studentName: "",
    subjectCodes: [] as string[],
    attendance: "PRESENT" as "PRESENT" | "ABSENT" | "UNFAIR_MEANS",
    concessionType: "NONE" as "NONE" | "DIVYANG" | "MEDICAL",
    concessionNote: "",
  });
  const [editingRegistrationId, setEditingRegistrationId] = useState<string | null>(null);
  const [enrollSuccessFeedback, setEnrollSuccessFeedback] = useState<string | null>(null);

  // College exam-form inward tracking (examinward.unipune.ac.in)
  const pendingFormCount = students.filter(
    (s) => s.formStatus === "PENDING"
  ).length;

  const handleMarkAllFormsReceived = () => {
    onUpdateStudents(
      students.map((s) => (s.formStatus === "PENDING" ? { ...s, formStatus: "RECEIVED" } : s))
    );
    setEnrollSuccessFeedback("All pending exam forms marked as received.");
    setTimeout(() => setEnrollSuccessFeedback(null), 3500);
  };

  // Single Add / Edit Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"add" | "edit">("add");
  const [editingStudent, setEditingStudent] = useState<StudentCandidate | null>(null);

  // Bulk Subject Assignment Modal
  const [bulkSubjectModalOpen, setBulkSubjectModalOpen] = useState(false);
  const [bulkSubjectCode, setBulkSubjectCode] = useState("");

  const currentClass = useMemo(() => {
    return classes.find((c) => c.code === selectedClassCode) || classes[0] || null;
  }, [classes, selectedClassCode]);

  const currentCourse = useMemo(() => {
    if (!currentClass) return null;
    return (
      courses.find((co) => co.shortName === currentClass.courseCode || co.code === currentClass.courseCode) ||
      courses[0] ||
      null
    );
  }, [courses, currentClass]);

  // Subjects available for this class's parent course
  const classSubjects = useMemo(() => {
    if (!currentCourse) return subjects;
    const courseSubs = subjects.filter(
      (s) =>
        s.courseCode === currentCourse.code ||
        s.courseCode === currentCourse.shortName ||
        s.courseCode === currentClass?.courseCode
    );
    return courseSubs.length > 0 ? courseSubs : subjects;
  }, [subjects, currentCourse, currentClass]);

  // Candidates in this class
  const classStudents = useMemo(() => {
    return students.filter((s) => {
      if (s.classCode) return s.classCode === selectedClassCode;
      // Fallback: match by courseCode if classCode not explicitly set
      if (currentClass) {
        return s.courseCode === currentClass.courseCode;
      }
      return false;
    });
  }, [students, selectedClassCode, currentClass]);

  // Filtered
  const filteredStudents = useMemo(() => {
    return classStudents.filter((s) => {
      const matchSearch =
        s.studentName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.seatNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.prnNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.subjectCode.toLowerCase().includes(searchQuery.toLowerCase());

      const matchSub =
        selectedSubjectFilter === "ALL" || s.subjectCode === selectedSubjectFilter;

      return matchSearch && matchSub;
    });
  }, [classStudents, searchQuery, selectedSubjectFilter]);

  // Sorted
  const sortedStudents = useMemo(() => {
    if (!sortKey || !sortDir) return filteredStudents;
    return [...filteredStudents].sort((a, b) => {
      const valA = (a as unknown as Record<string, unknown>)[sortKey];
      const valB = (b as unknown as Record<string, unknown>)[sortKey];
      if (valA === valB) return 0;
      if (valA === undefined || valA === null) return 1;
      if (valB === undefined || valB === null) return -1;
      let cmp = 0;
      if (typeof valA === "number" && typeof valB === "number") {
        cmp = valA - valB;
      } else {
        cmp = String(valA).localeCompare(String(valB), undefined, { numeric: true });
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
  }, [filteredStudents, sortKey, sortDir]);

  // 20,000-row guard: render the class roster in pages, never the whole table.
  const [rowLimit, setRowLimit] = useState(200);
  const visible = sortedStudents.slice(0, rowLimit);

  const toggleSort = (key: string) => {
    if (sortKey !== key) {
      setSortKey(key);
      setSortDir("asc");
    } else if (sortDir === "asc") {
      setSortDir("desc");
    } else {
      setSortKey("");
      setSortDir(null);
    }
  };

  const handleSelectAll = () => {
    if (selectedStudentIds.length === sortedStudents.length) {
      setSelectedStudentIds([]);
    } else {
      setSelectedStudentIds(sortedStudents.map((s) => s.registrationId));
    }
  };

  const toggleSelectOne = (regId: string) => {
    setSelectedStudentIds((prev) =>
      prev.includes(regId) ? prev.filter((id) => id !== regId) : [...prev, regId]
    );
  };

  // Centralized actions
  const handleDeleteSelected = () => {
    if (selectedStudentIds.length === 0) return;
    onUpdateStudents(students.filter((s) => !selectedStudentIds.includes(s.registrationId)));
    setSelectedStudentIds([]);
  };

  const handleApplyBulkSubject = () => {
    if (!bulkSubjectCode) return;
    const sub = subjects.find((s) => s.subjectCode === bulkSubjectCode);
    const subName = sub ? sub.name : bulkSubjectCode;

    onUpdateStudents(
      students.map((s) => {
        if (selectedStudentIds.includes(s.registrationId)) {
          return {
            ...s,
            subjectCode: bulkSubjectCode,
            subjectName: subName,
          };
        }
        return s;
      })
    );
    setBulkSubjectModalOpen(false);
    setSelectedStudentIds([]);
  };

  /**
   * Single-entry rule: seat / PRN / name exist once in the candidate master.
   * Typing either number resolves the record and fills the other fields —
   * including class and paper where the master already knows them.
   */
  const applyMasterIdentity = (value: string) => {
    const id = identityFromMaster(students, value, { exact: true });
    if (!id) return;
    setEnrollForm((f) => ({
      ...f,
      seatNumber: id.seatNumber || f.seatNumber,
      prnNumber: id.prnNumber || f.prnNumber,
      studentName: id.studentName || f.studentName,
      subjectCodes:
        id.subjectCode && f.subjectCodes.length === 0 ? [id.subjectCode] : f.subjectCodes,
    }));
    if (id.classCode && classes.some((c) => c.code === id.classCode)) {
      setSelectedClassCode(id.classCode);
    }
  };

  const identityFromTypedNumber = (val: unknown) => {
    const id = identityFromMaster(students, String(val ?? ""), { exact: true });
    return id
      ? { seatNumber: id.seatNumber, prnNumber: id.prnNumber, studentName: id.studentName }
      : undefined;
  };

  // Form Fields for Add / Edit Candidate in this Class
  const formFields: FormFieldDef[] = [
    {
      key: "seatNumber",
      label: "Seat Number",
      type: "text",
      required: true,
      placeholder: "e.g. 12450",
      onChange: identityFromTypedNumber,
    },
    {
      key: "prnNumber",
      label: "10-Digit University PRN",
      type: "text",
      required: true,
      placeholder: "e.g. 1202100450",
      onChange: identityFromTypedNumber,
    },
    {
      key: "studentName",
      label: "Candidate Full Name",
      type: "text",
      required: true,
      placeholder: "e.g. SHINDE OMKAR RAJESH",
    },
    {
      key: "subjectCode",
      label: "Assigned Subject / Paper",
      type: "select",
      required: true,
      options: classSubjects.map((s) => ({
        value: s.subjectCode,
        label: `${s.subjectCode} - ${s.name} (${s.componentType})`,
      })),
      defaultValue: classSubjects[0]?.subjectCode || "CS-351",
    },
    {
      key: "attendance",
      label: "Initial Attendance Status",
      type: "select",
      required: true,
      options: [
        { value: "PRESENT", label: "✓ PRESENT" },
        { value: "ABSENT", label: "✗ ABSENT" },
        { value: "UNFAIR_MEANS", label: "⚠️ UNFAIR MEANS" },
      ],
      defaultValue: "PRESENT",
    },
  ];

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const handleSaveStudent = (data: Record<string, any>) => {
    const matchedSubject = subjects.find((s) => s.subjectCode === data.subjectCode);
    const subName = matchedSubject ? matchedSubject.name : data.subjectCode;

    if (modalMode === "add") {
      const newCand: StudentCandidate = {
        registrationId: `reg-${selectedClassCode}-${Date.now()}`,
        seatNumber: data.seatNumber.trim().toUpperCase(),
        prnNumber: data.prnNumber.trim(),
        studentName: data.studentName.trim().toUpperCase(),
        courseCode: currentClass?.courseCode || "TYBSc CS",
        classCode: selectedClassCode,
        subjectCode: data.subjectCode,
        subjectName: subName,
        attendance: data.attendance || "PRESENT",
      };
      onUpdateStudents([...students, newCand]);
    } else if (modalMode === "edit" && editingStudent) {
      onUpdateStudents(
        students.map((s) =>
          s.registrationId === editingStudent.registrationId
            ? {
                ...s,
                seatNumber: data.seatNumber.trim().toUpperCase(),
                prnNumber: data.prnNumber.trim(),
                studentName: data.studentName.trim().toUpperCase(),
                subjectCode: data.subjectCode,
                subjectName: subName,
                attendance: data.attendance || s.attendance || "PRESENT",
              }
            : s
        )
      );
    }
    setIsModalOpen(false);
    setEditingStudent(null);
  };

  const handleResetDirectForm = () => {
    setEditingRegistrationId(null);
    setEnrollSuccessFeedback(null);
    setEnrollForm({
      seatNumber: "",
      prnNumber: "",
      studentName: "",
      subjectCodes: classSubjects.slice(0, 4).map((s) => s.subjectCode),
      attendance: "PRESENT",
      concessionType: "NONE",
      concessionNote: "",
    });
  };

  const handleSaveDirectForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!enrollForm.seatNumber.trim() || !enrollForm.studentName.trim() || !enrollForm.prnNumber.trim()) {
      alert("Please enter Seat Number, PRN Number, and Candidate Name.");
      return;
    }

    const assignedCodes =
      enrollForm.subjectCodes.length > 0
        ? enrollForm.subjectCodes
        : [classSubjects[0]?.subjectCode || "CS-351"];

    if (editingRegistrationId) {
      const targetCode = assignedCodes[0];
      const matched = subjects.find((s) => s.subjectCode === targetCode);
      onUpdateStudents(
        students.map((s) =>
          s.registrationId === editingRegistrationId
            ? {
                ...s,
                seatNumber: enrollForm.seatNumber.trim().toUpperCase(),
                prnNumber: enrollForm.prnNumber.trim(),
                studentName: enrollForm.studentName.trim().toUpperCase(),
                subjectCode: targetCode,
                subjectName: matched ? matched.name : targetCode,
                attendance: enrollForm.attendance,
                concessionType:
                  enrollForm.concessionType !== "NONE"
                    ? enrollForm.concessionType
                    : undefined,
                concessionNote: enrollForm.concessionNote.trim() || undefined,
              }
            : s
        )
      );
      setEnrollSuccessFeedback(`Candidate ${enrollForm.studentName.toUpperCase()} updated successfully!`);
    } else {
      const newItems: StudentCandidate[] = assignedCodes.map((code, idx) => {
        const matched = subjects.find((s) => s.subjectCode === code);
        return {
          registrationId: `reg-${selectedClassCode}-${Date.now()}-${idx}`,
          seatNumber: enrollForm.seatNumber.trim().toUpperCase(),
          prnNumber: enrollForm.prnNumber.trim(),
          studentName: enrollForm.studentName.trim().toUpperCase(),
          courseCode: currentClass?.courseCode || "TYBSc CS",
          classCode: selectedClassCode,
          subjectCode: code,
          subjectName: matched ? matched.name : code,
          attendance: enrollForm.attendance,
          concessionType:
            enrollForm.concessionType !== "NONE"
              ? enrollForm.concessionType
              : undefined,
          concessionNote: enrollForm.concessionNote.trim() || undefined,
        };
      });
      onUpdateStudents([...students, ...newItems]);
      setEnrollSuccessFeedback(`Enrolled candidate across ${newItems.length} paper(s)!`);
    }

    setTimeout(() => setEnrollSuccessFeedback(null), 3500);
  };

  return (
    <div className="space-y-4 animate-fadeIn">
      {/* 1. TOP 2-TAB NAVIGATION BAR */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-200">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-brand-50 text-brand-700">
            <GraduationCap size={22} />
          </div>
          <div>
            <h2 className="text-base font-black text-navy-900 flex items-center gap-2">
              <span>Class-Wise Student & Subject Enrollment Center</span>
            </h2>
            <p className="text-xs text-slate-400">
              Manage candidate enrollments, class rosters, and bulk subject mappings per division
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">

          {/* Exam form inward reconciliation */}
          <button
            type="button"
            onClick={handleMarkAllFormsReceived}
            disabled={pendingFormCount === 0}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 text-xs font-bold transition disabled:opacity-40 disabled:cursor-not-allowed"
            title={`${pendingFormCount} candidate(s) whose exam form is not yet inwarded`}
          >
            <ClipboardCheck size={13} />
            <span>
              Forms Pending: {pendingFormCount}
              {pendingFormCount > 0 ? " — Mark All Received" : ""}
            </span>
          </button>

          {/* Application-wide tab pattern (shared SubTabBar) */}
          <SubTabBar
            className="mb-0 flex-1"
            tabs={[
              { key: "main", label: "Main (Quick Form)", mode: "Data Entry (Main)" },
              {
                key: "records",
                label: "Records (Roster)",
                count: classStudents.length,
                mode: "Records Ledger",
              },
            ]}
            active={subTab}
            onChange={setSubTab}
          />
        </div>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: MAIN - CANDIDATE QUICK ENROLLMENT FORM                             */}
      {/* ========================================================================= */}
      {subTab === "main" && (
        <div className="space-y-4">
          {enrollSuccessFeedback && (
            <div className="flex items-center gap-2 p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-200 text-emerald-700 text-xs animate-fadeIn">
              <CheckCircle2 size={16} className="shrink-0" />
              <span>{enrollSuccessFeedback}</span>
            </div>
          )}

          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-6">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-brand-500" />
                <h3 className="text-sm font-bold text-navy-900 uppercase tracking-wider">
                  {editingRegistrationId ? "Edit Candidate Record" : `Quick Candidate Enrollment for ${selectedClassCode}`}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleResetDirectForm}
                  className="px-3 py-1 text-xs text-slate-400 hover:text-navy-900 hover:bg-slate-100 rounded-lg transition"
                >
                  Clear Form
                </button>
                <button
                  type="button"
                  onClick={() => setSubTab("records")}
                  className="px-3 py-1 text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition font-medium"
                >
                  View Class Roster →
                </button>
              </div>
            </div>

            <form onSubmit={handleSaveDirectForm} className="space-y-5">
              {/* Row 1: Target Class, Seat No, PRN */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-rose-700 uppercase tracking-wider mb-1.5">
                    Target Class Division *
                  </label>
                  <select
                    value={selectedClassCode}
                    onChange={(e) => {
                      setSelectedClassCode(e.target.value);
                      setSelectedStudentIds([]);
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 focus:border-brand-600 text-xs text-navy-900 outline-none font-bold"
                  >
                    {classes.map((cls) => (
                      <option key={cls.code} value={cls.code}>
                        {cls.code} ({cls.name})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-rose-700 uppercase tracking-wider mb-1.5">
                    University Seat Number *
                  </label>
                  <input
                    type="text"
                    value={enrollForm.seatNumber}
                    onChange={(e) => setEnrollForm({ ...enrollForm, seatNumber: e.target.value })}
                    onBlur={() => applyMasterIdentity(enrollForm.seatNumber)}
                    placeholder="e.g. 12450"
                    required
                    className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 focus:border-brand-600 text-xs text-navy-900 font-mono font-bold text-amber-600 outline-none uppercase"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-rose-700 uppercase tracking-wider mb-1.5">
                    10-Digit University PRN *
                  </label>
                  <input
                    type="text"
                    value={enrollForm.prnNumber}
                    onChange={(e) => setEnrollForm({ ...enrollForm, prnNumber: e.target.value })}
                    onBlur={() => applyMasterIdentity(enrollForm.prnNumber)}
                    placeholder="e.g. 1202100450"
                    required
                    className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 focus:border-brand-600 text-xs text-navy-900 font-mono outline-none"
                  />
                </div>
              </div>

              {/* Row 2: Candidate Full Name & Attendance */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-rose-700 uppercase tracking-wider mb-1.5">
                    Candidate Full Name (As per Hall Ticket) *
                  </label>
                  <input
                    type="text"
                    value={enrollForm.studentName}
                    onChange={(e) => setEnrollForm({ ...enrollForm, studentName: e.target.value })}
                    placeholder="e.g. SHINDE OMKAR RAJESH"
                    required
                    className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 focus:border-brand-600 text-xs text-navy-900 font-bold outline-none uppercase"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                    Initial Attendance Status
                  </label>
                  <select
                    value={enrollForm.attendance}
                    onChange={(e) => setEnrollForm({ ...enrollForm, attendance: e.target.value as typeof enrollForm.attendance })}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 focus:border-brand-600 text-xs text-navy-900 outline-none font-bold"
                  >
                    <option value="PRESENT">✓ PRESENT</option>
                    <option value="ABSENT">✗ ABSENT</option>
                    <option value="UNFAIR_MEANS">⚠️ UNFAIR MEANS</option>
                  </select>
                </div>
              </div>

              {/* Row 2b: Exam Concession (SPPU Circular 446-2025) */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                    Exam Concession (Circular 446-2025)
                  </label>
                  <select
                    value={enrollForm.concessionType}
                    onChange={(e) =>
                      setEnrollForm({
                        ...enrollForm,
                        concessionType: e.target.value as typeof enrollForm.concessionType,
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 focus:border-brand-600 text-xs text-navy-900 outline-none font-bold"
                  >
                    <option value="NONE">— No Concession —</option>
                    <option value="DIVYANG">DIVYANG (Specially-Abled)</option>
                    <option value="MEDICAL">MEDICAL (Medical-Ground)</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                    Concession Facility Details
                  </label>
                  <input
                    type="text"
                    value={enrollForm.concessionNote}
                    onChange={(e) =>
                      setEnrollForm({ ...enrollForm, concessionNote: e.target.value })
                    }
                    placeholder="e.g. Writer / Scribe + extra time, ground floor bench"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 focus:border-brand-600 text-xs text-navy-900 outline-none"
                  />
                </div>
              </div>

              {/* Row 3: Enrolled Subjects Checklist */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-xs font-bold text-rose-700 uppercase tracking-wider">
                    Select Subjects to Enroll For ({enrollForm.subjectCodes.length} selected) *
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setEnrollForm({
                          ...enrollForm,
                          subjectCodes: classSubjects.map((s) => s.subjectCode),
                        })
                      }
                      className="text-[11px] font-semibold text-brand-700 hover:text-brand-700"
                    >
                      Select All ({classSubjects.length})
                    </button>
                    <span className="text-slate-600">•</span>
                    <button
                      type="button"
                      onClick={() => setEnrollForm({ ...enrollForm, subjectCodes: [] })}
                      className="text-[11px] font-semibold text-slate-400 hover:text-navy-900"
                    >
                      Clear All
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 p-3 rounded-xl bg-white/60 border border-slate-200 max-h-48 overflow-y-auto custom-scrollbar">
                  {classSubjects.map((sub) => {
                    const isChecked = enrollForm.subjectCodes.includes(sub.subjectCode);
                    return (
                      <label
                        key={sub.id}
                        className={`flex items-start gap-2.5 p-2 rounded-lg cursor-pointer transition border text-xs ${
                          isChecked
                            ? "bg-slate-50/40 border-brand-300 text-navy-900 font-medium"
                            : "bg-slate-50 border-slate-200 text-slate-400 hover:text-slate-700"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setEnrollForm({
                                ...enrollForm,
                                subjectCodes: [...enrollForm.subjectCodes, sub.subjectCode],
                              });
                            } else {
                              setEnrollForm({
                                ...enrollForm,
                                subjectCodes: enrollForm.subjectCodes.filter(
                                  (c) => c !== sub.subjectCode
                                ),
                              });
                            }
                          }}
                          className="mt-0.5 rounded border-slate-200 bg-slate-50 text-brand-600 cursor-pointer"
                        />
                        <div className="leading-tight truncate">
                          <span className="font-mono font-bold text-amber-600 mr-1.5">
                            {sub.subjectCode}
                          </span>
                          <span className="truncate">{sub.name}</span>
                          <div className="text-[10px] text-slate-500">{sub.componentType} • Sem {sub.semester || "VI"}</div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Form Action Buttons */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={handleResetDirectForm}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-bold transition"
                >
                  Reset Form
                </button>
                <button
                  type="submit"
                  className="flex items-center gap-2 px-6 py-2 rounded-xl bg-brand-700 hover:bg-brand-800 text-navy-900 text-xs font-bold shadow-lg shadow-brand-900/30 transition"
                >
                  <Check size={15} />
                  <span>{editingRegistrationId ? "Update Candidate" : "Enroll Candidate Across Selected Papers"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: RECORDS - CLASS STUDENT ROSTER TABLE                               */}
      {/* ========================================================================= */}
      {subTab === "records" && (
        <div className="space-y-4">
      {/* 2. TOP CLASS SELECTOR & CAPACITY HUD */}
      <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-4 shadow-sm">

        {/* Class Selection & Quick Info Pill */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="text-xs font-black uppercase tracking-wider text-brand-700">
              Select Class:
            </span>
            <select
              value={selectedClassCode}
              onChange={(e) => {
                setSelectedClassCode(e.target.value);
                setSelectedStudentIds([]);
                setSelectedSubjectFilter("ALL");
              }}
              className="px-3 py-2 rounded-xl bg-slate-50 border border-brand-300 text-xs font-black text-navy-900 outline-none cursor-pointer focus:border-brand-400"
            >
              {classes.map((cls) => (
                <option key={cls.code} value={cls.code}>
                  {cls.code} — {cls.name}
                </option>
              ))}
            </select>

            {/* Subject Filter inside Class */}
            <select
              value={selectedSubjectFilter}
              onChange={(e) => setSelectedSubjectFilter(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 outline-none cursor-pointer focus:border-brand-400"
            >
              <option value="ALL">All Enrolled Subjects</option>
              {classSubjects.map((s) => (
                <option key={s.subjectCode} value={s.subjectCode}>
                  {s.subjectCode} - {s.name}
                </option>
              ))}
            </select>

            {/* Candidate Search */}
            <div className="relative w-48 sm:w-56">
              <Search size={13} className="absolute left-3 top-2.5 text-slate-500" />
              <input
                type="text"
                placeholder="Search candidate / seat..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-navy-900 placeholder:text-slate-500 outline-none focus:border-brand-400"
              />
            </div>
          </div>

          {/* Capacity Stats */}
          {currentClass && (
            <div className="flex items-center gap-3 text-xs">
              <span className="px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-slate-600 font-mono">
                Intake: <strong className="text-navy-900">{currentClass.capacity}</strong>
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-slate-600 font-mono">
                Enrolled: <strong className="text-brand-700">{classStudents.length}</strong>
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-slate-600 font-mono">
                Subjects: <strong className="text-brand-700">{classSubjects.length}</strong>
              </span>
            </div>
          )}
        </div>
      </div>

      {/* 2. COMMON ACTIONS TOOLBAR (shared pattern, delete asks for confirmation) */}
      <BulkActionBar
        selectedCount={selectedStudentIds.length}
        totalCount={classStudents.length}
        noun="candidate"
        isAllSelected={
          classStudents.length > 0 &&
          selectedStudentIds.length === classStudents.length
        }
        onSelectAll={() => {
          if (selectedStudentIds.length === classStudents.length) {
            setSelectedStudentIds([]);
          } else {
            setSelectedStudentIds(classStudents.map((s) => s.registrationId));
          }
        }}
        actions={[
          {
            key: "assign",
            label: "Assign Subject",
            icon: BookOpen,
            variant: "brand",
            onClick: () => {
              setBulkSubjectCode(classSubjects[0]?.subjectCode || "");
              setBulkSubjectModalOpen(true);
            },
          },
          {
            key: "edit",
            label: "Edit Candidate",
            icon: Edit2,
            variant: "neutral",
            onClick: () => {
              const s = students.find(
                (st) => st.registrationId === selectedStudentIds[0]
              );
              if (s) {
                setEditingStudent(s);
                setModalMode("edit");
                setIsModalOpen(true);
              }
            },
          },
        ]}
        confirmDelete={handleDeleteSelected}
        deleteLabel="Remove Candidates"
        onClearSelection={() => setSelectedStudentIds([])}
      />

      {/* 3. ROSTER TABLE WITH COLUMN HEADER SORTING */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-sm">
        <div className="p-3 px-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <span className="text-xs font-bold text-navy-900 uppercase tracking-wider">
            {selectedClassCode} Student Registry ({sortedStudents.length} Students)
          </span>
          <span className="text-[11px] text-slate-500">
            Click column headers to sort • Select checkboxes for bulk actions
          </span>
        </div>

        <div className="overflow-x-auto max-h-[650px] overflow-y-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="sticky top-0 z-10 shadow-xs">
              <tr className="border-b border-slate-200 bg-slate-100 text-slate-500 font-bold uppercase text-[10px] tracking-wider select-none">
                <th className="py-3 px-3 w-10 text-center">
                  <input
                    type="checkbox"
                    checked={
                      sortedStudents.length > 0 &&
                      selectedStudentIds.length === sortedStudents.length
                    }
                    onChange={handleSelectAll}
                    className="rounded border-slate-200 bg-slate-50 text-brand-600 cursor-pointer"
                  />
                </th>
                <th
                  onClick={() => toggleSort("seatNumber")}
                  className="py-3 px-3 w-28 cursor-pointer hover:text-navy-900 transition"
                >
                  <div className="flex items-center">
                    <span>Seat No</span>
                    <SortIndicator active={sortKey === "seatNumber"} direction={sortDir} />
                  </div>
                </th>
                <th
                  onClick={() => toggleSort("prnNumber")}
                  className="py-3 px-3 w-32 cursor-pointer hover:text-navy-900 transition"
                >
                  <div className="flex items-center">
                    <span>PRN Number</span>
                    <SortIndicator active={sortKey === "prnNumber"} direction={sortDir} />
                  </div>
                </th>
                <th
                  onClick={() => toggleSort("studentName")}
                  className="py-3 px-3 cursor-pointer hover:text-navy-900 transition"
                >
                  <div className="flex items-center">
                    <span>Candidate Full Name</span>
                    <SortIndicator active={sortKey === "studentName"} direction={sortDir} />
                  </div>
                </th>
                <th
                  onClick={() => toggleSort("subjectCode")}
                  className="py-3 px-3 w-32 cursor-pointer hover:text-navy-900 transition"
                >
                  <div className="flex items-center">
                    <span>Subject Code</span>
                    <SortIndicator active={sortKey === "subjectCode"} direction={sortDir} />
                  </div>
                </th>
                <th
                  onClick={() => toggleSort("subjectName")}
                  className="py-3 px-3 cursor-pointer hover:text-navy-900 transition"
                >
                  <div className="flex items-center">
                    <span>Subject / Paper Name</span>
                    <SortIndicator active={sortKey === "subjectName"} direction={sortDir} />
                  </div>
                </th>
                <th
                  onClick={() => toggleSort("attendance")}
                  className="py-3 px-3 w-24 text-center cursor-pointer hover:text-navy-900 transition"
                >
                  <div className="flex items-center justify-center">
                    <span>Status</span>
                    <SortIndicator active={sortKey === "attendance"} direction={sortDir} />
                  </div>
                </th>
                </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {visible.map((cand) => {
                const isSelected = selectedStudentIds.includes(cand.registrationId);

                return (
                  <tr
                    key={cand.registrationId}
                    onClick={() => toggleSelectOne(cand.registrationId)}
                    className={`cursor-pointer transition ${
                      isSelected
                        ? "bg-slate-50/40 text-navy-900 font-medium"
                        : "hover:bg-slate-50 text-slate-600"
                    }`}
                  >
                    <td className="py-2.5 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelectOne(cand.registrationId)}
                        className="rounded border-slate-200 bg-slate-50 text-brand-600 cursor-pointer"
                      />
                    </td>
                    <td className="py-2.5 px-3 font-mono font-bold text-amber-600">
                      {cand.seatNumber}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-500">{cand.prnNumber}</td>
                    <td className="py-2.5 px-3 font-bold uppercase text-navy-900">
                      {cand.studentName}
                      {cand.concessionType && (
                        <span
                          title={
                            cand.concessionNote ||
                            (cand.concessionType === "DIVYANG"
                              ? "Divyang candidate — facilities per SPPU Circular 446-2025"
                              : "Medical-ground concession per SPPU Circular 446-2025")
                          }
                          className={`ml-2 px-1.5 py-0.5 rounded text-[9px] font-black border align-middle cursor-help ${
                            cand.concessionType === "DIVYANG"
                              ? "bg-brand-50 text-brand-700 border-brand-200"
                              : "bg-brand-50 text-brand-700 border-brand-200"
                          }`}
                        >
                          {cand.concessionType === "DIVYANG"
                            ? "♿ DIVYANG"
                            : "⚕ MEDICAL"}
                        </span>
                      )}
                      {cand.formStatus === "PENDING" && (
                        <span
                          title="Exam form not yet inwarded at the college"
                          className="ml-2 px-1.5 py-0.5 rounded text-[9px] font-black border align-middle bg-amber-50 text-amber-700 border-amber-200"
                        >
                          FORM PENDING
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 font-mono font-bold text-brand-700">
                      {cand.subjectCode}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">{cand.subjectName}</td>
                    <td className="py-2.5 px-3 text-center">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          cand.attendance === "PRESENT"
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : cand.attendance === "UNFAIR_MEANS"
                            ? "bg-amber-950 text-amber-600 border border-amber-200"
                            : "bg-rose-50 text-rose-700 border border-rose-200"
                        }`}
                      >
                        {cand.attendance || "PRESENT"}
                      </span>
                    </td>
                  </tr>
                );
              })}
                {visible.length < sortedStudents.length && (
                  <tr>
                    <td colSpan={8} className="px-4 py-3 text-center">
                      <button
                        type="button"
                        onClick={() => setRowLimit((l) => l + 500)}
                        className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-navy-900 transition"
                      >
                        Showing {visible.length} of {sortedStudents.length} rows — Load next 500
                      </button>
                    </td>
                  </tr>
                )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )}

      {/* 4. BULK SUBJECT ASSIGNMENT MODAL */}
      {bulkSubjectModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-5 space-y-4 text-slate-700 shadow-sm animate-scaleUp">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-sm font-black text-navy-900 flex items-center gap-2">
                <BookOpen size={16} className="text-brand-700" />
                <span>Assign Subject to {selectedStudentIds.length} Candidate(s)</span>
              </h3>
              <button
                onClick={() => setBulkSubjectModalOpen(false)}
                className="text-slate-500 hover:text-navy-900"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <p className="text-slate-500">
                Select the examination paper to map for all selected students in{""}
                <strong className="text-navy-900">{selectedClassCode}</strong>:
              </p>
              <div>
                <label className="block text-slate-500 font-bold mb-1">Select Subject:</label>
                <select
                  value={bulkSubjectCode}
                  onChange={(e) => setBulkSubjectCode(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-navy-900 font-bold outline-none cursor-pointer"
                >
                  {classSubjects.map((sub) => (
                    <option key={sub.subjectCode} value={sub.subjectCode}>
                      {sub.subjectCode} - {sub.name} ({sub.componentType})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                onClick={() => setBulkSubjectModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 text-slate-600 font-bold text-xs"
              >
                Cancel
              </button>
              <button
                onClick={handleApplyBulkSubject}
                className="px-4 py-2 rounded-xl bg-brand-700 hover:bg-brand-500 text-navy-900 font-bold text-xs flex items-center gap-1.5"
              >
                <Check size={14} /> Apply Subject Mapping
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. ADD / EDIT CANDIDATE MODAL */}
      <UnifiedCrudModal
        isOpen={isModalOpen}
        mode={modalMode}
        title={`${modalMode === "add" ? "Enroll Candidate in" : "Edit Candidate -"} ${selectedClassCode}`}
        fields={formFields}
        initialData={editingStudent || {}}
        onSave={handleSaveStudent}
        onClose={() => {
          setIsModalOpen(false);
          setEditingStudent(null);
        }}
      />
    </div>
  );
}
