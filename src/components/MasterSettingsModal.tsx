// src/components/MasterSettingsModal.tsx
"use client";

import React, { useState } from "react";
import {
  Building2,
  BookOpen,
  ScrollText,
  Grid3X3,
  Users,
  X,
  PlusCircle,
  Edit2,
  Trash2,
  Save,
  CheckCircle2,
  Sliders,
  AlertTriangle,
  ShieldCheck,
  Search,
  GraduationCap,
  Layers,
  School,
  Coins,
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
} from "@/lib/sample-data";
import { ClassroomCapacity, StudentCandidate, GeneratedBlock } from "@/lib/seating-engine";
import CollegeLogo from "./CollegeLogo";
import SPPULogo from "./SPPULogo";
import UnifiedCrudModal, { FormFieldDef } from "./UnifiedCrudModal";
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
}: Props) {
  const [activeTab, setActiveTab] = useState<MasterTab>("departments");
  const [savedNotice, setSavedNotice] = useState(false);
  const [dedupWarning, setDedupWarning] = useState<string | null>(null);
  const [blockedResult, setBlockedResult] = useState<DependencyCheckResult | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [sortCol, setSortCol] = useState<string>("");
  const [sortDir, setSortDir] = useState<"asc" | "desc" | null>(null);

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

  const sortItems = <T,>(list: T[]): T[] => {
    if (!sortCol || !sortDir) return list;
    return [...list].sort((a: any, b: any) => {
      const valA = a[sortCol];
      const valB = b[sortCol];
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
  };

  // CRUD Modal State
  const [crudModal, setCrudModal] = useState<{
    isOpen: boolean;
    mode: "add" | "edit" | "delete";
    entity: "department" | "course" | "class" | "subject" | "room" | "staff" | "remuneration";
    title: string;
    fields: FormFieldDef[];
    initialData: Record<string, any> | null;
  }>({
    isOpen: false,
    mode: "add",
    entity: "department",
    title: "",
    fields: [],
    initialData: null,
  });

  if (!isOpen) return null;

  const showDedupToast = (msg: string) => {
    setDedupWarning(msg);
    setTimeout(() => setDedupWarning(null), 3000);
  };

  // --- 1. DEPARTMENT CRUD CONFIG ---
  const departmentFields: FormFieldDef[] = [
    { key: "code", label: "Department Code (Unique)", required: true, placeholder: "e.g. COMP, CHEM, COMM" },
    { key: "name", label: "Department Full Name", required: true, placeholder: "e.g. Department of Computer Science" },
    { key: "hodName", label: "Head of Department (HOD)", required: true, placeholder: "e.g. Prof. S. V. Gadhe" },
    {
      key: "stream",
      label: "Academic Stream",
      type: "select",
      required: true,
      options: [
        { value: "Science", label: "Science" },
        { value: "Commerce", label: "Commerce" },
        { value: "Arts", label: "Arts" },
        { value: "BBA/BCA", label: "BBA / BCA" },
        { value: "Postgraduate", label: "Postgraduate" },
      ],
      defaultValue: "Science",
    },
    { key: "phone", label: "Contact Phone / Helpline", placeholder: "e.g. 9822145670" },
    { key: "email", label: "Department Email", placeholder: "e.g. comp.bjcollege@gmail.com" },
  ];

  const handleOpenDepartmentCrud = (mode: "add" | "edit" | "delete", dept?: MasterDepartment) => {
    setCrudModal({
      isOpen: true,
      mode,
      entity: "department",
      title: `${mode === "add" ? "Add New" : mode === "edit" ? "Edit" : "Delete"} Academic Department`,
      fields: departmentFields,
      initialData: dept ? { ...dept } : null,
    });
  };

  // --- 2. COURSE CRUD CONFIG ---
  const courseFields: FormFieldDef[] = [
    { key: "shortName", label: "Short Name (Unique)", required: true, placeholder: "e.g. TYBSc CS" },
    { key: "code", label: "Full Course ID", required: true, placeholder: "e.g. TYBSC-CS-2019" },
    { key: "name", label: "Programme Full Name", required: true, placeholder: "e.g. T.Y. B.Sc. (Computer Science)" },
    {
      key: "departmentCode",
      label: "Academic Department",
      type: "select",
      required: true,
      options: departments.map((d) => ({ value: d.code, label: `${d.code} - ${d.name}` })),
    },
    {
      key: "stream",
      label: "Stream Category",
      type: "select",
      options: [
        { value: "COMPUTER_SCIENCE", label: "Computer Science" },
        { value: "SCIENCE", label: "Science" },
        { value: "COMMERCE", label: "Commerce" },
        { value: "ARTS", label: "Arts" },
        { value: "BBA_CA", label: "BBA (CA)" },
      ],
      defaultValue: "COMPUTER_SCIENCE",
    },
    {
      key: "pattern",
      label: "Curriculum Pattern",
      type: "select",
      required: true,
      options: [
        { value: "2019 CBCS Pattern", label: "2019 CBCS Pattern (Choice Based Credit System)" },
        { value: "2024 NEP Pattern", label: "2024 NEP Pattern (National Education Policy)" },
        { value: "2013 Credit Pattern", label: "2013 Credit Pattern (Backlog / Repeater)" },
        { value: "Autonomous CBCS", label: "Autonomous CBCS Pattern" },
      ],
      defaultValue: "2019 CBCS Pattern",
    },
    { key: "studentCount", label: "Student Intake Capacity", type: "number", defaultValue: 60 },
  ];

  const handleOpenCourseCrud = (mode: "add" | "edit" | "delete", course?: MasterCourse) => {
    setCrudModal({
      isOpen: true,
      mode,
      entity: "course",
      title: `${mode === "add" ? "Add New" : mode === "edit" ? "Edit" : "Delete"} Course / Programme`,
      fields: courseFields,
      initialData: course ? { ...course } : null,
    });
  };

  // --- 3. CLASS / DIVISION CRUD CONFIG ---
  const classFields: FormFieldDef[] = [
    { key: "code", label: "Class Code (Unique)", required: true, placeholder: "e.g. TYBSC-CS-A" },
    { key: "name", label: "Class Display Name", required: true, placeholder: "e.g. T.Y. B.Sc. (Computer Science) - Div A" },
    {
      key: "yearLevel",
      label: "Year Level",
      type: "select",
      required: true,
      options: [
        { value: "First Year (FY)", label: "First Year (FY)" },
        { value: "Second Year (SY)", label: "Second Year (SY)" },
        { value: "Third Year (TY)", label: "Third Year (TY)" },
        { value: "M.Sc. Part-I", label: "M.Sc. Part-I" },
        { value: "M.Sc. Part-II", label: "M.Sc. Part-II" },
      ],
      defaultValue: "Third Year (TY)",
    },
    {
      key: "semester",
      label: "Semester",
      type: "select",
      required: true,
      options: [
        { value: "Semester I", label: "Semester I (Sem 1)" },
        { value: "Semester II", label: "Semester II (Sem 2)" },
        { value: "Semester III", label: "Semester III (Sem 3)" },
        { value: "Semester IV", label: "Semester IV (Sem 4)" },
        { value: "Semester V", label: "Semester V (Sem 5)" },
        { value: "Semester VI", label: "Semester VI (Sem 6)" },
        { value: "Semester VII", label: "Semester VII (Sem 7)" },
        { value: "Semester VIII", label: "Semester VIII (Sem 8)" },
      ],
      defaultValue: "Semester V",
    },
    {
      key: "division",
      label: "Division",
      type: "select",
      required: true,
      options: [
        { value: "A", label: "Division A" },
        { value: "B", label: "Division B" },
        { value: "C", label: "Division C" },
        { value: "D", label: "Division D" },
        { value: "None", label: "Single Division (None)" },
      ],
      defaultValue: "A",
    },
    {
      key: "courseCode",
      label: "Parent Course",
      type: "select",
      required: true,
      options: courses.map((c) => ({ value: c.shortName, label: `${c.shortName} - ${c.name}` })),
    },
    {
      key: "departmentCode",
      label: "Department",
      type: "select",
      required: true,
      options: departments.map((d) => ({ value: d.code, label: `${d.code} - ${d.name}` })),
    },
    { key: "capacity", label: "Intake Capacity", type: "number", defaultValue: 60 },
  ];

  const handleOpenClassCrud = (mode: "add" | "edit" | "delete", cls?: MasterClass) => {
    setCrudModal({
      isOpen: true,
      mode,
      entity: "class",
      title: `${mode === "add" ? "Add New" : mode === "edit" ? "Edit" : "Delete"} Class & Division`,
      fields: classFields,
      initialData: cls ? { ...cls } : null,
    });
  };

  // --- 4. SUBJECT CRUD CONFIG ---
  const subjectFields: FormFieldDef[] = [
    { key: "subjectCode", label: "University Subject Code (Unique)", required: true, placeholder: "e.g. CS-351" },
    { key: "name", label: "Subject / Paper Name", required: true, placeholder: "e.g. Operating Systems - I" },
    {
      key: "courseCode",
      label: "Course / Programme",
      type: "select",
      required: true,
      options: courses.map((c) => ({ value: c.code, label: `${c.shortName} - ${c.name}` })),
    },
    {
      key: "componentType",
      label: "Component Type",
      type: "select",
      required: true,
      options: [
        { value: "THEORY", label: "THEORY (Written Exam - 70/50 Marks)" },
        { value: "PRACTICAL", label: "PRACTICAL (Lab Exam / Viva - 35/50 Marks)" },
        { value: "INTERNAL", label: "INTERNAL (Continuous Assessment - 15/30 Marks)" },
      ],
      defaultValue: "THEORY",
    },
    {
      key: "maxMarks",
      label: "Maximum Marks",
      type: "select",
      required: true,
      options: [
        { value: 70, label: "70 Marks (Standard Theory)" },
        { value: 50, label: "50 Marks (PG / Diploma Theory)" },
        { value: 35, label: "35 Marks (Practical / Lab Exam)" },
        { value: 15, label: "15 Marks (In-Semester Test)" },
        { value: 25, label: "25 Marks (Term Work / Oral)" },
        { value: 100, label: "100 Marks (Comprehensive / Project)" },
      ],
      defaultValue: 70,
    },
    {
      key: "passingMarks",
      label: "Passing Marks Threshold",
      type: "select",
      required: true,
      options: [
        { value: 28, label: "28 Marks (40% of 70)" },
        { value: 20, label: "20 Marks (40% of 50)" },
        { value: 14, label: "14 Marks (40% of 35)" },
        { value: 6, label: "6 Marks (40% of 15)" },
        { value: 10, label: "10 Marks (40% of 25)" },
        { value: 40, label: "40 Marks (40% of 100)" },
      ],
      defaultValue: 28,
    },
  ];

  const handleOpenSubjectCrud = (mode: "add" | "edit" | "delete", sub?: MasterSubject) => {
    setCrudModal({
      isOpen: true,
      mode,
      entity: "subject",
      title: `${mode === "add" ? "Add New" : mode === "edit" ? "Edit" : "Delete"} Subject Code`,
      fields: subjectFields,
      initialData: sub ? { ...sub } : null,
    });
  };

  // --- 5. STAFF CRUD CONFIG ---
  const staffFields: FormFieldDef[] = [
    { key: "employeeCode", label: "Employee Code (Unique)", required: true, placeholder: "e.g. FAC-072" },
    { key: "fullName", label: "Staff Full Name", required: true, placeholder: "e.g. Prof. K. R. Tambe" },
    {
      key: "category",
      label: "Cadre Category",
      type: "select",
      required: true,
      options: [
        { value: "TEACHING", label: "Teaching Faculty" },
        { value: "NON_TEACHING", label: "Non-Teaching Support Staff" },
        { value: "ADMINISTRATIVE", label: "Administrative / College Authority" },
      ],
      defaultValue: "TEACHING",
    },
    {
      key: "department",
      label: "Department",
      type: "select",
      required: true,
      options: departments.map((d) => ({ value: d.name, label: d.name })),
    },
    {
      key: "designation",
      label: "Designation",
      type: "select",
      options: [
        { value: "Principal / Chief Conductor", label: "Principal / Chief Conductor" },
        { value: "College Examination Officer (CEO)", label: "College Examination Officer (CEO)" },
        { value: "Head of Department (HOD)", label: "Head of Department (HOD)" },
        { value: "Associate Professor", label: "Associate Professor" },
        { value: "Assistant Professor", label: "Assistant Professor" },
        { value: "Lecturer (CHB)", label: "Lecturer (CHB)" },
        { value: "Laboratory Assistant", label: "Laboratory Assistant" },
        { value: "Senior Clerk (Exam Section)", label: "Senior Clerk (Exam Section)" },
        { value: "Junior Clerk", label: "Junior Clerk" },
        { value: "Peon / Waterman", label: "Peon / Waterman" },
        { value: "Sweeper / Sanitation", label: "Sweeper / Sanitation" },
      ],
      defaultValue: "Assistant Professor",
    },
    { key: "phone", label: "Contact Phone", placeholder: "e.g. 9822001122" },
  ];

  const handleOpenStaffCrud = (mode: "add" | "edit" | "delete", st?: MasterStaff) => {
    setCrudModal({
      isOpen: true,
      mode,
      entity: "staff",
      title: `${mode === "add" ? "Add New" : mode === "edit" ? "Edit" : "Delete"} Faculty / Staff Member`,
      fields: staffFields,
      initialData: st ? { ...st } : null,
    });
  };

  // --- 6. ROOM CRUD CONFIG ---
  const roomFields: FormFieldDef[] = [
    { key: "roomNumber", label: "Hall / Room Number (Unique)", required: true, placeholder: "e.g. Hall-104" },
    {
      key: "building",
      label: "Wing / Building Location",
      type: "select",
      required: true,
      options: [
        { value: "Main Wing (Ground Floor)", label: "Main Wing (Ground Floor)" },
        { value: "Main Wing (First Floor)", label: "Main Wing (First Floor)" },
        { value: "Science Wing (Ground Floor)", label: "Science Wing (Ground Floor)" },
        { value: "Science Wing (First Floor)", label: "Science Wing (First Floor)" },
        { value: "Commerce & Management Wing", label: "Commerce & Management Wing" },
        { value: "Central IT & Computer Lab", label: "Central IT & Computer Lab" },
        { value: "Auditorium / Central Hall", label: "Auditorium / Central Hall" },
      ],
      defaultValue: "Main Wing (First Floor)",
    },
    { key: "benchCount", label: "Bench Count in Hall", type: "number", defaultValue: 20 },
    {
      key: "studentsPerBench",
      label: "Seats per Bench",
      type: "select",
      required: true,
      options: [
        { value: 2, label: "2 Candidates per Bench (Standard Anti-Collusion Interleaving)" },
        { value: 1, label: "1 Candidate per Bench (Single Seating / Distance Mode)" },
      ],
      defaultValue: 2,
    },
  ];

  const handleOpenRoomCrud = (mode: "add" | "edit" | "delete", room?: ClassroomCapacity) => {
    setCrudModal({
      isOpen: true,
      mode,
      entity: "room",
      title: `${mode === "add" ? "Add New" : mode === "edit" ? "Edit" : "Delete"} Examination Hall`,
      fields: roomFields,
      initialData: room ? { ...room } : null,
    });
  };

  // --- 7. REMUNERATION RATE CRUD CONFIG ---
  const remunerationFields: FormFieldDef[] = [
    {
      key: "roleCode",
      label: "SPPU Role Code",
      type: "select",
      required: true,
      options: [
        { value: "JUNIOR_SUPERVISOR", label: "Junior Supervisor (Block Invigilator)" },
        { value: "RELIEVER", label: "Reliever Supervisor (1 per 5 Blocks)" },
        { value: "SENIOR_SUPERVISOR_INT", label: "Senior Supervisor (Internal College Faculty)" },
        { value: "SENIOR_SUPERVISOR_EXT", label: "Senior Supervisor (External University Appointee)" },
        { value: "CENTER_INCHARGE", label: "Center In-Charge (Principal)" },
        { value: "CEO", label: "College Examination Officer (CEO)" },
        { value: "EXAM_CLERK", label: "Examination Clerk / Dispatcher" },
        { value: "WATERMAN_PEON", label: "Waterman / Peon / Attendant" },
        { value: "SWEEPER", label: "Sweeper / Sanitation Staff" },
      ],
    },
    { key: "roleTitle", label: "Role Title / Designation", required: true, placeholder: "e.g. Junior Supervisor" },
    {
      key: "category",
      label: "Cadre Category",
      type: "select",
      required: true,
      options: [
        { value: "TEACHING", label: "Teaching Faculty" },
        { value: "NON_TEACHING", label: "Non-Teaching / Support Staff" },
        { value: "ADMINISTRATIVE", label: "Administrative Head" },
      ],
      defaultValue: "TEACHING",
    },
    { key: "sessionRate", label: "Honorarium Rate per Session (₹)", type: "number", required: true },
    { key: "dailyAllowanceDA", label: "Daily Allowance DA (₹)", type: "number", defaultValue: 0 },
    { key: "travelAllowanceTA", label: "Travel Allowance TA / Conveyance (₹)", type: "number", defaultValue: 0 },
    {
      key: "dutyBasis",
      label: "Payment Basis",
      type: "select",
      required: true,
      options: [
        { value: "PER_SESSION", label: "Per Examination Session (Morning/Afternoon)" },
        { value: "PER_DAY", label: "Per Day Basis" },
      ],
      defaultValue: "PER_SESSION",
    },
    { key: "circularReference", label: "SPPU Circular Reference", placeholder: "e.g. SPPU Circular Ref. 125/2019-20 (Item 4.4)" },
  ];

  const handleOpenRemunerationCrud = (mode: "add" | "edit" | "delete", rate?: RemunerationRateMaster) => {
    setCrudModal({
      isOpen: true,
      mode,
      entity: "remuneration",
      title: `${mode === "add" ? "Add New" : mode === "edit" ? "Edit" : "Delete"} Remuneration Rate`,
      fields: remunerationFields,
      initialData: rate ? { ...rate } : null,
    });
  };

  // UNIFIED SAVE HANDLER
  const handleSaveCrud = (data: Record<string, any>): boolean => {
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

    if (crudModal.entity === "department") {
      if (crudModal.mode === "add") {
        if (departments.some((d) => d.code.toLowerCase() === data.code.toLowerCase())) {
          showDedupToast(`Department code "${data.code}" already exists!`);
          return false;
        }
        setDepartments((prev) => [...prev, { id: `dept-${Date.now()}`, ...data } as MasterDepartment]);
      } else if (crudModal.mode === "edit" && crudModal.initialData) {
        // Check if Code was modified and dependencies exist
        if (data.code?.trim().toUpperCase() !== crudModal.initialData.code?.trim().toUpperCase()) {
          const check = checkDepartmentDependency(crudModal.initialData as MasterDepartment, depContext, true, "edit");
          if (check.isBlocked) {
            setBlockedResult(check);
            return false;
          }
        }
        setDepartments((prev) => prev.map((d) => (d.id === crudModal.initialData?.id ? { ...d, ...data } : d)));
      }
    } else if (crudModal.entity === "course") {
      if (crudModal.mode === "add") {
        if (courses.some((c) => c.code.toLowerCase() === data.code.toLowerCase() || c.shortName.toLowerCase() === data.shortName.toLowerCase())) {
          showDedupToast(`Duplicate course "${data.shortName}" already exists!`);
          return false;
        }
        setCourses((prev) => [...prev, { id: `c-${Date.now()}`, ...data } as MasterCourse]);
      } else if (crudModal.mode === "edit" && crudModal.initialData) {
        if (data.code?.trim().toUpperCase() !== crudModal.initialData.code?.trim().toUpperCase()) {
          const check = checkCourseDependency(crudModal.initialData as MasterCourse, depContext, true, "edit");
          if (check.isBlocked) {
            setBlockedResult(check);
            return false;
          }
        }
        setCourses((prev) => prev.map((c) => (c.id === crudModal.initialData?.id ? { ...c, ...data } : c)));
      }
    } else if (crudModal.entity === "class") {
      if (crudModal.mode === "add") {
        if (classes.some((cl) => cl.code.toLowerCase() === data.code.toLowerCase())) {
          showDedupToast(`Class code "${data.code}" already exists!`);
          return false;
        }
        setClasses((prev) => [...prev, { id: `cls-${Date.now()}`, ...data } as MasterClass]);
      } else if (crudModal.mode === "edit" && crudModal.initialData) {
        if (data.code?.trim().toUpperCase() !== crudModal.initialData.code?.trim().toUpperCase()) {
          const check = checkClassDependency(crudModal.initialData as MasterClass, depContext, true, "edit");
          if (check.isBlocked) {
            setBlockedResult(check);
            return false;
          }
        }
        setClasses((prev) => prev.map((cl) => (cl.id === crudModal.initialData?.id ? { ...cl, ...data } : cl)));
      }
    } else if (crudModal.entity === "subject") {
      if (crudModal.mode === "add") {
        if (subjects.some((s) => s.subjectCode.toLowerCase() === data.subjectCode.toLowerCase())) {
          showDedupToast(`Duplicate subject code "${data.subjectCode}" already exists!`);
          return false;
        }
        setSubjects((prev) => [...prev, { id: `s-${Date.now()}`, ...data } as MasterSubject]);
      } else if (crudModal.mode === "edit" && crudModal.initialData) {
        if (data.subjectCode?.trim().toUpperCase() !== crudModal.initialData.subjectCode?.trim().toUpperCase()) {
          const check = checkSubjectDependency(crudModal.initialData as MasterSubject, depContext, true, "edit");
          if (check.isBlocked) {
            setBlockedResult(check);
            return false;
          }
        }
        setSubjects((prev) => prev.map((s) => (s.id === crudModal.initialData?.id ? { ...s, ...data } : s)));
      }
    } else if (crudModal.entity === "room") {
      if (crudModal.mode === "add") {
        if (rooms.some((r) => r.roomNumber.toLowerCase() === data.roomNumber.toLowerCase())) {
          showDedupToast(`Room "${data.roomNumber}" already exists!`);
          return false;
        }
        setRooms((prev) => [...prev, { id: `r-${Date.now()}`, ...data } as ClassroomCapacity]);
      } else if (crudModal.mode === "edit" && crudModal.initialData) {
        if (data.roomNumber?.trim().toUpperCase() !== crudModal.initialData.roomNumber?.trim().toUpperCase()) {
          const check = checkRoomDependency(crudModal.initialData as ClassroomCapacity, depContext, true, "edit");
          if (check.isBlocked) {
            setBlockedResult(check);
            return false;
          }
        }
        setRooms((prev) => prev.map((r) => (r.id === crudModal.initialData?.id ? { ...r, ...data } : r)));
      }
    } else if (crudModal.entity === "staff") {
      if (crudModal.mode === "add") {
        if (staff.some((st) => st.employeeCode.toLowerCase() === data.employeeCode.toLowerCase())) {
          showDedupToast(`Employee code "${data.employeeCode}" already exists!`);
          return false;
        }
        setStaff((prev) => [...prev, { id: `st-${Date.now()}`, dutyCount: 0, isAvailable: true, ...data } as MasterStaff]);
      } else if (crudModal.mode === "edit") {
        setStaff((prev) => prev.map((st) => (st.id === crudModal.initialData?.id ? { ...st, ...data } : st)));
      }
    } else if (crudModal.entity === "remuneration") {
      if (setRemunerationRates) {
        if (crudModal.mode === "add") {
          if (remunerationRates.some((r) => r.roleCode === data.roleCode)) {
            showDedupToast(`Rate for role "${data.roleCode}" already exists!`);
            return false;
          }
          setRemunerationRates((prev) => [...prev, { id: `rate-${Date.now()}`, ...data } as RemunerationRateMaster]);
        } else if (crudModal.mode === "edit" && crudModal.initialData) {
          setRemunerationRates((prev) =>
            prev.map((r) => (r.id === crudModal.initialData?.id ? { ...r, ...data } : r))
          );
        }
      }
    }

    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
    return true;
  };

  // UNIFIED DELETE HANDLER WITH REFERENTIAL INTEGRITY PROTECTION
  const handleDeleteCrud = (): boolean => {
    const id = crudModal.initialData?.id;
    if (!id) return false;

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

    if (crudModal.entity === "department") {
      const dept = departments.find((d) => d.id === id);
      if (dept) {
        const check = checkDepartmentDependency(dept, depContext, false, "delete");
        if (check.isBlocked) {
          setBlockedResult(check);
          return false;
        }
      }
      setDepartments((prev) => prev.filter((d) => d.id !== id));
    } else if (crudModal.entity === "course") {
      const course = courses.find((c) => c.id === id);
      if (course) {
        const check = checkCourseDependency(course, depContext, false, "delete");
        if (check.isBlocked) {
          setBlockedResult(check);
          return false;
        }
      }
      setCourses((prev) => prev.filter((c) => c.id !== id));
    } else if (crudModal.entity === "class") {
      const cls = classes.find((cl) => cl.id === id);
      if (cls) {
        const check = checkClassDependency(cls, depContext, false, "delete");
        if (check.isBlocked) {
          setBlockedResult(check);
          return false;
        }
      }
      setClasses((prev) => prev.filter((cl) => cl.id !== id));
    } else if (crudModal.entity === "subject") {
      const sub = subjects.find((s) => s.id === id);
      if (sub) {
        const check = checkSubjectDependency(sub, depContext, false, "delete");
        if (check.isBlocked) {
          setBlockedResult(check);
          return false;
        }
      }
      setSubjects((prev) => prev.filter((s) => s.id !== id));
    } else if (crudModal.entity === "room") {
      const rm = rooms.find((r) => r.id === id);
      if (rm) {
        const check = checkRoomDependency(rm, depContext, false, "delete");
        if (check.isBlocked) {
          setBlockedResult(check);
          return false;
        }
      }
      setRooms((prev) => prev.filter((r) => r.id !== id));
    } else if (crudModal.entity === "staff") {
      const st = staff.find((s) => s.id === id);
      if (st) {
        const check = checkStaffDependency(st, depContext, "delete");
        if (check.isBlocked) {
          setBlockedResult(check);
          return false;
        }
      }
      setStaff((prev) => prev.filter((st) => st.id !== id));
    } else if (crudModal.entity === "remuneration") {
      if (setRemunerationRates) {
        setRemunerationRates((prev) => prev.filter((r) => r.id !== id));
      }
    }

    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
    return true;
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto animate-fadeIn">
      <div className="w-full max-w-6xl rounded-2xl border border-[#1e293b] shadow-2xl overflow-hidden flex flex-col max-h-[92vh] bg-[#0b0f17] text-slate-200">
        {/* Modal Header */}
        <div className="h-16 px-6 border-b border-[#1e293b] bg-gradient-to-r from-[#111827] via-[#0f172a] to-[#111827] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="flex items-center -space-x-2">
              <CollegeLogo size={32} />
              <SPPULogo size={32} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-black text-sm text-white">Institutional Masters Setup</span>
                <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
                  <ShieldCheck size={10} /> ZERO DUPLICATION
                </span>
              </div>
              <p className="text-xs text-gray-400">
                Hon. Balasaheb Jadhav College (Center 0234) • SPPU Affiliated
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {savedNotice && (
              <span className="text-xs font-bold text-emerald-400 flex items-center gap-1 animate-fadeIn">
                <CheckCircle2 size={13} /> Saved & Synchronized!
              </span>
            )}
            {dedupWarning && (
              <span className="text-xs font-bold text-rose-400 flex items-center gap-1 animate-fadeIn">
                <AlertTriangle size={13} /> {dedupWarning}
              </span>
            )}
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg border border-[#334155] text-gray-400 hover:text-white hover:bg-[#1e293b] transition"
              title="Close Masters Setup"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Modal Main Content: Internal Sidebar + Workspace */}
        <div className="flex flex-1 overflow-hidden min-h-[520px]">
          {/* Internal Master Navigation Sidebar */}
          <div className="w-64 border-r border-[#1e293b] bg-[#090d14] p-3 flex flex-col gap-1 shrink-0 overflow-y-auto">
            <div className="px-3 py-2 text-[10px] font-black uppercase tracking-wider text-gray-500">
              Masters Directory
            </div>
            {[
              { key: "departments", label: "Departments", count: departments.length, icon: Building2 },
              { key: "courses", label: "Courses & Degrees", count: courses.length, icon: BookOpen },
              { key: "classes", label: "Classes & Divisions", count: classes.length, icon: Layers },
              { key: "subjects", label: "Exam Subjects", count: subjects.length, icon: ScrollText },
              { key: "staff", label: "Faculty & Staff Registry", count: staff.length, icon: Users },
              { key: "remuneration", label: "Remuneration Rates", count: remunerationRates.length, icon: Coins },
              { key: "rooms", label: "Classrooms & Halls", count: rooms.length, icon: Grid3X3 },
              { key: "profile", label: "College Profile", icon: School },
            ].map((tab) => {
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
                      ? "bg-cyan-500/15 text-cyan-300 border border-cyan-500/40 shadow-sm"
                      : "text-gray-400 hover:text-white hover:bg-[#161f30]"
                  }`}
                >
                  <div className="flex items-center gap-2.5 truncate">
                    <Icon size={16} className={isActive ? "text-cyan-400" : "text-gray-500"} />
                    <span className="truncate">{tab.label}</span>
                  </div>
                  {tab.count !== undefined && (
                    <span
                      className={`text-[10px] font-mono px-2 py-0.5 rounded-full ${
                        isActive ? "bg-cyan-600 text-white font-black" : "bg-[#111827] text-gray-400 border border-slate-800"
                      }`}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Right Workspace Content Body */}
          <div className="p-6 overflow-y-auto flex-1 space-y-4 bg-[#0d121c]">
          {/* ====================================================================
              TAB 1: DEPARTMENTS MASTER
          ==================================================================== */}
          {activeTab === "departments" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div>
                  <h3 className="text-sm font-black text-white">Academic Departments</h3>
                  <p className="text-xs text-gray-400">Manage academic wings, HODs, streams, and contact info</p>
                </div>
                <button
                  onClick={() => handleOpenDepartmentCrud("add")}
                  className="px-3 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-md transition"
                >
                  <PlusCircle size={14} /> Add Department
                </button>
              </div>

              <div className="rounded-xl border border-slate-800 overflow-hidden bg-[#111827]">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 bg-[#0d121c] text-gray-400 font-bold uppercase text-[10px]">
                      <th className="py-2.5 px-3 w-24">Code</th>
                      <th className="py-2.5 px-3">Department Name</th>
                      <th className="py-2.5 px-3 w-48">Head of Dept (HOD)</th>
                      <th className="py-2.5 px-3 w-32">Stream</th>
                      <th className="py-2.5 px-3 w-32">Contact Phone</th>
                      <th className="py-2.5 px-3 w-20 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {departments.map((dept) => (
                      <tr key={dept.id} className="hover:bg-[#161f30] transition text-slate-200">
                        <td className="py-2 px-3 font-mono font-bold text-cyan-400">{dept.code}</td>
                        <td className="py-2 px-3 font-bold text-white">{dept.name}</td>
                        <td className="py-2 px-3 text-gray-300">{dept.hodName}</td>
                        <td className="py-2 px-3">
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-purple-950 text-purple-300 border border-purple-800">
                            {dept.stream}
                          </span>
                        </td>
                        <td className="py-2 px-3 font-mono text-gray-400">{dept.phone || "—"}</td>
                        <td className="py-2 px-3 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              onClick={() => handleOpenDepartmentCrud("edit", dept)}
                              className="p-1 rounded text-gray-400 hover:text-cyan-300 hover:bg-slate-800 transition"
                              title="Edit Department"
                            >
                              <Edit2 size={13} />
                            </button>
                            <button
                              onClick={() => handleOpenDepartmentCrud("delete", dept)}
                              className="p-1 rounded text-gray-400 hover:text-rose-400 hover:bg-slate-800 transition"
                              title="Delete Department"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ====================================================================
              TAB 2: COURSES MASTER
          ==================================================================== */}
          {activeTab === "courses" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div>
                  <h3 className="text-sm font-black text-white">Programmes & Degrees</h3>
                  <p className="text-xs text-gray-400">Curriculum patterns, stream affiliations, and intake limits</p>
                </div>
                <button
                  onClick={() => handleOpenCourseCrud("add")}
                  className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-md transition"
                >
                  <PlusCircle size={14} /> Add Course
                </button>
              </div>

              <div className="rounded-xl border border-slate-800 overflow-hidden bg-[#111827]">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 bg-[#0d121c] text-gray-400 font-bold uppercase text-[10px]">
                      <th className="py-2.5 px-3 w-28">Short Code</th>
                      <th className="py-2.5 px-3 w-36">Course ID</th>
                      <th className="py-2.5 px-3">Programme Title</th>
                      <th className="py-2.5 px-3 w-32">Department</th>
                      <th className="py-2.5 px-3 w-36">Pattern</th>
                      <th className="py-2.5 px-3 w-20 text-center">Intake</th>
                      <th className="py-2.5 px-3 w-20 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {courses.map((c) => (
                      <tr key={c.id} className="hover:bg-[#161f30] transition text-slate-200">
                        <td className="py-2 px-3 font-mono font-bold text-cyan-400">{c.shortName}</td>
                        <td className="py-2 px-3 font-mono text-gray-400">{c.code}</td>
                        <td className="py-2 px-3 font-bold text-white">{c.name}</td>
                        <td className="py-2 px-3 text-gray-300">{c.departmentCode || "—"}</td>
                        <td className="py-2 px-3 text-purple-300">{c.pattern}</td>
                        <td className="py-2 px-3 text-center font-mono font-bold text-emerald-400">{c.studentCount}</td>
                        <td className="py-2 px-3 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              onClick={() => handleOpenCourseCrud("edit", c)}
                              className="p-1 rounded text-gray-400 hover:text-cyan-300 hover:bg-slate-800 transition"
                            >
                              <Edit2 size={13} />
                            </button>
                            <button
                              onClick={() => handleOpenCourseCrud("delete", c)}
                              className="p-1 rounded text-gray-400 hover:text-rose-400 hover:bg-slate-800 transition"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ====================================================================
              TAB 3: CLASSES & DIVISIONS MASTER
          ==================================================================== */}
          {activeTab === "classes" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div>
                  <h3 className="text-sm font-black text-white">Classes & Divisions</h3>
                  <p className="text-xs text-gray-400">First/Second/Third Year levels, Semesters, and Division batches</p>
                </div>
                <button
                  onClick={() => handleOpenClassCrud("add")}
                  className="px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-md transition"
                >
                  <PlusCircle size={14} /> Add Class
                </button>
              </div>

              <div className="rounded-xl border border-slate-800 overflow-hidden bg-[#111827]">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 bg-[#0d121c] text-gray-400 font-bold uppercase text-[10px]">
                      <th className="py-2.5 px-3 w-32">Class Code</th>
                      <th className="py-2.5 px-3">Class Name</th>
                      <th className="py-2.5 px-3 w-36">Year Level</th>
                      <th className="py-2.5 px-3 w-28">Semester</th>
                      <th className="py-2.5 px-3 w-20 text-center">Division</th>
                      <th className="py-2.5 px-3 w-28">Course</th>
                      <th className="py-2.5 px-3 w-20 text-center">Capacity</th>
                      <th className="py-2.5 px-3 w-20 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {classes.map((cls) => (
                      <tr key={cls.id} className="hover:bg-[#161f30] transition text-slate-200">
                        <td className="py-2 px-3 font-mono font-bold text-cyan-400">{cls.code}</td>
                        <td className="py-2 px-3 font-bold text-white">{cls.name}</td>
                        <td className="py-2 px-3 text-purple-300">{cls.yearLevel}</td>
                        <td className="py-2 px-3 text-amber-300">{cls.semester}</td>
                        <td className="py-2 px-3 text-center">
                          <span className="px-2 py-0.5 rounded font-black text-[10px] bg-slate-800 text-white">
                            {cls.division}
                          </span>
                        </td>
                        <td className="py-2 px-3 font-bold text-blue-400">{cls.courseCode}</td>
                        <td className="py-2 px-3 text-center font-mono font-bold text-emerald-400">{cls.capacity}</td>
                        <td className="py-2 px-3 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              onClick={() => handleOpenClassCrud("edit", cls)}
                              className="p-1 rounded text-gray-400 hover:text-cyan-300 hover:bg-slate-800 transition"
                            >
                              <Edit2 size={13} />
                            </button>
                            <button
                              onClick={() => handleOpenClassCrud("delete", cls)}
                              className="p-1 rounded text-gray-400 hover:text-rose-400 hover:bg-slate-800 transition"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ====================================================================
              TAB 4: SUBJECTS MASTER
          ==================================================================== */}
          {activeTab === "subjects" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div>
                  <h3 className="text-sm font-black text-white">Examination Subjects & Schemes</h3>
                  <p className="text-xs text-gray-400">Theory, Practical, and Continuous Internal Evaluation subject codes</p>
                </div>
                <button
                  onClick={() => handleOpenSubjectCrud("add")}
                  className="px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-md transition"
                >
                  <PlusCircle size={14} /> Add Subject
                </button>
              </div>

              <div className="rounded-xl border border-slate-800 overflow-hidden bg-[#111827]">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 bg-[#0d121c] text-gray-400 font-bold uppercase text-[10px]">
                      <th className="py-2.5 px-3 w-28">Subject Code</th>
                      <th className="py-2.5 px-3">Subject Name</th>
                      <th className="py-2.5 px-3 w-36">Course ID</th>
                      <th className="py-2.5 px-3 w-28">Type</th>
                      <th className="py-2.5 px-3 w-24 text-center">Max Marks</th>
                      <th className="py-2.5 px-3 w-24 text-center">Passing</th>
                      <th className="py-2.5 px-3 w-20 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {subjects.map((sub) => (
                      <tr key={sub.id} className="hover:bg-[#161f30] transition text-slate-200">
                        <td className="py-2 px-3 font-mono font-bold text-purple-400">{sub.subjectCode}</td>
                        <td className="py-2 px-3 font-bold text-white">{sub.name}</td>
                        <td className="py-2 px-3 font-mono text-gray-400">{sub.courseCode}</td>
                        <td className="py-2 px-3">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              sub.componentType === "THEORY"
                                ? "bg-blue-950 text-blue-300 border border-blue-800"
                                : sub.componentType === "PRACTICAL"
                                ? "bg-emerald-950 text-emerald-300 border border-emerald-800"
                                : "bg-amber-950 text-amber-300 border border-amber-800"
                            }`}
                          >
                            {sub.componentType}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-center font-mono font-bold text-slate-300">{sub.maxMarks}</td>
                        <td className="py-2 px-3 text-center font-mono font-bold text-emerald-400">{sub.passingMarks}</td>
                        <td className="py-2 px-3 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              onClick={() => handleOpenSubjectCrud("edit", sub)}
                              className="p-1 rounded text-gray-400 hover:text-cyan-300 hover:bg-slate-800 transition"
                            >
                              <Edit2 size={13} />
                            </button>
                            <button
                              onClick={() => handleOpenSubjectCrud("delete", sub)}
                              className="p-1 rounded text-gray-400 hover:text-rose-400 hover:bg-slate-800 transition"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ====================================================================
              TAB 5: STAFF MASTER
          ==================================================================== */}
          {activeTab === "staff" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div>
                  <h3 className="text-sm font-black text-white">Faculty & Supervisory Staff Registry</h3>
                  <p className="text-xs text-gray-400">Teaching faculty eligible for Junior and Senior Supervisor exam duties</p>
                </div>
                <button
                  onClick={() => handleOpenStaffCrud("add")}
                  className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-md transition"
                >
                  <PlusCircle size={14} /> Add Faculty Member
                </button>
              </div>

              <div className="rounded-xl border border-slate-800 overflow-hidden bg-[#111827]">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 bg-[#0d121c] text-gray-400 font-bold uppercase text-[10px]">
                      <th className="py-2.5 px-3 w-28">Emp Code</th>
                      <th className="py-2.5 px-3">Faculty Full Name</th>
                      <th className="py-2.5 px-3 w-40">Department</th>
                      <th className="py-2.5 px-3 w-40">Designation</th>
                      <th className="py-2.5 px-3 w-32">Phone</th>
                      <th className="py-2.5 px-3 w-24 text-center">Duties Done</th>
                      <th className="py-2.5 px-3 w-20 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {staff.map((st) => (
                      <tr key={st.id} className="hover:bg-[#161f30] transition text-slate-200">
                        <td className="py-2 px-3 font-mono font-bold text-amber-400">{st.employeeCode}</td>
                        <td className="py-2 px-3 font-bold text-white">{st.fullName}</td>
                        <td className="py-2 px-3 text-gray-300">{st.department}</td>
                        <td className="py-2 px-3 text-gray-400">{st.designation}</td>
                        <td className="py-2 px-3 font-mono text-gray-300">{st.phone || "—"}</td>
                        <td className="py-2 px-3 text-center font-mono font-bold text-emerald-400">{st.dutyCount}</td>
                        <td className="py-2 px-3 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              onClick={() => handleOpenStaffCrud("edit", st)}
                              className="p-1 rounded text-gray-400 hover:text-cyan-300 hover:bg-slate-800 transition"
                            >
                              <Edit2 size={13} />
                            </button>
                            <button
                              onClick={() => handleOpenStaffCrud("delete", st)}
                              className="p-1 rounded text-gray-400 hover:text-rose-400 hover:bg-slate-800 transition"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ====================================================================
              TAB: SPPU REMUNERATION RATES MASTER
          ==================================================================== */}
          {activeTab === "remuneration" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div>
                  <h3 className="text-sm font-black text-white flex items-center gap-2">
                    <Coins size={16} className="text-amber-400" />
                    <span>SPPU Examination Honorarium & Remuneration Rates Master</span>
                  </h3>
                  <p className="text-xs text-gray-400">
                    Approved honorarium, daily allowance (DA), and travel allowance (TA) as per University Circulars
                  </p>
                </div>
                <button
                  onClick={() => handleOpenRemunerationCrud("add")}
                  className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-md transition"
                >
                  <PlusCircle size={14} /> Add Role Rate
                </button>
              </div>

              <div className="rounded-xl border border-slate-800 overflow-hidden bg-[#111827]">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 bg-[#0d121c] text-gray-400 font-bold uppercase text-[10px]">
                      <th className="py-2.5 px-3">Role Designation</th>
                      <th className="py-2.5 px-3 w-32">Cadre</th>
                      <th className="py-2.5 px-3 w-28 text-right">Session Rate</th>
                      <th className="py-2.5 px-3 w-28 text-right">Daily Allw. (DA)</th>
                      <th className="py-2.5 px-3 w-28 text-right">Conveyance (TA)</th>
                      <th className="py-2.5 px-3 w-24 text-center">Basis</th>
                      <th className="py-2.5 px-3">SPPU Circular Authority</th>
                      <th className="py-2.5 px-3 w-20 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {remunerationRates.map((rate) => (
                      <tr key={rate.id} className="hover:bg-[#161f30] transition text-slate-200">
                        <td className="py-2 px-3">
                          <div className="font-bold text-white">{rate.roleTitle}</div>
                          <div className="text-[10px] font-mono text-gray-400">{rate.roleCode}</div>
                        </td>
                        <td className="py-2 px-3">
                          <span
                            className={`px-2 py-0.5 rounded text-[9px] font-bold ${
                              rate.category === "TEACHING"
                                ? "bg-blue-950 text-blue-300 border border-blue-800"
                                : rate.category === "ADMINISTRATIVE"
                                ? "bg-purple-950 text-purple-300 border border-purple-800"
                                : "bg-emerald-950 text-emerald-300 border border-emerald-800"
                            }`}
                          >
                            {rate.category}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-black text-amber-400">
                          ₹{rate.sessionRate}
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-cyan-400">
                          {rate.dailyAllowanceDA > 0 ? `₹${rate.dailyAllowanceDA}` : "-"}
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-purple-400">
                          {rate.travelAllowanceTA > 0 ? `₹${rate.travelAllowanceTA}` : "-"}
                        </td>
                        <td className="py-2 px-3 text-center">
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-gray-300 font-mono">
                            {rate.dutyBasis === "PER_SESSION" ? "Session" : "Day"}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-[11px] text-gray-400 font-mono">
                          {rate.circularReference || "SPPU Examination Board Circular"}
                        </td>
                        <td className="py-2 px-3 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              onClick={() => handleOpenRemunerationCrud("edit", rate)}
                              className="p-1 rounded text-gray-400 hover:text-cyan-300 hover:bg-slate-800 transition"
                            >
                              <Edit2 size={13} />
                            </button>
                            <button
                              onClick={() => handleOpenRemunerationCrud("delete", rate)}
                              className="p-1 rounded text-gray-400 hover:text-rose-400 hover:bg-slate-800 transition"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ====================================================================
              TAB 7: ROOMS MASTER
          ==================================================================== */}
          {activeTab === "rooms" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div>
                  <h3 className="text-sm font-black text-white">Classrooms & Examination Halls</h3>
                  <p className="text-xs text-gray-400">Bench counts and seating capacity for anti-collusion generation</p>
                </div>
                <button
                  onClick={() => handleOpenRoomCrud("add")}
                  className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-md transition"
                >
                  <PlusCircle size={14} /> Add Room
                </button>
              </div>

              <div className="rounded-xl border border-slate-800 overflow-hidden bg-[#111827]">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 bg-[#0d121c] text-gray-400 font-bold uppercase text-[10px]">
                      <th className="py-2.5 px-3 w-32">Room Number</th>
                      <th className="py-2.5 px-3">Building / Location Description</th>
                      <th className="py-2.5 px-3 w-28 text-center">Bench Count</th>
                      <th className="py-2.5 px-3 w-28 text-center">Per Bench</th>
                      <th className="py-2.5 px-3 w-28 text-center">Total Capacity</th>
                      <th className="py-2.5 px-3 w-20 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {rooms.map((rm) => (
                      <tr key={rm.id} className="hover:bg-[#161f30] transition text-slate-200">
                        <td className="py-2 px-3 font-mono font-bold text-emerald-400">{rm.roomNumber}</td>
                        <td className="py-2 px-3 text-gray-300">{rm.building || "Main Campus Wing"}</td>
                        <td className="py-2 px-3 text-center font-mono font-bold">{rm.benchCount}</td>
                        <td className="py-2 px-3 text-center font-mono text-gray-400">{rm.studentsPerBench}</td>
                        <td className="py-2 px-3 text-center font-mono font-black text-cyan-400">
                          {rm.benchCount * rm.studentsPerBench}
                        </td>
                        <td className="py-2 px-3 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              onClick={() => handleOpenRoomCrud("edit", rm)}
                              className="p-1 rounded text-gray-400 hover:text-cyan-300 hover:bg-slate-800 transition"
                            >
                              <Edit2 size={13} />
                            </button>
                            <button
                              onClick={() => handleOpenRoomCrud("delete", rm)}
                              className="p-1 rounded text-gray-400 hover:text-rose-400 hover:bg-slate-800 transition"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ====================================================================
              TAB 7: COLLEGE PROFILE
          ==================================================================== */}
          {activeTab === "profile" && (
            <div className="max-w-2xl mx-auto space-y-4">
              <div className="p-5 rounded-2xl border border-slate-800 bg-[#111827] space-y-3">
                <div className="flex items-center gap-3 border-b border-slate-800 pb-3">
                  <CollegeLogo size={44} />
                  <div>
                    <h4 className="font-black text-sm text-white">{COLLEGE_PROFILE.collegeName}</h4>
                    <p className="text-xs text-gray-400">{COLLEGE_PROFILE.location}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs pt-1">
                  <div>
                    <span className="text-gray-500 text-[10px] uppercase font-bold">Center Code:</span>
                    <div className="font-mono font-black text-amber-400 text-sm">{COLLEGE_PROFILE.centerCode}</div>
                  </div>
                  <div>
                    <span className="text-gray-500 text-[10px] uppercase font-bold">PUNCODE:</span>
                    <div className="font-mono font-black text-cyan-400 text-sm">{COLLEGE_PROFILE.punCode}</div>
                  </div>
                  <div>
                    <span className="text-gray-500 text-[10px] uppercase font-bold">Principal:</span>
                    <div className="font-bold text-white">{COLLEGE_PROFILE.principalName}</div>
                  </div>
                  <div>
                    <span className="text-gray-500 text-[10px] uppercase font-bold">Examination Officer (CEO):</span>
                    <div className="font-bold text-white">{COLLEGE_PROFILE.ceoName}</div>
                  </div>
                </div>
              </div>
            </div>
          )}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="h-14 px-6 border-t border-[#1e293b] bg-[#0f172a] flex items-center justify-between shrink-0">
          <span className="text-xs text-gray-400">
            All masters data persists in browser IndexedDB with single source of truth deduplication.
          </span>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs transition"
          >
            Close Masters
          </button>
        </div>
      </div>

      {/* Embedded Generic CRUD Modal */}
      <UnifiedCrudModal
        isOpen={crudModal.isOpen}
        mode={crudModal.mode}
        title={crudModal.title}
        fields={crudModal.fields}
        initialData={crudModal.initialData}
        onSave={(data) => {
          const ok = handleSaveCrud(data);
          if (ok) {
            setCrudModal((prev) => ({ ...prev, isOpen: false }));
          } else {
            // If blocked due to dependency, close edit modal to reveal DependencyBlockedModal
            setCrudModal((prev) => ({ ...prev, isOpen: false }));
          }
        }}
        onDelete={() => {
          const ok = handleDeleteCrud();
          if (ok) {
            setCrudModal((prev) => ({ ...prev, isOpen: false }));
          } else {
            // If blocked due to dependency, close delete modal to reveal DependencyBlockedModal
            setCrudModal((prev) => ({ ...prev, isOpen: false }));
          }
        }}
        onClose={() => setCrudModal((prev) => ({ ...prev, isOpen: false }))}
      />

      {/* Referential Integrity Dependency Blocked Modal */}
      <DependencyBlockedModal
        isOpen={!!blockedResult}
        result={blockedResult}
        onClose={() => setBlockedResult(null)}
      />
    </div>
  );
}
