// src/lib/dependency-checker.ts
/**
 * Referential Integrity & Dependency Verification Engine.
 * 
 * Prevents editing or deletion of records that have downstream dependencies
 * (e.g. Courses linked to Departments, Subjects linked to Courses, Students
 * linked to Subjects, Marks or Answer Books linked to Students).
 */

import {
  MasterDepartment,
  MasterCourse,
  MasterClass,
  MasterSubject,
  MasterStaff,
  PracticalMarkRecord,
  ExamScheduleEntry,
} from "./sample-data";
import { StudentCandidate, ClassroomCapacity, GeneratedBlock } from "./seating-engine";

export interface DependencyContext {
  departments: MasterDepartment[];
  courses: MasterCourse[];
  classes: MasterClass[];
  subjects: MasterSubject[];
  rooms: ClassroomCapacity[];
  staff: MasterStaff[];
  students: StudentCandidate[];
  practicalMarks?: PracticalMarkRecord[];
  blocks?: GeneratedBlock[];
}

export interface DependencyCheckResult {
  isBlocked: boolean;
  action: "delete" | "edit";
  entityType: string;
  entityName: string;
  entityId: string;
  reasons: string[];
  dependentItems: {
    category: string;
    count: number;
    examples: string[];
  }[];
  guidance: string;
}

/**
 * Checks if a Department can be safely deleted or its Code modified.
 */
export function checkDepartmentDependency(
  dept: MasterDepartment,
  context: DependencyContext,
  action: "delete" | "edit" = "delete"
): DependencyCheckResult {
  const deptCode = dept.code.trim().toUpperCase();
  const deptName = dept.name.trim().toLowerCase();

  // 1. Linked Courses
  const linkedCourses = context.courses.filter(
    (c) => c.departmentCode?.trim().toUpperCase() === deptCode
  );

  // 2. Linked Classes
  const linkedClasses = context.classes.filter(
    (cl) => cl.departmentCode?.trim().toUpperCase() === deptCode
  );

  // 3. Linked Staff Members
  const linkedStaff = context.staff.filter((st) => {
    const sDept = st.department.trim().toLowerCase();
    return sDept === deptName || sDept.includes(deptCode.toLowerCase()) || sDept === deptCode.toLowerCase();
  });

  const dependentItems = [];
  const reasons: string[] = [];

  if (linkedCourses.length > 0) {
    dependentItems.push({
      category: "Academic Courses / Programmes",
      count: linkedCourses.length,
      examples: linkedCourses.slice(0, 3).map((c) => `${c.shortName} (${c.code})`),
    });
    reasons.push(`${linkedCourses.length} course(s) are affiliated with this department`);
  }

  if (linkedClasses.length > 0) {
    dependentItems.push({
      category: "Classes & Divisions",
      count: linkedClasses.length,
      examples: linkedClasses.slice(0, 3).map((cl) => `${cl.name} (${cl.code})`),
    });
    reasons.push(`${linkedClasses.length} class(es) belong to this department`);
  }

  if (linkedStaff.length > 0) {
    dependentItems.push({
      category: "Faculty & Staff",
      count: linkedStaff.length,
      examples: linkedStaff.slice(0, 3).map((st) => st.fullName),
    });
    reasons.push(`${linkedStaff.length} faculty member(s) are registered under this department`);
  }

  const isBlocked = dependentItems.length > 0;

  return {
    isBlocked,
    action,
    entityType: "Department",
    entityName: `${dept.name} (${dept.code})`,
    entityId: dept.id,
    reasons,
    dependentItems,
    guidance: isBlocked
      ? `To ${action} this department, please reassign or remove the associated courses (${linkedCourses.length}), classes (${linkedClasses.length}), or faculty members (${linkedStaff.length}) first.`
      : "No dependent records found. Operation is safe to proceed.",
  };
}

/**
 * Checks if a Course can be safely deleted or its Code modified.
 */
export function checkCourseDependency(
  course: MasterCourse,
  context: DependencyContext,
  action: "delete" | "edit" = "delete"
): DependencyCheckResult {
  const courseCode = course.code.trim().toUpperCase();

  // 1. Linked Classes
  const linkedClasses = context.classes.filter(
    (cl) => cl.courseCode?.trim().toUpperCase() === courseCode
  );

  // 2. Linked Subjects
  const linkedSubjects = context.subjects.filter(
    (s) => s.courseCode?.trim().toUpperCase() === courseCode
  );

  // 3. Enrolled Students
  const enrolledStudents = context.students.filter(
    (s) => s.courseCode?.trim().toUpperCase() === courseCode
  );

  const dependentItems = [];
  const reasons: string[] = [];

  if (linkedClasses.length > 0) {
    dependentItems.push({
      category: "Classes & Divisions",
      count: linkedClasses.length,
      examples: linkedClasses.slice(0, 3).map((cl) => cl.code),
    });
    reasons.push(`${linkedClasses.length} class(es) belong to this course`);
  }

  if (linkedSubjects.length > 0) {
    dependentItems.push({
      category: "Curriculum Subjects",
      count: linkedSubjects.length,
      examples: linkedSubjects.slice(0, 3).map((s) => `${s.subjectCode} - ${s.name}`),
    });
    reasons.push(`${linkedSubjects.length} subject(s) are registered under this course`);
  }

  if (enrolledStudents.length > 0) {
    dependentItems.push({
      category: "Enrolled Candidate Students",
      count: enrolledStudents.length,
      examples: enrolledStudents.slice(0, 3).map((s) => `${s.studentName} (Seat: ${s.seatNumber})`),
    });
    reasons.push(`${enrolledStudents.length} candidate student(s) are actively enrolled in this course`);
  }

  const isBlocked = dependentItems.length > 0;

  return {
    isBlocked,
    action,
    entityType: "Course / Programme",
    entityName: `${course.name} (${course.code})`,
    entityId: course.id,
    reasons,
    dependentItems,
    guidance: isBlocked
      ? `Cannot ${action} this course because active students (${enrolledStudents.length}), subjects (${linkedSubjects.length}), or classes (${linkedClasses.length}) depend on it. Reassign these records before modifying.`
      : "No dependent records found. Operation is safe to proceed.",
  };
}

/**
 * Checks if a Class & Division can be safely deleted or its Code modified.
 */
export function checkClassDependency(
  cls: MasterClass,
  context: DependencyContext,
  action: "delete" | "edit" = "delete"
): DependencyCheckResult {
  const clsCourse = cls.courseCode.trim().toUpperCase();

  // 1. Enrolled Candidates in this course
  const enrolledStudents = context.students.filter(
    (s) => s.courseCode?.trim().toUpperCase() === clsCourse
  );

  const dependentItems = [];
  const reasons: string[] = [];

  if (enrolledStudents.length > 0) {
    dependentItems.push({
      category: "Enrolled Course Candidates",
      count: enrolledStudents.length,
      examples: enrolledStudents.slice(0, 3).map((s) => `${s.studentName} (Seat: ${s.seatNumber})`),
    });
    reasons.push(
      `${enrolledStudents.length} candidate(s) are actively enrolled in parent course stream '${cls.courseCode}'`
    );
  }

  const isBlocked = dependentItems.length > 0;

  return {
    isBlocked,
    action,
    entityType: "Class & Division",
    entityName: `${cls.name} (${cls.code})`,
    entityId: cls.id,
    reasons,
    dependentItems,
    guidance: isBlocked
      ? `Cannot ${action} class '${cls.code}' because active candidates are enrolled in course '${cls.courseCode}'. Reassign students before deleting this class.`
      : "No dependent records found. Operation is safe to proceed.",
  };
}

/**
 * Checks if a Subject can be safely deleted or its Code modified.
 */
export function checkSubjectDependency(
  subject: MasterSubject,
  context: DependencyContext,
  action: "delete" | "edit" = "delete"
): DependencyCheckResult {
  const subCode = subject.subjectCode.trim().toUpperCase();

  // 1. Enrolled Candidates
  const enrolledStudents = context.students.filter(
    (s) => s.subjectCode?.trim().toUpperCase() === subCode
  );

  // 2. Practical / Internal Marks recorded
  const recordedMarks = (context.practicalMarks || []).filter(
    (m) => m.subjectCode?.trim().toUpperCase() === subCode
  );

  const dependentItems = [];
  const reasons: string[] = [];

  if (enrolledStudents.length > 0) {
    dependentItems.push({
      category: "Candidates Enrolled for Examination",
      count: enrolledStudents.length,
      examples: enrolledStudents.slice(0, 3).map((s) => `${s.studentName} (Seat: ${s.seatNumber})`),
    });
    reasons.push(`${enrolledStudents.length} candidate(s) are scheduled to appear for this paper`);
  }

  if (recordedMarks.length > 0) {
    dependentItems.push({
      category: "Internal Evaluation Marks Records",
      count: recordedMarks.length,
      examples: recordedMarks.slice(0, 3).map((m) => `${m.studentName} (Total: ${m.total})`),
    });
    reasons.push(`${recordedMarks.length} continuous evaluation mark entries exist for this subject`);
  }

  const isBlocked = dependentItems.length > 0;

  return {
    isBlocked,
    action,
    entityType: "Examination Subject",
    entityName: `${subject.name} (${subject.subjectCode})`,
    entityId: subject.id,
    reasons,
    dependentItems,
    guidance: isBlocked
      ? `Cannot ${action} this subject. ${enrolledStudents.length} student candidate(s) and ${recordedMarks.length} mark record(s) are linked to Subject Code '${subject.subjectCode}'.`
      : "No dependent records found. Operation is safe to proceed.",
  };
}

/**
 * Checks if a Classroom / Hall can be safely deleted or its Room Number changed.
 */
export function checkRoomDependency(
  room: ClassroomCapacity,
  context: DependencyContext,
  action: "delete" | "edit" = "delete"
): DependencyCheckResult {
  const roomNum = room.roomNumber.trim().toUpperCase();

  // Check if any generated blocks use this room
  const allocatedBlocks = (context.blocks || []).filter(
    (b) => b.roomNumber?.trim().toUpperCase() === roomNum && b.totalAllocated > 0
  );

  const totalStudentsSeated = allocatedBlocks.reduce((acc, b) => acc + b.totalAllocated, 0);

  const dependentItems = [];
  const reasons: string[] = [];

  if (allocatedBlocks.length > 0) {
    dependentItems.push({
      category: "Active Examination Seating Blocks",
      count: allocatedBlocks.length,
      examples: allocatedBlocks.map((b) => `Block #${b.blockNumber} (${b.totalAllocated} students)`),
    });
    reasons.push(`${allocatedBlocks.length} examination block(s) with ${totalStudentsSeated} students are allocated to this hall`);
  }

  const isBlocked = dependentItems.length > 0;

  return {
    isBlocked,
    action,
    entityType: "Classroom / Hall",
    entityName: `Room ${room.roomNumber}`,
    entityId: room.id,
    reasons,
    dependentItems,
    guidance: isBlocked
      ? `Cannot ${action} this classroom because ${totalStudentsSeated} students in Block(s) ${allocatedBlocks.map((b) => `#${b.blockNumber}`).join(", ")} are currently seated here. Re-allocate blocks before deleting or changing.`
      : "No dependent records found. Operation is safe to proceed.",
  };
}

/**
 * Checks if a Staff Member can be safely deleted.
 */
export function checkStaffDependency(
  staff: MasterStaff,
  context: DependencyContext,
  action: "delete" | "edit" = "delete"
): DependencyCheckResult {
  const dependentItems = [];
  const reasons: string[] = [];

  // Check if staff has active duties allocated
  if (staff.dutyCount && staff.dutyCount > 0) {
    dependentItems.push({
      category: "Assigned Supervisory Duties",
      count: staff.dutyCount,
      examples: [`${staff.dutyCount} exam slot(s) assigned as ${staff.designation}`],
    });
    reasons.push(`Staff member has ${staff.dutyCount} active exam duty assignments`);
  }

  const isBlocked = dependentItems.length > 0;

  return {
    isBlocked,
    action,
    entityType: "Faculty & Staff Member",
    entityName: `${staff.fullName} (${staff.employeeCode})`,
    entityId: staff.id,
    reasons,
    dependentItems,
    guidance: isBlocked
      ? `Cannot ${action} this faculty member while they have ${staff.dutyCount} active duty assignments in the supervisor roster. Relieve their duties first.`
      : "No dependent records found. Operation is safe to proceed.",
  };
}

/**
 * Checks if a Candidate Student can be safely deleted or key identifiers modified.
 */
export function checkStudentDependency(
  student: StudentCandidate,
  context: DependencyContext,
  action: "delete" | "edit" = "delete"
): DependencyCheckResult {
  const seatNo = student.seatNumber.trim().toUpperCase();
  const prn = student.prnNumber.trim();

  const dependentItems = [];
  const reasons: string[] = [];

  // 1. Practical / Internal Marks recorded for THIS paper
  //    Matched on (Seat, Subject): a candidate appears once per paper, so a
  //    seat-only match wrongly blocked deleting their other papers.
  const studentSubject = student.subjectCode.trim().toUpperCase();
  const hasMarks = (context.practicalMarks || []).filter((m) => {
    const seatMatch = m.seatNo.trim().toUpperCase() === seatNo;
    const prnMatch = !!m.prnNumber && m.prnNumber.trim() === prn;
    if (!seatMatch && !prnMatch) return false;
    if (!m.subjectCode) return true;
    return m.subjectCode.trim().toUpperCase() === studentSubject;
  });

  if (hasMarks.length > 0) {
    const lockedCount = hasMarks.filter((m) => m.isLocked).length;
    dependentItems.push({
      category: "Internal Evaluation Marks Records",
      count: hasMarks.length,
      examples: hasMarks.map(
        (m) => `Seat ${m.seatNo}: ${m.total} Marks ${m.isLocked ? "(LOCKED / SUBMITTED)" : "(DRAFT)"}`
      ),
    });
    reasons.push(
      `${hasMarks.length} practical/internal marks entry exists (${lockedCount > 0 ? "Includes LOCKED marks" : "Continuous Evaluation"})`
    );
  }

  // 2. Main Answer Book Issued / Scanned
  if (student.mainAnswerBookNum && student.mainAnswerBookNum.trim().length > 0) {
    dependentItems.push({
      category: "Issued Savitribai Phule Pune University 32-Page Answer Book Barcode",
      count: 1,
      examples: [`Answer Book Serial #${student.mainAnswerBookNum}`],
    });
    reasons.push(`Official Savitribai Phule Pune University Answer Book #${student.mainAnswerBookNum} is issued to this student`);
  }

  // 3. Marked Present in a generated examination block.
  //    NOTE: PRESENT is the DEFAULT attendance value for every enrolled
  //    candidate (candidate form, class-wise enrollment, Savitribai Phule Pune University import), so
  //    treating it as a dependency blocked deletion of *every* candidate
  //    during pre-exam planning. It now only blocks when the candidate is
  //    actually seated & marked present in a generated block.
  const isSeatedPresent = (context.blocks || []).some((b) =>
    b.allocations.some(
      (a) =>
        a.registrationId === student.registrationId && a.attendance === "PRESENT",
    ),
  );

  if (student.attendance === "PRESENT" && isSeatedPresent) {
    dependentItems.push({
      category: "Active Conduction Attendance Status",
      count: 1,
      examples: ["Status: PRESENT in examination hall"],
    });
    reasons.push("Candidate is marked PRESENT in the live attendance register");
  } else if (student.attendance === "UNFAIR_MEANS") {
    dependentItems.push({
      category: "Disciplinary / Copy Case Record",
      count: 1,
      examples: ["Recorded under UNFAIR MEANS (Savitribai Phule Pune University Ordinance 0.259)"],
    });
    reasons.push("Candidate has an open disciplinary incident recorded");
  }

  const isBlocked = dependentItems.length > 0;

  return {
    isBlocked,
    action,
    entityType: "Candidate Student",
    entityName: `${student.studentName} (Seat: ${student.seatNumber}, PRN: ${student.prnNumber})`,
    entityId: student.registrationId,
    reasons,
    dependentItems,
    guidance: isBlocked
      ? `Cannot ${action} candidate ${student.studentName}. Recorded marks, attendance, or answer book #${student.mainAnswerBookNum || "N/A"} depend on this student record.`
      : "No dependent records found. Operation is safe to proceed.",
  };
}

/**
 * Checks if an Exam Schedule Entry (Timetable Slot) can be safely deleted or rescheduled.
 */
export function checkExamScheduleDependency(
  entry: ExamScheduleEntry,
  context: { students?: StudentCandidate[]; blocks?: GeneratedBlock[] },
  action: "delete" | "edit" = "delete"
): DependencyCheckResult {
  const reasons: string[] = [];
  const dependentItems: { category: string; count: number; examples: string[] }[] = [];

  // Check if students have seat allocation for this date and subject
  if (context.students && context.students.length > 0) {
    const linkedStudents = context.students.filter(
      (s) =>
        s.subjectCode === entry.subjectCode ||
        s.subjectName?.toLowerCase() === entry.subjectName?.toLowerCase()
    );
    if (linkedStudents.length > 0) {
      dependentItems.push({
        category: "Allocated Candidate Students",
        count: linkedStudents.length,
        examples: linkedStudents.slice(0, 4).map((s) => `${s.seatNumber} (${s.studentName})`),
      });
      reasons.push(
        `${linkedStudents.length} candidate students are allocated for paper ${entry.subjectCode} (${entry.subjectName}).`
      );
    }
  }

  const isBlocked = dependentItems.length > 0;

  return {
    isBlocked,
    action,
    entityType: "University Exam Slot",
    entityName: `${entry.courseCode} - ${entry.subjectName} (${entry.examDate} - ${entry.slot})`,
    entityId: entry.id,
    reasons,
    dependentItems,
    guidance: isBlocked
      ? `Cannot ${action} this exam schedule entry because candidate hall tickets and seating blocks are already generated for this date and paper. Please reassign or clear candidate allocations first.`
      : "No downstream seating dependencies found. Operation is safe to proceed.",
  };
}

