import type {
  SchoolClass,
  SchoolSection,
  SubjectItem,
  TeacherRecord,
  TimetableConstraintConfig,
  TimetableSlot,
  TimetableSubjectQuota,
} from '../types/school';

export interface TeacherLoadSummary {
  teacherId: string;
  teacherName: string;
  assignedPeriods: number;
  maxWeeklyPeriods: number;
}

export interface TimetableGenerationResult {
  ok: boolean;
  slots: TimetableSlot[];
  conflicts: string[];
  unplacedCount: number;
  teacherLoadSummary: TeacherLoadSummary[];
}

interface QuotaUnit {
  class_id: string;
  section_id: string;
  subject_id: string;
  teacher_id: string;
  unitIndex: number;
}

export function generateAutomatedTimetable(params: {
  constraints: TimetableConstraintConfig;
  classes: SchoolClass[];
  sections: SchoolSection[];
  subjects: SubjectItem[];
  teachers: TeacherRecord[];
}): TimetableGenerationResult {
  const { constraints, classes, sections, subjects, teachers } = params;
  const conflicts: string[] = [];

  const workingDays = constraints.working_days;
  const periodsPerDay = constraints.periods_per_day;
  const totalSlotsPerSection = workingDays.length * periodsPerDay;
  const rooms = constraints.rooms.length > 0 ? constraints.rooms : ['Room-101'];

  if (workingDays.length === 0 || periodsPerDay <= 0) {
    return {
      ok: false,
      slots: [],
      conflicts: ['Configure at least 1 working day and 1 period per day before generating.'],
      unplacedCount: 0,
      teacherLoadSummary: [],
    };
  }

  const classMap = new Map(classes.map((c) => [c.id, c.name]));
  const sectionMap = new Map(sections.map((s) => [s.id, s.name]));
  const subjectMap = new Map(subjects.map((s) => [s.id, s.name]));
  const teacherMap = new Map(teachers.map((t) => [t.id, t]));

  const unavailableSet = new Set(
    constraints.teacher_unavailable_slots.map((u) => `${u.teacher_id}::${u.day}::${u.period_number}`)
  );

  // Pre-validate capacity per section and weekly max load per teacher
  const sectionQuotaSum = new Map<string, number>();
  const teacherQuotaSum = new Map<string, number>();

  for (const q of constraints.class_subject_weekly_quotas) {
    if (q.periods_per_week <= 0) continue;
    const secKey = `${q.class_id}::${q.section_id}`;
    sectionQuotaSum.set(secKey, (sectionQuotaSum.get(secKey) || 0) + q.periods_per_week);
    teacherQuotaSum.set(q.teacher_id, (teacherQuotaSum.get(q.teacher_id) || 0) + q.periods_per_week);
  }

  for (const [secKey, sum] of sectionQuotaSum.entries()) {
    if (sum > totalSlotsPerSection) {
      const [cid, sid] = secKey.split('::');
      conflicts.push(
        `Class ${classMap.get(cid) || cid} (${sectionMap.get(sid) || sid}) requests ${sum} weekly periods, exceeding ${totalSlotsPerSection} available slots.`
      );
    }
  }

  for (const [tid, sum] of teacherQuotaSum.entries()) {
    const tName = teacherMap.get(tid)?.full_name || tid;
    if (sum > constraints.max_weekly_periods_per_teacher) {
      conflicts.push(
        `Teacher ${tName} is assigned ${sum} periods/week, exceeding max weekly limit of ${constraints.max_weekly_periods_per_teacher}.`
      );
    }
    const unavailableCount = constraints.teacher_unavailable_slots.filter(
      (u) => u.teacher_id === tid
    ).length;
    const availableForTeacher = totalSlotsPerSection - unavailableCount;
    if (sum > availableForTeacher) {
      conflicts.push(
        `Teacher ${tName} needs ${sum} periods/week, but only ${availableForTeacher} slots remain after unavailability constraints.`
      );
    }
  }

  // Expand quotas into individual single-period units
  const units: QuotaUnit[] = [];
  const validQuotas: TimetableSubjectQuota[] = constraints.class_subject_weekly_quotas.filter(
    (q) => q.periods_per_week > 0
  );

  for (const q of validQuotas) {
    for (let i = 0; i < q.periods_per_week; i += 1) {
      units.push({
        class_id: q.class_id,
        section_id: q.section_id,
        subject_id: q.subject_id,
        teacher_id: q.teacher_id,
        unitIndex: i,
      });
    }
  }

  // Sort most constrained units first (higher teacher demand + unavailability)
  units.sort((a, b) => {
    const aLoad = teacherQuotaSum.get(a.teacher_id) || 0;
    const bLoad = teacherQuotaSum.get(b.teacher_id) || 0;
    if (bLoad !== aLoad) return bLoad - aLoad;
    return a.unitIndex - b.unitIndex;
  });

  const sectionBusy = new Set<string>(); // class::section::day::period
  const teacherBusy = new Set<string>(); // teacher::day::period
  const roomBusy = new Set<string>(); // room::day::period
  const subjectDayCount = new Map<string, number>(); // class::section::subject::day

  const placedSlots: TimetableSlot[] = [];
  let unplacedCount = 0;

  // Assign deterministic preferred room per section first to minimize unnecessary room hopping
  const sectionPreferredRoom = new Map<string, number>();
  let roomIdxCursor = 0;
  for (const q of validQuotas) {
    const secKey = `${q.class_id}::${q.section_id}`;
    if (!sectionPreferredRoom.has(secKey)) {
      sectionPreferredRoom.set(secKey, roomIdxCursor % rooms.length);
      roomIdxCursor += 1;
    }
  }

  const candidateSlots: Array<{ day: TimetableSlot['day_of_week']; period: number }> = [];
  for (let p = 1; p <= periodsPerDay; p += 1) {
    for (const day of workingDays) {
      candidateSlots.push({ day, period: p });
    }
  }

  for (const unit of units) {
    const secKey = `${unit.class_id}::${unit.section_id}`;
    let placed = false;

    // Pass 1: try to avoid placing same subject >1 time on same day; Pass 2: allow if needed
    for (const maxSameDay of [1, 2, periodsPerDay]) {
      if (placed) break;

      // Rotate start day by unitIndex so subjects distribute evenly across Monday..Saturday
      const rotated = candidateSlots.map(
        (_, idx) => candidateSlots[(idx + unit.unitIndex) % candidateSlots.length]
      );

      for (const slot of rotated) {
        const sKey = `${secKey}::${slot.day}::${slot.period}`;
        const tKey = `${unit.teacher_id}::${slot.day}::${slot.period}`;
        const subjDayKey = `${secKey}::${unit.subject_id}::${slot.day}`;

        if (sectionBusy.has(sKey)) continue;
        if (teacherBusy.has(tKey)) continue;
        if (unavailableSet.has(tKey)) continue;
        if ((subjectDayCount.get(subjDayKey) || 0) >= maxSameDay) continue;

        // Find available room starting with preferred room
        const prefIdx = sectionPreferredRoom.get(secKey) ?? 0;
        let chosenRoom: string | null = null;
        for (let offset = 0; offset < rooms.length; offset += 1) {
          const roomCandidate = rooms[(prefIdx + offset) % rooms.length];
          if (!roomBusy.has(`${roomCandidate}::${slot.day}::${slot.period}`)) {
            chosenRoom = roomCandidate;
            break;
          }
        }

        if (!chosenRoom) continue;

        sectionBusy.add(sKey);
        teacherBusy.add(tKey);
        roomBusy.add(`${chosenRoom}::${slot.day}::${slot.period}`);
        subjectDayCount.set(subjDayKey, (subjectDayCount.get(subjDayKey) || 0) + 1);

        placedSlots.push({
          id: `tt-gen-${unit.class_id}-${unit.section_id}-${slot.day}-${slot.period}`,
          class_id: unit.class_id,
          section_id: unit.section_id,
          subject_id: unit.subject_id,
          teacher_id: unit.teacher_id,
          day_of_week: slot.day,
          period_number: slot.period,
          time_range:
            constraints.period_timings[slot.period - 1] || `Period ${slot.period}`,
          room: chosenRoom,
        });
        placed = true;
        break;
      }
    }

    if (!placed) {
      unplacedCount += 1;
      const clsName = classMap.get(unit.class_id) || unit.class_id;
      const secName = sectionMap.get(unit.section_id) || unit.section_id;
      const subName = subjectMap.get(unit.subject_id) || unit.subject_id;
      const tchName = teacherMap.get(unit.teacher_id)?.full_name || unit.teacher_id;
      conflicts.push(
        `Unable to place period #${unit.unitIndex + 1} for ${clsName} (${secName}) — ${subName} with ${tchName} without teacher, room, or class overlap.`
      );
    }
  }

  // Sort resulting slots cleanly by day then period
  const dayOrder = new Map(workingDays.map((d, idx) => [d, idx]));
  placedSlots.sort((a, b) => {
    const da = dayOrder.get(a.day_of_week) ?? 99;
    const db = dayOrder.get(b.day_of_week) ?? 99;
    if (da !== db) return da - db;
    return a.period_number - b.period_number;
  });

  const teacherAssignedCounts = new Map<string, number>();
  for (const s of placedSlots) {
    teacherAssignedCounts.set(s.teacher_id, (teacherAssignedCounts.get(s.teacher_id) || 0) + 1);
  }

  const teacherLoadSummary: TeacherLoadSummary[] = teachers.map((t) => ({
    teacherId: t.id,
    teacherName: t.full_name,
    assignedPeriods: teacherAssignedCounts.get(t.id) || 0,
    maxWeeklyPeriods: constraints.max_weekly_periods_per_teacher,
  }));

  return {
    ok: conflicts.length === 0 && unplacedCount === 0,
    slots: placedSlots,
    conflicts,
    unplacedCount,
    teacherLoadSummary,
  };
}

export interface SubstituteCandidate {
  teacher: TeacherRecord;
  isFreeInSlot: boolean;
  isOnApprovedLeave: boolean;
  isMarkedUnavailable: boolean;
  existingSubstituteConflict: boolean;
  subjectMatch: boolean;
  weeklyLoad: number;
  maxWeeklyLoad: number;
  score: number;
  warnings: string[];
}

export function getDayOfWeekFromIso(dateStr: string): TimetableSlot['day_of_week'] {
  const days: TimetableSlot['day_of_week'][] = [
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
  ];
  const d = new Date(`${dateStr.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(d.getTime())) return 'Monday';
  const jsDay = d.getDay(); // 0=Sun, 1=Mon..6=Sat
  if (jsDay === 0) return 'Monday';
  return days[jsDay - 1] || 'Monday';
}

export function isTeacherAbsentOnDate(params: {
  teacher: TeacherRecord;
  dateStr: string;
  leaveApplications: Array<{
    applicant_id: string;
    applicant_role: string;
    start_date: string;
    end_date: string;
    status: string;
  }>;
}): boolean {
  const { teacher, dateStr, leaveApplications } = params;
  const cleanDate = dateStr.slice(0, 10);
  const todayIso = new Date().toISOString().slice(0, 10);
  if (cleanDate === todayIso && teacher.attendance_status_today === 'Absent') {
    return true;
  }
  return leaveApplications.some(
    (l) =>
      l.applicant_id === teacher.id &&
      l.applicant_role === 'teacher' &&
      l.status === 'Approved' &&
      cleanDate >= l.start_date.slice(0, 10) &&
      cleanDate <= l.end_date.slice(0, 10)
  );
}

export function checkSubstituteAssignmentConflict(params: {
  dateStr: string;
  slot: TimetableSlot;
  substituteTeacherId: string;
  timetable: TimetableSlot[];
  existingSubstitutes: Array<{
    id: string;
    date: string;
    period_number: number;
    substitute_teacher_id: string;
    status: string;
  }>;
  leaveApplications: Array<{
    applicant_id: string;
    applicant_role: string;
    start_date: string;
    end_date: string;
    status: string;
  }>;
  teachers: TeacherRecord[];
}): string[] {
  const {
    dateStr,
    slot,
    substituteTeacherId,
    timetable,
    existingSubstitutes,
    leaveApplications,
    teachers,
  } = params;
  const warnings: string[] = [];
  const subTeacher = teachers.find((t) => t.id === substituteTeacherId);
  if (!subTeacher) {
    warnings.push('Selected substitute teacher record not found.');
    return warnings;
  }
  if (substituteTeacherId === slot.teacher_id) {
    warnings.push('Substitute teacher cannot be the same as the absent teacher.');
  }
  if (isTeacherAbsentOnDate({ teacher: subTeacher, dateStr, leaveApplications })) {
    warnings.push(`${subTeacher.full_name} is marked absent or on approved leave on ${dateStr}.`);
  }
  const hasOwnClass = timetable.some(
    (s) =>
      s.teacher_id === substituteTeacherId &&
      s.day_of_week === slot.day_of_week &&
      s.period_number === slot.period_number &&
      s.id !== slot.id
  );
  if (hasOwnClass) {
    warnings.push(
      `${subTeacher.full_name} is already teaching another class during ${slot.day_of_week} Period ${slot.period_number}.`
    );
  }
  const alreadySubbing = existingSubstitutes.some(
    (ex) =>
      ex.date === dateStr &&
      ex.period_number === slot.period_number &&
      ex.substitute_teacher_id === substituteTeacherId &&
      ex.status !== 'Cancelled'
  );
  if (alreadySubbing) {
    warnings.push(
      `${subTeacher.full_name} already has another substitute assignment on ${dateStr} Period ${slot.period_number}.`
    );
  }
  return warnings;
}

export function findSmartSubstituteCandidates(params: {
  dateStr: string;
  slot: TimetableSlot;
  subjectName: string;
  teachers: TeacherRecord[];
  timetable: TimetableSlot[];
  constraints: TimetableConstraintConfig;
  existingSubstitutes: Array<{
    id: string;
    date: string;
    period_number: number;
    substitute_teacher_id: string;
    status: string;
  }>;
  leaveApplications: Array<{
    applicant_id: string;
    applicant_role: string;
    start_date: string;
    end_date: string;
    status: string;
  }>;
}): SubstituteCandidate[] {
  const {
    dateStr,
    slot,
    subjectName,
    teachers,
    timetable,
    constraints,
    existingSubstitutes,
    leaveApplications,
  } = params;

  return teachers
    .filter((t) => t.is_active && t.id !== slot.teacher_id)
    .map((teacher) => {
      const warnings = checkSubstituteAssignmentConflict({
        dateStr,
        slot,
        substituteTeacherId: teacher.id,
        timetable,
        existingSubstitutes,
        leaveApplications,
        teachers,
      });

      const isMarkedUnavailable = constraints.teacher_unavailable_slots.some(
        (u) =>
          u.teacher_id === teacher.id &&
          u.day === slot.day_of_week &&
          u.period_number === slot.period_number
      );
      if (isMarkedUnavailable) {
        warnings.push(
          `${teacher.full_name} has an unavailability constraint in ${slot.day_of_week} Period ${slot.period_number}.`
        );
      }

      const isOnApprovedLeave = isTeacherAbsentOnDate({
        teacher,
        dateStr,
        leaveApplications,
      });
      const existingSubstituteConflict = existingSubstitutes.some(
        (ex) =>
          ex.date === dateStr &&
          ex.period_number === slot.period_number &&
          ex.substitute_teacher_id === teacher.id &&
          ex.status !== 'Cancelled'
      );
      const isFreeInSlot = warnings.length === 0;
      const weeklyLoad = timetable.filter((s) => s.teacher_id === teacher.id).length;
      const subjectMatch = teacher.subjects.some((s) =>
        subjectName.toLowerCase().includes(s.toLowerCase()) ||
        s.toLowerCase().includes(subjectName.toLowerCase())
      );

      let score = 0;
      if (isFreeInSlot) score += 100;
      if (subjectMatch) score += 50;
      score += Math.max(0, constraints.max_weekly_periods_per_teacher - weeklyLoad);

      return {
        teacher,
        isFreeInSlot,
        isOnApprovedLeave,
        isMarkedUnavailable,
        existingSubstituteConflict,
        subjectMatch,
        weeklyLoad,
        maxWeeklyLoad: constraints.max_weekly_periods_per_teacher,
        score,
        warnings,
      };
    })
    .sort((a, b) => b.score - a.score);
}

