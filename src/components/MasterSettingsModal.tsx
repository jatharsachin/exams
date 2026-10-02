// src/components/MasterSettingsModal.tsx
"use client";

import React, { useState, useMemo, useEffect, useCallback } from "react";
import {
  Building2,
  BookOpen,
  ScrollText,
  Grid3X3,
  Users,
  X,
  Edit2,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  Search,
  Layers,
  School,
  Coins,
  Info,
  Plus,
} from "lucide-react";
import {
  MasterDepartment,
  MasterCourse,
  MasterClass,
  MasterSubject,
  MasterStaff,
  PracticalMarkRecord,
  RemunerationRateMaster,
  SPPU_DEFAULT_REMUNERATION_RATES,
  COLLEGE_PROFILE,
  CollegeProfile,
} from "@/lib/sample-data";
import { ClassroomCapacity, StudentCandidate, GeneratedBlock } from "@/lib/seating-engine";
import CollegeLogo from "./CollegeLogo";
import SPPULogo from "./SPPULogo";
import DependencyBlockedModal from "./DependencyBlockedModal";
import {
  checkDepartmentDependency,
  checkCourseDependency,
  checkClassDependency,
  checkSubjectDependency,
  checkRoomDependency,
  checkStaffDependency,
  DependencyCheckResult,
  DependencyContext,
} from "@/lib/dependency-checker";

export type MasterTab =
  | "departments"
  | "courses"
  | "classes"
  | "subjects"
  | "staff"
  | "remuneration"
  | "rooms"
  | "profile";

/**
 * Step 1 of the masters: the editable college identity.
 * Kept in its own component so the draft form state never lives in the modal
 * (the modal re-renders on every keystroke otherwise).
 */
function CollegeProfileEditor({
  collegeProfile,
  onSave,
}: {
  collegeProfile: CollegeProfile;
  onSave: (next: CollegeProfile) => void;
}) {
  const [form, setForm] = useState<CollegeProfile>(collegeProfile);
  const [saved, setSaved] = useState<"ok" | "error" | false>(false);

  const handleSave = () => {
    const clean: CollegeProfile = {
      ...form,
      centerCode: form.centerCode.trim(),
      punCode: form.punCode.trim().toUpperCase(),
    };
    if (!clean.collegeName.trim() || !clean.centerCode) {
      setSaved("error");
      return;
    }
    setForm(clean);
    onSave(clean);
    setSaved("ok");
    setTimeout(() => setSaved(false), 3500);
  };

  return (
    <div className="space-y-4 animate-fadeIn">
      <div className="p-6 rounded-xl border border-slate-200 bg-slate-50/60 space-y-4">
        <div className="flex items-center gap-4">
          <div className="p-2 rounded-xl bg-white border border-slate-200 shadow-xs flex items-center -space-x-2">
            <CollegeLogo size={48} />
            <SPPULogo size={42} />
          </div>
          <div>
            <h2 className="text-base font-bold text-navy-900">{form.trustName}</h2>
            <p className="text-xs text-slate-500">{form.collegeName}</p>
          </div>
        </div>

        <div className="flex items-start gap-2 p-3 rounded-xl bg-brand-50 border border-brand-200">
          <Info size={15} className="text-brand-700 mt-0.5 shrink-0" />
          <p className="text-[11px] text-brand-900">
            <strong>Center Code</strong> and <strong>PUNCODE</strong> are printed on
            every SPPU document (Form 1, CAP slips, remuneration bills, notice
            board) and are uploaded with the marks file to
            <span className="font-mono"> intmarks.unipune.ac.in</span>. Confirm
            them with the university before saving.
          </p>
        </div>
      </div>

      <div className="p-6 rounded-xl border border-slate-200 bg-white space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-navy-900 flex items-center gap-2">
            <School size={16} className="text-brand-700" />
            College Identity (editable)
          </h3>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setForm({ ...COLLEGE_PROFILE });
                setSaved(false);
              }}
              className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition"
            >
              Reset to default
            </button>
            <button
              onClick={handleSave}
              className="px-4 py-1.5 rounded-lg bg-brand-700 hover:bg-brand-800 text-white text-xs font-black transition"
            >
              Save Profile
            </button>
          </div>
        </div>

        {saved && (
          <p
            className={`text-xs font-bold ${
              saved === "error" ? "text-rose-600" : "text-emerald-600"
            }`}
          >
            {saved === "error"
              ? "College name and center code are required."
              : "College profile saved — now used on all reports and SPPU exports."}
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {(
            [
              { key: "trustName", label: "Trust / Society Name", mono: false },
              {
                key: "collegeName",
                label: "College Name (printed on reports)",
                mono: false,
              },
              { key: "location", label: "Address / Location", mono: false },
              { key: "centerCode", label: "SPPU Center Code", mono: true },
              { key: "punCode", label: "College PUNCODE", mono: true },
              { key: "establishedYear", label: "Established Year", mono: false },
              { key: "naacGrade", label: "Accreditation / Grade", mono: false },
              {
                key: "affiliatedUniversity",
                label: "Affiliated University",
                mono: false,
              },
              {
                key: "principalName",
                label: "Principal / Chief Conductor",
                mono: false,
              },
              { key: "ceoName", label: "College Examination Officer", mono: false },
              { key: "helpline", label: "Exam Helpline Number", mono: true },
            ] as const
          ).map((f) => (
            <label key={f.key} className="block">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                {f.label}
              </span>
              <input
                type="text"
                value={form[f.key]}
                onChange={(e) => setForm((p) => ({ ...p, [f.key]: e.target.value }))}
                className={`w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-navy-900 outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-500/20 ${
                  f.mono ? "font-mono font-bold" : ""
                }`}
              />
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}

export type SubMenuTab = "main" | "records";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  departments: MasterDepartment[];
  setDepartments: React.Dispatch<React.SetStateAction<MasterDepartment[]>>;
  courses: MasterCourse[];
  setCourses: React.Dispatch<React.SetStateAction<MasterCourse[]>>;
  classes: MasterClass[];
  setClasses: React.Dispatch<React.SetStateAction<MasterClass[]>>;
  subjects: MasterSubject[];
  setSubjects: React.Dispatch<React.SetStateAction<MasterSubject[]>>;
  rooms: ClassroomCapacity[];
  setRooms: React.Dispatch<React.SetStateAction<ClassroomCapacity[]>>;
  staff: MasterStaff[];
  setStaff: React.Dispatch<React.SetStateAction<MasterStaff[]>>;
  remunerationRates?: RemunerationRateMaster[];
  setRemunerationRates?: React.Dispatch<React.SetStateAction<RemunerationRateMaster[]>>;
  students?: StudentCandidate[];
  blocks?: GeneratedBlock[];
  practicalMarks?: PracticalMarkRecord[];
  /** Editable college identity — saved into the database and used on reports */
  collegeProfile?: CollegeProfile;
  setCollegeProfile?: React.Dispatch<React.SetStateAction<CollegeProfile>>;
}

export default function MasterSettingsModal({
  isOpen,
  onClose,
  departments = [],
  setDepartments,
  courses = [],
  setCourses,
  classes = [],
  setClasses,
  subjects = [],
  setSubjects,
  rooms = [],
  setRooms,
  staff = [],
  setStaff,
  remunerationRates = SPPU_DEFAULT_REMUNERATION_RATES,
  setRemunerationRates,
  students = [],
  blocks = [],
  practicalMarks = [],
  collegeProfile = COLLEGE_PROFILE,
  setCollegeProfile,
}: Props) {
  // Navigation State — opens on the first step (College Profile)
  const [activeTab, setActiveTab] = useState<MasterTab>("profile");
  const [subTab, setSubTab] = useState<SubMenuTab>("main");

  // Feedback State
  const [savedNotice, setSavedNotice] = useState(false);
  const [dedupWarning, setDedupWarning] = useState<string | null>(null);
  const [blockedResult, setBlockedResult] = useState<DependencyCheckResult | null>(null);

  // Search & Table Sorting State
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [sortCol, setSortCol] = useState<string>("");
  const [sortDir, setSortDir] = useState<"asc" | "desc" | null>(null);

  // =========================================================================
  // 1. NEP 2020 SUBJECT MASTER FORM STATE (Matches User Reference Screenshot)
  // =========================================================================
  const [editingSubjectId, setEditingSubjectId] = useState<string | null>(null);
  const [subjectForm, setSubjectForm] = useState<{
    classCode: string;
    departmentCode: string;
    name: string;
    subjectCode: string;
    semester: string;
    subjectType: string;
    resultType: string;
    credit: number;
    subjectCategory: string;
    mainTheorySubject: string;
    subjectVertical: string;
    maxMarks: number;
    passingMarks: number;
  }>({
    classCode: "F.Y.B.A",
    departmentCode: "ARTS",
    name: "",
    subjectCode: "",
    semester: "Semester I",
    subjectType: "Theory Paper",
    resultType: "Passing",
    credit: 0.0,
    subjectCategory: "Compulsory",
    mainTheorySubject: "",
    subjectVertical: "-",
    maxMarks: 70,
    passingMarks: 28,
  });

  const handleResetSubjectForm = () => {
    setEditingSubjectId(null);
    setSubjectForm({
      classCode: classes[0]?.code || "F.Y.B.A",
      departmentCode: departments[0]?.code || "ARTS",
      name: "",
      subjectCode: "",
      semester: "Semester I",
      subjectType: "Theory Paper",
      resultType: "Passing",
      credit: 0.0,
      subjectCategory: "Compulsory",
      mainTheorySubject: "",
      subjectVertical: "-",
      maxMarks: 70,
      passingMarks: 28,
    });
  };

  const handleEditSubjectInForm = (sub: MasterSubject) => {
    setEditingSubjectId(sub.id);
    setSelectedId(sub.id);
    setSubjectForm({
      classCode: sub.classCode || classes[0]?.code || "F.Y.B.A",
      departmentCode: sub.departmentCode || departments[0]?.code || "ARTS",
      name: sub.name,
      subjectCode: sub.subjectCode,
      semester: sub.semester || "Semester I",
      subjectType: sub.subjectType || (sub.componentType === "PRACTICAL" ? "Practical Paper" : "Theory Paper"),
      resultType: sub.resultType || "Passing",
      credit: sub.credit !== undefined ? sub.credit : 2.0,
      subjectCategory: sub.subjectCategory || "Compulsory",
      mainTheorySubject: sub.mainTheorySubject || "",
      subjectVertical: sub.subjectVertical || "-",
      maxMarks: sub.maxMarks || 70,
      passingMarks: sub.passingMarks || 28,
    });
    setSubTab("main");
  };

  // =========================================================================
  // 2. DEPARTMENT MASTER FORM STATE
  // =========================================================================
  const [editingDeptId, setEditingDeptId] = useState<string | null>(null);
  const [deptForm, setDeptForm] = useState({
    code: "",
    name: "",
    hodName: "",
    stream: "Science",
    phone: "",
    email: "",
  });

  const handleResetDeptForm = () => {
    setEditingDeptId(null);
    setDeptForm({ code: "", name: "", hodName: "", stream: "Science", phone: "", email: "" });
  };

  const handleEditDeptInForm = (dept: MasterDepartment) => {
    setEditingDeptId(dept.id);
    setSelectedId(dept.id);
    setDeptForm({
      code: dept.code,
      name: dept.name,
      hodName: dept.hodName,
      stream: dept.stream,
      phone: dept.phone || "",
      email: dept.email || "",
    });
    setSubTab("main");
  };

  // =========================================================================
  // 3. COURSE MASTER FORM STATE
  // =========================================================================
  const [editingCourseId, setEditingCourseId] = useState<string | null>(null);
  const [courseForm, setCourseForm] = useState({
    code: "",
    name: "",
    shortName: "",
    departmentCode: "COMP",
    stream: "COMPUTER_SCIENCE",
    pattern: "2024 NEP Pattern",
    studentCount: 60,
  });

  const handleResetCourseForm = () => {
    setEditingCourseId(null);
    setCourseForm({
      code: "",
      name: "",
      shortName: "",
      departmentCode: departments[0]?.code || "COMP",
      stream: "COMPUTER_SCIENCE",
      pattern: "2024 NEP Pattern",
      studentCount: 60,
    });
  };

  const handleEditCourseInForm = (c: MasterCourse) => {
    setEditingCourseId(c.id);
    setSelectedId(c.id);
    setCourseForm({
      code: c.code,
      name: c.name,
      shortName: c.shortName,
      departmentCode: c.departmentCode || "",
      stream: c.stream,
      pattern: c.pattern,
      studentCount: c.studentCount,
    });
    setSubTab("main");
  };

  // =========================================================================
  // 4. CLASS MASTER FORM STATE
  // =========================================================================
  const [editingClassId, setEditingClassId] = useState<string | null>(null);
  const [classForm, setClassForm] = useState({
    code: "",
    name: "",
    yearLevel: "First Year (FY)",
    semester: "Semester I",
    division: "A",
    courseCode: "FYBSc CS",
    departmentCode: "COMP",
    capacity: 60,
  });

  const handleResetClassForm = () => {
    setEditingClassId(null);
    setClassForm({
      code: "",
      name: "",
      yearLevel: "First Year (FY)",
      semester: "Semester I",
      division: "A",
      courseCode: courses[0]?.shortName || "FYBSc CS",
      departmentCode: departments[0]?.code || "COMP",
      capacity: 60,
    });
  };

  const handleEditClassInForm = (cls: MasterClass) => {
    setEditingClassId(cls.id);
    setSelectedId(cls.id);
    setClassForm({
      code: cls.code,
      name: cls.name,
      yearLevel: cls.yearLevel,
      semester: cls.semester,
      division: cls.division,
      courseCode: cls.courseCode,
      departmentCode: cls.departmentCode,
      capacity: cls.capacity,
    });
    setSubTab("main");
  };

  // =========================================================================
  // 5. STAFF MASTER FORM STATE
  // =========================================================================
  const [editingStaffId, setEditingStaffId] = useState<string | null>(null);
  const [staffForm, setStaffForm] = useState({
    employeeCode: "",
    fullName: "",
    designation: "Assistant Professor",
    department: "Computer Science",
    phone: "",
    category: "TEACHING" as "TEACHING" | "NON_TEACHING" | "ADMINISTRATIVE",
    dutyCount: 3,
  });

  const handleResetStaffForm = () => {
    setEditingStaffId(null);
    setStaffForm({
      employeeCode: "",
      fullName: "",
      designation: "Assistant Professor",
      department: "Computer Science",
      phone: "",
      category: "TEACHING",
      dutyCount: 3,
    });
  };

  const handleEditStaffInForm = (st: MasterStaff) => {
    setEditingStaffId(st.id);
    setSelectedId(st.id);
    setStaffForm({
      employeeCode: st.employeeCode,
      fullName: st.fullName,
      designation: st.designation,
      department: st.department,
      phone: st.phone,
      category: st.category || "TEACHING",
      dutyCount: st.dutyCount,
    });
    setSubTab("main");
  };

  // =========================================================================
  // 6. ROOMS MASTER FORM STATE
  // =========================================================================
  const [editingRoomId, setEditingRoomId] = useState<string | null>(null);
  const [roomForm, setRoomForm] = useState({
    roomNumber: "",
    building: "Main Science Wing (Ground Floor)",
    benchCount: 20,
    studentsPerBench: 2,
  });

  const handleResetRoomForm = () => {
    setEditingRoomId(null);
    setRoomForm({
      roomNumber: "",
      building: "Main Science Wing (Ground Floor)",
      benchCount: 20,
      studentsPerBench: 2,
    });
  };

  const handleEditRoomInForm = (rm: ClassroomCapacity) => {
    setEditingRoomId(rm.id);
    setSelectedId(rm.id);
    setRoomForm({
      roomNumber: rm.roomNumber,
      building: rm.building || "Main Science Wing (Ground Floor)",
      benchCount: rm.benchCount,
      studentsPerBench: rm.studentsPerBench,
    });
    setSubTab("main");
  };

  // =========================================================================
  // 7. REMUNERATION MASTER FORM STATE
  // =========================================================================
  const [editingRemunId, setEditingRemunId] = useState<string | null>(null);
  const [remunForm, setRemunForm] = useState({
    roleCode: "JUNIOR_SUPERVISOR",
    roleTitle: "Junior Supervisor",
    category: "TEACHING" as "TEACHING" | "NON_TEACHING" | "ADMINISTRATIVE",
    sessionRate: 150,
    dailyAllowanceDA: 0,
    travelAllowanceTA: 0,
    dutyBasis: "PER_SESSION" as "PER_SESSION" | "PER_DAY",
    circularReference: "SPPU Circular Ref. 125/2019-20 (Item 4.4)",
  });

  const handleResetRemunForm = () => {
    setEditingRemunId(null);
    setRemunForm({
      roleCode: "JUNIOR_SUPERVISOR",
      roleTitle: "Junior Supervisor",
      category: "TEACHING",
      sessionRate: 150,
      dailyAllowanceDA: 0,
      travelAllowanceTA: 0,
      dutyBasis: "PER_SESSION",
      circularReference: "SPPU Circular Ref. 125/2019-20 (Item 4.4)",
    });
  };

  const handleEditRemunInForm = (rate: RemunerationRateMaster) => {
    setEditingRemunId(rate.id);
    setSelectedId(rate.id);
    setRemunForm({
      roleCode: rate.roleCode,
      roleTitle: rate.roleTitle,
      category: rate.category,
      sessionRate: rate.sessionRate,
      dailyAllowanceDA: rate.dailyAllowanceDA,
      travelAllowanceTA: rate.travelAllowanceTA,
      dutyBasis: rate.dutyBasis,
      circularReference: rate.circularReference || "",
    });
    setSubTab("main");
  };

  // Close on Escape Key
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !blockedResult) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isOpen, blockedResult, onClose]);

  const showDedupToast = (msg: string) => {
    setDedupWarning(msg);
    setTimeout(() => setDedupWarning(null), 3000);
  };

  const depContext: DependencyContext = {
    departments,
    courses,
    classes,
    subjects,
    rooms,
    staff,
    students,
    blocks,
    practicalMarks,
  };

  // --- SAVE HANDLERS FOR EACH MASTER FROM "MAIN" FORM ---
  const handleSaveSubject = () => {
    if (!subjectForm.subjectCode.trim()) {
      showDedupToast("Subject Code is required!");
      return;
    }
    if (!subjectForm.name.trim()) {
      showDedupToast("Subject Name is required!");
      return;
    }

    if (editingSubjectId) {
      const existing = subjects.find((s) => s.id === editingSubjectId);
      if (existing && existing.subjectCode !== subjectForm.subjectCode.trim().toUpperCase()) {
        const check = checkSubjectDependency(existing, depContext, "edit");
        if (check.isBlocked) {
          setBlockedResult(check);
          return;
        }
      }

      setSubjects((prev) =>
        prev.map((s) =>
          s.id === editingSubjectId
            ? {
                ...s,
                ...subjectForm,
                subjectCode: subjectForm.subjectCode.trim().toUpperCase(),
                name: subjectForm.name.trim(),
                componentType: subjectForm.subjectType === "Practical Paper" ? "PRACTICAL" : "THEORY",
                courseCode: classes.find((c) => c.code === subjectForm.classCode)?.courseCode || s.courseCode,
              }
            : s
        )
      );
      setEditingSubjectId(null);
    } else {
      if (subjects.some((s) => s.subjectCode.toLowerCase() === subjectForm.subjectCode.trim().toLowerCase())) {
        showDedupToast(`Subject Code "${subjectForm.subjectCode}" already exists!`);
        return;
      }

      const newSub: MasterSubject = {
        id: `s-${Date.now()}`,
        courseCode: classes.find((c) => c.code === subjectForm.classCode)?.courseCode || "SPPU-NEP",
        subjectCode: subjectForm.subjectCode.trim().toUpperCase(),
        name: subjectForm.name.trim(),
        componentType: subjectForm.subjectType === "Practical Paper" ? "PRACTICAL" : "THEORY",
        maxMarks: subjectForm.maxMarks,
        passingMarks: subjectForm.passingMarks,
        classCode: subjectForm.classCode,
        departmentCode: subjectForm.departmentCode,
        semester: subjectForm.semester,
        subjectType: subjectForm.subjectType,
        resultType: subjectForm.resultType,
        credit: subjectForm.credit,
        subjectCategory: subjectForm.subjectCategory,
        mainTheorySubject: subjectForm.mainTheorySubject,
        subjectVertical: subjectForm.subjectVertical,
      };

      setSubjects((prev) => [newSub, ...prev]);
      handleResetSubjectForm();
    }

    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleSaveDepartment = () => {
    if (!deptForm.code.trim() || !deptForm.name.trim()) {
      showDedupToast("Department Code and Name are required!");
      return;
    }
    if (editingDeptId) {
      const existing = departments.find((d) => d.id === editingDeptId);
      if (existing && existing.code !== deptForm.code.trim().toUpperCase()) {
        const check = checkDepartmentDependency(existing, depContext, "edit");
        if (check.isBlocked) {
          setBlockedResult(check);
          return;
        }
      }
      setDepartments((prev) =>
        prev.map((d) => (d.id === editingDeptId ? { ...d, ...deptForm, code: deptForm.code.trim().toUpperCase() } : d))
      );
      setEditingDeptId(null);
    } else {
      if (departments.some((d) => d.code.toLowerCase() === deptForm.code.trim().toLowerCase())) {
        showDedupToast(`Department "${deptForm.code}" already exists!`);
        return;
      }
      setDepartments((prev) => [
        { id: `dept-${Date.now()}`, ...deptForm, code: deptForm.code.trim().toUpperCase() },
        ...prev,
      ]);
      handleResetDeptForm();
    }
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleSaveCourse = () => {
    if (!courseForm.code.trim() || !courseForm.name.trim()) {
      showDedupToast("Course ID and Name are required!");
      return;
    }
    if (editingCourseId) {
      const existing = courses.find((c) => c.id === editingCourseId);
      if (existing && existing.code !== courseForm.code.trim().toUpperCase()) {
        const check = checkCourseDependency(existing, depContext, "edit");
        if (check.isBlocked) {
          setBlockedResult(check);
          return;
        }
      }
      setCourses((prev) =>
        prev.map((c) => (c.id === editingCourseId ? { ...c, ...courseForm, code: courseForm.code.trim().toUpperCase() } : c))
      );
      setEditingCourseId(null);
    } else {
      if (courses.some((c) => c.code.toLowerCase() === courseForm.code.trim().toLowerCase())) {
        showDedupToast(`Course ID "${courseForm.code}" already exists!`);
        return;
      }
      setCourses((prev) => [
        { id: `c-${Date.now()}`, ...courseForm, code: courseForm.code.trim().toUpperCase() },
        ...prev,
      ]);
      handleResetCourseForm();
    }
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleSaveClass = () => {
    if (!classForm.code.trim() || !classForm.name.trim()) {
      showDedupToast("Class Code and Name are required!");
      return;
    }
    if (editingClassId) {
      const existing = classes.find((cl) => cl.id === editingClassId);
      if (existing && existing.code !== classForm.code.trim().toUpperCase()) {
        const check = checkClassDependency(existing, depContext, "edit");
        if (check.isBlocked) {
          setBlockedResult(check);
          return;
        }
      }
      setClasses((prev) =>
        prev.map((cl) => (cl.id === editingClassId ? { ...cl, ...classForm, code: classForm.code.trim().toUpperCase() } : cl))
      );
      setEditingClassId(null);
    } else {
      if (classes.some((cl) => cl.code.toLowerCase() === classForm.code.trim().toLowerCase())) {
        showDedupToast(`Class "${classForm.code}" already exists!`);
        return;
      }
      setClasses((prev) => [
        { id: `cls-${Date.now()}`, ...classForm, code: classForm.code.trim().toUpperCase() },
        ...prev,
      ]);
      handleResetClassForm();
    }
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleSaveStaff = () => {
    if (!staffForm.employeeCode.trim() || !staffForm.fullName.trim()) {
      showDedupToast("Employee Code and Name are required!");
      return;
    }
    if (editingStaffId) {
      setStaff((prev) =>
        prev.map((s) => (s.id === editingStaffId ? { ...s, ...staffForm, employeeCode: staffForm.employeeCode.trim().toUpperCase() } : s))
      );
      setEditingStaffId(null);
    } else {
      if (staff.some((s) => s.employeeCode.toLowerCase() === staffForm.employeeCode.trim().toLowerCase())) {
        showDedupToast(`Employee Code "${staffForm.employeeCode}" already exists!`);
        return;
      }
      setStaff((prev) => [
        { id: `st-${Date.now()}`, ...staffForm, employeeCode: staffForm.employeeCode.trim().toUpperCase(), isAvailable: true },
        ...prev,
      ]);
      handleResetStaffForm();
    }
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleSaveRoom = () => {
    if (!roomForm.roomNumber.trim()) {
      showDedupToast("Room Number is required!");
      return;
    }
    if (editingRoomId) {
      setRooms((prev) =>
        prev.map((r) => (r.id === editingRoomId ? { ...r, ...roomForm } : r))
      );
      setEditingRoomId(null);
    } else {
      if (rooms.some((r) => r.roomNumber.toLowerCase() === roomForm.roomNumber.trim().toLowerCase())) {
        showDedupToast(`Room "${roomForm.roomNumber}" already exists!`);
        return;
      }
      setRooms((prev) => [
        { id: `r-${Date.now()}`, ...roomForm },
        ...prev,
      ]);
      handleResetRoomForm();
    }
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleSaveRemuneration = () => {
    if (!remunForm.roleTitle.trim()) {
      showDedupToast("Role Title is required!");
      return;
    }
    if (setRemunerationRates) {
      if (editingRemunId) {
        setRemunerationRates((prev) =>
          prev.map((r) => (r.id === editingRemunId ? { ...r, ...remunForm } as RemunerationRateMaster : r))
        );
        setEditingRemunId(null);
      } else {
        setRemunerationRates((prev) => [
          { id: `rr-${Date.now()}`, ...remunForm } as RemunerationRateMaster,
          ...prev,
        ]);
        handleResetRemunForm();
      }
    }
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  // --- DELETE HANDLER WITH REFERENTIAL INTEGRITY CHECKS ---
  const handleDeleteSelected = () => {
    if (!selectedId) return;

    if (activeTab === "subjects") {
      const sub = subjects.find((s) => s.id === selectedId);
      if (sub) {
        const check = checkSubjectDependency(sub, depContext, "delete");
        if (check.isBlocked) {
          setBlockedResult(check);
          return;
        }
        setSubjects((prev) => prev.filter((s) => s.id !== selectedId));
      }
    } else if (activeTab === "departments") {
      const dept = departments.find((d) => d.id === selectedId);
      if (dept) {
        const check = checkDepartmentDependency(dept, depContext, "delete");
        if (check.isBlocked) {
          setBlockedResult(check);
          return;
        }
        setDepartments((prev) => prev.filter((d) => d.id !== selectedId));
      }
    } else if (activeTab === "courses") {
      const crs = courses.find((c) => c.id === selectedId);
      if (crs) {
        const check = checkCourseDependency(crs, depContext, "delete");
        if (check.isBlocked) {
          setBlockedResult(check);
          return;
        }
        setCourses((prev) => prev.filter((c) => c.id !== selectedId));
      }
    } else if (activeTab === "classes") {
      const cls = classes.find((cl) => cl.id === selectedId);
      if (cls) {
        const check = checkClassDependency(cls, depContext, "delete");
        if (check.isBlocked) {
          setBlockedResult(check);
          return;
        }
        setClasses((prev) => prev.filter((cl) => cl.id !== selectedId));
      }
    } else if (activeTab === "staff") {
      const st = staff.find((s) => s.id === selectedId);
      if (st) {
        const check = checkStaffDependency(st, depContext, "delete");
        if (check.isBlocked) {
          setBlockedResult(check);
          return;
        }
        setStaff((prev) => prev.filter((s) => s.id !== selectedId));
      }
    } else if (activeTab === "rooms") {
      const rm = rooms.find((r) => r.id === selectedId);
      if (rm) {
        const check = checkRoomDependency(rm, depContext, "delete");
        if (check.isBlocked) {
          setBlockedResult(check);
          return;
        }
        setRooms((prev) => prev.filter((r) => r.id !== selectedId));
      }
    } else if (activeTab === "remuneration" && setRemunerationRates) {
      setRemunerationRates((prev) => prev.filter((r) => r.id !== selectedId));
    }

    setSelectedId(null);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  // Sorting Helper
  const handleSortToggle = (col: string) => {
    if (sortCol !== col) {
      setSortCol(col);
      setSortDir("asc");
    } else if (sortDir === "asc") {
      setSortDir("desc");
    } else {
      setSortCol("");
      setSortDir(null);
    }
  };

  const sortItems = useCallback(<T,>(list: T[]): T[] => {
    if (!sortCol || !sortDir) return list;
    return [...list].sort((a, b) => {
      const valA = (a as unknown as Record<string, unknown>)[sortCol];
      const valB = (b as unknown as Record<string, unknown>)[sortCol];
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
  }, [sortCol, sortDir]);

  // Filtered & Sorted Lists
  const filteredSubjects = useMemo(() => {
    return sortItems(
      subjects.filter(
        (s) =>
          s.subjectCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
          s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          (s.classCode && s.classCode.toLowerCase().includes(searchQuery.toLowerCase())) ||
          (s.subjectVertical && s.subjectVertical.toLowerCase().includes(searchQuery.toLowerCase()))
      )
    );
  }, [subjects, searchQuery, sortItems]);

  const filteredDepartments = useMemo(() => {
    return sortItems(
      departments.filter(
        (d) =>
          d.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
          d.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          d.hodName.toLowerCase().includes(searchQuery.toLowerCase())
      )
    );
  }, [departments, searchQuery, sortItems]);

  const filteredCourses = useMemo(() => {
    return sortItems(
      courses.filter(
        (c) =>
          c.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
          c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          c.shortName.toLowerCase().includes(searchQuery.toLowerCase())
      )
    );
  }, [courses, searchQuery, sortItems]);

  const filteredClasses = useMemo(() => {
    return sortItems(
      classes.filter(
        (cl) =>
          cl.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
          cl.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          cl.courseCode.toLowerCase().includes(searchQuery.toLowerCase())
      )
    );
  }, [classes, searchQuery, sortItems]);

  const filteredStaff = useMemo(() => {
    return sortItems(
      staff.filter(
        (st) =>
          st.employeeCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
          st.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
          st.department.toLowerCase().includes(searchQuery.toLowerCase())
      )
    );
  }, [staff, searchQuery, sortItems]);

  const filteredRooms = useMemo(() => {
    return sortItems(
      rooms.filter(
        (r) =>
          r.roomNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
          (r.building && r.building.toLowerCase().includes(searchQuery.toLowerCase()))
      )
    );
  }, [rooms, searchQuery, sortItems]);

  const filteredRemuneration = useMemo(() => {
    return sortItems(
      remunerationRates.filter(
        (r) =>
          r.roleTitle.toLowerCase().includes(searchQuery.toLowerCase()) ||
          r.roleCode.toLowerCase().includes(searchQuery.toLowerCase())
      )
    );
  }, [remunerationRates, searchQuery, sortItems]);

  const currentRecordsCount =
    activeTab === "subjects"
      ? subjects.length
      : activeTab === "departments"
      ? departments.length
      : activeTab === "courses"
      ? courses.length
      : activeTab === "classes"
      ? classes.length
      : activeTab === "staff"
      ? staff.length
      : activeTab === "rooms"
      ? rooms.length
      : remunerationRates.length;

  if (!isOpen) return null;

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget && !blockedResult) onClose();
      }}
      className="fixed inset-0 z-50 bg-slate-50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-fadeIn"
    >
      <div className="w-full max-w-6xl rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col max-h-[92vh] bg-white text-slate-800">
        {/* Modal Header */}
        <div className="h-16 px-6 border-b border-slate-200 bg-slate-50 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="flex items-center -space-x-2">
              <CollegeLogo size={32} />
              <SPPULogo size={32} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm text-navy-900">Institutional Masters Setup</span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                  <ShieldCheck size={10} /> ZERO DUPLICATION
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Hon. Balasaheb Jadhav College (Center 0234) • SPPU Affiliated
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {savedNotice && (
              <span className="text-xs font-bold text-emerald-600 flex items-center gap-1 animate-fadeIn">
                <CheckCircle2 size={13} /> Saved & Synchronized!
              </span>
            )}
            {dedupWarning && (
              <span className="text-xs font-bold text-rose-600 flex items-center gap-1 animate-fadeIn">
                <AlertTriangle size={13} /> {dedupWarning}
              </span>
            )}
            <button
              onClick={onClose}
              className="h-8 px-3 rounded-lg border border-slate-300 text-slate-600 hover:text-navy-900 hover:bg-rose-600 hover:border-rose-600 transition flex items-center gap-1.5 text-xs font-bold"
              title="Close Masters Setup (Esc)"
            >
              <X size={15} />
              <span>Close</span>
            </button>
          </div>
        </div>

        {/* Modal Main Content: Internal Sidebar + Workspace */}
        <div className="flex flex-1 overflow-hidden min-h-[520px]">
          {/* Internal Master Navigation Sidebar */}
          <div className="w-64 border-r border-slate-200 bg-slate-50 p-3 flex flex-col gap-1 shrink-0 overflow-y-auto">
            <div className="px-3 py-2">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Masters Directory
              </div>
              <p className="text-[10px] text-slate-400 mt-0.5 leading-snug">
                Set up in order — each step builds on the previous one.
              </p>
            </div>
            {[
              // Sequential dependency order:
              // identity -> department -> course -> class -> subject -> staff -> room -> rates
              { key: "profile", label: "College Profile", icon: School },
              { key: "departments", label: "Departments", count: departments.length, icon: Building2 },
              { key: "courses", label: "Courses & Degrees", count: courses.length, icon: BookOpen },
              { key: "classes", label: "Classes & Divisions", count: classes.length, icon: Layers },
              { key: "subjects", label: "Exam Subjects (NEP)", count: subjects.length, icon: ScrollText },
              { key: "staff", label: "Faculty & Staff", count: staff.length, icon: Users },
              { key: "rooms", label: "Classrooms & Halls", count: rooms.length, icon: Grid3X3 },
              { key: "remuneration", label: "Remuneration Rates", count: remunerationRates.length, icon: Coins },
            ].map((tab, index) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  onClick={() => {
                    setActiveTab(tab.key as MasterTab);
                    setSearchQuery("");
                    setSelectedId(null);
                  }}
                  className={`flex items-center justify-between px-3 py-2.5 rounded-xl font-bold text-xs transition text-left ${
                    isActive
                      ? "bg-white text-brand-700 border border-slate-200 shadow-xs"
                      : "text-slate-600 hover:text-navy-900 hover:bg-slate-100"
                  }`}
                >
                  <div className="flex items-center gap-2.5 truncate">
                    {/* Step badge — conveys the setup sequence */}
                    <span
                      className={`h-5 w-5 shrink-0 rounded-md grid place-items-center text-[10px] font-black ${
                        isActive
                          ? "bg-brand-700 text-white"
                          : "bg-slate-200 text-slate-500"
                      }`}
                    >
                      {index + 1}
                    </span>
                    <Icon size={15} className={isActive ? "text-brand-700" : "text-slate-400"} />
                    <span className="truncate">{tab.label}</span>
                  </div>
                  {tab.count !== undefined && (
                    <span
                      className={`text-[10px] font-mono px-2 py-0.5 rounded-full ${
                        isActive ? "bg-brand-50 text-brand-800" : "bg-slate-200 text-slate-600"
                      }`}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Right Workspace Content Body with 2-Tab [ Main | Records ] System */}
          <div className="p-6 overflow-y-auto flex-1 space-y-4 bg-white text-slate-800">
            {/* 2-TAB HEADER (MAIN vs RECORDS) - EXACT LOOK AS REQUESTED */}
            {activeTab !== "profile" && (
              <div className="flex items-center justify-between border-b border-slate-200 mb-4 bg-slate-50/80 px-4 pt-2 rounded-t-xl">
                <div className="flex items-center gap-1 -mb-px">
                  <button
                    type="button"
                    onClick={() => setSubTab("main")}
                    className={`px-8 py-2 text-xs font-bold transition rounded-t-lg border-t-2 ${
                      subTab === "main"
                        ? "bg-white text-brand-700 border-brand-600 border-x border-slate-200 shadow-xs"
                        : "bg-transparent text-slate-600 border-transparent hover:text-navy-900 hover:bg-slate-100"
                    }`}
                  >
                    Main
                  </button>
                  <button
                    type="button"
                    onClick={() => setSubTab("records")}
                    className={`px-8 py-2 text-xs font-bold transition rounded-t-lg border-t-2 ${
                      subTab === "records"
                        ? "bg-white text-brand-700 border-brand-600 border-x border-slate-200 shadow-xs"
                        : "bg-transparent text-slate-600 border-transparent hover:text-navy-900 hover:bg-slate-100"
                    }`}
                  >
                    Records ({currentRecordsCount})
                  </button>
                </div>
                <div className="text-[11px] font-semibold text-slate-500 pb-1.5 flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-brand-700" />
                  <span>Submenu Mode:</span>
                  <span className="text-brand-700 font-bold uppercase">
                    {subTab === "main" ? "Data Entry (Main)" : "Records Ledger"}
                  </span>
                </div>
              </div>
            )}

            {/* ================================================================
                TAB: SUBJECTS MASTER (NEP 2020 FORM + RECORDS TABLE)
            ================================================================ */}
            {activeTab === "subjects" && (
              <div className="space-y-4">
                {/* 1. MAIN TAB: EXACT FORM FROM USER SCREENSHOT */}
                {subTab === "main" && (
                  <div className="bg-slate-50/70 border border-slate-200 rounded-xl p-6 space-y-4 animate-fadeIn">
                    <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                      <div>
                        <h3 className="text-sm font-bold text-navy-900">
                          {editingSubjectId ? "Edit Subject (NEP Syllabus)" : "Subject Master Entry (NEP Syllabus)"}
                        </h3>
                        <p className="text-xs text-slate-500">
                          According to Savitribai Phule Pune University NEP 2020 Curriculum
                        </p>
                      </div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-brand-50 text-brand-700 border border-brand-200">
                        NEP Framework
                      </span>
                    </div>

                    {/* Row 1: Class & Department */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-800">Class</label>
                        <select
                          value={subjectForm.classCode}
                          onChange={(e) => setSubjectForm({ ...subjectForm, classCode: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs text-slate-800 font-medium focus:ring-2 focus:ring-brand-500/20 outline-none"
                        >
                          <option value="F.Y.B.A">F.Y.B.A - F.Y. B.A. (Arts)</option>
                          <option value="S.Y.B.A">S.Y.B.A - S.Y. B.A. (Arts)</option>
                          <option value="T.Y.B.A">T.Y.B.A - T.Y. B.A. (Arts)</option>
                          <option value="F.Y.B.Com">F.Y.B.Com - F.Y. B.Com. (Commerce)</option>
                          <option value="S.Y.B.Com">S.Y.B.Com - S.Y. B.Com. (Commerce)</option>
                          <option value="T.Y.B.Com">T.Y.B.Com - T.Y. B.Com. (Commerce)</option>
                          {classes.map((c) => (
                            <option key={c.id} value={c.code}>
                              {c.code} - {c.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-800">Department</label>
                        <select
                          value={subjectForm.departmentCode}
                          onChange={(e) => setSubjectForm({ ...subjectForm, departmentCode: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs text-slate-800 font-medium focus:ring-2 focus:ring-brand-500/20 outline-none"
                        >
                          <option value="ARTS">ARTS - Department of Arts & Humanities</option>
                          <option value="COMM">COMM - Department of Commerce</option>
                          <option value="SCIENCE">SCIENCE - Department of Science</option>
                          <option value="COMP">COMP - Department of Computer Science</option>
                          {departments.map((d) => (
                            <option key={d.id} value={d.code}>
                              {d.code} - {d.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Row 2: Subject (Full Width Input) */}
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-800">Subject</label>
                      <input
                        type="text"
                        placeholder="Enter full course title (e.g. Introduction to Literature / Data Structures)"
                        value={subjectForm.name}
                        onChange={(e) => setSubjectForm({ ...subjectForm, name: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs text-slate-800 font-medium focus:ring-2 focus:ring-brand-500/20 outline-none"
                      />
                    </div>

                    {/* Row 3: Subject Code & Semester (Red Labels) */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-rose-600">Subject Code</label>
                        <input
                          type="text"
                          placeholder="e.g. 11011 / CS-351 / BC-301"
                          value={subjectForm.subjectCode}
                          onChange={(e) => setSubjectForm({ ...subjectForm, subjectCode: e.target.value.toUpperCase() })}
                          className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs text-slate-800 font-bold focus:ring-2 focus:ring-rose-500/20 outline-none"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs font-bold text-rose-600">Semester</label>
                        <select
                          value={subjectForm.semester}
                          onChange={(e) => setSubjectForm({ ...subjectForm, semester: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs text-slate-800 font-medium focus:ring-2 focus:ring-rose-500/20 outline-none"
                        >
                          <option value="Semester I">Semester I</option>
                          <option value="Semester II">Semester II</option>
                          <option value="Semester III">Semester III</option>
                          <option value="Semester IV">Semester IV</option>
                          <option value="Semester V">Semester V</option>
                          <option value="Semester VI">Semester VI</option>
                          <option value="Semester VII">Semester VII</option>
                          <option value="Semester VIII">Semester VIII</option>
                        </select>
                      </div>
                    </div>

                    {/* Row 4: Subject Type & Result Type (Red Labels) */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-rose-600">Subject Type</label>
                        <select
                          value={subjectForm.subjectType}
                          onChange={(e) => {
                            const val = e.target.value;
                            setSubjectForm({
                              ...subjectForm,
                              subjectType: val,
                              maxMarks: val === "Practical Paper" ? 35 : val === "Theory Paper" ? 70 : 50,
                              passingMarks: val === "Practical Paper" ? 14 : val === "Theory Paper" ? 28 : 20,
                            });
                          }}
                          className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs text-slate-800 font-medium focus:ring-2 focus:ring-rose-500/20 outline-none"
                        >
                          <option value="Theory Paper">Theory Paper</option>
                          <option value="Practical Paper">Practical Paper</option>
                          <option value="Project / Dissertation">Project / Dissertation</option>
                          <option value="Oral / Viva Voce">Oral / Viva Voce</option>
                          <option value="Continuous Assessment / Internal">Continuous Assessment / Internal</option>
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs font-bold text-rose-600">Result Type</label>
                        <select
                          value={subjectForm.resultType}
                          onChange={(e) => setSubjectForm({ ...subjectForm, resultType: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs text-slate-800 font-medium focus:ring-2 focus:ring-rose-500/20 outline-none"
                        >
                          <option value="Passing">Passing</option>
                          <option value="Grading">Grading</option>
                          <option value="Audit / Non-Credit">Audit / Non-Credit</option>
                          <option value="Satisfactory/Unsatisfactory">Satisfactory/Unsatisfactory</option>
                        </select>
                      </div>
                    </div>

                    {/* Row 5: Credit & Subject Category */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-rose-600">Credit</label>
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          max="12"
                          value={subjectForm.credit}
                          onChange={(e) => setSubjectForm({ ...subjectForm, credit: Number(e.target.value) || 0 })}
                          className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs text-slate-800 font-medium focus:ring-2 focus:ring-rose-500/20 outline-none"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-800">Subject Category</label>
                        <select
                          value={subjectForm.subjectCategory}
                          onChange={(e) => setSubjectForm({ ...subjectForm, subjectCategory: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs text-slate-800 font-medium focus:ring-2 focus:ring-brand-500/20 outline-none"
                        >
                          <option value="Compulsory">Compulsory</option>
                          <option value="Elective">Elective</option>
                          <option value="Major Core">Major Core (DSC)</option>
                          <option value="Minor">Minor Stream Course (MIN)</option>
                          <option value="Open Elective">Open Elective (OE / GE)</option>
                          <option value="Ability Enhancement (AEC)">Ability Enhancement (AEC)</option>
                          <option value="Skill Enhancement (SEC)">Skill Enhancement (SEC)</option>
                          <option value="Value Added (VAC)">Value Added (VAC)</option>
                          <option value="Indian Knowledge System (IKS)">Indian Knowledge System (IKS)</option>
                        </select>
                      </div>
                    </div>

                    {/* Row 6: Main Theory Subject */}
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-800">Main Theory Subject</label>
                      <select
                        value={subjectForm.mainTheorySubject}
                        disabled={subjectForm.subjectType === "Theory Paper"}
                        onChange={(e) => setSubjectForm({ ...subjectForm, mainTheorySubject: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs text-slate-800 font-medium focus:ring-2 focus:ring-brand-500/20 outline-none disabled:bg-slate-200 disabled:text-slate-400"
                      >
                        <option value="">- None (Self / Independent Theory) -</option>
                        {subjects
                          .filter((s) => s.componentType === "THEORY" || s.subjectType === "Theory Paper")
                          .map((s) => (
                            <option key={s.id} value={s.subjectCode}>
                              {s.subjectCode} - {s.name}
                            </option>
                          ))}
                      </select>
                      <p className="text-[10px] text-slate-400">
                        Link practical/project papers to their parent theory course code.
                      </p>
                    </div>

                    {/* Row 7: Subject Vertical (Red Label) */}
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-rose-600">Subject Vertical</label>
                      <select
                        value={subjectForm.subjectVertical}
                        onChange={(e) => setSubjectForm({ ...subjectForm, subjectVertical: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs text-slate-800 font-medium focus:ring-2 focus:ring-rose-500/20 outline-none"
                      >
                        <option value="-">-</option>
                        <option value="Major Core">Major Core (Discipline Specific Course - DSC)</option>
                        <option value="Major Elective">Major Elective (Discipline Specific Elective - DSE)</option>
                        <option value="Minor">Minor Course (MIN)</option>
                        <option value="Open / Multidisciplinary Elective (OE)">Open / Multidisciplinary Elective (OE / GE)</option>
                        <option value="Skill Enhancement Course (SEC)">Skill Enhancement Course (SEC)</option>
                        <option value="Ability Enhancement Course (AEC)">Ability Enhancement Course (AEC)</option>
                        <option value="Value Added Course (VAC)">Value Added Course (VAC)</option>
                        <option value="Vocational Skill Course (VSC)">Vocational Skill Course (VSC)</option>
                        <option value="Field Project / Internship / Apprenticeship (FP/OJT)">Field Project / Internship / Apprenticeship (FP/OJT)</option>
                        <option value="Indian Knowledge System (IKS)">Indian Knowledge System (IKS)</option>
                      </select>
                    </div>

                    {/* Save & Reset Action Toolbar */}
                    <div className="pt-4 border-t border-slate-200 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handleSaveSubject}
                          className="px-5 py-2.5 rounded-xl bg-brand-700 hover:bg-brand-800 text-navy-900 font-bold text-xs shadow-xs transition"
                        >
                          {editingSubjectId ? "💾 Update Subject" : "💾 Save Subject"}
                        </button>

                        <button
                          type="button"
                          onClick={handleResetSubjectForm}
                          className="px-4 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 font-semibold text-xs transition"
                        >
                          🔄 Clear / New
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => setSubTab("records")}
                        className="text-xs text-brand-700 hover:underline font-bold"
                      >
                        View All Records ({subjects.length}) ➔
                      </button>
                    </div>
                  </div>
                )}

                {/* 2. RECORDS TAB: TABLE WITH SORTING & CENTRALIZED ACTIONS */}
                {subTab === "records" && (
                  <div className="space-y-3 animate-fadeIn">
                    <div className="flex items-center justify-between gap-3 flex-wrap">
                      <div className="relative flex-1 max-w-md">
                        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          placeholder="Search by code, title, class, vertical..."
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          className="w-full pl-9 pr-3.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 placeholder-slate-400 focus:bg-white outline-none"
                        />
                      </div>

                      <button
                        onClick={() => {
                          handleResetSubjectForm();
                          setSubTab("main");
                        }}
                        className="px-3.5 py-1.5 rounded-xl bg-brand-700 hover:bg-brand-700 text-navy-900 font-semibold text-xs flex items-center gap-1.5 shadow-xs transition"
                      >
                        <Plus size={14} /> Add New Subject (Main Tab)
                      </button>
                    </div>

                    {/* Centralized Action Bar */}
                    {selectedId && (
                      <div className="p-2.5 rounded-xl bg-brand-50 border border-brand-200 flex items-center justify-between text-xs animate-fadeIn">
                        <span className="font-semibold text-navy-900">
                          Selected Subject: <strong>{subjects.find((s) => s.id === selectedId)?.subjectCode}</strong> -{""}
                          {subjects.find((s) => s.id === selectedId)?.name}
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => {
                              const s = subjects.find((sub) => sub.id === selectedId);
                              if (s) handleEditSubjectInForm(s);
                            }}
                            className="px-3 py-1 rounded-lg bg-brand-700 hover:bg-brand-700 text-navy-900 font-bold text-xs flex items-center gap-1 shadow-xs"
                          >
                            <Edit2 size={12} /> Edit in Main Form
                          </button>
                          <button
                            onClick={handleDeleteSelected}
                            className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-navy-900 font-bold text-xs flex items-center gap-1 shadow-xs"
                          >
                            <Trash2 size={12} /> Delete Subject
                          </button>
                          <button
                            onClick={() => setSelectedId(null)}
                            className="px-2 py-1 rounded-lg bg-white border border-slate-300 text-slate-600 hover:bg-slate-100 text-xs font-semibold"
                          >
                            ✕
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="rounded-xl border border-slate-200 overflow-hidden bg-white shadow-xs">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold text-xs">
                            <th className="py-2.5 px-3 w-10 text-center">#</th>
                            <th onClick={() => handleSortToggle("subjectCode")} className="py-2.5 px-3 w-28 cursor-pointer hover:bg-slate-150">
                              Code {sortCol === "subjectCode" && (sortDir === "asc" ? "▲" : "▼")}
                            </th>
                            <th onClick={() => handleSortToggle("name")} className="py-2.5 px-3 cursor-pointer hover:bg-slate-150">
                              Subject Title {sortCol === "name" && (sortDir === "asc" ? "▲" : "▼")}
                            </th>
                            <th onClick={() => handleSortToggle("classCode")} className="py-2.5 px-3 w-28 cursor-pointer hover:bg-slate-150">
                              Class {sortCol === "classCode" && (sortDir === "asc" ? "▲" : "▼")}
                            </th>
                            <th className="py-2.5 px-3 w-24">Semester</th>
                            <th className="py-2.5 px-3 w-28">Type</th>
                            <th className="py-2.5 px-3 w-36">Vertical (NEP)</th>
                            <th className="py-2.5 px-3 w-16 text-center">Credit</th>
                            <th className="py-2.5 px-3 w-24 text-center">Max / Pass</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {filteredSubjects.map((sub, idx) => (
                            <tr
                              key={sub.id}
                              onClick={() => setSelectedId(selectedId === sub.id ? null : sub.id)}
                              className={`cursor-pointer transition ${
                                selectedId === sub.id
                                  ? "bg-brand-50 font-medium"
                                  : "hover:bg-slate-50 text-slate-800"
                              }`}
                            >
                              <td className="py-2 px-3 text-center text-slate-400 text-[10px]">{idx + 1}</td>
                              <td className="py-2 px-3 font-mono font-bold text-brand-700">{sub.subjectCode}</td>
                              <td className="py-2 px-3 font-semibold text-navy-900">{sub.name}</td>
                              <td className="py-2 px-3 font-medium text-slate-600">{sub.classCode || sub.courseCode}</td>
                              <td className="py-2 px-3 text-slate-500">{sub.semester || "Semester I"}</td>
                              <td className="py-2 px-3">
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  sub.componentType === "PRACTICAL" || sub.subjectType === "Practical Paper"
                                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                    : "bg-brand-50 text-brand-700 border border-brand-200"
                                }`}>
                                  {sub.subjectType || sub.componentType}
                                </span>
                              </td>
                              <td className="py-2 px-3 text-slate-600">
                                <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-brand-50 text-brand-700 border border-brand-200">
                                  {sub.subjectVertical || "Major Core"}
                                </span>
                              </td>
                              <td className="py-2 px-3 text-center font-bold font-mono text-slate-700">
                                {sub.credit !== undefined ? sub.credit : 2.0}
                              </td>
                              <td className="py-2 px-3 text-center text-[11px] text-slate-500 font-mono">
                                {sub.maxMarks} / <span className="text-emerald-600 font-bold">{sub.passingMarks}</span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ================================================================
                TAB: CLASSES MASTER (2-TAB: MAIN vs RECORDS)
            ================================================================ */}
            {activeTab === "classes" && (
              <div className="space-y-4">
                {subTab === "main" && (
                  <div className="bg-slate-50/70 border border-slate-200 rounded-xl p-6 space-y-4 animate-fadeIn">
                    <h3 className="text-sm font-bold text-navy-900">
                      {editingClassId ? "Edit Class / Division" : "Add New Class & Division"}
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-rose-600">Class Code</label>
                        <input
                          type="text"
                          placeholder="e.g. TYBSC-CS-A"
                          value={classForm.code}
                          onChange={(e) => setClassForm({ ...classForm, code: e.target.value.toUpperCase() })}
                          className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs font-bold text-slate-800"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-800">Class Display Name</label>
                        <input
                          type="text"
                          placeholder="e.g. T.Y. B.Sc. (Computer Science) - Div A"
                          value={classForm.name}
                          onChange={(e) => setClassForm({ ...classForm, name: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs font-medium text-slate-800"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-800">Year Level</label>
                        <select
                          value={classForm.yearLevel}
                          onChange={(e) => setClassForm({ ...classForm, yearLevel: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs"
                        >
                          <option value="First Year (FY)">First Year (FY)</option>
                          <option value="Second Year (SY)">Second Year (SY)</option>
                          <option value="Third Year (TY)">Third Year (TY)</option>
                          <option value="M.Sc. Part-I">M.Sc. Part-I</option>
                          <option value="M.Sc. Part-II">M.Sc. Part-II</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-800">Semester</label>
                        <select
                          value={classForm.semester}
                          onChange={(e) => setClassForm({ ...classForm, semester: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs"
                        >
                          <option value="Semester I">Semester I</option>
                          <option value="Semester II">Semester II</option>
                          <option value="Semester III">Semester III</option>
                          <option value="Semester IV">Semester IV</option>
                          <option value="Semester V">Semester V</option>
                          <option value="Semester VI">Semester VI</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-800">Associated Course</label>
                        <select
                          value={classForm.courseCode}
                          onChange={(e) => setClassForm({ ...classForm, courseCode: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs"
                        >
                          {courses.map((c) => (
                            <option key={c.id} value={c.shortName}>
                              {c.shortName} - {c.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-800">Intake Capacity</label>
                        <input
                          type="number"
                          value={classForm.capacity}
                          onChange={(e) => setClassForm({ ...classForm, capacity: Number(e.target.value) || 0 })}
                          className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs font-bold"
                        />
                      </div>
                    </div>
                    <div className="pt-3 border-t border-slate-200 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handleSaveClass}
                          className="px-5 py-2.5 rounded-xl bg-brand-700 hover:bg-brand-700 text-navy-900 font-bold text-xs shadow-xs"
                        >
                          {editingClassId ? "💾 Update Class" : "💾 Save Class"}
                        </button>
                        <button
                          type="button"
                          onClick={handleResetClassForm}
                          className="px-4 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 font-semibold text-xs"
                        >
                          🔄 Clear / New
                        </button>
                      </div>
                      <button onClick={() => setSubTab("records")} className="text-xs text-brand-700 font-bold hover:underline">
                        View Records ({classes.length}) ➔
                      </button>
                    </div>
                  </div>
                )}

                {subTab === "records" && (
                  <div className="space-y-3 animate-fadeIn">
                    <div className="flex items-center justify-between gap-3 flex-wrap">
                      <div className="relative flex-1 max-w-md">
                        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          placeholder="Search classes..."
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          className="w-full pl-9 pr-3.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800"
                        />
                      </div>
                      <button
                        onClick={() => {
                          handleResetClassForm();
                          setSubTab("main");
                        }}
                        className="px-3.5 py-1.5 rounded-xl bg-brand-700 hover:bg-brand-700 text-navy-900 font-semibold text-xs flex items-center gap-1.5 shadow-xs"
                      >
                        <Plus size={14} /> Add New Class (Main Tab)
                      </button>
                    </div>

                    {selectedId && (
                      <div className="p-2.5 rounded-xl bg-brand-50 border border-brand-200 flex items-center justify-between text-xs">
                        <span className="font-semibold text-navy-900">
                          Selected Class: <strong>{classes.find((c) => c.id === selectedId)?.code}</strong>
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => {
                              const c = classes.find((cl) => cl.id === selectedId);
                              if (c) handleEditClassInForm(c);
                            }}
                            className="px-3 py-1 rounded-lg bg-brand-700 text-navy-900 font-bold text-xs"
                          >
                            <Edit2 size={12} /> Edit in Form
                          </button>
                          <button onClick={handleDeleteSelected} className="px-3 py-1 rounded-lg bg-rose-600 text-navy-900 font-bold text-xs">
                            <Trash2 size={12} /> Delete
                          </button>
                          <button onClick={() => setSelectedId(null)} className="px-2 py-1 rounded-lg bg-white border border-slate-300 text-xs">✕</button>
                        </div>
                      </div>
                    )}

                    <div className="rounded-xl border border-slate-200 overflow-hidden bg-white shadow-xs">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold text-xs">
                            <th className="py-2.5 px-3">Class Code</th>
                            <th className="py-2.5 px-3">Display Name</th>
                            <th className="py-2.5 px-3">Year Level</th>
                            <th className="py-2.5 px-3">Semester</th>
                            <th className="py-2.5 px-3">Associated Course</th>
                            <th className="py-2.5 px-3 text-center">Intake</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {filteredClasses.map((cls) => (
                            <tr
                              key={cls.id}
                              onClick={() => setSelectedId(selectedId === cls.id ? null : cls.id)}
                              className={`cursor-pointer transition ${
                                selectedId === cls.id ? "bg-brand-50 font-medium" : "hover:bg-slate-50 text-slate-800"
                              }`}
                            >
                              <td className="py-2 px-3 font-mono font-bold text-brand-700">{cls.code}</td>
                              <td className="py-2 px-3 font-semibold text-navy-900">{cls.name}</td>
                              <td className="py-2 px-3 text-slate-600">{cls.yearLevel}</td>
                              <td className="py-2 px-3 text-slate-500">{cls.semester}</td>
                              <td className="py-2 px-3 text-brand-700 font-medium">{cls.courseCode}</td>
                              <td className="py-2 px-3 text-center font-bold text-emerald-600 font-mono">{cls.capacity}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ================================================================
                TAB: COURSES MASTER (2-TAB)
            ================================================================ */}
            {activeTab === "courses" && (
              <div className="space-y-4">
                {subTab === "main" && (
                  <div className="bg-slate-50/70 border border-slate-200 rounded-xl p-6 space-y-4 animate-fadeIn">
                    <h3 className="text-sm font-bold text-navy-900">
                      {editingCourseId ? "Edit Programme / Course" : "Add New Programme & Degree"}
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-rose-600">Course Full ID</label>
                        <input
                          type="text"
                          placeholder="e.g. TYBSC-CS-2019"
                          value={courseForm.code}
                          onChange={(e) => setCourseForm({ ...courseForm, code: e.target.value.toUpperCase() })}
                          className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs font-bold"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-800">Short Name</label>
                        <input
                          type="text"
                          placeholder="e.g. TYBSc CS"
                          value={courseForm.shortName}
                          onChange={(e) => setCourseForm({ ...courseForm, shortName: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs font-bold"
                        />
                      </div>
                      <div className="space-y-1 md:col-span-2">
                        <label className="text-xs font-bold text-slate-800">Programme Full Name</label>
                        <input
                          type="text"
                          placeholder="e.g. T.Y. B.Sc. (Computer Science)"
                          value={courseForm.name}
                          onChange={(e) => setCourseForm({ ...courseForm, name: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs font-medium"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-800">Curriculum Pattern</label>
                        <select
                          value={courseForm.pattern}
                          onChange={(e) => setCourseForm({ ...courseForm, pattern: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs"
                        >
                          <option value="2024 NEP Pattern">2024 NEP Pattern (National Education Policy)</option>
                          <option value="2019 CBCS Pattern">2019 CBCS Pattern (Choice Based Credit System)</option>
                          <option value="2013 Credit Pattern">2013 Credit Pattern (Backlog)</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-800">Intake Capacity</label>
                        <input
                          type="number"
                          value={courseForm.studentCount}
                          onChange={(e) => setCourseForm({ ...courseForm, studentCount: Number(e.target.value) || 0 })}
                          className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs font-bold"
                        />
                      </div>
                    </div>
                    <div className="pt-3 border-t border-slate-200 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <button type="button" onClick={handleSaveCourse} className="px-5 py-2.5 rounded-xl bg-brand-700 text-navy-900 font-bold text-xs">
                          {editingCourseId ? "💾 Update Course" : "💾 Save Course"}
                        </button>
                        <button type="button" onClick={handleResetCourseForm} className="px-4 py-2.5 rounded-xl bg-white border border-slate-300 text-xs">
                          🔄 Clear / New
                        </button>
                      </div>
                      <button onClick={() => setSubTab("records")} className="text-xs text-brand-700 font-bold hover:underline">
                        View Records ({courses.length}) ➔
                      </button>
                    </div>
                  </div>
                )}

                {subTab === "records" && (
                  <div className="space-y-3 animate-fadeIn">
                    <div className="flex items-center justify-between gap-3 flex-wrap">
                      <div className="relative flex-1 max-w-md">
                        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          placeholder="Search courses..."
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          className="w-full pl-9 pr-3.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800"
                        />
                      </div>
                      <button onClick={() => { handleResetCourseForm(); setSubTab("main"); }} className="px-3.5 py-1.5 rounded-xl bg-brand-700 text-navy-900 font-semibold text-xs flex items-center gap-1.5 shadow-xs">
                        <Plus size={14} /> Add New Course (Main Tab)
                      </button>
                    </div>

                    {selectedId && (
                      <div className="p-2.5 rounded-xl bg-brand-50 border border-brand-200 flex items-center justify-between text-xs">
                        <span className="font-semibold text-navy-900">
                          Selected Course: <strong>{courses.find((c) => c.id === selectedId)?.shortName}</strong>
                        </span>
                        <div className="flex items-center gap-2">
                          <button onClick={() => { const crs = courses.find((c) => c.id === selectedId); if (crs) handleEditCourseInForm(crs); }} className="px-3 py-1 rounded-lg bg-brand-700 text-navy-900 font-bold text-xs">
                            <Edit2 size={12} /> Edit in Form
                          </button>
                          <button onClick={handleDeleteSelected} className="px-3 py-1 rounded-lg bg-rose-600 text-navy-900 font-bold text-xs">
                            <Trash2 size={12} /> Delete
                          </button>
                          <button onClick={() => setSelectedId(null)} className="px-2 py-1 rounded-lg bg-white border border-slate-300 text-xs">✕</button>
                        </div>
                      </div>
                    )}

                    <div className="rounded-xl border border-slate-200 overflow-hidden bg-white shadow-xs">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold text-xs">
                            <th className="py-2.5 px-3">Course Code</th>
                            <th className="py-2.5 px-3">Programme Full Name</th>
                            <th className="py-2.5 px-3">Short Name</th>
                            <th className="py-2.5 px-3">Curriculum Pattern</th>
                            <th className="py-2.5 px-3 text-center">Intake</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {filteredCourses.map((c) => (
                            <tr
                              key={c.id}
                              onClick={() => setSelectedId(selectedId === c.id ? null : c.id)}
                              className={`cursor-pointer transition ${selectedId === c.id ? "bg-brand-50 font-medium" : "hover:bg-slate-50 text-slate-800"}`}
                            >
                              <td className="py-2 px-3 font-mono font-bold text-brand-700">{c.code}</td>
                              <td className="py-2 px-3 font-semibold text-navy-900">{c.name}</td>
                              <td className="py-2 px-3 text-slate-600 font-bold">{c.shortName}</td>
                              <td className="py-2 px-3 text-slate-500">{c.pattern}</td>
                              <td className="py-2 px-3 text-center font-bold text-emerald-600 font-mono">{c.studentCount}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ================================================================
                TAB: DEPARTMENTS MASTER (2-TAB)
            ================================================================ */}
            {activeTab === "departments" && (
              <div className="space-y-4">
                {subTab === "main" && (
                  <div className="bg-slate-50/70 border border-slate-200 rounded-xl p-6 space-y-4 animate-fadeIn">
                    <h3 className="text-sm font-bold text-navy-900">
                      {editingDeptId ? "Edit Department" : "Add New Academic Department"}
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-rose-600">Department Code</label>
                        <input
                          type="text"
                          placeholder="e.g. ARTS / COMP / COMM"
                          value={deptForm.code}
                          onChange={(e) => setDeptForm({ ...deptForm, code: e.target.value.toUpperCase() })}
                          className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs font-bold"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-800">Department Name</label>
                        <input
                          type="text"
                          placeholder="e.g. Department of Arts & Humanities"
                          value={deptForm.name}
                          onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs font-medium"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-800">Head of Department (HOD)</label>
                        <input
                          type="text"
                          placeholder="e.g. Dr. R. B. Sonawane"
                          value={deptForm.hodName}
                          onChange={(e) => setDeptForm({ ...deptForm, hodName: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs font-medium"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-800">Stream Discipline</label>
                        <select
                          value={deptForm.stream}
                          onChange={(e) => setDeptForm({ ...deptForm, stream: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs"
                        >
                          <option value="Arts">Arts</option>
                          <option value="Science">Science</option>
                          <option value="Commerce">Commerce</option>
                          <option value="Computer Science">Computer Science</option>
                        </select>
                      </div>
                    </div>
                    <div className="pt-3 border-t border-slate-200 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <button type="button" onClick={handleSaveDepartment} className="px-5 py-2.5 rounded-xl bg-brand-700 text-navy-900 font-bold text-xs">
                          {editingDeptId ? "💾 Update Department" : "💾 Save Department"}
                        </button>
                        <button type="button" onClick={handleResetDeptForm} className="px-4 py-2.5 rounded-xl bg-white border border-slate-300 text-xs">
                          🔄 Clear / New
                        </button>
                      </div>
                      <button onClick={() => setSubTab("records")} className="text-xs text-brand-700 font-bold hover:underline">
                        View Records ({departments.length}) ➔
                      </button>
                    </div>
                  </div>
                )}

                {subTab === "records" && (
                  <div className="space-y-3 animate-fadeIn">
                    <div className="flex items-center justify-between gap-3 flex-wrap">
                      <div className="relative flex-1 max-w-md">
                        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          placeholder="Search departments..."
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          className="w-full pl-9 pr-3.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800"
                        />
                      </div>
                      <button onClick={() => { handleResetDeptForm(); setSubTab("main"); }} className="px-3.5 py-1.5 rounded-xl bg-brand-700 text-navy-900 font-semibold text-xs flex items-center gap-1.5 shadow-xs">
                        <Plus size={14} /> Add New Department (Main Tab)
                      </button>
                    </div>

                    {selectedId && (
                      <div className="p-2.5 rounded-xl bg-brand-50 border border-brand-200 flex items-center justify-between text-xs">
                        <span className="font-semibold text-navy-900">
                          Selected Dept: <strong>{departments.find((d) => d.id === selectedId)?.name}</strong>
                        </span>
                        <div className="flex items-center gap-2">
                          <button onClick={() => { const d = departments.find((dp) => dp.id === selectedId); if (d) handleEditDeptInForm(d); }} className="px-3 py-1 rounded-lg bg-brand-700 text-navy-900 font-bold text-xs">
                            <Edit2 size={12} /> Edit in Form
                          </button>
                          <button onClick={handleDeleteSelected} className="px-3 py-1 rounded-lg bg-rose-600 text-navy-900 font-bold text-xs">
                            <Trash2 size={12} /> Delete
                          </button>
                          <button onClick={() => setSelectedId(null)} className="px-2 py-1 rounded-lg bg-white border border-slate-300 text-xs">✕</button>
                        </div>
                      </div>
                    )}

                    <div className="rounded-xl border border-slate-200 overflow-hidden bg-white shadow-xs">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold text-xs">
                            <th className="py-2.5 px-3">Code</th>
                            <th className="py-2.5 px-3">Department Name</th>
                            <th className="py-2.5 px-3">Head of Department (HOD)</th>
                            <th className="py-2.5 px-3">Stream</th>
                            <th className="py-2.5 px-3">Phone</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {filteredDepartments.map((dept) => (
                            <tr
                              key={dept.id}
                              onClick={() => setSelectedId(selectedId === dept.id ? null : dept.id)}
                              className={`cursor-pointer transition ${selectedId === dept.id ? "bg-brand-50 font-medium" : "hover:bg-slate-50 text-slate-800"}`}
                            >
                              <td className="py-2 px-3 font-mono font-bold text-brand-700">{dept.code}</td>
                              <td className="py-2 px-3 font-semibold text-navy-900">{dept.name}</td>
                              <td className="py-2 px-3 text-slate-700">{dept.hodName}</td>
                              <td className="py-2 px-3 text-brand-700 font-medium">{dept.stream}</td>
                              <td className="py-2 px-3 text-slate-500 font-mono">{dept.phone || "—"}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ================================================================
                TAB: FACULTY & STAFF MASTER (2-TAB)
            ================================================================ */}
            {activeTab === "staff" && (
              <div className="space-y-4">
                {subTab === "main" && (
                  <div className="bg-slate-50/70 border border-slate-200 rounded-xl p-6 space-y-4 animate-fadeIn">
                    <h3 className="text-sm font-bold text-navy-900">
                      {editingStaffId ? "Edit Staff Member" : "Add Faculty / Supervisory Staff"}
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-rose-600">Employee Code</label>
                        <input
                          type="text"
                          placeholder="e.g. FAC-014 / ADM-001"
                          value={staffForm.employeeCode}
                          onChange={(e) => setStaffForm({ ...staffForm, employeeCode: e.target.value.toUpperCase() })}
                          className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs font-bold"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-800">Full Name</label>
                        <input
                          type="text"
                          placeholder="e.g. Prof. S. V. Gadhe"
                          value={staffForm.fullName}
                          onChange={(e) => setStaffForm({ ...staffForm, fullName: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs font-medium"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-800">Designation</label>
                        <input
                          type="text"
                          placeholder="e.g. Assistant Professor"
                          value={staffForm.designation}
                          onChange={(e) => setStaffForm({ ...staffForm, designation: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-800">Cadre</label>
                        <select
                          value={staffForm.category}
                          onChange={(e) => setStaffForm({ ...staffForm, category: e.target.value as typeof staffForm.category })}
                          className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs"
                        >
                          <option value="TEACHING">Teaching Faculty (Junior/Senior Supervisor)</option>
                          <option value="NON_TEACHING">Non-Teaching Staff (Clerk, Peon, Sweeper)</option>
                          <option value="ADMINISTRATIVE">Administrative Officer (Principal, CEO)</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-800">Department</label>
                        <input
                          type="text"
                          placeholder="e.g. Computer Science / Commerce"
                          value={staffForm.department}
                          onChange={(e) => setStaffForm({ ...staffForm, department: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-800">Contact Phone</label>
                        <input
                          type="text"
                          placeholder="10-digit mobile number"
                          value={staffForm.phone}
                          onChange={(e) => setStaffForm({ ...staffForm, phone: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs"
                        />
                      </div>
                    </div>
                    <div className="pt-3 border-t border-slate-200 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <button type="button" onClick={handleSaveStaff} className="px-5 py-2.5 rounded-xl bg-brand-700 text-navy-900 font-bold text-xs">
                          {editingStaffId ? "💾 Update Staff" : "💾 Save Staff Member"}
                        </button>
                        <button type="button" onClick={handleResetStaffForm} className="px-4 py-2.5 rounded-xl bg-white border border-slate-300 text-xs">
                          🔄 Clear / New
                        </button>
                      </div>
                      <button onClick={() => setSubTab("records")} className="text-xs text-brand-700 font-bold hover:underline">
                        View Records ({staff.length}) ➔
                      </button>
                    </div>
                  </div>
                )}

                {subTab === "records" && (
                  <div className="space-y-3 animate-fadeIn">
                    <div className="flex items-center justify-between gap-3 flex-wrap">
                      <div className="relative flex-1 max-w-md">
                        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          placeholder="Search staff by name, code, dept..."
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          className="w-full pl-9 pr-3.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800"
                        />
                      </div>
                      <button onClick={() => { handleResetStaffForm(); setSubTab("main"); }} className="px-3.5 py-1.5 rounded-xl bg-brand-700 text-navy-900 font-semibold text-xs flex items-center gap-1.5 shadow-xs">
                        <Plus size={14} /> Add New Staff (Main Tab)
                      </button>
                    </div>

                    {selectedId && (
                      <div className="p-2.5 rounded-xl bg-brand-50 border border-brand-200 flex items-center justify-between text-xs">
                        <span className="font-semibold text-navy-900">
                          Selected Staff: <strong>{staff.find((s) => s.id === selectedId)?.fullName}</strong>
                        </span>
                        <div className="flex items-center gap-2">
                          <button onClick={() => { const st = staff.find((s) => s.id === selectedId); if (st) handleEditStaffInForm(st); }} className="px-3 py-1 rounded-lg bg-brand-700 text-navy-900 font-bold text-xs">
                            <Edit2 size={12} /> Edit in Form
                          </button>
                          <button onClick={handleDeleteSelected} className="px-3 py-1 rounded-lg bg-rose-600 text-navy-900 font-bold text-xs">
                            <Trash2 size={12} /> Delete
                          </button>
                          <button onClick={() => setSelectedId(null)} className="px-2 py-1 rounded-lg bg-white border border-slate-300 text-xs">✕</button>
                        </div>
                      </div>
                    )}

                    <div className="rounded-xl border border-slate-200 overflow-hidden bg-white shadow-xs">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold text-xs">
                            <th className="py-2.5 px-3">Emp Code</th>
                            <th className="py-2.5 px-3">Full Name</th>
                            <th className="py-2.5 px-3">Designation</th>
                            <th className="py-2.5 px-3">Department</th>
                            <th className="py-2.5 px-3">Cadre</th>
                            <th className="py-2.5 px-3">Phone</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {filteredStaff.map((st) => (
                            <tr
                              key={st.id}
                              onClick={() => setSelectedId(selectedId === st.id ? null : st.id)}
                              className={`cursor-pointer transition ${selectedId === st.id ? "bg-brand-50 font-medium" : "hover:bg-slate-50 text-slate-800"}`}
                            >
                              <td className="py-2 px-3 font-mono font-bold text-brand-700">{st.employeeCode}</td>
                              <td className="py-2 px-3 font-semibold text-navy-900">{st.fullName}</td>
                              <td className="py-2 px-3 text-slate-700">{st.designation}</td>
                              <td className="py-2 px-3 text-slate-600">{st.department}</td>
                              <td className="py-2 px-3">
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                                  {st.category}
                                </span>
                              </td>
                              <td className="py-2 px-3 text-slate-500 font-mono">{st.phone}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ================================================================
                TAB: ROOMS & HALLS MASTER (2-TAB)
            ================================================================ */}
            {activeTab === "rooms" && (
              <div className="space-y-4">
                {subTab === "main" && (
                  <div className="bg-slate-50/70 border border-slate-200 rounded-xl p-6 space-y-4 animate-fadeIn">
                    <h3 className="text-sm font-bold text-navy-900">
                      {editingRoomId ? "Edit Examination Classroom" : "Add Examination Hall / Classroom"}
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-rose-600">Room Number</label>
                        <input
                          type="text"
                          placeholder="e.g. Hall-101 / Room-05"
                          value={roomForm.roomNumber}
                          onChange={(e) => setRoomForm({ ...roomForm, roomNumber: e.target.value.toUpperCase() })}
                          className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs font-bold"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-800">Wing / Building / Floor</label>
                        <input
                          type="text"
                          placeholder="e.g. Main Science Wing (Ground Floor)"
                          value={roomForm.building}
                          onChange={(e) => setRoomForm({ ...roomForm, building: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs font-medium"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-800">Bench Count (2 Candidates per Bench)</label>
                        <input
                          type="number"
                          value={roomForm.benchCount}
                          onChange={(e) => setRoomForm({ ...roomForm, benchCount: Number(e.target.value) || 0 })}
                          className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs font-bold"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-800">Students per Bench</label>
                        <select
                          value={roomForm.studentsPerBench}
                          onChange={(e) => setRoomForm({ ...roomForm, studentsPerBench: Number(e.target.value) || 2 })}
                          className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs font-bold"
                        >
                          <option value={2}>2 Candidates (Anti-Collusion Interleaving)</option>
                          <option value={1}>1 Candidate (Single Seater)</option>
                        </select>
                      </div>
                    </div>
                    <div className="pt-3 border-t border-slate-200 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <button type="button" onClick={handleSaveRoom} className="px-5 py-2.5 rounded-xl bg-brand-700 text-navy-900 font-bold text-xs">
                          {editingRoomId ? "💾 Update Room" : "💾 Save Classroom"}
                        </button>
                        <button type="button" onClick={handleResetRoomForm} className="px-4 py-2.5 rounded-xl bg-white border border-slate-300 text-xs">
                          🔄 Clear / New
                        </button>
                      </div>
                      <button onClick={() => setSubTab("records")} className="text-xs text-brand-700 font-bold hover:underline">
                        View Records ({rooms.length}) ➔
                      </button>
                    </div>
                  </div>
                )}

                {subTab === "records" && (
                  <div className="space-y-3 animate-fadeIn">
                    <div className="flex items-center justify-between gap-3 flex-wrap">
                      <div className="relative flex-1 max-w-md">
                        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          placeholder="Search rooms..."
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          className="w-full pl-9 pr-3.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800"
                        />
                      </div>
                      <button onClick={() => { handleResetRoomForm(); setSubTab("main"); }} className="px-3.5 py-1.5 rounded-xl bg-brand-700 text-navy-900 font-semibold text-xs flex items-center gap-1.5 shadow-xs">
                        <Plus size={14} /> Add New Room (Main Tab)
                      </button>
                    </div>

                    {selectedId && (
                      <div className="p-2.5 rounded-xl bg-brand-50 border border-brand-200 flex items-center justify-between text-xs">
                        <span className="font-semibold text-navy-900">
                          Selected Room: <strong>{rooms.find((r) => r.id === selectedId)?.roomNumber}</strong>
                        </span>
                        <div className="flex items-center gap-2">
                          <button onClick={() => { const rm = rooms.find((r) => r.id === selectedId); if (rm) handleEditRoomInForm(rm); }} className="px-3 py-1 rounded-lg bg-brand-700 text-navy-900 font-bold text-xs">
                            <Edit2 size={12} /> Edit in Form
                          </button>
                          <button onClick={handleDeleteSelected} className="px-3 py-1 rounded-lg bg-rose-600 text-navy-900 font-bold text-xs">
                            <Trash2 size={12} /> Delete
                          </button>
                          <button onClick={() => setSelectedId(null)} className="px-2 py-1 rounded-lg bg-white border border-slate-300 text-xs">✕</button>
                        </div>
                      </div>
                    )}

                    <div className="rounded-xl border border-slate-200 overflow-hidden bg-white shadow-xs">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold text-xs">
                            <th className="py-2.5 px-3">Room / Hall</th>
                            <th className="py-2.5 px-3">Location / Wing</th>
                            <th className="py-2.5 px-3 text-center">Benches</th>
                            <th className="py-2.5 px-3 text-center">Capacity (Seats)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {filteredRooms.map((rm) => (
                            <tr
                              key={rm.id}
                              onClick={() => setSelectedId(selectedId === rm.id ? null : rm.id)}
                              className={`cursor-pointer transition ${selectedId === rm.id ? "bg-brand-50 font-medium" : "hover:bg-slate-50 text-slate-800"}`}
                            >
                              <td className="py-2 px-3 font-mono font-bold text-brand-700">{rm.roomNumber}</td>
                              <td className="py-2 px-3 font-medium text-slate-800">{rm.building}</td>
                              <td className="py-2 px-3 text-center font-bold text-slate-700">{rm.benchCount}</td>
                              <td className="py-2 px-3 text-center font-bold text-emerald-600 font-mono">
                                {rm.benchCount * rm.studentsPerBench} seats
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ================================================================
                TAB: REMUNERATION RATES MASTER (2-TAB)
            ================================================================ */}
            {activeTab === "remuneration" && (
              <div className="space-y-4">
                {subTab === "main" && (
                  <div className="bg-slate-50/70 border border-slate-200 rounded-xl p-6 space-y-4 animate-fadeIn">
                    <h3 className="text-sm font-bold text-navy-900">
                      {editingRemunId ? "Edit Remuneration Rate" : "Add SPPU Remuneration Rate (मानधन दर)"}
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-rose-600">Role Designation</label>
                        <input
                          type="text"
                          placeholder="e.g. Junior Supervisor"
                          value={remunForm.roleTitle}
                          onChange={(e) => setRemunForm({ ...remunForm, roleTitle: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs font-bold"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-800">Rate per Session (₹)</label>
                        <input
                          type="number"
                          value={remunForm.sessionRate}
                          onChange={(e) => setRemunForm({ ...remunForm, sessionRate: Number(e.target.value) || 0 })}
                          className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs font-bold text-emerald-700"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-800">Cadre</label>
                        <select
                          value={remunForm.category}
                          onChange={(e) => setRemunForm({ ...remunForm, category: e.target.value as typeof remunForm.category })}
                          className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs"
                        >
                          <option value="TEACHING">Teaching Faculty</option>
                          <option value="NON_TEACHING">Non-Teaching Staff</option>
                          <option value="ADMINISTRATIVE">Administrative</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-800">Payment Basis</label>
                        <select
                          value={remunForm.dutyBasis}
                          onChange={(e) => setRemunForm({ ...remunForm, dutyBasis: e.target.value as typeof remunForm.dutyBasis })}
                          className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs"
                        >
                          <option value="PER_SESSION">Per Examination Session (Morning/Afternoon)</option>
                          <option value="PER_DAY">Per Day Basis</option>
                        </select>
                      </div>
                      <div className="space-y-1 md:col-span-2">
                        <label className="text-xs font-bold text-slate-800">University Circular Reference</label>
                        <input
                          type="text"
                          placeholder="e.g. SPPU Circular Ref. 125/2019-20 (Item 4.4)"
                          value={remunForm.circularReference}
                          onChange={(e) => setRemunForm({ ...remunForm, circularReference: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs text-slate-600"
                        />
                      </div>
                    </div>
                    <div className="pt-3 border-t border-slate-200 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <button type="button" onClick={handleSaveRemuneration} className="px-5 py-2.5 rounded-xl bg-brand-700 text-navy-900 font-bold text-xs">
                          {editingRemunId ? "💾 Update Rate" : "💾 Save Remuneration Rate"}
                        </button>
                        <button type="button" onClick={handleResetRemunForm} className="px-4 py-2.5 rounded-xl bg-white border border-slate-300 text-xs">
                          🔄 Clear / New
                        </button>
                      </div>
                      <button onClick={() => setSubTab("records")} className="text-xs text-brand-700 font-bold hover:underline">
                        View Records ({remunerationRates.length}) ➔
                      </button>
                    </div>
                  </div>
                )}

                {subTab === "records" && (
                  <div className="space-y-3 animate-fadeIn">
                    <div className="flex items-center justify-between gap-3 flex-wrap">
                      <div className="relative flex-1 max-w-md">
                        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          placeholder="Search remuneration rates..."
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          className="w-full pl-9 pr-3.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800"
                        />
                      </div>
                      <button onClick={() => { handleResetRemunForm(); setSubTab("main"); }} className="px-3.5 py-1.5 rounded-xl bg-brand-700 text-navy-900 font-semibold text-xs flex items-center gap-1.5 shadow-xs">
                        <Plus size={14} /> Add New Rate (Main Tab)
                      </button>
                    </div>

                    {selectedId && (
                      <div className="p-2.5 rounded-xl bg-brand-50 border border-brand-200 flex items-center justify-between text-xs">
                        <span className="font-semibold text-navy-900">
                          Selected Role: <strong>{remunerationRates.find((r) => r.id === selectedId)?.roleTitle}</strong>
                        </span>
                        <div className="flex items-center gap-2">
                          <button onClick={() => { const rate = remunerationRates.find((r) => r.id === selectedId); if (rate) handleEditRemunInForm(rate); }} className="px-3 py-1 rounded-lg bg-brand-700 text-navy-900 font-bold text-xs">
                            <Edit2 size={12} /> Edit in Form
                          </button>
                          <button onClick={handleDeleteSelected} className="px-3 py-1 rounded-lg bg-rose-600 text-navy-900 font-bold text-xs">
                            <Trash2 size={12} /> Delete
                          </button>
                          <button onClick={() => setSelectedId(null)} className="px-2 py-1 rounded-lg bg-white border border-slate-300 text-xs">✕</button>
                        </div>
                      </div>
                    )}

                    <div className="rounded-xl border border-slate-200 overflow-hidden bg-white shadow-xs">
                      <p className="px-3 py-2 bg-brand-50 border-b border-slate-200 text-[11px] text-slate-500">
                        Honorarium rates as per SPPU Notification 20-12-2019
                        (Revised Rates of Remuneration for Examination Work,
                        W.E.F. AY 2019-20). Circular PDFs:{""}
                        <a
                          href="https://exam.unipune.ac.in/Pages/Download_Circular.html"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-bold text-brand-700 underline"
                        >
                          exam.unipune.ac.in Download Circulars
                        </a>
                        .
                      </p>
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold text-xs">
                            <th className="py-2.5 px-3">Role Designation</th>
                            <th className="py-2.5 px-3">Cadre</th>
                            <th className="py-2.5 px-3 text-center">Honorarium Rate</th>
                            <th className="py-2.5 px-3">Payment Basis</th>
                            <th className="py-2.5 px-3">SPPU Circular Reference</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {filteredRemuneration.map((rate) => (
                            <tr
                              key={rate.id}
                              onClick={() => setSelectedId(selectedId === rate.id ? null : rate.id)}
                              className={`cursor-pointer transition ${selectedId === rate.id ? "bg-brand-50 font-medium" : "hover:bg-slate-50 text-slate-800"}`}
                            >
                              <td className="py-2 px-3 font-semibold text-navy-900">{rate.roleTitle}</td>
                              <td className="py-2 px-3 text-slate-600">{rate.category}</td>
                              <td className="py-2 px-3 text-center font-bold text-emerald-700 font-mono">₹{rate.sessionRate}</td>
                              <td className="py-2 px-3 text-slate-500 font-medium">{rate.dutyBasis === "PER_SESSION" ? "Per Session" : "Per Day"}</td>
                              <td className="py-2 px-3 text-slate-500 text-[11px]">{rate.circularReference || "SPPU Approved Rate"}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ================================================================
                TAB: COLLEGE PROFILE
            ================================================================ */}
            {activeTab === "profile" && (
              <CollegeProfileEditor
                collegeProfile={collegeProfile}
                onSave={(next) => setCollegeProfile?.(next)}
              />
            )}
          </div>
        </div>
      </div>

      {/* Referential Integrity Dependency Blocked Modal */}
      {blockedResult && (
        <DependencyBlockedModal
          isOpen={true}
          onClose={() => setBlockedResult(null)}
          result={blockedResult}
        />
      )}
    </div>
  );
}
