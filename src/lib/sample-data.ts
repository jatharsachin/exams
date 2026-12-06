// src/lib/sample-data.ts
import { StudentCandidate, ClassroomCapacity } from "./seating-engine";
import { safeStr, safeUpper } from "./safe";

export type AcademicYearString = "2026-2027" | "2027-2028" | "2028-2029" | "2029-2030";
export type UniversitySessionType = "WINTER_OCT_NOV" | "SUMMER_MAR_APR";
export type DailySlotType = "MORNING (10:00 - 13:00)" | "AFTERNOON (14:00 - 17:00)";

export interface MasterDepartment {
  id: string;
  code: string;
  name: string;
  hodName: string;
  stream: string;
  phone?: string;
  email?: string;
}

export interface MasterCourse {
  id: string;
  code: string;
  name: string;
  shortName: string;
  stream: string;
  pattern: string;
  studentCount: number;
  departmentCode?: string;
}

export interface MasterClass {
  id: string;
  code: string;
  name: string;
  yearLevel: string;
  semester: string;
  division: string;
  courseCode: string;
  departmentCode: string;
  capacity: number;
}

export interface MasterSubject {
  id: string;
  courseCode: string;
  subjectCode: string;
  name: string;
  componentType: "THEORY" | "PRACTICAL" | "INTERNAL";
  maxMarks: number;
  passingMarks: number;
  // NEP 2020 Syllabus Attributes
  classCode?: string;
  departmentCode?: string;
  semester?: string;
  subjectType?: string; // "Theory Paper" | "Practical Paper" | "Project / Dissertation" | "Oral / Viva Voce"
  resultType?: string;  // "Passing" | "Grading" | "Audit / Non-Credit"
  credit?: number;      // e.g. 2.0, 4.0
  subjectCategory?: string; // "Compulsory" | "Elective" | "Major Core" | "Minor" | "AEC" | "SEC" | "VAC"
  mainTheorySubject?: string; // Linked parent theory subject code for practicals
  subjectVertical?: string;   // NEP Vertical: "Major Core", "Minor", "OE", "SEC", "AEC", "VAC", "VSC", "FP/OJT"
  pattern?: string;           // e.g. "2019", "2024 NEP"
}

export type SPPUExamRole =
  | "CENTER_INCHARGE"
  | "CEO"
  | "SENIOR_SUPERVISOR_EXT"
  | "SENIOR_SUPERVISOR_INT"
  | "JUNIOR_SUPERVISOR"
  | "RELIEVER"
  | "EXAM_CLERK"
  | "WATERMAN_PEON"
  | "SWEEPER";

export interface RemunerationRateMaster {
  id: string;
  roleCode: SPPUExamRole;
  roleTitle: string;
  category: "TEACHING" | "NON_TEACHING" | "ADMINISTRATIVE";
  sessionRate: number; // in ₹ per session
  dailyAllowanceDA: number; // in ₹ per day (for external)
  travelAllowanceTA: number; // in ₹ per day (for external conveyance)
  circularReference: string; // e.g., "Savitribai Phule Pune University Circular Ref. 125/2019-20 & Remuneration Notification"
  dutyBasis: "PER_SESSION" | "PER_DAY";
}

export interface DutyAssignmentRecord {
  id: string;
  examDate: string;
  slot: DailySlotType;
  role: SPPUExamRole;
  staffId: string;
  staffName: string;
  employeeCode: string;
  department: string;
  assignedBlockNumber?: number;
  assignedRoomNumber?: string;
  isExternal?: boolean;
  externalCollegeName?: string;
  taClaimed?: number;
  daClaimed?: number;
  attendanceStatus: "REPORTED" | "ABSENT" | "EXCUSED";
}

export interface MasterStaff {
  id: string;
  employeeCode: string;
  fullName: string;
  designation: string;
  department: string;
  phone: string;
  dutyCount: number;
  isAvailable: boolean;
  category?: "TEACHING" | "NON_TEACHING" | "ADMINISTRATIVE";
  isExternal?: boolean;
  collegeName?: string;
  /** Subject codes this person teaches (used to avoid own-subject duty). */
  subjectCodes?: string[];
}

export interface InventoryRecord {
  id: string;
  itemType: string;
  description: string;
  openingStock: number;
  issuedToday: number;
  used: number;
  spoiled: number;
  balanceStock: number;
}

export interface PracticalMarkRecord {
  seatNo: string;
  prnNumber: string;
  studentName: string;
  batch: string;
  subjectCode: string;
  internalTest: number; // Max 15
  practicalExam: number; // Max 35
  total: number; // Max 50
  isLocked: boolean;
}

export interface CollegeProfile {
  trustName: string;
  collegeName: string;
  location: string;
  centerCode: string;
  punCode: string;
  establishedYear: string;
  naacGrade: string;
  affiliatedUniversity: string;
  principalName: string;
  ceoName: string;
  helpline: string;
}

/**
 * Default identity of the center. This is the *default* only — the live values
 * are editable in Masters → College Profile and persisted with the database,
 * because the center code and PUNCODE are printed on every Savitribai Phule Pune University document and
 * uploaded to the university portal.
 */
export const COLLEGE_PROFILE: CollegeProfile = {
  trustName: "Dnyaneshwar Gramonnati Mandal's",
  collegeName: "Hon. Balasaheb Jadhav Arts, Commerce & Science College",
  location: "Ale, Tal. Junnar, Dist. Pune - 412411",
  centerCode: "0234",
  punCode: "CAAP014250",
  establishedYear: "1993",
  naacGrade: "Accredited",
  affiliatedUniversity: "Savitribai Phule Pune University",
  principalName: "Demo Principal",
  ceoName: "College Examination Officer (CEO)",
  helpline: "02132-263222 / 263444",
};

export const ACADEMIC_YEARS: AcademicYearString[] = [
  "2026-2027",
  "2027-2028",
  "2028-2029",
  "2029-2030",
];

export const EXAM_SESSIONS: { key: UniversitySessionType; label: string; months: string }[] = [
  { key: "WINTER_OCT_NOV", label: "Winter Session", months: "Oct / Nov Theory & Practical" },
  { key: "SUMMER_MAR_APR", label: "Summer Session", months: "March / April Theory & Practical" },
];

export const DAILY_SLOTS: DailySlotType[] = [
  "MORNING (10:00 - 13:00)",
  "AFTERNOON (14:00 - 17:00)",
];

export const SPPU_PORTALS = [
  { name: "Savitribai Phule Pune University Internal Marks Portal", url: "https://intmarks.unipune.ac.in", desc: "Upload continuous internal evaluation & practical viva marks" },
  { name: "Savitribai Phule Pune University SPS (Student Profiles)", url: "https://sps.unipune.ac.in", desc: "Hall ticket verification and student exam registrations" },
  { name: "Savitribai Phule Pune University Central Exam Portal", url: "https://exam.unipune.ac.in", desc: "Official timetables, circulars, and university orders" },
];

export const SAMPLE_DEPARTMENTS: MasterDepartment[] = [
  {
    id: "dept-1",
    code: "COMP",
    name: "Department of Computer Science & Applications",
    hodName: "Demo Faculty 2",
    stream: "Science",
    phone: "9000000000",
    email: "demo@example.edu",
  },
  {
    id: "dept-2",
    code: "CHEM",
    name: "Department of Chemistry",
    hodName: "Demo HOD 2",
    stream: "Science",
    phone: "9000000000",
    email: "demo@example.edu",
  },
  {
    id: "dept-3",
    code: "COMM",
    name: "Department of Commerce & Management",
    hodName: "Demo HOD 3",
    stream: "Commerce",
    phone: "9000000000",
    email: "demo@example.edu",
  },
  {
    id: "dept-4",
    code: "ARTS",
    name: "Department of Arts & Humanities",
    hodName: "Demo HOD 4",
    stream: "Arts",
    phone: "9000000000",
    email: "demo@example.edu",
  },
  {
    id: "dept-5",
    code: "MATH",
    name: "Department of Mathematics & Statistics",
    hodName: "Demo HOD 5",
    stream: "Science",
    phone: "9000000000",
    email: "demo@example.edu",
  },
];

export const SAMPLE_CLASSES: MasterClass[] = [
  {
    id: "cls-1",
    code: "TYBSC-CS-A",
    name: "T.Y. B.Sc. (Computer Science) - Div A",
    yearLevel: "Third Year (TY)",
    semester: "Semester V",
    division: "A",
    courseCode: "TYBSc CS",
    departmentCode: "COMP",
    capacity: 60,
  },
  {
    id: "cls-2",
    code: "TYBCOM-A",
    name: "T.Y. B.Com. - Div A",
    yearLevel: "Third Year (TY)",
    semester: "Semester V",
    division: "A",
    courseCode: "TYBCom",
    departmentCode: "COMM",
    capacity: 120,
  },
  {
    id: "cls-3",
    code: "TYBA-A",
    name: "T.Y. B.A. - Div A",
    yearLevel: "Third Year (TY)",
    semester: "Semester V",
    division: "A",
    courseCode: "TYBA",
    departmentCode: "ARTS",
    capacity: 80,
  },
  {
    id: "cls-4",
    code: "SYBSC-CS-A",
    name: "S.Y. B.Sc. (Computer Science) - Div A",
    yearLevel: "Second Year (SY)",
    semester: "Semester III",
    division: "A",
    courseCode: "SYBSc CS",
    departmentCode: "COMP",
    capacity: 60,
  },
  {
    id: "cls-5",
    code: "FYBSC-CS-A",
    name: "F.Y. B.Sc. (Computer Science) - Div A",
    yearLevel: "First Year (FY)",
    semester: "Semester I",
    division: "A",
    courseCode: "FYBSc CS",
    departmentCode: "COMP",
    capacity: 80,
  },
];

export const SAMPLE_COURSES: MasterCourse[] = [
  { id: "c1", code: "TYBSC-CS-2019", name: "T.Y. B.Sc. (Computer Science)", shortName: "TYBSc CS", stream: "COMPUTER_SCIENCE", pattern: "2019 CBCS Pattern", studentCount: 68 },
  { id: "c2", code: "TYBCOM-2019", name: "T.Y. Bachelor of Commerce", shortName: "TYBCom", stream: "COMMERCE", pattern: "2019 CBCS Pattern", studentCount: 112 },
  { id: "c3", code: "SYBSC-2019", name: "S.Y. B.Sc. (Chemistry/Physics/Botany)", shortName: "SYBSc", stream: "SCIENCE", pattern: "2019 CBCS Pattern", studentCount: 54 },
  { id: "c4", code: "TYBA-2019", name: "T.Y. Bachelor of Arts (Marathi/English/Econ)", shortName: "TYBA", stream: "ARTS", pattern: "2019 CBCS Pattern", studentCount: 85 },
  { id: "c5", code: "TYBBA-CA-2019", name: "T.Y. B.B.A. (Computer Application)", shortName: "TYBBA(CA)", stream: "BBA_CA", pattern: "2019 CBCS Pattern", studentCount: 45 },
];

export const SAMPLE_SUBJECTS: MasterSubject[] = [
  { id: "s1", courseCode: "TYBSC-CS-2019", subjectCode: "CS-351", name: "Operating Systems - I", componentType: "THEORY", maxMarks: 70, passingMarks: 28, classCode: "TYBSC-CS-A", departmentCode: "COMP", semester: "Semester V", subjectType: "Theory Paper", resultType: "Passing", credit: 2.0, subjectCategory: "Major Core", subjectVertical: "Major Core" },
  { id: "s2", courseCode: "TYBSC-CS-2019", subjectCode: "CS-352", name: "Computer Networks - II", componentType: "THEORY", maxMarks: 70, passingMarks: 28, classCode: "TYBSC-CS-A", departmentCode: "COMP", semester: "Semester V", subjectType: "Theory Paper", resultType: "Passing", credit: 2.0, subjectCategory: "Major Core", subjectVertical: "Major Core" },
  { id: "s3", courseCode: "TYBSC-CS-2019", subjectCode: "CS-357", name: "Practical Lab I (OS & Java)", componentType: "PRACTICAL", maxMarks: 35, passingMarks: 14, classCode: "TYBSC-CS-A", departmentCode: "COMP", semester: "Semester V", subjectType: "Practical Paper", resultType: "Passing", credit: 2.0, subjectCategory: "Major Core", mainTheorySubject: "CS-351", subjectVertical: "Major Core" },
  { id: "s4", courseCode: "TYBCOM-2019", subjectCode: "BC-301", name: "Business Regulatory Framework (M. Law)", componentType: "THEORY", maxMarks: 70, passingMarks: 28, classCode: "TYBCOM-A", departmentCode: "COMM", semester: "Semester V", subjectType: "Theory Paper", resultType: "Passing", credit: 3.0, subjectCategory: "Compulsory", subjectVertical: "Major Core" },
  { id: "s5", courseCode: "TYBCOM-2019", subjectCode: "BC-302", name: "Advanced Accounting - I", componentType: "THEORY", maxMarks: 70, passingMarks: 28, classCode: "TYBCOM-A", departmentCode: "COMM", semester: "Semester V", subjectType: "Theory Paper", resultType: "Passing", credit: 3.0, subjectCategory: "Compulsory", subjectVertical: "Major Core" },
  { id: "s6", courseCode: "SYBSC-2019", subjectCode: "CH-301", name: "Physical & Analytical Chemistry", componentType: "THEORY", maxMarks: 70, passingMarks: 28, classCode: "SYBSC-CS-A", departmentCode: "SCIENCE", semester: "Semester III", subjectType: "Theory Paper", resultType: "Passing", credit: 2.0, subjectCategory: "Minor", subjectVertical: "Minor" },
  { id: "s7", courseCode: "TYBBA-CA-2019", subjectCode: "CA-501", name: "Cyber Security & Digital Forensics", componentType: "THEORY", maxMarks: 70, passingMarks: 28, classCode: "TYBSC-CS-A", departmentCode: "COMP", semester: "Semester V", subjectType: "Theory Paper", resultType: "Passing", credit: 3.0, subjectCategory: "Skill Enhancement (SEC)", subjectVertical: "Skill Enhancement Course (SEC)" },
  { id: "s8", courseCode: "FYBA", subjectCode: "11011", name: "Compulsory English", componentType: "THEORY", maxMarks: 70, passingMarks: 28, classCode: "F.Y.B.A", departmentCode: "ARTS", semester: "Semester I", subjectType: "Theory Paper", resultType: "Passing", credit: 3.0, subjectCategory: "Compulsory", subjectVertical: "Ability Enhancement Course (AEC)" },
  { id: "s9", courseCode: "FYBA", subjectCode: "11151", name: "Introduction to Sociology (G-1)", componentType: "THEORY", maxMarks: 70, passingMarks: 28, classCode: "F.Y.B.A", departmentCode: "ARTS", semester: "Semester I", subjectType: "Theory Paper", resultType: "Passing", credit: 3.0, subjectCategory: "Major Core", subjectVertical: "Major Core" },
];

export const SAMPLE_ROOMS: ClassroomCapacity[] = [
  { id: "r1", roomNumber: "Hall-101", building: "Main Science Wing (Ground Floor)", benchCount: 20, studentsPerBench: 2 },
  { id: "r2", roomNumber: "Hall-102", building: "Main Science Wing (Ground Floor)", benchCount: 20, studentsPerBench: 2 },
  { id: "r3", roomNumber: "Hall-103", building: "Main Science Wing (First Floor)", benchCount: 15, studentsPerBench: 2 },
  { id: "r4", roomNumber: "Hall-201", building: "Commerce Wing (First Floor)", benchCount: 25, studentsPerBench: 2 },
  { id: "r5", roomNumber: "Hall-202", building: "Commerce Wing (First Floor)", benchCount: 25, studentsPerBench: 2 },
  { id: "r6", roomNumber: "Hall-203", building: "Arts Wing (Second Floor)", benchCount: 20, studentsPerBench: 2 },
];

export const SAMPLE_STAFF: MasterStaff[] = [
  // Administrative & Heads
  { id: "st-prin", employeeCode: "ADM-001", fullName: "Demo Principal", designation: "Principal & Chief Conductor", department: "Administration", phone: "9000000000", dutyCount: 5, isAvailable: true, category: "ADMINISTRATIVE" },
  { id: "st-ceo", employeeCode: "ADM-002", fullName: "Demo CEO", designation: "College Examination Officer (CEO)", department: "Examination Cell", phone: "9000000000", dutyCount: 5, isAvailable: true, category: "ADMINISTRATIVE" },

  // External University Appointee Senior Supervisor
  { id: "st-ext", employeeCode: "EXT-801", fullName: "Demo External Supervisor", designation: "External Senior Supervisor", department: "Savitribai Phule Pune University University Appointee", phone: "9000000000", dutyCount: 4, isAvailable: true, category: "TEACHING", isExternal: true, collegeName: "Arts, Commerce & Science College, Narayangaon" },

  // Internal Teaching Faculty (Sr. / Jr. Supervisors)
  { id: "st1", employeeCode: "FAC-014", fullName: "Demo Faculty 1", designation: "Associate Professor", department: "Chemistry", phone: "9000000000", dutyCount: 4, isAvailable: true, category: "TEACHING" },
  { id: "st2", employeeCode: "FAC-028", fullName: "Demo Faculty 2", designation: "Assistant Professor", department: "Computer Science", phone: "9000000000", dutyCount: 4, isAvailable: true, category: "TEACHING" },
  { id: "st3", employeeCode: "FAC-031", fullName: "Demo Faculty 3", designation: "Assistant Professor", department: "Commerce", phone: "9000000000", dutyCount: 3, isAvailable: true, category: "TEACHING" },
  { id: "st4", employeeCode: "FAC-045", fullName: "Demo Faculty 4", designation: "Assistant Professor", department: "English", phone: "9000000000", dutyCount: 3, isAvailable: true, category: "TEACHING" },
  { id: "st5", employeeCode: "FAC-052", fullName: "Demo Faculty 5", designation: "Assistant Professor", department: "Physics", phone: "9000000000", dutyCount: 4, isAvailable: true, category: "TEACHING" },
  { id: "st6", employeeCode: "FAC-060", fullName: "Demo Faculty 6", designation: "Assistant Professor", department: "Mathematics", phone: "9000000000", dutyCount: 3, isAvailable: true, category: "TEACHING" },
  { id: "st7", employeeCode: "FAC-072", fullName: "Demo Faculty 7", designation: "Assistant Professor", department: "Economics", phone: "9000000000", dutyCount: 2, isAvailable: true, category: "TEACHING" },
  { id: "st8", employeeCode: "FAC-085", fullName: "Demo Faculty 8", designation: "Assistant Professor", department: "Botany", phone: "9000000000", dutyCount: 3, isAvailable: true, category: "TEACHING" },

  // Non-Teaching Examination Staff (Clerks, Peons, Sweepers)
  { id: "st-clk1", employeeCode: "NT-101", fullName: "Demo Clerk 1", designation: "Senior Clerk (Exam Dispatch)", department: "Examination Section", phone: "9000000000", dutyCount: 5, isAvailable: true, category: "NON_TEACHING" },
  { id: "st-clk2", employeeCode: "NT-102", fullName: "Demo Clerk 2", designation: "Junior Clerk (Data Entry)", department: "Administrative Office", phone: "9000000000", dutyCount: 4, isAvailable: true, category: "NON_TEACHING" },
  { id: "st-peon1", employeeCode: "NT-201", fullName: "Demo Peon 1", designation: "Peon (Answer Book Distribution)", department: "Support Staff", phone: "9000000000", dutyCount: 5, isAvailable: true, category: "NON_TEACHING" },
  { id: "st-peon2", employeeCode: "NT-202", fullName: "Demo Peon 2", designation: "Waterman / Hall Attendant", department: "Support Staff", phone: "9000000000", dutyCount: 5, isAvailable: true, category: "NON_TEACHING" },
  { id: "st-swp1", employeeCode: "NT-301", fullName: "Demo Housekeeping 1", designation: "Sweeper (Sanitization & Cleaning)", department: "Housekeeping", phone: "9000000000", dutyCount: 5, isAvailable: true, category: "NON_TEACHING" },
];

export const SPPU_DEFAULT_REMUNERATION_RATES: RemunerationRateMaster[] = [
  {
    id: "rate-1",
    roleCode: "CENTER_INCHARGE",
    roleTitle: "Center In-Charge / Principal",
    category: "ADMINISTRATIVE",
    sessionRate: 300,
    dailyAllowanceDA: 0,
    travelAllowanceTA: 0,
    circularReference: "Savitribai Phule Pune University Circular Ref. 125/2019-20 (Item 4.1)",
    dutyBasis: "PER_DAY",
  },
  {
    id: "rate-2",
    roleCode: "CEO",
    roleTitle: "College Examination Officer (CEO)",
    category: "ADMINISTRATIVE",
    sessionRate: 250,
    dailyAllowanceDA: 0,
    travelAllowanceTA: 0,
    circularReference: "Savitribai Phule Pune University Circular Ref. 125/2019-20 (Item 4.2)",
    dutyBasis: "PER_DAY",
  },
  {
    id: "rate-3",
    roleCode: "SENIOR_SUPERVISOR_EXT",
    roleTitle: "Senior Supervisor (External University Appointee)",
    category: "TEACHING",
    sessionRate: 250,
    dailyAllowanceDA: 150,
    travelAllowanceTA: 150,
    circularReference: "Savitribai Phule Pune University Circular Ref. 125/2019-20 & TA/DA Circular",
    dutyBasis: "PER_SESSION",
  },
  {
    id: "rate-4",
    roleCode: "SENIOR_SUPERVISOR_INT",
    roleTitle: "Senior Supervisor (Internal College Faculty)",
    category: "TEACHING",
    sessionRate: 200,
    dailyAllowanceDA: 0,
    travelAllowanceTA: 0,
    circularReference: "Savitribai Phule Pune University Circular Ref. 125/2019-20 (Item 4.3)",
    dutyBasis: "PER_SESSION",
  },
  {
    id: "rate-5",
    roleCode: "JUNIOR_SUPERVISOR",
    roleTitle: "Junior Supervisor (Block Invigilator - 30/40 Candidates)",
    category: "TEACHING",
    sessionRate: 150,
    dailyAllowanceDA: 0,
    travelAllowanceTA: 0,
    circularReference: "Savitribai Phule Pune University Circular Ref. 125/2019-20 (Item 4.4)",
    dutyBasis: "PER_SESSION",
  },
  {
    id: "rate-6",
    roleCode: "RELIEVER",
    roleTitle: "Reliever Supervisor (1 for every 5 Blocks)",
    category: "TEACHING",
    sessionRate: 125,
    dailyAllowanceDA: 0,
    travelAllowanceTA: 0,
    circularReference: "Savitribai Phule Pune University Circular Ref. 125/2019-20 (Item 4.5)",
    dutyBasis: "PER_SESSION",
  },
  {
    id: "rate-7",
    roleCode: "EXAM_CLERK",
    roleTitle: "Examination Clerk / Dispatch Assistant",
    category: "NON_TEACHING",
    sessionRate: 90,
    dailyAllowanceDA: 0,
    travelAllowanceTA: 0,
    circularReference: "Savitribai Phule Pune University Circular Ref. 125/2019-20 (Item 4.6)",
    dutyBasis: "PER_SESSION",
  },
  {
    id: "rate-8",
    roleCode: "WATERMAN_PEON",
    roleTitle: "Waterman / Peon / Attendant (Answer Book Mover)",
    category: "NON_TEACHING",
    sessionRate: 60,
    dailyAllowanceDA: 0,
    travelAllowanceTA: 0,
    circularReference: "Savitribai Phule Pune University Circular Ref. 125/2019-20 (Item 4.7)",
    dutyBasis: "PER_SESSION",
  },
  {
    id: "rate-9",
    roleCode: "SWEEPER",
    roleTitle: "Sweeper (Block Sanitization & Floor Cleaning)",
    category: "NON_TEACHING",
    sessionRate: 50,
    dailyAllowanceDA: 0,
    travelAllowanceTA: 0,
    circularReference: "Savitribai Phule Pune University Circular Ref. 125/2019-20 (Item 4.8)",
    dutyBasis: "PER_SESSION",
  },
];

export function generateSampleDuties(): DutyAssignmentRecord[] {
  return [
    {
      id: "duty-1",
      examDate: "2026-11-20",
      slot: "MORNING (10:00 - 13:00)",
      role: "CENTER_INCHARGE",
      staffId: "st-prin",
      staffName: "Demo Principal",
      employeeCode: "ADM-001",
      department: "Administration",
      attendanceStatus: "REPORTED",
    },
    {
      id: "duty-2",
      examDate: "2026-11-20",
      slot: "MORNING (10:00 - 13:00)",
      role: "CEO",
      staffId: "st-ceo",
      staffName: "Demo CEO",
      employeeCode: "ADM-002",
      department: "Examination Cell",
      attendanceStatus: "REPORTED",
    },
    {
      id: "duty-3",
      examDate: "2026-11-20",
      slot: "MORNING (10:00 - 13:00)",
      role: "SENIOR_SUPERVISOR_EXT",
      staffId: "st-ext",
      staffName: "Demo External Supervisor",
      employeeCode: "EXT-801",
      department: "Savitribai Phule Pune University Appointee",
      isExternal: true,
      externalCollegeName: "ACS College, Narayangaon",
      taClaimed: 150,
      daClaimed: 150,
      attendanceStatus: "REPORTED",
    },
    {
      id: "duty-4",
      examDate: "2026-11-20",
      slot: "MORNING (10:00 - 13:00)",
      role: "SENIOR_SUPERVISOR_INT",
      staffId: "st1",
      staffName: "Demo Faculty 1",
      employeeCode: "FAC-014",
      department: "Chemistry",
      attendanceStatus: "REPORTED",
    },
    {
      id: "duty-5",
      examDate: "2026-11-20",
      slot: "MORNING (10:00 - 13:00)",
      role: "JUNIOR_SUPERVISOR",
      staffId: "st2",
      staffName: "Demo Faculty 2",
      employeeCode: "FAC-028",
      department: "Computer Science",
      assignedBlockNumber: 1,
      assignedRoomNumber: "Hall-101",
      attendanceStatus: "REPORTED",
    },
    {
      id: "duty-6",
      examDate: "2026-11-20",
      slot: "MORNING (10:00 - 13:00)",
      role: "JUNIOR_SUPERVISOR",
      staffId: "st3",
      staffName: "Demo Faculty 3",
      employeeCode: "FAC-031",
      department: "Commerce",
      assignedBlockNumber: 2,
      assignedRoomNumber: "Hall-102",
      attendanceStatus: "REPORTED",
    },
    {
      id: "duty-7",
      examDate: "2026-11-20",
      slot: "MORNING (10:00 - 13:00)",
      role: "JUNIOR_SUPERVISOR",
      staffId: "st5",
      staffName: "Demo Faculty 5",
      employeeCode: "FAC-052",
      department: "Physics",
      assignedBlockNumber: 3,
      assignedRoomNumber: "Hall-103",
      attendanceStatus: "REPORTED",
    },
    {
      id: "duty-8",
      examDate: "2026-11-20",
      slot: "MORNING (10:00 - 13:00)",
      role: "JUNIOR_SUPERVISOR",
      staffId: "st6",
      staffName: "Demo Faculty 6",
      employeeCode: "FAC-060",
      department: "Mathematics",
      assignedBlockNumber: 4,
      assignedRoomNumber: "Hall-201",
      attendanceStatus: "REPORTED",
    },
    {
      id: "duty-9",
      examDate: "2026-11-20",
      slot: "MORNING (10:00 - 13:00)",
      role: "RELIEVER",
      staffId: "st4",
      staffName: "Demo Faculty 4",
      employeeCode: "FAC-045",
      department: "English",
      assignedRoomNumber: "Floors 1 & 2 (Blocks 1-4)",
      attendanceStatus: "REPORTED",
    },
    {
      id: "duty-10",
      examDate: "2026-11-20",
      slot: "MORNING (10:00 - 13:00)",
      role: "EXAM_CLERK",
      staffId: "st-clk1",
      staffName: "Demo Clerk 1",
      employeeCode: "NT-101",
      department: "Examination Section",
      attendanceStatus: "REPORTED",
    },
    {
      id: "duty-11",
      examDate: "2026-11-20",
      slot: "MORNING (10:00 - 13:00)",
      role: "WATERMAN_PEON",
      staffId: "st-peon1",
      staffName: "Demo Peon 1",
      employeeCode: "NT-201",
      department: "Support Staff",
      attendanceStatus: "REPORTED",
    },
    {
      id: "duty-12",
      examDate: "2026-11-20",
      slot: "MORNING (10:00 - 13:00)",
      role: "SWEEPER",
      staffId: "st-swp1",
      staffName: "Demo Housekeeping 1",
      employeeCode: "NT-301",
      department: "Housekeeping",
      attendanceStatus: "REPORTED",
    },
  ];
}

export const SAMPLE_INVENTORY: InventoryRecord[] = [
  { id: "inv1", itemType: "32-Page Main Answer Book (Savitribai Phule Pune University)", description: "Standard Savitribai Phule Pune University Theory booklet with OMR bar & serial", openingStock: 5000, issuedToday: 180, used: 172, spoiled: 2, balanceStock: 4818 },
  { id: "inv2", itemType: "24-Page Main Answer Book (Savitribai Phule Pune University)", description: "B.A. / B.Com non-mathematical theory exams", openingStock: 4000, issuedToday: 120, used: 118, spoiled: 0, balanceStock: 3880 },
  { id: "inv4", itemType: "Savitribai Phule Pune University Barcode Stickers (Identity Mask)", description: "Uni-directional Barcode serial sticker per student", openingStock: 5000, issuedToday: 300, used: 290, spoiled: 2, balanceStock: 4698 },
  { id: "inv5", itemType: "Savitribai Phule Pune University Hollow Craft Stickers (Black)", description: "Security holographic sticker pasted over barcode", openingStock: 5000, issuedToday: 300, used: 290, spoiled: 1, balanceStock: 4699 },
];

/**
 * Universal Anti-Duplication Filter:
 * Ensures no duplicate students exist by PRN or Seat Number.
 * If duplicate is found, skips or merges seamlessly.
 */
/**
 * Removes duplicate candidate rows while keeping multi-paper enrollment intact.
 *
 * IMPORTANT: A single Savitribai Phule Pune University candidate appears once PER PAPER (same PRN + same seat
 * number for every subject they appear for). Deduplicating on PRN/seat alone
 * therefore silently discarded a student's other papers — so uniqueness is
 * enforced on the (Seat Number, Subject) pair instead.
 */
export function deduplicateCandidates(candidates: StudentCandidate[]): {
  clean: StudentCandidate[];
  duplicateCount: number;
} {
  const seen = new Set<string>();
  const clean: StudentCandidate[] = [];
  let duplicateCount = 0;

  const keyOf = (c: StudentCandidate): string => {
    const seat = safeUpper(c.seatNumber);
    const prn = safeStr(c.prnNumber);
    const subject = safeUpper(c.subjectCode);
    // The PRN number is the permanent identifier (the seat slot holds it too),
    // so it takes precedence; fall back to the seat slot only when absent.
    return prn ? `PRN:${prn}|SUB:${subject}` : `SEAT:${seat}|SUB:${subject}`;
  };

  for (const c of candidates) {
    const key = keyOf(c);
    if (seen.has(key)) {
      duplicateCount++;
      continue; // Skip duplicate to maintain Single Source of Truth
    }
    seen.add(key);
    clean.push(c);
  }

  return { clean, duplicateCount };
}

export function generateSampleStudents(): StudentCandidate[] {
  const students: StudentCandidate[] = [];

  // TYBSc CS Students (CS-351)
  const bscNames = [
    "SHINDE ADITYA RAMESH", "JADHAV PRIYANKA SUNIL", "PAWAR SNEHAL DINKAR",
    "GHODE AKSHAY VISHNU", "TAMBE ROHAN SANTOSH", "KADAM POOJA SANJAY",
    "DESHMUKH OMKAR ANIL", "WAGH TEJAS DNYANESHWAR", "CHAVAN RUTUJA ASHOK",
    "BORHADE SAGAR BALASAHEB", "DHUMAL NEHA DILIP", "GAIKWAD SURAJ SUBHASH",
    "KALE VAISHNAVI SUNIL", "AUTI ANIKET MARUTI", "KANDEKAR SWAPNIL KISAN",
    "LOHAR PRIYA PRAKASH", "MUNDE ABHIJEET VIKRAM", "NIKAM SAKSHI BHAGWAN",
    "RAUT PRANAV RAMDAS", "SANGLE DIKSHA POPAT", "SHELKE HARSHAL SURESH",
    "SHIRORE MAYUR KASHINATH", "SURVE ANIKET RAJENDRA", "UNDE SHITAL DATTATRAY"
  ];

  bscNames.forEach((name, i) => {
    students.push({
      registrationId: `reg-bsc-${i + 1}`,
      // PRN hi seat number hai (Savitribai Phule Pune University rule) — dono ek hi value rakhe hain.
      seatNumber: `120210${400 + i}`,
      prnNumber: `120210${400 + i}`,
      studentName: name,
      courseCode: "TYBSc CS",
      classCode: "TYBSC-CS-A",
      subjectCode: "CS-351",
      subjectName: "Operating Systems - I",
    });
  });

  // TYBCom Students (BC-301)
  const bcomNames = [
    "KALE PRATIK DATTATRAY", "THORAT ROHIT SANJAY", "MORE GANESH VILAS",
    "SHETE MAYUR GORAKH", "BANKAR ANKITA POPAT", "BIDVE VISHAL SOMNATH",
    "CHAUDHARI SHUBHAM TUKARAM", "DOKE POONAM CHANDRAKANT", "EKHANDE PRAVIN DILIP",
    "FUND NITIN BABAN", "GORE SHWETA SHIVAJI", "HULAWALE AMIT MOHAN",
    "INGALE MONIKA ARUN", "JOGDAND SURAJ RAMESH", "KAPASE KOMAL BALU",
    "LANDE TUSHAR SANTOSH", "MHASKE MANISHA SHIVAJI", "NAWALE SUMIT ANIL",
    "PANMAND PRAJAKTA DEVIDAS", "RAKSHE KARTIK SURESH", "SABLE AKASH DAGADU",
    "TAMHANE SNEHA SHARAD", "UBALE RAHUL BABASAHEB", "WAKCHAURE POOJA KISAN"
  ];

  bcomNames.forEach((name, i) => {
    students.push({
      registrationId: `reg-bcom-${i + 1}`,
      // PRN hi seat number hai (Savitribai Phule Pune University rule) — dono ek hi value rakhe hain.
      seatNumber: `120210${500 + i}`,
      prnNumber: `120210${500 + i}`,
      studentName: name,
      courseCode: "TYBCom",
      classCode: "TYBCOM-A",
      subjectCode: "BC-301",
      subjectName: "Business Regulatory Framework",
    });
  });

  return deduplicateCandidates(students).clean;
}

export function generateSamplePracticalMarks(): PracticalMarkRecord[] {
  const students = generateSampleStudents().slice(0, 16);
  return students.map((s, idx) => ({
    seatNo: s.seatNumber,
    prnNumber: s.prnNumber,
    studentName: s.studentName,
    batch: idx < 8 ? "Batch A1" : "Batch A2",
    subjectCode: "CS-357 (Lab OS)",
    internalTest: Math.min(15, Math.floor(10 + Math.random() * 5)),
    practicalExam: Math.min(35, Math.floor(22 + Math.random() * 13)),
    total: 0,
    isLocked: idx < 8,
  })).map(r => ({ ...r, total: r.internalTest + r.practicalExam }));
}

// Savitribai Phule Pune University Multi-Course Consolidated Examination Timetable Schedule
/**
 * Savitribai Phule Pune University "College Summary Statement" — subject-wise candidate count received from
 * the university (SharePoint: College Summary Statements & Students Seating
 * Arrangement). Reconciled against locally registered candidates.
 */
export interface PaperSummaryRecord {
  subjectCode: string;
  subjectName: string;
  universityCount: number;
  /** Comma separated seat numbers, if provided by Savitribai Phule Pune University */
  seatNumbers?: string;
  importedAt: string;
}

/**
 * Result record imported from Savitribai Phule Pune University result sheets (onlineresults.unipune.ac.in /
 * pass lists). result: PASS | FAIL | ABSENT | raw university value.
 */
export interface ExamResultRecord {
  prnNumber: string;
  seatNumber: string;
  studentName: string;
  result: string;
  /** Total marks / SGPA kept as string for flexibility */
  totalMarks: string;
  /** Date the college recorded this result (inward register). Savitribai Phule Pune University decides
   * the result — this date only tracks when the copy reached us. */
  receivedDate?: string;
}

/**
 * Exam grievance raised by a student — the college publishes a grievance form
 * (www.bjcollegeale.com/exam_grievance.php) and the exam cell must resolve it
 * within 15 days of receipt.
 */
/**
 * Goods inwarded from the university (Savitribai Phule Pune University Godown / Examination Department) —
 * answer sheets and security barcodes received at the college strong room.
 */
export interface StockReceiptRecord {
  id: string;
  receiptDate: string;
  itemType: string;
  quantity: number;
  serialFrom?: string;
  serialTo?: string;
  /** Savitribai Phule Pune University Godown / University Examination Dept / Central Office / Other */
  source: string;
  /** University challan / receipt / bill number */
  receiptNo: string;
  vehicleNo?: string;
  receivedBy: string;
  remarks?: string;
}

/**
 * Stationary handed over to staff at exam time — who received how many
 * answer sheets / barcodes for which block, and what came back unused.
 */
export interface StockIssueRecord {
  id: string;
  issueDate: string;
  examDate: string;
  slot: string;
  itemType: string;
  quantity: number;
  serialFrom?: string;
  serialTo?: string;
  blockNumber?: number;
  roomNumber?: string;
  /** Person receiving the stock (supervisor / clerk / peon) */
  issuedToName: string;
  issuedToCode?: string;
  issuedToRole?: string;
  /** Person issuing from the strong room */
  issuedBy: string;
  returnedQuantity?: number;
  returnedDate?: string;
  remarks?: string;
}

/**
 * Examination order issued by the college and signed by the Principal /
 * Chief Conductor. The exam cell cannot function without these signed orders
 * (duty, seating, strong room, result, copy case), so they are drafted from
 * live data and kept on record.
 */
export type ExamOrderType =
  | "DUTY"
  | "SEATING"
  | "STRONG_ROOM"
  | "RESULT"
  | "UNFAIR_MEANS"
  | "REVALUATION";

/**
 * An examination CYCLE (phase). A winter/summer session runs about three
 * months and is split into cycles of roughly 10-12 days. Fresh orders must be
 * issued at the start of every cycle, so orders belong to a cycle — not merely
 * to the academic year.
 */
export interface ExamCycle {
  id: string;
  /** e.g. "Phase 1" */
  name: string;
  sessionName: string;
  startDate: string;
  endDate: string;
  note?: string;
}

export interface ExamOrderRecord {
  id: string;
  /** e.g. BJCA/EX/2026-27/P1/004 */
  orderNo: string;
  orderType: ExamOrderType;
  orderDate: string;
  academicYear: string;
  /** Exam cycle (10-12 day phase) this order belongs to */
  cycleId?: string;
  cycleName?: string;
  cycleRange?: string;
  /** Issued to a SINGLE person — duty orders are issued individually */
  issuedToName?: string;
  issuedToCode?: string;
  issuedToRole?: string;
  /** Individual duty particulars printed on the order */
  dutyDetails?: {
    examDate: string;
    slot: string;
    blockNumber?: number;
    roomNumber?: string;
  }[];
  /** e.g. Winter Session (Oct/Nov 2026) */
  sessionName: string;
  /** Short title printed on the order */
  subject: string;
  /** Order text — auto-drafted from live data, fully editable */
  body: string;
  /** Principal / Chief Conductor */
  issuedBy: string;
  countersignedBy?: string;
  status: "DRAFT" | "ISSUED";
  createdAt: string;
}

export interface ExamGrievanceRecord {
  id: string;
  prnNumber: string;
  seatNumber?: string;
  studentName: string;
  faculty: string;
  year: string;
  category:
    | "MARKS_MISMATCH"
    | "HALL_TICKET"
    | "ABSENT_MARKING"
    | "PAPER_ISSUE"
    | "REVALUATION_INFO"
    | "OTHER";
  description: string;
  receivedDate: string;
  status: "OPEN" | "IN_PROGRESS" | "RESOLVED" | "REJECTED";
  assignedTo?: string;
  resolutionNote?: string;
  resolvedDate?: string;
}

/** Savitribai Phule Pune University photocopy / revaluation form inwarded at the college. */
export interface RevaluationRecord {
  id: string;
  prnNumber: string;
  seatNumber?: string;
  studentName: string;
  subjectCode: string;
  formType: "PHOTOCOPY" | "REVALUATION" | "BOTH";
  formNumber?: string;
  amountPaid: number;
  inwardDate: string;
  status: "INWARDED" | "SENT_TO_UNIVERSITY" | "RESULT_AWAITED" | "RETURNED";
  resultDate?: string;
  remarks?: string;
}

/** Unfair means / copy case under Savitribai Phule Pune University Ordinance 0.259. */
export interface UnfairMeansCase {
  id: string;
  prnNumber: string;
  seatNumber?: string;
  studentName: string;
  subjectCode: string;
  blockNumber?: number;
  examDate: string;
  slot: string;
  nature: "COPYING" | "SMUGGLING" | "IMPERSONATION" | "OTHER";
  reportedBy: string;
  actionTaken: string;
  referenceNo: string;
  reportedDate: string;
  status: "REPORTED" | "INQUIRY" | "FORWARDED_TO_UNIVERSITY" | "CLOSED";
}

/**
 * Audit trail entry — who changed what, when.
 * Recorded by the app itself on every mutation of a register.
 */
export interface AuditRecord {
  id: string;
  /** ISO timestamp of the change. */
  timestamp: string;
  /** User who made the change (single-operator build: the exam clerk). */
  user: string;
  role: string;
  action: "CREATE" | "UPDATE" | "DELETE" | "IMPORT" | "EXPORT" | "RESTORE";
  /** Collection the change belongs to, e.g. "students", "grievances". */
  entity: string;
  /** Record id when the change targets one row. */
  entityId?: string;
  /** Human summary, e.g. "Candidate Shinde Aditya (PRN 1202100450)". */
  summary: string;
  /** Optional snapshot of the changed record before/after (global audit). */
  before?: unknown;
  after?: unknown;
}

/** Built-in demonstrator profile (single-operator build). */
export const AUDIT_USER = "Demo Clerk";
export const AUDIT_ROLE = "Exam Clerk";

export interface ExamScheduleEntry {
  id: string;
  examDate: string;
  slot: DailySlotType;
  courseCode: string;
  classCode?: string;
  subjectCode: string;
  subjectName: string;
  timeRange?: string;
  pattern?: string;
  sem?: string;
  dayOfWeek?: string;
  qpdCode?: string;
  expectedStudents: number;
  actualEnrolled?: number;
  academicYear?: string;
  sessionName?: string;
}

export const SAMPLE_EXAM_TIMETABLE: ExamScheduleEntry[] = [
  // --- REAL Savitribai Phule Pune University MARCH/APRIL 2024 COMBINED MORNING TIMETABLE (BJ College Ale) ---
  {
    id: "tt-sppu-m-01",
    examDate: "2024-04-23",
    dayOfWeek: "TUESDAY",
    slot: "MORNING (10:00 - 13:00)",
    timeRange: "10.00am to 12.00pm",
    courseCode: "B.SC.",
    pattern: "2019",
    sem: "VI",
    subjectCode: "36131",
    subjectName: "CH-601 PHYSICAL CHEMISTRY -II",
    expectedStudents: 54,
    actualEnrolled: 54,
    academicYear: "2023-2024",
    sessionName: "Summer Session (Mar/Apr)",
  },
  {
    id: "tt-sppu-m-02",
    examDate: "2024-04-23",
    dayOfWeek: "TUESDAY",
    slot: "MORNING (10:00 - 13:00)",
    timeRange: "10.00am to 12.00pm",
    courseCode: "B.SC.",
    pattern: "2019",
    sem: "VI",
    subjectCode: "36121",
    subjectName: "PHY-361 SOLID STATE PHYSICS",
    expectedStudents: 2,
    actualEnrolled: 2,
    academicYear: "2023-2024",
    sessionName: "Summer Session (Mar/Apr)",
  },
  {
    id: "tt-sppu-m-03",
    examDate: "2024-04-23",
    dayOfWeek: "TUESDAY",
    slot: "MORNING (10:00 - 13:00)",
    timeRange: "10.00am to 12.00pm",
    courseCode: "B.SC. (COMP)",
    pattern: "2019",
    sem: "VI",
    subjectCode: "36121",
    subjectName: "CS 361 OPERATING SYSTEMS -II",
    expectedStudents: 49,
    actualEnrolled: 49,
    academicYear: "2023-2024",
    sessionName: "Summer Session (Mar/Apr)",
  },
  {
    id: "tt-sppu-m-04",
    examDate: "2024-04-23",
    dayOfWeek: "TUESDAY",
    slot: "MORNING (10:00 - 13:00)",
    timeRange: "10.00am to 12.30pm",
    courseCode: "B.A.",
    pattern: "2019",
    sem: "VI",
    subjectCode: "36001",
    subjectName: "COMPULSORY ENGLISH",
    expectedStudents: 103,
    actualEnrolled: 103,
    academicYear: "2023-2024",
    sessionName: "Summer Session (Mar/Apr)",
  },
  {
    id: "tt-sppu-m-05",
    examDate: "2024-04-23",
    dayOfWeek: "TUESDAY",
    slot: "MORNING (10:00 - 13:00)",
    timeRange: "10.00am to 12.30pm",
    courseCode: "B.COM.",
    pattern: "2019",
    sem: "VI",
    subjectCode: "361",
    subjectName: "(361) BUSINESS REGULATORY FRAMEWORK - II",
    expectedStudents: 289,
    actualEnrolled: 289,
    academicYear: "2023-2024",
    sessionName: "Summer Session (Mar/Apr)",
  },
  // Day 2 Morning: 2024-04-24
  {
    id: "tt-sppu-m-06",
    examDate: "2024-04-24",
    dayOfWeek: "WEDNESDAY",
    slot: "MORNING (10:00 - 13:00)",
    timeRange: "10.00am to 12.00pm",
    courseCode: "B.SC.",
    pattern: "2019",
    sem: "VI",
    subjectCode: "36132",
    subjectName: "CH-602 PHYSICAL CHEMISTRY -III",
    expectedStudents: 55,
    actualEnrolled: 55,
    academicYear: "2023-2024",
    sessionName: "Summer Session (Mar/Apr)",
  },
  {
    id: "tt-sppu-m-07",
    examDate: "2024-04-24",
    dayOfWeek: "WEDNESDAY",
    slot: "MORNING (10:00 - 13:00)",
    timeRange: "10.00am to 12.00pm",
    courseCode: "B.SC.",
    pattern: "2019",
    sem: "VI",
    subjectCode: "36122",
    subjectName: "PHY-362 QUANTUM MECHANICS",
    expectedStudents: 2,
    actualEnrolled: 2,
    academicYear: "2023-2024",
    sessionName: "Summer Session (Mar/Apr)",
  },
  {
    id: "tt-sppu-m-08",
    examDate: "2024-04-24",
    dayOfWeek: "WEDNESDAY",
    slot: "MORNING (10:00 - 13:00)",
    timeRange: "10.00am to 12.00pm",
    courseCode: "B.SC. (COMP)",
    pattern: "2019",
    sem: "VI",
    subjectCode: "36122",
    subjectName: "CS 362 SOFTWARE TESTING",
    expectedStudents: 49,
    actualEnrolled: 49,
    academicYear: "2023-2024",
    sessionName: "Summer Session (Mar/Apr)",
  },
  {
    id: "tt-sppu-m-09",
    examDate: "2024-04-24",
    dayOfWeek: "WEDNESDAY",
    slot: "MORNING (10:00 - 13:00)",
    timeRange: "10.00am to 12.30pm",
    courseCode: "B.B.A. CA",
    pattern: "2019",
    sem: "V",
    subjectCode: "502-CA",
    subjectName: "502-CA OOSE",
    expectedStudents: 1,
    actualEnrolled: 1,
    academicYear: "2023-2024",
    sessionName: "Summer Session (Mar/Apr)",
  },
  {
    id: "tt-sppu-m-10",
    examDate: "2024-04-24",
    dayOfWeek: "WEDNESDAY",
    slot: "MORNING (10:00 - 13:00)",
    timeRange: "10.00am to 12.30pm",
    courseCode: "B.A.",
    pattern: "2019",
    sem: "VI",
    subjectCode: "36021",
    subjectName: "DSE-1D MADHYAYUGIN MARATHI VANGAMAYACHA STHUL ITIHAS :A.D.16",
    expectedStudents: 21,
    actualEnrolled: 21,
    academicYear: "2023-2024",
    sessionName: "Summer Session (Mar/Apr)",
  },
  {
    id: "tt-sppu-m-11",
    examDate: "2024-04-24",
    dayOfWeek: "WEDNESDAY",
    slot: "MORNING (10:00 - 13:00)",
    timeRange: "10.00am to 12.30pm",
    courseCode: "B.A.",
    pattern: "2019",
    sem: "VI",
    subjectCode: "36171",
    subjectName: "DSE-1D APPLIED HISTORY",
    expectedStudents: 30,
    actualEnrolled: 30,
    academicYear: "2023-2024",
    sessionName: "Summer Session (Mar/Apr)",
  },
  {
    id: "tt-sppu-m-12",
    examDate: "2024-04-24",
    dayOfWeek: "WEDNESDAY",
    slot: "MORNING (10:00 - 13:00)",
    timeRange: "10.00am to 12.30pm",
    courseCode: "B.A.",
    pattern: "2019",
    sem: "VI",
    subjectCode: "36202",
    subjectName: "DSE-1D GG320(B) GEOGRAPHY OF RURAL DEVELOPMENT -II",
    expectedStudents: 27,
    actualEnrolled: 27,
    academicYear: "2023-2024",
    sessionName: "Summer Session (Mar/Apr)",
  },
  {
    id: "tt-sppu-m-13",
    examDate: "2024-04-24",
    dayOfWeek: "WEDNESDAY",
    slot: "MORNING (10:00 - 13:00)",
    timeRange: "10.00am to 12.30pm",
    courseCode: "B.A.",
    pattern: "2019",
    sem: "VI",
    subjectCode: "36331",
    subjectName: "DSE-1D APPRECIATING NOVEL",
    expectedStudents: 22,
    actualEnrolled: 22,
    academicYear: "2023-2024",
    sessionName: "Summer Session (Mar/Apr)",
  },
  {
    id: "tt-sppu-m-14",
    examDate: "2024-04-24",
    dayOfWeek: "WEDNESDAY",
    slot: "MORNING (10:00 - 13:00)",
    timeRange: "10.00am to 12.30pm",
    courseCode: "B.COM.",
    pattern: "2019",
    sem: "VI",
    subjectCode: "362",
    subjectName: "(362) ADVANCED ACCOUNTING -II",
    expectedStudents: 291,
    actualEnrolled: 291,
    academicYear: "2023-2024",
    sessionName: "Summer Session (Mar/Apr)",
  },

  // --- REAL Savitribai Phule Pune University MARCH/APRIL 2024 COMBINED AFTERNOON TIMETABLE (BJ College Ale) ---
  // Day 1 Afternoon: 2024-04-23
  {
    id: "tt-sppu-a-01",
    examDate: "2024-04-23",
    dayOfWeek: "TUESDAY",
    slot: "AFTERNOON (14:00 - 17:00)",
    timeRange: "02.00pm to 04.00pm",
    courseCode: "B.SC.",
    pattern: "2019",
    sem: "V",
    subjectCode: "35131",
    subjectName: "CH-501 PHYSICAL CHEMISTRY -I",
    expectedStudents: 22,
    actualEnrolled: 22,
    academicYear: "2023-2024",
    sessionName: "Summer Session (Mar/Apr)",
  },
  {
    id: "tt-sppu-a-02",
    examDate: "2024-04-23",
    dayOfWeek: "TUESDAY",
    slot: "AFTERNOON (14:00 - 17:00)",
    timeRange: "02.00pm to 04.30pm",
    courseCode: "B.B.A. CA",
    pattern: "2019",
    sem: "VI",
    subjectCode: "601-CA",
    subjectName: "601-CA RECENT TRENDS IN INFORMATION TECHNOLOGY",
    expectedStudents: 77,
    actualEnrolled: 77,
    academicYear: "2023-2024",
    sessionName: "Summer Session (Mar/Apr)",
  },
  {
    id: "tt-sppu-a-03",
    examDate: "2024-04-23",
    dayOfWeek: "TUESDAY",
    slot: "AFTERNOON (14:00 - 17:00)",
    timeRange: "02.00pm to 04.30pm",
    courseCode: "B.A.",
    pattern: "2019",
    sem: "IV",
    subjectCode: "24001",
    subjectName: "COMPULSORY ENGLISH",
    expectedStudents: 85,
    actualEnrolled: 85,
    academicYear: "2023-2024",
    sessionName: "Summer Session (Mar/Apr)",
  },
  {
    id: "tt-sppu-a-04",
    examDate: "2024-04-23",
    dayOfWeek: "TUESDAY",
    slot: "AFTERNOON (14:00 - 17:00)",
    timeRange: "02.00pm to 04.30pm",
    courseCode: "B.COM.",
    pattern: "2019",
    sem: "V",
    subjectCode: "351",
    subjectName: "(351) BUSINESS REGULATORY FRAMEWORK -I",
    expectedStudents: 16,
    actualEnrolled: 16,
    academicYear: "2023-2024",
    sessionName: "Summer Session (Mar/Apr)",
  },

  // Day 2 Afternoon: 2024-04-24
  {
    id: "tt-sppu-a-05",
    examDate: "2024-04-24",
    dayOfWeek: "WEDNESDAY",
    slot: "AFTERNOON (14:00 - 17:00)",
    timeRange: "02.00pm to 04.00pm",
    courseCode: "B.SC.",
    pattern: "2019",
    sem: "V",
    subjectCode: "35132",
    subjectName: "CH-502 ANALYTICAL CHEMISTRY -I",
    expectedStudents: 3,
    actualEnrolled: 3,
    academicYear: "2023-2024",
    sessionName: "Summer Session (Mar/Apr)",
  },
  {
    id: "tt-sppu-a-06",
    examDate: "2024-04-24",
    dayOfWeek: "WEDNESDAY",
    slot: "AFTERNOON (14:00 - 17:00)",
    timeRange: "02.00pm to 04.30pm",
    courseCode: "B.A.",
    pattern: "2019",
    sem: "IV",
    subjectCode: "24011",
    subjectName: "MIL-2 NAVMADHYAME ANI SAMAJMADHYAMANSATHI MARATHI",
    expectedStudents: 76,
    actualEnrolled: 76,
    academicYear: "2023-2024",
    sessionName: "Summer Session (Mar/Apr)",
  },
  {
    id: "tt-sppu-a-07",
    examDate: "2024-04-24",
    dayOfWeek: "WEDNESDAY",
    slot: "AFTERNOON (14:00 - 17:00)",
    timeRange: "02.00pm to 04.30pm",
    courseCode: "B.B.A. CA",
    pattern: "2019",
    sem: "VI",
    subjectCode: "602-CA",
    subjectName: "602-CA SOFTWARE TESTING",
    expectedStudents: 78,
    actualEnrolled: 78,
    academicYear: "2023-2024",
    sessionName: "Summer Session (Mar/Apr)",
  },
  {
    id: "tt-sppu-a-08",
    examDate: "2024-04-24",
    dayOfWeek: "WEDNESDAY",
    slot: "AFTERNOON (14:00 - 17:00)",
    timeRange: "02.00pm to 04.30pm",
    courseCode: "B.COM.",
    pattern: "2019",
    sem: "V",
    subjectCode: "352",
    subjectName: "(352) ADVANCED ACCOUNTING -I",
    expectedStudents: 48,
    actualEnrolled: 48,
    academicYear: "2023-2024",
    sessionName: "Summer Session (Mar/Apr)",
  },

  // Day 3 Afternoon: 2024-04-25
  {
    id: "tt-sppu-a-09",
    examDate: "2024-04-25",
    dayOfWeek: "THURSDAY",
    slot: "AFTERNOON (14:00 - 17:00)",
    timeRange: "02.00pm to 04.00pm",
    courseCode: "B.SC.",
    pattern: "2019",
    sem: "V",
    subjectCode: "35134",
    subjectName: "CH-504 INORGANIC CHEMISTRY -I",
    expectedStudents: 1,
    actualEnrolled: 1,
    academicYear: "2023-2024",
    sessionName: "Summer Session (Mar/Apr)",
  },
  {
    id: "tt-sppu-a-10",
    examDate: "2024-04-25",
    dayOfWeek: "THURSDAY",
    slot: "AFTERNOON (14:00 - 17:00)",
    timeRange: "02.00pm to 04.30pm",
    courseCode: "B.B.A. CA",
    pattern: "2019",
    sem: "VI",
    subjectCode: "603-CA",
    subjectName: "603-CA ADVANCED JAVA",
    expectedStudents: 77,
    actualEnrolled: 77,
    academicYear: "2023-2024",
    sessionName: "Summer Session (Mar/Apr)",
  },
  {
    id: "tt-sppu-a-11",
    examDate: "2024-04-25",
    dayOfWeek: "THURSDAY",
    slot: "AFTERNOON (14:00 - 17:00)",
    timeRange: "02.00pm to 04.30pm",
    courseCode: "B.A.",
    pattern: "2019",
    sem: "IV",
    subjectCode: "24021",
    subjectName: "DSE-2B MADHYAYUGIN MARATHI SAHITYA: NIVDAK MADHYAYUGIN GADYA",
    expectedStudents: 17,
    actualEnrolled: 17,
    academicYear: "2023-2024",
    sessionName: "Summer Session (Mar/Apr)",
  },
  {
    id: "tt-sppu-a-12",
    examDate: "2024-04-25",
    dayOfWeek: "THURSDAY",
    slot: "AFTERNOON (14:00 - 17:00)",
    timeRange: "02.00pm to 04.30pm",
    courseCode: "B.A.",
    pattern: "2019",
    sem: "IV",
    subjectCode: "24171",
    subjectName: "DSE-1B MEDIEVAL INDIA- MUGHAL PERIOD",
    expectedStudents: 20,
    actualEnrolled: 20,
    academicYear: "2023-2024",
    sessionName: "Summer Session (Mar/Apr)",
  },
  {
    id: "tt-sppu-a-13",
    examDate: "2024-04-25",
    dayOfWeek: "THURSDAY",
    slot: "AFTERNOON (14:00 - 17:00)",
    timeRange: "02.00pm to 04.30pm",
    courseCode: "B.A.",
    pattern: "2019",
    sem: "IV",
    subjectCode: "24331",
    subjectName: "DSE-1B APPRECIATING DRAMA",
    expectedStudents: 24,
    actualEnrolled: 24,
    academicYear: "2023-2024",
    sessionName: "Summer Session (Mar/Apr)",
  },
  {
    id: "tt-sppu-a-14",
    examDate: "2024-04-25",
    dayOfWeek: "THURSDAY",
    slot: "AFTERNOON (14:00 - 17:00)",
    timeRange: "02.00pm to 04.30pm",
    courseCode: "B.COM.",
    pattern: "2019",
    sem: "V",
    subjectCode: "353A",
    subjectName: "(353A) INDIAN AND GLOBAL ECONOMIC DEVELOPMENT -I",
    expectedStudents: 15,
    actualEnrolled: 15,
    academicYear: "2023-2024",
    sessionName: "Summer Session (Mar/Apr)",
  },

  // --- ACADEMIC YEAR 2026-2027 UPCOMING EXAMS ---
  {
    id: "tt-101",
    examDate: "2026-10-15",
    dayOfWeek: "THURSDAY",
    slot: "MORNING (10:00 - 13:00)",
    timeRange: "10.00am to 01.00pm",
    courseCode: "TYBSc CS",
    classCode: "TYBSC-CS-A",
    pattern: "2024 NEP",
    sem: "V",
    subjectCode: "CS-351",
    subjectName: "Operating Systems - I",
    qpdCode: "Q-8901",
    expectedStudents: 28,
    actualEnrolled: 28,
    academicYear: "2026-2027",
    sessionName: "Winter Session (Oct/Nov)",
  },
  {
    id: "tt-102",
    examDate: "2026-10-15",
    dayOfWeek: "THURSDAY",
    slot: "MORNING (10:00 - 13:00)",
    timeRange: "10.00am to 01.00pm",
    courseCode: "TYBCom",
    classCode: "TYBCOM-A",
    pattern: "2019",
    sem: "V",
    subjectCode: "BC-301",
    subjectName: "Business Regulatory Framework",
    qpdCode: "Q-8902",
    expectedStudents: 24,
    actualEnrolled: 24,
    academicYear: "2026-2027",
    sessionName: "Winter Session (Oct/Nov)",
  },
  {
    id: "tt-103",
    examDate: "2026-10-15",
    dayOfWeek: "THURSDAY",
    slot: "AFTERNOON (14:00 - 17:00)",
    timeRange: "02.00pm to 05.00pm",
    courseCode: "SYBSc",
    classCode: "SYBSC-A",
    pattern: "2024 NEP",
    sem: "III",
    subjectCode: "PHY-201",
    subjectName: "Mathematical Physics",
    qpdCode: "Q-8911",
    expectedStudents: 32,
    actualEnrolled: 30,
    academicYear: "2026-2027",
    sessionName: "Winter Session (Oct/Nov)",
  },
  {
    id: "tt-104",
    examDate: "2026-10-16",
    dayOfWeek: "FRIDAY",
    slot: "MORNING (10:00 - 13:00)",
    timeRange: "10.00am to 01.00pm",
    courseCode: "TYBSc CS",
    classCode: "TYBSC-CS-A",
    pattern: "2024 NEP",
    sem: "V",
    subjectCode: "CS-352",
    subjectName: "Compiler Construction",
    qpdCode: "Q-8903",
    expectedStudents: 28,
    actualEnrolled: 28,
    academicYear: "2026-2027",
    sessionName: "Winter Session (Oct/Nov)",
  },
  {
    id: "tt-105",
    examDate: "2026-10-16",
    dayOfWeek: "FRIDAY",
    slot: "MORNING (10:00 - 13:00)",
    timeRange: "10.00am to 01.00pm",
    courseCode: "TYBCom",
    classCode: "TYBCOM-A",
    pattern: "2019",
    sem: "VI",
    subjectCode: "BC-302",
    subjectName: "Advanced Accounting - I",
    qpdCode: "Q-8904",
    expectedStudents: 24,
    actualEnrolled: 24,
    academicYear: "2026-2027",
    sessionName: "Winter (Oct/Nov 2026)",
  },
  {
    id: "tt-106",
    examDate: "2026-10-17",
    slot: "MORNING (10:00 - 13:00)",
    courseCode: "TYBSc CS",
    classCode: "TYBSC-CS-A",
    subjectCode: "CS-353",
    subjectName: "Software Engineering",
    qpdCode: "Q-8905",
    expectedStudents: 28,
    actualEnrolled: 28,
    academicYear: "2026-2027",
    sessionName: "Winter (Oct/Nov 2026)",
  },
  {
    id: "tt-107",
    examDate: "2026-10-17",
    slot: "AFTERNOON (14:00 - 17:00)",
    courseCode: "MSc CS-I",
    classCode: "MSC-CS-I",
    subjectCode: "CS-501",
    subjectName: "Design & Analysis of Algorithms",
    qpdCode: "Q-8920",
    expectedStudents: 18,
    actualEnrolled: 18,
    academicYear: "2026-2027",
    sessionName: "Winter (Oct/Nov 2026)",
  },
];
