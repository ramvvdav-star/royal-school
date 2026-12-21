import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Printer,
  Save,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSchoolData } from '../../context/SchoolDataContext';
import {
  checkSubstituteAssignmentConflict,
  findSmartSubstituteCandidates,
  generateAutomatedTimetable,
  getDayOfWeekFromIso,
  isTeacherAbsentOnDate,
  type TimetableGenerationResult,
} from '../../services/timetableEngine';
import type { TimetableConstraintConfig, TimetableSlot } from '../../types/school';
import { SimpleTimetableBuilder } from './SimpleTimetableBuilder';

const ALL_DAYS: TimetableSlot['day_of_week'][] = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

export const TimetableGeneratorModule: React.FC = () => {
  const { user } = useAuth();
  const {
    data,
    saveTimetableConstraints,
    publishGeneratedTimetable,
    assignSubstituteTeacher,
    updateSubstituteStatus,
    savePeriodAttendance,
  } = useSchoolData();

  const [moduleTab, setModuleTab] = useState<
    'easy_builder' | 'schedule' | 'substitutes' | 'period_attendance'
  >('easy_builder');
  const [subDate, setSubDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [selectedAbsentSlotId, setSelectedAbsentSlotId] = useState('');
  const [selectedSubTeacherId, setSelectedSubTeacherId] = useState('');
  const [subReason, setSubReason] = useState('Teacher on approved leave');
  const [allowOverride, setAllowOverride] = useState(false);

  // Period-wise Attendance state
  const [periodDate, setPeriodDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [selectedPeriodSlotId, setSelectedPeriodSlotId] = useState(data.timetable[0]?.id || '');
  const [topicCovered, setTopicCovered] = useState('');
  const [studentPresenceMap, setStudentPresenceMap] = useState<
    Record<string, 'Present' | 'Absent' | 'Late'>
  >({});

  const [draftConfig, setDraftConfig] = useState<TimetableConstraintConfig>(
    data.timetableConstraints
  );
  const [roomsInput, setRoomsInput] = useState(data.timetableConstraints.rooms.join(', '));
  const [previewResult, setPreviewResult] = useState<TimetableGenerationResult | null>(null);
  const [viewMode, setViewMode] = useState<'class' | 'teacher' | 'room'>('class');
  const [selectedFilterId, setSelectedFilterId] = useState(
    `${data.classes[0]?.id || ''}::${data.sections[0]?.id || ''}`
  );
  const [banner, setBanner] = useState<{ ok: boolean; text: string } | null>(null);

  // Add quota row state
  const [qClassId, setQClassId] = useState(data.classes[0]?.id || '');
  const [qSectionId, setQSectionId] = useState(data.sections[0]?.id || '');
  const [qSubjectId, setQSubjectId] = useState(data.subjects[0]?.id || '');
  const [qTeacherId, setQTeacherId] = useState(data.teachers[0]?.id || '');
  const [qPeriods, setQPeriods] = useState(5);

  const actorEmail = user?.email || 'admin@royalinternationalschooldelhi.in';
  const actorRole = user?.role || 'admin';

  const classMap = useMemo(() => new Map(data.classes.map((c) => [c.id, c.name])), [data.classes]);
  const sectionMap = useMemo(
    () => new Map(data.sections.map((s) => [s.id, s.name])),
    [data.sections]
  );
  const subjectMap = useMemo(
    () => new Map(data.subjects.map((s) => [s.id, s.name])),
    [data.subjects]
  );
  const teacherMap = useMemo(
    () => new Map(data.teachers.map((t) => [t.id, t.full_name])),
    [data.teachers]
  );

  const activeSlots = previewResult ? previewResult.slots : data.timetable;

  const toggleWorkingDay = (day: TimetableSlot['day_of_week']) => {
    setDraftConfig((prev) => {
      const exists = prev.working_days.includes(day);
      const nextDays = exists
        ? prev.working_days.filter((d) => d !== day)
        : ALL_DAYS.filter((d) => prev.working_days.includes(d) || d === day);
      return { ...prev, working_days: nextDays };
    });
  };

  const handleAddQuota = (e: React.FormEvent) => {
    e.preventDefault();
    setDraftConfig((prev) => {
      const filtered = prev.class_subject_weekly_quotas.filter(
        (q) =>
          !(
            q.class_id === qClassId &&
            q.section_id === qSectionId &&
            q.subject_id === qSubjectId
          )
      );
      return {
        ...prev,
        class_subject_weekly_quotas: [
          ...filtered,
          {
            class_id: qClassId,
            section_id: qSectionId,
            subject_id: qSubjectId,
            teacher_id: qTeacherId,
            periods_per_week: Number(qPeriods),
          },
        ],
      };
    });
  };

  const handleRemoveQuota = (index: number) => {
    setDraftConfig((prev) => ({
      ...prev,
      class_subject_weekly_quotas: prev.class_subject_weekly_quotas.filter((_, i) => i !== index),
    }));
  };

  const buildNormalizedConfig = (): TimetableConstraintConfig => ({
    ...draftConfig,
    rooms: roomsInput
      .split(',')
      .map((r) => r.trim())
      .filter(Boolean),
  });

  const handleSaveConfig = async () => {
    const normalized = buildNormalizedConfig();
    await saveTimetableConstraints(normalized, actorEmail, actorRole);
    setBanner({ ok: true, text: 'Saved timetable rules and weekly quotas.' });
  };

  const handleGeneratePreview = () => {
    const normalized = buildNormalizedConfig();
    const res = generateAutomatedTimetable({
      constraints: normalized,
      classes: data.classes,
      sections: data.sections,
      subjects: data.subjects,
      teachers: data.teachers,
    });
    setPreviewResult(res);
    setBanner({
      ok: res.ok,
      text: res.ok
        ? `Generated ${res.slots.length} conflict-free periods. Inspect preview below before publishing.`
        : `Generation reported ${res.conflicts.length} constraint conflict(s). Review diagnostics below.`,
    });
  };

  const handlePublish = async () => {
    if (!previewResult || !previewResult.ok) return;
    await saveTimetableConstraints(buildNormalizedConfig(), actorEmail, actorRole);
    await publishGeneratedTimetable(previewResult.slots, actorEmail, actorRole);
    setPreviewResult(null);
    setBanner({
      ok: true,
      text: 'Conflict-free timetable published to Teacher, Student, and Parent portals.',
    });
  };

  const filteredSlots = useMemo(() => {
    return activeSlots.filter((s) => {
      if (viewMode === 'class') {
        const [cid, sid] = selectedFilterId.split('::');
        return (!cid || s.class_id === cid) && (!sid || s.section_id === sid);
      }
      if (viewMode === 'teacher') {
        return !selectedFilterId || s.teacher_id === selectedFilterId;
      }
      return !selectedFilterId || s.room === selectedFilterId;
    });
  }, [activeSlots, viewMode, selectedFilterId]);

  const roomsList = roomsInput
    .split(',')
    .map((r) => r.trim())
    .filter(Boolean);

  // Substitute Teacher computations
  const subDayOfWeek = useMemo(() => getDayOfWeekFromIso(subDate), [subDate]);

  const absentTeachersOnDate = useMemo(() => {
    return data.teachers.filter((t) =>
      isTeacherAbsentOnDate({
        teacher: t,
        dateStr: subDate,
        leaveApplications: data.leaveApplications,
      })
    );
  }, [data.teachers, subDate, data.leaveApplications]);

  const daySlotsOnSubDate = useMemo(() => {
    return data.timetable
      .filter((s) => s.day_of_week === subDayOfWeek)
      .sort((a, b) => a.period_number - b.period_number);
  }, [data.timetable, subDayOfWeek]);

  const slotsNeedingCover = useMemo(() => {
    const absentIds = new Set(absentTeachersOnDate.map((t) => t.id));
    return daySlotsOnSubDate.filter((s) => absentIds.has(s.teacher_id));
  }, [daySlotsOnSubDate, absentTeachersOnDate]);

  const activeSubstituteSlot = useMemo(() => {
    return (
      daySlotsOnSubDate.find((s) => s.id === selectedAbsentSlotId) ||
      slotsNeedingCover[0] ||
      daySlotsOnSubDate[0] ||
      null
    );
  }, [daySlotsOnSubDate, slotsNeedingCover, selectedAbsentSlotId]);

  const smartCandidates = useMemo(() => {
    if (!activeSubstituteSlot) return [];
    const subjName = subjectMap.get(activeSubstituteSlot.subject_id) || '';
    return findSmartSubstituteCandidates({
      dateStr: subDate,
      slot: activeSubstituteSlot,
      subjectName: subjName,
      teachers: data.teachers,
      timetable: data.timetable,
      constraints: data.timetableConstraints,
      existingSubstitutes: data.substituteAssignments,
      leaveApplications: data.leaveApplications,
    });
  }, [
    activeSubstituteSlot,
    subjectMap,
    subDate,
    data.teachers,
    data.timetable,
    data.timetableConstraints,
    data.substituteAssignments,
    data.leaveApplications,
  ]);

  const selectedCandidateWarnings = useMemo(() => {
    if (!activeSubstituteSlot || !selectedSubTeacherId) return [];
    return checkSubstituteAssignmentConflict({
      dateStr: subDate,
      slot: activeSubstituteSlot,
      substituteTeacherId: selectedSubTeacherId,
      timetable: data.timetable,
      existingSubstitutes: data.substituteAssignments,
      leaveApplications: data.leaveApplications,
      teachers: data.teachers,
    });
  }, [
    activeSubstituteSlot,
    selectedSubTeacherId,
    subDate,
    data.timetable,
    data.substituteAssignments,
    data.leaveApplications,
    data.teachers,
  ]);

  const handleAssignSubstitute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSubstituteSlot || !selectedSubTeacherId) {
      setBanner({ ok: false, text: 'Select a timetable period and substitute teacher.' });
      return;
    }
    try {
      await assignSubstituteTeacher({
        date: subDate,
        slot: activeSubstituteSlot,
        substituteTeacherId: selectedSubTeacherId,
        reason: subReason.trim() || 'Substitute arrangement',
        isManualOverride: allowOverride && selectedCandidateWarnings.length > 0,
        assignedBy: user?.fullName || 'Academic Coordinator',
        actorEmail,
        actorRole,
      });
      setBanner({
        ok: true,
        text: `Assigned ${teacherMap.get(selectedSubTeacherId)} as substitute for ${classMap.get(
          activeSubstituteSlot.class_id
        )} (${sectionMap.get(activeSubstituteSlot.section_id)}) Period ${
          activeSubstituteSlot.period_number
        }.`,
      });
      setAllowOverride(false);
    } catch (err) {
      setBanner({
        ok: false,
        text: err instanceof Error ? err.message : 'Unable to assign substitute teacher.',
      });
    }
  };

  const handleExportSubstitutionsCsv = () => {
    const header =
      'Date,Period,Class,Section,Subject,Absent Teacher,Substitute Teacher,Room,Override,Status,Reason';
    const rows = data.substituteAssignments.map((s) =>
      [
        s.date,
        `P${s.period_number}`,
        `"${classMap.get(s.class_id) || s.class_id}"`,
        `"${sectionMap.get(s.section_id) || s.section_id}"`,
        `"${subjectMap.get(s.subject_id) || s.subject_id}"`,
        `"${teacherMap.get(s.absent_teacher_id) || s.absent_teacher_id}"`,
        `"${teacherMap.get(s.substitute_teacher_id) || s.substitute_teacher_id}"`,
        s.room,
        s.is_manual_override ? 'Yes' : 'No',
        s.status,
        `"${s.reason.replace(/"/g, '""')}"`,
      ].join(',')
    );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ris_substitute_report_${subDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Period-wise Attendance
  const activePeriodSlot = useMemo(
    () => data.timetable.find((s) => s.id === selectedPeriodSlotId) || data.timetable[0] || null,
    [data.timetable, selectedPeriodSlotId]
  );

  const periodStudents = useMemo(() => {
    if (!activePeriodSlot) return [];
    return data.students
      .filter(
        (st) =>
          st.is_active &&
          st.class_id === activePeriodSlot.class_id &&
          st.section_id === activePeriodSlot.section_id
      )
      .sort((a, b) => Number(a.roll_number) - Number(b.roll_number));
  }, [data.students, activePeriodSlot]);

  const handleSavePeriodAttendance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePeriodSlot) return;
    const presentIds: string[] = [];
    const absentIds: string[] = [];
    const lateIds: string[] = [];

    for (const st of periodStudents) {
      const status = studentPresenceMap[st.id] || 'Present';
      if (status === 'Absent') absentIds.push(st.id);
      else if (status === 'Late') lateIds.push(st.id);
      else presentIds.push(st.id);
    }

    await savePeriodAttendance({
      id: `patt-${periodDate}-${activePeriodSlot.id}`,
      date: periodDate,
      timetable_slot_id: activePeriodSlot.id,
      class_id: activePeriodSlot.class_id,
      section_id: activePeriodSlot.section_id,
      period_number: activePeriodSlot.period_number,
      subject_id: activePeriodSlot.subject_id,
      teacher_id: activePeriodSlot.teacher_id,
      present_student_ids: presentIds,
      absent_student_ids: absentIds,
      late_student_ids: lateIds,
      topic_covered: topicCovered.trim() || `${subjectMap.get(activePeriodSlot.subject_id) || 'Lesson'}`,
      marked_at: new Date().toISOString(),
    });
    setBanner({
      ok: true,
      text: `Saved Period ${activePeriodSlot.period_number} attendance (${presentIds.length} Present, ${lateIds.length} Late, ${absentIds.length} Absent).`,
    });
    setTopicCovered('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setModuleTab('easy_builder')}
            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-3.5 py-2 text-xs font-semibold cursor-pointer ${
              moduleTab === 'easy_builder'
                ? 'bg-[#0F294A] text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <CalendarClock className="h-3.5 w-3.5" />
            Easy Weekly Builder
          </button>
          <button
            type="button"
            onClick={() => setModuleTab('schedule')}
            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-3.5 py-2 text-xs font-semibold cursor-pointer ${
              moduleTab === 'schedule'
                ? 'bg-[#0F294A] text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Auto-Generator ({data.timetable.length})
          </button>
          <button
            type="button"
            onClick={() => setModuleTab('substitutes')}
            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-3.5 py-2 text-xs font-semibold ${
              moduleTab === 'substitutes'
                ? 'bg-[#0F294A] text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <UserCheck className="h-3.5 w-3.5" />
            Substitute Allocation ({data.substituteAssignments.length})
          </button>
          <button
            type="button"
            onClick={() => setModuleTab('period_attendance')}
            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-3.5 py-2 text-xs font-semibold ${
              moduleTab === 'period_attendance'
                ? 'bg-[#0F294A] text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <ClipboardCheck className="h-3.5 w-3.5" />
            Period-Wise Attendance ({data.periodAttendance.length})
          </button>
        </div>
      </div>

      {banner && (
        <div
          className={`flex items-center justify-between rounded-lg border px-4 py-3 text-sm ${
            banner.ok
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-rose-200 bg-rose-50 text-rose-900'
          }`}
        >
          <span>{banner.text}</span>
          <button type="button" onClick={() => setBanner(null)} className="text-xs underline">
            Dismiss
          </button>
        </div>
      )}

      {moduleTab === 'easy_builder' && <SimpleTimetableBuilder />}

      {moduleTab === 'schedule' && (
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-5 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 font-serif text-lg font-bold text-[#0F294A]">
              <CalendarClock className="h-4 w-4" />
              Constraints & Quotas
            </h3>
            <button
              type="button"
              onClick={handleSaveConfig}
              className="inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1 text-xs font-semibold text-[#0F294A] hover:bg-slate-50"
            >
              <Save className="h-3.5 w-3.5" />
              Save Rules
            </button>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">Working Days</label>
            <div className="flex flex-wrap gap-1.5">
              {ALL_DAYS.map((day) => {
                const active = draftConfig.working_days.includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => toggleWorkingDay(day)}
                    className={`rounded border px-2.5 py-1 text-xs font-semibold ${
                      active
                        ? 'border-[#0F294A] bg-[#0F294A] text-white'
                        : 'border-slate-300 bg-white text-slate-600'
                    }`}
                  >
                    {day.slice(0, 3)}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Periods / Day
              </label>
              <input
                type="number"
                min={1}
                max={10}
                value={draftConfig.periods_per_day}
                onChange={(e) =>
                  setDraftConfig((p) => ({ ...p, periods_per_day: Number(e.target.value) }))
                }
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 font-mono text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Max Teacher Load / Wk
              </label>
              <input
                type="number"
                min={1}
                max={48}
                value={draftConfig.max_weekly_periods_per_teacher}
                onChange={(e) =>
                  setDraftConfig((p) => ({
                    ...p,
                    max_weekly_periods_per_teacher: Number(e.target.value),
                  }))
                }
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 font-mono text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Available Rooms (comma-separated)
            </label>
            <input
              type="text"
              value={roomsInput}
              onChange={(e) => setRoomsInput(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs"
            />
          </div>

          <form onSubmit={handleAddQuota} className="space-y-2 border-t border-slate-100 pt-3">
            <div className="text-xs font-semibold text-slate-700">Add Subject Weekly Quota</div>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={qClassId}
                onChange={(e) => setQClassId(e.target.value)}
                className="rounded border border-slate-300 px-2 py-1.5 text-xs"
              >
                {data.classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <select
                value={qSectionId}
                onChange={(e) => setQSectionId(e.target.value)}
                className="rounded border border-slate-300 px-2 py-1.5 text-xs"
              >
                {data.sections
                  .filter((s) => s.class_id === qClassId)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      Sec {s.name}
                    </option>
                  ))}
              </select>
              <select
                value={qSubjectId}
                onChange={(e) => setQSubjectId(e.target.value)}
                className="rounded border border-slate-300 px-2 py-1.5 text-xs"
              >
                {data.subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <select
                value={qTeacherId}
                onChange={(e) => setQTeacherId(e.target.value)}
                className="rounded border border-slate-300 px-2 py-1.5 text-xs"
              >
                {data.teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.full_name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex gap-2">
              <input
                type="number"
                min={1}
                max={12}
                value={qPeriods}
                onChange={(e) => setQPeriods(Number(e.target.value))}
                className="w-24 rounded border border-slate-300 px-2 py-1.5 font-mono text-xs"
              />
              <button
                type="submit"
                className="flex-1 rounded bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-900"
              >
                Add / Update Quota
              </button>
            </div>
          </form>

          <div className="max-h-48 space-y-1.5 overflow-y-auto border-t border-slate-100 pt-2 text-xs">
            {draftConfig.class_subject_weekly_quotas.map((q, idx) => (
              <div
                key={`${q.class_id}-${q.section_id}-${q.subject_id}`}
                className="flex items-center justify-between rounded bg-slate-50 px-2.5 py-1.5"
              >
                <span>
                  <strong>
                    {classMap.get(q.class_id)} ({sectionMap.get(q.section_id)})
                  </strong>{' '}
                  • {subjectMap.get(q.subject_id)} • {teacherMap.get(q.teacher_id)}
                </span>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-semibold text-[#0F294A]">
                    {q.periods_per_week}/wk
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemoveQuota(idx)}
                    className="text-rose-600 hover:underline"
                  >
                    ×
                  </button>
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={handleGeneratePreview}
            className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#0F294A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#173b69]"
          >
            <Sparkles className="h-4 w-4 text-[#D4AD60]" />
            Generate Conflict-Free Timetable Preview
          </button>
        </div>

        <div className="space-y-4 lg:col-span-7">
          {previewResult && !previewResult.ok && (
            <div className="rounded-lg border border-rose-300 bg-rose-50 p-4 text-xs text-rose-900">
              <div className="flex items-center gap-2 font-bold">
                <AlertTriangle className="h-4 w-4" />
                Scheduling Conflicts Detected
              </div>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                {previewResult.conflicts.map((c, idx) => (
                  <li key={idx}>{c}</li>
                ))}
              </ul>
            </div>
          )}

          {previewResult && previewResult.ok && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-300 bg-emerald-50 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-900">
                <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                Preview Ready ({previewResult.slots.length} periods, 0 teacher/room/class conflicts)
              </div>
              <button
                type="button"
                onClick={handlePublish}
                className="rounded-md bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                Publish Timetable
              </button>
            </div>
          )}

          <div className="rounded-lg border border-slate-200 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
              <div className="flex items-center gap-2">
                {(['class', 'teacher', 'room'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setViewMode(m);
                      if (m === 'class') {
                        setSelectedFilterId(
                          `${data.classes[0]?.id || ''}::${data.sections[0]?.id || ''}`
                        );
                      } else if (m === 'teacher') {
                        setSelectedFilterId(data.teachers[0]?.id || '');
                      } else {
                        setSelectedFilterId(roomsList[0] || '');
                      }
                    }}
                    className={`rounded px-2.5 py-1 text-xs font-semibold capitalize ${
                      viewMode === m
                        ? 'bg-[#0F294A] text-white'
                        : 'border border-slate-200 text-slate-700'
                    }`}
                  >
                    {m} View
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                {viewMode === 'class' && (
                  <select
                    value={selectedFilterId}
                    onChange={(e) => setSelectedFilterId(e.target.value)}
                    className="rounded border border-slate-300 px-2.5 py-1 text-xs"
                  >
                    {data.sections.map((sec) => (
                      <option key={sec.id} value={`${sec.class_id}::${sec.id}`}>
                        {classMap.get(sec.class_id)} ({sec.name})
                      </option>
                    ))}
                  </select>
                )}
                {viewMode === 'teacher' && (
                  <select
                    value={selectedFilterId}
                    onChange={(e) => setSelectedFilterId(e.target.value)}
                    className="rounded border border-slate-300 px-2.5 py-1 text-xs"
                  >
                    {data.teachers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.full_name}
                      </option>
                    ))}
                  </select>
                )}
                {viewMode === 'room' && (
                  <select
                    value={selectedFilterId}
                    onChange={(e) => setSelectedFilterId(e.target.value)}
                    className="rounded border border-slate-300 px-2.5 py-1 text-xs"
                  >
                    {roomsList.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                )}
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1 text-xs font-semibold text-[#0F294A] hover:bg-slate-50"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Day</th>
                    <th className="px-3 py-2 font-semibold">Period</th>
                    <th className="px-3 py-2 font-semibold">Class & Section</th>
                    <th className="px-3 py-2 font-semibold">Subject</th>
                    <th className="px-3 py-2 font-semibold">Teacher</th>
                    <th className="px-3 py-2 font-semibold">Room</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredSlots.map((slot) => (
                    <tr key={slot.id}>
                      <td className="px-3 py-2 font-semibold text-[#0F294A]">
                        {slot.day_of_week}
                      </td>
                      <td className="px-3 py-2 font-mono text-slate-600">
                        P{slot.period_number} ({slot.time_range})
                      </td>
                      <td className="px-3 py-2">
                        {classMap.get(slot.class_id)} ({sectionMap.get(slot.section_id)})
                      </td>
                      <td className="px-3 py-2 font-semibold">
                        {subjectMap.get(slot.subject_id) || slot.subject_id}
                      </td>
                      <td className="px-3 py-2 text-slate-700">
                        {teacherMap.get(slot.teacher_id) || slot.teacher_id}
                      </td>
                      <td className="px-3 py-2 font-mono text-slate-600">{slot.room}</td>
                    </tr>
                  ))}
                  {filteredSlots.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-6 text-center text-slate-500">
                        No slots scheduled for this selection yet. Add quotas and click Generate
                        Preview.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {previewResult && (
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-600">
                Teacher Weekly Load Balance
              </h4>
              <div className="grid gap-2 sm:grid-cols-2">
                {previewResult.teacherLoadSummary.map((tl) => (
                  <div
                    key={tl.teacherId}
                    className="flex items-center justify-between rounded border border-slate-100 bg-slate-50 px-3 py-2 text-xs"
                  >
                    <span className="font-semibold text-[#0F294A]">{tl.teacherName}</span>
                    <span className="font-mono tabular-nums text-slate-700">
                      {tl.assignedPeriods} / {tl.maxWeeklyPeriods} periods
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
      )}

      {/* Substitute Teacher Allocation & Daily Report */}
      {moduleTab === 'substitutes' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-5 lg:col-span-5">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 font-serif text-base font-bold text-[#0F294A]">
                <UserCheck className="h-4 w-4 text-[#D4AD60]" />
                Smart Substitute Finder
              </h3>
              <span className="rounded bg-[#F7F6F1] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#0F294A]">
                {subDayOfWeek}
              </span>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Substitution Date
              </label>
              <input
                type="date"
                value={subDate}
                onChange={(e) => setSubDate(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 font-mono text-xs"
              />
            </div>

            <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-xs">
              <div className="font-semibold text-[#0F294A]">
                Absent / On-Leave Teachers on {subDate}:{' '}
                <span className="font-mono">{absentTeachersOnDate.length}</span>
              </div>
              {absentTeachersOnDate.length > 0 ? (
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {absentTeachersOnDate.map((t) => (
                    <span
                      key={t.id}
                      className="rounded border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-800"
                    >
                      {t.full_name}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="mt-1 text-[11px] text-slate-500">
                  No approved leave or absence flagged on this date. You can still select any
                  scheduled period below to arrange cover.
                </p>
              )}
            </div>

            <form onSubmit={handleAssignSubstitute} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Period Requiring Cover ({daySlotsOnSubDate.length} slots on {subDayOfWeek})
                </label>
                <select
                  value={activeSubstituteSlot?.id || ''}
                  onChange={(e) => setSelectedAbsentSlotId(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
                >
                  {daySlotsOnSubDate.map((slot) => {
                    const isAbsent = absentTeachersOnDate.some((t) => t.id === slot.teacher_id);
                    return (
                      <option key={slot.id} value={slot.id}>
                        P{slot.period_number} • {classMap.get(slot.class_id)} (
                        {sectionMap.get(slot.section_id)}) • {subjectMap.get(slot.subject_id)} —{' '}
                        {teacherMap.get(slot.teacher_id)} {isAbsent ? '[ABSENT]' : ''}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Ranked Available Substitutes
                </label>
                <select
                  value={selectedSubTeacherId}
                  onChange={(e) => setSelectedSubTeacherId(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
                >
                  <option value="">-- Choose Substitute Teacher --</option>
                  {smartCandidates.map((cand) => (
                    <option key={cand.teacher.id} value={cand.teacher.id}>
                      {cand.isFreeInSlot ? '★ FREE' : '⚠ BUSY'} | {cand.teacher.full_name} (
                      {cand.subjectMatch ? 'Subject Match' : 'General'} • Load {cand.weeklyLoad}/
                      {cand.maxWeeklyLoad})
                    </option>
                  ))}
                </select>
              </div>

              {selectedCandidateWarnings.length > 0 && (
                <div className="space-y-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
                  <div className="flex items-center gap-1.5 font-bold">
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-700" />
                    Conflict Warning Detected
                  </div>
                  <ul className="list-disc space-y-0.5 pl-4 text-[11px]">
                    {selectedCandidateWarnings.map((w, idx) => (
                      <li key={idx}>{w}</li>
                    ))}
                  </ul>
                  <label className="flex items-center gap-2 pt-1 text-[11px] font-semibold">
                    <input
                      type="checkbox"
                      checked={allowOverride}
                      onChange={(e) => setAllowOverride(e.target.checked)}
                    />
                    Confirm Manual Override (audit logged)
                  </label>
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Reason</label>
                <input
                  type="text"
                  value={subReason}
                  onChange={(e) => setSubReason(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs"
                />
              </div>

              <button
                type="submit"
                className="w-full rounded-md bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#193b68]"
              >
                Assign Substitute Teacher
              </button>
            </form>
          </div>

          <div className="space-y-4 lg:col-span-7">
            <div className="rounded-lg border border-slate-200 bg-white">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
                <h3 className="font-serif text-base font-bold text-[#0F294A]">
                  Daily Substitution Schedule & Report
                </h3>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleExportSubstitutionsCsv}
                    className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded border border-slate-300 px-2.5 py-1 text-xs font-semibold text-[#0F294A] hover:bg-slate-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    CSV
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded border border-slate-300 px-2.5 py-1 text-xs font-semibold text-[#0F294A] hover:bg-slate-50"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    Print
                  </button>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Date & Period</th>
                      <th className="px-3 py-2 font-semibold">Class & Subject</th>
                      <th className="px-3 py-2 font-semibold">Absent → Substitute</th>
                      <th className="px-3 py-2 font-semibold">Status</th>
                      <th className="px-3 py-2 font-semibold">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.substituteAssignments.map((sub) => (
                      <tr key={sub.id}>
                        <td className="px-3 py-2.5 font-mono">
                          <div>{sub.date}</div>
                          <div className="text-[11px] text-slate-500">
                            P{sub.period_number} • {sub.room}
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-semibold text-[#0F294A]">
                            {classMap.get(sub.class_id)} ({sectionMap.get(sub.section_id)})
                          </div>
                          <div className="text-[11px] text-slate-600">
                            {subjectMap.get(sub.subject_id)}
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="text-[11px] text-rose-700 line-through">
                            {teacherMap.get(sub.absent_teacher_id) || sub.absent_teacher_id}
                          </div>
                          <div className="font-semibold text-emerald-700">
                            → {teacherMap.get(sub.substitute_teacher_id) || sub.substitute_teacher_id}
                          </div>
                          {sub.is_manual_override && (
                            <span className="text-[10px] font-semibold text-amber-700">
                              Manual Override
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          <span
                            className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                              sub.status === 'Completed'
                                ? 'bg-emerald-50 text-emerald-700'
                                : sub.status === 'Cancelled'
                                  ? 'bg-slate-100 text-slate-600'
                                  : 'bg-amber-50 text-amber-900'
                            }`}
                          >
                            {sub.status}
                          </span>
                        </td>
                        <td className="px-3 py-2.5">
                          {sub.status === 'Assigned' && (
                            <div className="flex gap-1">
                              <button
                                type="button"
                                onClick={() => updateSubstituteStatus(sub.id, 'Completed')}
                                className="rounded bg-emerald-700 px-2 py-1 text-[10px] font-semibold text-white"
                              >
                                Complete
                              </button>
                              <button
                                type="button"
                                onClick={() => updateSubstituteStatus(sub.id, 'Cancelled')}
                                className="rounded border border-slate-300 px-2 py-1 text-[10px] font-semibold text-slate-700"
                              >
                                Cancel
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                    {data.substituteAssignments.length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                          No substitute teacher assignments logged yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Period-Wise Student Attendance */}
      {moduleTab === 'period_attendance' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleSavePeriodAttendance}
            className="space-y-4 rounded-lg border border-slate-200 bg-white p-5 lg:col-span-7"
          >
            <h3 className="flex items-center gap-2 font-serif text-base font-bold text-[#0F294A]">
              <ClipboardCheck className="h-4 w-4 text-[#D4AD60]" />
              Mark Period-Wise Classroom Attendance
            </h3>
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Date</label>
                <input
                  type="date"
                  value={periodDate}
                  onChange={(e) => setPeriodDate(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Timetable Period
                </label>
                <select
                  value={activePeriodSlot?.id || ''}
                  onChange={(e) => {
                    setSelectedPeriodSlotId(e.target.value);
                    setStudentPresenceMap({});
                  }}
                  className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
                >
                  {data.timetable.map((slot) => (
                    <option key={slot.id} value={slot.id}>
                      {slot.day_of_week} P{slot.period_number} • {classMap.get(slot.class_id)} (
                      {sectionMap.get(slot.section_id)}) • {subjectMap.get(slot.subject_id)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Lesson / Topic Covered
              </label>
              <input
                type="text"
                value={topicCovered}
                onChange={(e) => setTopicCovered(e.target.value)}
                placeholder="e.g. Quadratic Equations Exercise 4.2"
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs"
              />
            </div>

            <div className="overflow-x-auto rounded border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Roll</th>
                    <th className="px-3 py-2 font-semibold">Student</th>
                    <th className="px-3 py-2 font-semibold">Period Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {periodStudents.map((st) => {
                    const current = studentPresenceMap[st.id] || 'Present';
                    return (
                      <tr key={st.id}>
                        <td className="px-3 py-2 font-mono">{st.roll_number}</td>
                        <td className="px-3 py-2 font-semibold text-[#0F294A]">{st.full_name}</td>
                        <td className="px-3 py-2">
                          <div className="flex gap-1.5">
                            {(['Present', 'Late', 'Absent'] as const).map((status) => (
                              <button
                                key={status}
                                type="button"
                                onClick={() =>
                                  setStudentPresenceMap((prev) => ({ ...prev, [st.id]: status }))
                                }
                                className={`rounded px-2.5 py-1 text-[11px] font-semibold ${
                                  current === status
                                    ? status === 'Present'
                                      ? 'bg-emerald-700 text-white'
                                      : status === 'Late'
                                        ? 'bg-amber-600 text-white'
                                        : 'bg-rose-700 text-white'
                                    : 'border border-slate-300 bg-white text-slate-600'
                                }`}
                              >
                                {status}
                              </button>
                            ))}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {periodStudents.length === 0 && (
                    <tr>
                      <td colSpan={3} className="px-4 py-6 text-center text-slate-500">
                        No enrolled students in this class/section.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <button
              type="submit"
              className="rounded-md bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#193b68]"
            >
              Save Period Attendance
            </button>
          </form>

          <div className="rounded-lg border border-slate-200 bg-white p-5 lg:col-span-5">
            <h3 className="mb-3 font-serif text-base font-bold text-[#0F294A]">
              Recent Period Attendance Logs
            </h3>
            <div className="space-y-2.5">
              {data.periodAttendance.map((rec) => (
                <div
                  key={rec.id}
                  className="rounded border border-slate-200 bg-slate-50 p-3 text-xs"
                >
                  <div className="flex items-center justify-between font-semibold text-[#0F294A]">
                    <span>
                      {classMap.get(rec.class_id)} ({sectionMap.get(rec.section_id)}) • P
                      {rec.period_number}
                    </span>
                    <span className="font-mono text-[11px] text-slate-600">{rec.date}</span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-600">
                    {subjectMap.get(rec.subject_id)} • {rec.topic_covered}
                  </div>
                  <div className="mt-1.5 flex gap-3 font-mono text-[11px]">
                    <span className="text-emerald-700">
                      Present: {rec.present_student_ids.length}
                    </span>
                    <span className="text-amber-700">Late: {rec.late_student_ids.length}</span>
                    <span className="text-rose-700">Absent: {rec.absent_student_ids.length}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

