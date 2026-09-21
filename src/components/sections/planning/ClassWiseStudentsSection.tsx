// src/components/sections/planning/ClassWiseStudentsSection.tsx
"use client";

import React, { useState, useMemo } from "react";
import {
  Users,
  Layers,
  BookOpen,
  Plus,
  Edit2,
  Trash2,
  CheckCircle2,
  Search,
  Filter,
  ArrowUpDown,
  GraduationCap,
  Sparkles,
  School,
  Check,
  X,
  AlertCircle,
} from "lucide-react";
import {
  MasterClass,
  MasterCourse,
  MasterSubject,
} from "@/lib/sample-data";
import { StudentCandidate } from "@/lib/seating-engine";
import { SortIndicator } from "@/lib/table-sort";
import UnifiedCrudModal, { FormFieldDef } from "@/components/UnifiedCrudModal";

interface ClassWiseStudentsSectionProps {
  classes: MasterClass[];
  courses: MasterCourse[];
  subjects: MasterSubject[];
  students: StudentCandidate[];
  onUpdateStudents: (students: StudentCandidate[]) => void;
  onOpenEditStudent?: (student: StudentCandidate) => void;
  onRequestDeleteStudent?: (student: StudentCandidate) => void;
}

export default function ClassWiseStudentsSection({
  classes,
  courses,
  subjects,
  students,
  onUpdateStudents,
  onOpenEditStudent,
  onRequestDeleteStudent,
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
    return [...filteredStudents].sort((a: any, b: any) => {
      const valA = a[sortKey];
      const valB = b[sortKey];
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

  // Form Fields for Add / Edit Candidate in this Class
  const formFields: FormFieldDef[] = [
    {
      key: "seatNumber",
      label: "Seat Number",
      type: "text",
      required: true,
      placeholder: "e.g. 12450",
    },
    {
      key: "prnNumber",
      label: "10-Digit University PRN",
      type: "text",
      required: true,
      placeholder: "e.g. 1202100450",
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

  return (
    <div className="space-y-4 animate-fadeIn">
      {/* 1. TOP CLASS SELECTOR & CAPACITY HUD */}
      <div className="p-4 rounded-2xl border border-slate-800 bg-[#0d121c] space-y-4 shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-3 flex-wrap">
            <div className="p-2 rounded-xl bg-blue-500/10 text-blue-400">
              <GraduationCap size={22} />
            </div>
            <div>
              <h2 className="text-base font-black text-white flex items-center gap-2">
                <span>Class-Wise Student & Subject Enrollment Center</span>
              </h2>
              <p className="text-xs text-gray-400">
                Manage candidate enrollments, class rosters, and bulk subject mappings per division
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setModalMode("add");
                setEditingStudent(null);
                setIsModalOpen(true);
              }}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-lg shadow-blue-900/30 transition hover:scale-[1.02]"
            >
              <Plus size={14} /> Add Candidate to {selectedClassCode}
            </button>
          </div>
        </div>

        {/* Class Selection & Quick Info Pill */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="text-xs font-black uppercase tracking-wider text-cyan-400">
              Select Class:
            </span>
            <select
              value={selectedClassCode}
              onChange={(e) => {
                setSelectedClassCode(e.target.value);
                setSelectedStudentIds([]);
                setSelectedSubjectFilter("ALL");
              }}
              className="px-3 py-2 rounded-xl bg-[#111827] border border-cyan-500/40 text-xs font-black text-white outline-none cursor-pointer focus:border-cyan-400"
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
              className="px-3 py-2 rounded-xl bg-[#111827] border border-slate-700 text-xs font-bold text-slate-200 outline-none cursor-pointer focus:border-cyan-400"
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
              <Search size={13} className="absolute left-3 top-2.5 text-gray-400" />
              <input
                type="text"
                placeholder="Search candidate / seat..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-[#111827] border border-slate-700 text-xs text-white placeholder:text-gray-500 outline-none focus:border-cyan-400"
              />
            </div>
          </div>

          {/* Capacity Stats */}
          {currentClass && (
            <div className="flex items-center gap-3 text-xs">
              <span className="px-2.5 py-1 rounded-lg bg-[#111827] border border-slate-800 text-gray-300 font-mono">
                Intake: <strong className="text-white">{currentClass.capacity}</strong>
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-[#111827] border border-slate-800 text-gray-300 font-mono">
                Enrolled: <strong className="text-cyan-400">{classStudents.length}</strong>
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-[#111827] border border-slate-800 text-gray-300 font-mono">
                Subjects: <strong className="text-purple-400">{classSubjects.length}</strong>
              </span>
            </div>
          )}
        </div>
      </div>

      {/* 2. CENTRALIZED COMMON ACTIONS TOOLBAR */}
      {selectedStudentIds.length > 0 && (
        <div className="p-3 px-4 rounded-xl bg-blue-950/60 border border-blue-500/50 flex flex-wrap items-center justify-between gap-3 text-xs shadow-lg animate-fadeIn">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-blue-400 animate-pulse" />
            <span className="font-bold text-blue-200">
              {selectedStudentIds.length} Candidate{selectedStudentIds.length > 1 ? "s" : ""} Selected
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setBulkSubjectCode(classSubjects[0]?.subjectCode || "");
                setBulkSubjectModalOpen(true);
              }}
              className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center gap-1 shadow transition"
            >
              <BookOpen size={13} /> Assign Subject
            </button>

            {selectedStudentIds.length === 1 && (
              <button
                onClick={() => {
                  const s = students.find((st) => st.registrationId === selectedStudentIds[0]);
                  if (s) {
                    setEditingStudent(s);
                    setModalMode("edit");
                    setIsModalOpen(true);
                  }
                }}
                className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs flex items-center gap-1 shadow transition"
              >
                <Edit2 size={13} /> Edit Candidate
              </button>
            )}

            <button
              onClick={handleDeleteSelected}
              className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex items-center gap-1 shadow transition"
            >
              <Trash2 size={13} /> Remove Selected
            </button>

            <button
              onClick={() => setSelectedStudentIds([])}
              className="px-2 py-1 rounded-lg text-gray-400 hover:text-white"
              title="Deselect all"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* 3. ROSTER TABLE WITH COLUMN HEADER SORTING */}
      <div className="rounded-2xl border border-slate-800 bg-[#0d121c] overflow-hidden shadow-2xl">
        <div className="p-3 px-4 border-b border-slate-800 bg-[#111827] flex items-center justify-between">
          <span className="text-xs font-bold text-white uppercase tracking-wider">
            {selectedClassCode} Student Registry ({sortedStudents.length} Students)
          </span>
          <span className="text-[11px] text-gray-400">
            Click column headers to sort • Select checkboxes for bulk actions
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-800 bg-[#0b0f17] text-gray-400 font-bold uppercase text-[10px] tracking-wider select-none">
                <th className="py-3 px-3 w-10 text-center">
                  <input
                    type="checkbox"
                    checked={
                      sortedStudents.length > 0 &&
                      selectedStudentIds.length === sortedStudents.length
                    }
                    onChange={handleSelectAll}
                    className="rounded border-slate-700 bg-slate-900 text-blue-500 cursor-pointer"
                  />
                </th>
                <th
                  onClick={() => toggleSort("seatNumber")}
                  className="py-3 px-3 w-28 cursor-pointer hover:text-white transition"
                >
                  <div className="flex items-center">
                    <span>Seat No</span>
                    <SortIndicator active={sortKey === "seatNumber"} direction={sortDir} />
                  </div>
                </th>
                <th
                  onClick={() => toggleSort("prnNumber")}
                  className="py-3 px-3 w-32 cursor-pointer hover:text-white transition"
                >
                  <div className="flex items-center">
                    <span>PRN Number</span>
                    <SortIndicator active={sortKey === "prnNumber"} direction={sortDir} />
                  </div>
                </th>
                <th
                  onClick={() => toggleSort("studentName")}
                  className="py-3 px-3 cursor-pointer hover:text-white transition"
                >
                  <div className="flex items-center">
                    <span>Candidate Full Name</span>
                    <SortIndicator active={sortKey === "studentName"} direction={sortDir} />
                  </div>
                </th>
                <th
                  onClick={() => toggleSort("subjectCode")}
                  className="py-3 px-3 w-32 cursor-pointer hover:text-white transition"
                >
                  <div className="flex items-center">
                    <span>Subject Code</span>
                    <SortIndicator active={sortKey === "subjectCode"} direction={sortDir} />
                  </div>
                </th>
                <th
                  onClick={() => toggleSort("subjectName")}
                  className="py-3 px-3 cursor-pointer hover:text-white transition"
                >
                  <div className="flex items-center">
                    <span>Subject / Paper Name</span>
                    <SortIndicator active={sortKey === "subjectName"} direction={sortDir} />
                  </div>
                </th>
                <th
                  onClick={() => toggleSort("attendance")}
                  className="py-3 px-3 w-24 text-center cursor-pointer hover:text-white transition"
                >
                  <div className="flex items-center justify-center">
                    <span>Status</span>
                    <SortIndicator active={sortKey === "attendance"} direction={sortDir} />
                  </div>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {sortedStudents.map((cand) => {
                const isSelected = selectedStudentIds.includes(cand.registrationId);

                return (
                  <tr
                    key={cand.registrationId}
                    onClick={() => toggleSelectOne(cand.registrationId)}
                    className={`cursor-pointer transition ${
                      isSelected
                        ? "bg-blue-950/40 text-white font-medium"
                        : "hover:bg-[#161f30] text-slate-300"
                    }`}
                  >
                    <td className="py-2.5 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelectOne(cand.registrationId)}
                        className="rounded border-slate-700 bg-slate-900 text-blue-500 cursor-pointer"
                      />
                    </td>
                    <td className="py-2.5 px-3 font-mono font-bold text-amber-400">
                      {cand.seatNumber}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-gray-400">{cand.prnNumber}</td>
                    <td className="py-2.5 px-3 font-bold uppercase text-white">
                      {cand.studentName}
                    </td>
                    <td className="py-2.5 px-3 font-mono font-bold text-purple-400">
                      {cand.subjectCode}
                    </td>
                    <td className="py-2.5 px-3 text-slate-300">{cand.subjectName}</td>
                    <td className="py-2.5 px-3 text-center">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          cand.attendance === "PRESENT"
                            ? "bg-emerald-950 text-emerald-400 border border-emerald-800"
                            : cand.attendance === "UNFAIR_MEANS"
                            ? "bg-amber-950 text-amber-400 border border-amber-800"
                            : "bg-rose-950 text-rose-400 border border-rose-800"
                        }`}
                      >
                        {cand.attendance || "PRESENT"}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. BULK SUBJECT ASSIGNMENT MODAL */}
      {bulkSubjectModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#0d121c] border border-slate-700 rounded-2xl p-5 space-y-4 text-slate-200 shadow-2xl animate-scaleUp">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-sm font-black text-white flex items-center gap-2">
                <BookOpen size={16} className="text-indigo-400" />
                <span>Assign Subject to {selectedStudentIds.length} Candidate(s)</span>
              </h3>
              <button
                onClick={() => setBulkSubjectModalOpen(false)}
                className="text-gray-400 hover:text-white"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <p className="text-gray-400">
                Select the examination paper to map for all selected students in{" "}
                <strong className="text-white">{selectedClassCode}</strong>:
              </p>
              <div>
                <label className="block text-gray-400 font-bold mb-1">Select Subject:</label>
                <select
                  value={bulkSubjectCode}
                  onChange={(e) => setBulkSubjectCode(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#111827] border border-slate-700 text-white font-bold outline-none cursor-pointer"
                >
                  {classSubjects.map((sub) => (
                    <option key={sub.subjectCode} value={sub.subjectCode}>
                      {sub.subjectCode} - {sub.name} ({sub.componentType})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                onClick={() => setBulkSubjectModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 text-gray-300 font-bold text-xs"
              >
                Cancel
              </button>
              <button
                onClick={handleApplyBulkSubject}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center gap-1.5"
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
