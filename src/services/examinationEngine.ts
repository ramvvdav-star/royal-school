import type {
  AttendanceRecord,
  ExaminationItem,
  ExamScheduleItem,
  MarkRecord,
  SchoolClass,
  StudentRecord,
  SubjectItem,
} from '../types/school';

export interface StudentExamSummary {
  student: StudentRecord;
  className: string;
  totalObtained: number;
  totalMax: number;
  percentage: number;
  grade: string;
  passedAllSubjects: boolean;
  passedOverall: boolean;
  resultStatus: 'PASS' | 'NEEDS IMPROVEMENT';
  rank: number;
  attendancePercentage: number;
  subjectMarks: Array<{
    subjectId: string;
    subjectName: string;
    obtained: number;
    max: number;
    passingMarks: number;
    percentage: number;
    grade: string;
    passed: boolean;
    remarks: string;
    workflowStatus: string;
  }>;
}

export interface SubjectExamStats {
  subjectId: string;
  subjectName: string;
  appearedCount: number;
  averagePct: number;
  highestMarks: number;
  lowestMarks: number;
  passRate: number;
}

export function getCbseGrade(percentage: number): string {
  if (percentage >= 91) return 'A1';
  if (percentage >= 81) return 'A2';
  if (percentage >= 71) return 'B1';
  if (percentage >= 61) return 'B2';
  if (percentage >= 51) return 'C1';
  if (percentage >= 41) return 'C2';
  if (percentage >= 33) return 'D';
  return 'E';
}

export function isExamPublished(exam: ExaminationItem | undefined | null): boolean {
  if (!exam) return false;
  return Boolean(exam.is_published || exam.status === 'Published' || exam.status === 'Locked');
}

export function isMarkEditableByTeacher(
  mark: MarkRecord | undefined,
  exam: ExaminationItem | undefined
): boolean {
  if (!exam) return false;
  if (isExamPublished(exam) || exam.status === 'Locked') return false;
  if (mark && (mark.workflow_status === 'Locked' || mark.workflow_status === 'Approved')) {
    return false;
  }
  return true;
}

export function computeExamResultsAndMerit(params: {
  exam: ExaminationItem;
  students: StudentRecord[];
  classes: SchoolClass[];
  subjects: SubjectItem[];
  marks: MarkRecord[];
  schedules: ExamScheduleItem[];
  attendance: AttendanceRecord[];
  classIdFilter?: string;
}): {
  summaries: StudentExamSummary[];
  subjectStats: SubjectExamStats[];
} {
  const {
    exam,
    students,
    classes,
    subjects,
    marks,
    schedules,
    attendance,
    classIdFilter = 'all',
  } = params;
  const classMap = new Map(classes.map((c) => [c.id, c.name]));
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));
  const passingPct = exam.passing_percentage ?? 33;

  const examMarks = marks.filter((m) => m.examination_id === exam.id);
  const examSchedules = schedules.filter((es) => es.examination_id === exam.id);

  const filteredStudents = students.filter((s) => {
    if (!s.is_active) return false;
    if (classIdFilter !== 'all' && s.class_id !== classIdFilter) return false;
    return examMarks.some((m) => m.student_id === s.id);
  });

  const rawSummaries: Omit<StudentExamSummary, 'rank'>[] = filteredStudents.map((stu) => {
    const stuMarks = examMarks.filter((m) => m.student_id === stu.id);
    const subjectMarks = stuMarks.map((m) => {
      const sub = subjectMap.get(m.subject_id);
      const sched = examSchedules.find(
        (es) => es.subject_id === m.subject_id && es.class_id === stu.class_id
      );
      const passingMarks =
        sched?.passing_marks ?? Math.ceil((m.max_marks * passingPct) / 100);
      const pct = m.max_marks > 0 ? Math.round((m.marks_obtained / m.max_marks) * 1000) / 10 : 0;
      const passed = m.marks_obtained >= passingMarks;
      return {
        subjectId: m.subject_id,
        subjectName: sub?.name || m.subject_id,
        obtained: m.marks_obtained,
        max: m.max_marks,
        passingMarks,
        percentage: pct,
        grade: getCbseGrade(pct),
        passed,
        remarks: m.remarks,
        workflowStatus: m.workflow_status || 'Draft',
      };
    });

    const totalObtained = subjectMarks.reduce((s, r) => s + r.obtained, 0);
    const totalMax = subjectMarks.reduce((s, r) => s + r.max, 0);
    const percentage =
      totalMax > 0 ? Math.round((totalObtained / totalMax) * 1000) / 10 : 0;
    const passedAllSubjects = subjectMarks.every((r) => r.passed);
    const passedOverall = percentage >= passingPct;

    const stuAtt = attendance.filter((a) => a.student_id === stu.id);
    const attPresent = stuAtt.filter((a) => a.status === 'Present' || a.status === 'Late').length;
    const attendancePercentage =
      stuAtt.length > 0 ? Math.round((attPresent / stuAtt.length) * 100) : 100;

    return {
      student: stu,
      className: classMap.get(stu.class_id) || stu.class_id,
      totalObtained,
      totalMax,
      percentage,
      grade: getCbseGrade(percentage),
      passedAllSubjects,
      passedOverall,
      resultStatus: passedAllSubjects && passedOverall ? 'PASS' : 'NEEDS IMPROVEMENT',
      attendancePercentage,
      subjectMarks,
    };
  });

  // Assign rank cleanly (tie-aware dense competition ranking)
  const sorted = [...rawSummaries].sort((a, b) => b.percentage - a.percentage);
  const summaries: StudentExamSummary[] = sorted.map((item, idx) => {
    const rank =
      idx > 0 && sorted[idx - 1].percentage === item.percentage ? idx : idx + 1;
    return { ...item, rank };
  });

  // Fix ties cleanly across consecutive duplicates
  for (let i = 1; i < summaries.length; i += 1) {
    if (summaries[i].percentage === summaries[i - 1].percentage) {
      summaries[i].rank = summaries[i - 1].rank;
    }
  }

  // Subject stats
  const subBuckets = new Map<string, number[]>();
  const subPass = new Map<string, { passed: number; total: number }>();
  for (const s of summaries) {
    for (const sm of s.subjectMarks) {
      const arr = subBuckets.get(sm.subjectId) || [];
      arr.push(sm.percentage);
      subBuckets.set(sm.subjectId, arr);
      const sp = subPass.get(sm.subjectId) || { passed: 0, total: 0 };
      sp.total += 1;
      if (sm.passed) sp.passed += 1;
      subPass.set(sm.subjectId, sp);
    }
  }

  const subjectStats: SubjectExamStats[] = Array.from(subBuckets.entries()).map(
    ([subjectId, pcts]) => {
      const sub = subjectMap.get(subjectId);
      const rawMarksForSub = examMarks
        .filter((m) => m.subject_id === subjectId && filteredStudents.some((s) => s.id === m.student_id))
        .map((m) => m.marks_obtained);
      const sp = subPass.get(subjectId) || { passed: 0, total: 1 };
      return {
        subjectId,
        subjectName: sub?.name || subjectId,
        appearedCount: pcts.length,
        averagePct:
          pcts.length > 0 ? Math.round((pcts.reduce((a, b) => a + b, 0) / pcts.length) * 10) / 10 : 0,
        highestMarks: rawMarksForSub.length > 0 ? Math.max(...rawMarksForSub) : 0,
        lowestMarks: rawMarksForSub.length > 0 ? Math.min(...rawMarksForSub) : 0,
        passRate: sp.total > 0 ? Math.round((sp.passed / sp.total) * 100) : 0,
      };
    }
  );

  return { summaries, subjectStats };
}
