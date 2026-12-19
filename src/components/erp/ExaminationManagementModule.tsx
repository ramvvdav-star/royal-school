import React, { useMemo, useState } from 'react';
import {
  Award,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Lock,
  Plus,
  Printer,
  ShieldAlert,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSchoolData } from '../../context/SchoolDataContext';
import {
  computeExamResultsAndMerit,
  isExamPublished,
  isMarkEditableByTeacher,
  type StudentExamSummary,
} from '../../services/examinationEngine';
import type { ExaminationItem, ExamScheduleItem, MarkRecord } from '../../types/school';

export const ExaminationManagementModule: React.FC<{
  mode: 'controller' | 'teacher' | 'viewer';
  scopedStudentId?: string;
}> = ({ mode, scopedStudentId }) => {
  const { user } = useAuth();
  const {
    data,
    upsertExamination,
    upsertExamSchedule,
    upsertMark,
    publishExamination,
    lockExamination,
    updateMarkWorkflowBatch,
    upsertExamReportComment,
  } = useSchoolData();

  const visibleExams = useMemo(
    () =>
      mode === 'viewer'
        ? data.examinations.filter((e) => isExamPublished(e))
        : data.examinations,
    [data.examinations, mode]
  );

  const [selectedExamId, setSelectedExamId] = useState<string>(
    () => visibleExams[0]?.id || data.examinations[0]?.id || ''
  );
  const [classIdFilter, setClassIdFilter] = useState<string>('all');
  const [reportModalStudent, setReportModalStudent] = useState<StudentExamSummary | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // New Exam Controller Form
  const [newExamName, setNewExamName] = useState('');
  const [newExamType, setNewExamType] =
    useState<NonNullable<ExaminationItem['exam_type']>>('Unit Test');
  const [newExamStart, setNewExamStart] = useState('2027-01-18');
  const [newExamEnd, setNewExamEnd] = useState('2027-01-25');
  const [newPassingPct, setNewPassingPct] = useState(33);

  // Schedule Form
  const [schedClassId, setSchedClassId] = useState(data.classes[0]?.id || '');
  const [schedSubjectId, setSchedSubjectId] = useState(data.subjects[0]?.id || '');
  const [schedDate, setSchedDate] = useState('2027-01-19');
  const [schedTime, setSchedTime] = useState('09:00 – 12:00');
  const [schedMaxMarks, setSchedMaxMarks] = useState(80);
  const [schedPassingMarks, setSchedPassingMarks] = useState(27);
  const [schedRoom, setSchedRoom] = useState('Exam Hall A');

  // Teacher / Marks entry state
  const [marksClassId, setMarksClassId] = useState(data.classes[0]?.id || '');
  const [marksSubjectId, setMarksSubjectId] = useState(data.subjects[0]?.id || '');
  const [draftScores, setDraftScores] = useState<Record<string, { score: string; remarks: string }>>({});

  // Report remarks editor
  const [remarkStudentId, setRemarkStudentId] = useState(data.students[0]?.id || '');
  const [teacherRemarkInput, setTeacherRemarkInput] = useState('');
  const [principalRemarkInput, setPrincipalRemarkInput] = useState('');

  const activeExam =
    visibleExams.find((e) => e.id === selectedExamId) ||
    visibleExams[0] ||
    data.examinations[0];

  const { summaries, subjectStats } = useMemo(() => {
    if (!activeExam) return { summaries: [], subjectStats: [] };
    return computeExamResultsAndMerit({
      exam: activeExam,
      students: data.students,
      classes: data.classes,
      subjects: data.subjects,
      marks: data.marks,
      schedules: data.examSchedules,
      attendance: data.attendance,
      classIdFilter,
    });
  }, [activeExam, data, classIdFilter]);

  const filteredSummaries = useMemo(
    () =>
      scopedStudentId
        ? summaries.filter((s) => s.student.id === scopedStudentId)
        : summaries,
    [summaries, scopedStudentId]
  );

  const examSchedulesForActive = useMemo(
    () =>
      activeExam
        ? data.examSchedules.filter((s) => s.examination_id === activeExam.id)
        : [],
    [activeExam, data.examSchedules]
  );

  const classMap = new Map(data.classes.map((c) => [c.id, c.name]));
  const subjectMap = new Map(data.subjects.map((s) => [s.id, s.name]));
  const sectionMap = new Map(data.sections.map((s) => [s.id, s.name]));

  const handleCreateExam = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    if (!newExamName.trim()) return;
    const item: ExaminationItem = {
      id: `exam-${Date.now()}`,
      name: newExamName.trim(),
      academic_year: '2026-2027',
      start_date: newExamStart,
      end_date: newExamEnd,
      is_published: false,
      exam_type: newExamType,
      passing_percentage: newPassingPct,
      status: 'Marks Entry Open',
    };
    await upsertExamination(item);
    setSelectedExamId(item.id);
    setNewExamName('');
    setFeedback(`Created examination "${item.name}" with marks entry open.`);
  };

  const handleAddSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeExam) return;
    const sched: ExamScheduleItem = {
      id: `es-${Date.now()}`,
      examination_id: activeExam.id,
      class_id: schedClassId,
      subject_id: schedSubjectId,
      exam_date: schedDate,
      time_slot: schedTime,
      max_marks: Number(schedMaxMarks),
      passing_marks: Number(schedPassingMarks),
      room: schedRoom,
      invigilator_teacher_id: data.teachers[0]?.id || null,
    };
    await upsertExamSchedule(sched);
    setFeedback('Examination timetable slot saved.');
  };

  const handleSaveStudentMark = async (studentId: string) => {
    if (!activeExam) return;
    setError(null);
    setFeedback(null);
    const existing = data.marks.find(
      (m) =>
        m.examination_id === activeExam.id &&
        m.student_id === studentId &&
        m.subject_id === marksSubjectId
    );
    if (mode === 'teacher' && !isMarkEditableByTeacher(existing, activeExam)) {
      setError('Marks are locked after approval or result publication.');
      return;
    }
    const sched = data.examSchedules.find(
      (es) =>
        es.examination_id === activeExam.id &&
        es.class_id === marksClassId &&
        es.subject_id === marksSubjectId
    );
    const maxMarks = sched?.max_marks ?? existing?.max_marks ?? 100;
    const draft = draftScores[studentId];
    const scoreVal = Number(draft?.score ?? existing?.marks_obtained ?? 0);
    if (Number.isNaN(scoreVal) || scoreVal < 0 || scoreVal > maxMarks) {
      setError(`Score must be between 0 and ${maxMarks}.`);
      return;
    }

    const record: MarkRecord = {
      id: existing?.id || `mk-${activeExam.id}-${studentId}-${marksSubjectId}`,
      examination_id: activeExam.id,
      student_id: studentId,
      subject_id: marksSubjectId,
      marks_obtained: scoreVal,
      max_marks: maxMarks,
      remarks: draft?.remarks ?? existing?.remarks ?? '',
      workflow_status: 'Draft',
      entered_by_teacher_id: user?.linkedEntityId || null,
      updated_at: new Date().toISOString(),
    };
    await upsertMark(record);
    setFeedback('Draft mark saved.');
  };

  const handleSubmitSubjectMarksForApproval = async () => {
    if (!activeExam) return;
    const targetIds = data.marks
      .filter(
        (m) =>
          m.examination_id === activeExam.id &&
          m.subject_id === marksSubjectId &&
          (m.workflow_status === 'Draft' || !m.workflow_status)
      )
      .map((m) => m.id);
    if (targetIds.length === 0) {
      setError('No draft marks found for this subject to submit.');
      return;
    }
    await updateMarkWorkflowBatch({
      examinationId: activeExam.id,
      markIds: targetIds,
      workflowStatus: 'Submitted',
      actorEmail: user?.email || '',
      actorRole: user?.role || 'teacher',
    });
    setFeedback(`Submitted ${targetIds.length} subject mark entries for Principal/Controller approval.`);
  };

  const handleSaveRemarks = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeExam || !remarkStudentId) return;
    const existing = data.examReportComments.find(
      (c) => c.examination_id === activeExam.id && c.student_id === remarkStudentId
    );
    await upsertExamReportComment({
      id: existing?.id || `erc-${activeExam.id}-${remarkStudentId}`,
      examination_id: activeExam.id,
      student_id: remarkStudentId,
      class_teacher_remarks:
        teacherRemarkInput || existing?.class_teacher_remarks || 'Satisfactory academic progress.',
      principal_remarks:
        principalRemarkInput || existing?.principal_remarks || 'Keep striving for excellence.',
      updated_at: new Date().toISOString(),
    });
    setTeacherRemarkInput('');
    setPrincipalRemarkInput('');
    setFeedback('Report card remarks updated.');
  };

  const studentsInMarksClass = data.students.filter(
    (s) => s.is_active && (!marksClassId || s.class_id === marksClassId)
  );
  const subjectsInMarksClass = data.subjects.filter(
    (s) => !marksClassId || s.class_id === marksClassId
  );

  return (
    <div className="space-y-6">
      {/* Examination Selector & Workflow Status Header */}
      <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#B68F43]">
              CBSE Examination Controller &amp; Evaluation Workflow
            </p>
            <h2 className="font-serif text-2xl font-semibold text-[#0F294A] mt-1 flex items-center gap-2">
              <Award className="w-6 h-6 text-[#D4AD60]" />
              <span>Examinations, Merit Lists &amp; Report Cards</span>
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={activeExam?.id || ''}
              onChange={(e) => setSelectedExamId(e.target.value)}
              className="px-3 py-2 rounded-lg border border-[#0F294A]/15 bg-[#F7F6F1] text-xs font-semibold text-[#0F294A]"
            >
              {visibleExams.length === 0 ? (
                <option value="">No published examinations available yet</option>
              ) : (
                visibleExams.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.name} ({ex.status || (ex.is_published ? 'Published' : 'Draft')})
                  </option>
                ))
              )}
            </select>

            {mode !== 'viewer' && (
              <select
                value={classIdFilter}
                onChange={(e) => setClassIdFilter(e.target.value)}
                className="px-3 py-2 rounded-lg border border-[#0F294A]/15 bg-[#F7F6F1] text-xs"
              >
                <option value="all">All Classes</option>
                {data.classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {activeExam && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#0F294A]/10 text-xs">
            <div className="flex flex-wrap items-center gap-4 text-[#525B66]">
              <span>
                <strong className="text-[#0F294A]">Session:</strong> {activeExam.academic_year}
              </span>
              <span>
                <strong className="text-[#0F294A]">Type:</strong>{' '}
                {activeExam.exam_type || 'Standard'}
              </span>
              <span>
                <strong className="text-[#0F294A]">Passing %:</strong>{' '}
                {activeExam.passing_percentage ?? 33}%
              </span>
              <span>
                <strong className="text-[#0F294A]">Window:</strong> {activeExam.start_date} to{' '}
                {activeExam.end_date}
              </span>
            </div>

            {mode === 'controller' && (
              <div className="flex flex-wrap items-center gap-2">
                {!isExamPublished(activeExam) && (
                  <button
                    type="button"
                    onClick={() =>
                      void publishExamination(
                        activeExam.id,
                        user?.email || '',
                        user?.role || 'principal'
                      ).then(() => setFeedback(`Results published for "${activeExam.name}".`))
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Approve &amp; Publish Results</span>
                  </button>
                )}
                {activeExam.status !== 'Locked' && (
                  <button
                    type="button"
                    onClick={() =>
                      void lockExamination(
                        activeExam.id,
                        user?.email || '',
                        user?.role || 'principal'
                      ).then(() =>
                        setFeedback(`Marks permanently locked for "${activeExam.name}".`)
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F294A] text-white text-xs font-semibold hover:bg-[#1B4170] cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Lock className="w-3.5 h-3.5 text-[#D4AD60]" />
                    <span>Lock Marks After Publication</span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {feedback && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
            {feedback}
          </div>
        )}
        {error && (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* Exam Controller Creation & Schedule Builder */}
      {mode === 'controller' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form
            onSubmit={handleCreateExam}
            className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-3"
          >
            <h3 className="font-serif text-lg font-semibold text-[#0F294A] flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#D4AD60]" />
              <span>Configure New Examination</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <input
                type="text"
                required
                value={newExamName}
                onChange={(e) => setNewExamName(e.target.value)}
                placeholder="Exam Title (e.g., Annual Examination 2027)"
                className="sm:col-span-2 px-3 py-2 rounded-lg border border-[#0F294A]/15"
              />
              <label className="block">
                <span className="font-semibold text-[#0F294A]">Exam Type</span>
                <select
                  value={newExamType}
                  onChange={(e) =>
                    setNewExamType(e.target.value as NonNullable<ExaminationItem['exam_type']>)
                  }
                  className="mt-1 w-full px-3 py-2 rounded-lg border border-[#0F294A]/15 bg-[#F7F6F1]"
                >
                  <option value="Unit Test">Unit Test</option>
                  <option value="Mid-Term">Mid-Term</option>
                  <option value="Pre-Board">Pre-Board</option>
                  <option value="Annual">Annual</option>
                  <option value="Practical">Practical</option>
                </select>
              </label>
              <label className="block">
                <span className="font-semibold text-[#0F294A]">Passing Percentage</span>
                <input
                  type="number"
                  min={20}
                  max={60}
                  value={newPassingPct}
                  onChange={(e) => setNewPassingPct(Number(e.target.value))}
                  className="mt-1 w-full px-3 py-2 rounded-lg border border-[#0F294A]/15 font-mono"
                />
              </label>
              <label className="block">
                <span className="font-semibold text-[#0F294A]">Start Date</span>
                <input
                  type="date"
                  value={newExamStart}
                  onChange={(e) => setNewExamStart(e.target.value)}
                  className="mt-1 w-full px-3 py-2 rounded-lg border border-[#0F294A]/15 font-mono"
                />
              </label>
              <label className="block">
                <span className="font-semibold text-[#0F294A]">End Date</span>
                <input
                  type="date"
                  value={newExamEnd}
                  onChange={(e) => setNewExamEnd(e.target.value)}
                  className="mt-1 w-full px-3 py-2 rounded-lg border border-[#0F294A]/15 font-mono"
                />
              </label>
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#0F294A] text-white text-xs font-semibold hover:bg-[#1B4170] cursor-pointer"
            >
              Create Examination
            </button>
          </form>

          <form
            onSubmit={handleAddSchedule}
            className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-3"
          >
            <h3 className="font-serif text-lg font-semibold text-[#0F294A] flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#D4AD60]" />
              <span>Schedule Subject Paper &amp; Room</span>
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
              <select
                value={schedClassId}
                onChange={(e) => setSchedClassId(e.target.value)}
                className="px-2.5 py-2 rounded-lg border border-[#0F294A]/15 bg-[#F7F6F1]"
              >
                {data.classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <select
                value={schedSubjectId}
                onChange={(e) => setSchedSubjectId(e.target.value)}
                className="px-2.5 py-2 rounded-lg border border-[#0F294A]/15 bg-[#F7F6F1]"
              >
                {data.subjects
                  .filter((s) => !schedClassId || s.class_id === schedClassId)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
              </select>
              <input
                type="date"
                value={schedDate}
                onChange={(e) => setSchedDate(e.target.value)}
                className="px-2.5 py-2 rounded-lg border border-[#0F294A]/15 font-mono"
              />
              <input
                type="text"
                value={schedTime}
                onChange={(e) => setSchedTime(e.target.value)}
                placeholder="09:00 – 12:00"
                className="px-2.5 py-2 rounded-lg border border-[#0F294A]/15"
              />
              <input
                type="number"
                value={schedMaxMarks}
                onChange={(e) => setSchedMaxMarks(Number(e.target.value))}
                placeholder="Max Marks"
                className="px-2.5 py-2 rounded-lg border border-[#0F294A]/15 font-mono"
              />
              <input
                type="number"
                value={schedPassingMarks}
                onChange={(e) => setSchedPassingMarks(Number(e.target.value))}
                placeholder="Pass Marks"
                className="px-2.5 py-2 rounded-lg border border-[#0F294A]/15 font-mono"
              />
              <input
                type="text"
                value={schedRoom}
                onChange={(e) => setSchedRoom(e.target.value)}
                placeholder="Exam Room"
                className="col-span-2 sm:col-span-3 px-2.5 py-2 rounded-lg border border-[#0F294A]/15"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#0F294A] text-white text-xs font-semibold hover:bg-[#1B4170] cursor-pointer"
            >
              Add Subject Schedule
            </button>
          </form>
        </div>
      )}

      {/* Teacher / Controller Marks Entry Workflow */}
      {(mode === 'teacher' || mode === 'controller') && activeExam && (
        <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-serif text-lg font-semibold text-[#0F294A] flex items-center gap-2">
                <ClipboardCheck className="w-5 h-5 text-[#D4AD60]" />
                <span>Marks Entry &amp; Approval Workflow</span>
              </h3>
              <p className="text-xs text-[#525B66]">
                {isExamPublished(activeExam)
                  ? 'Exam is Published/Locked — teacher edits are frozen.'
                  : 'Teachers save Draft scores and submit them for Principal/Controller approval.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={marksClassId}
                onChange={(e) => setMarksClassId(e.target.value)}
                className="px-3 py-2 rounded-lg border border-[#0F294A]/15 bg-[#F7F6F1] text-xs"
              >
                {data.classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <select
                value={marksSubjectId}
                onChange={(e) => setMarksSubjectId(e.target.value)}
                className="px-3 py-2 rounded-lg border border-[#0F294A]/15 bg-[#F7F6F1] text-xs"
              >
                {subjectsInMarksClass.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              {!isExamPublished(activeExam) && (
                <button
                  type="button"
                  onClick={() => void handleSubmitSubjectMarksForApproval()}
                  className="px-3.5 py-2 rounded-lg bg-[#D4AD60] text-[#091B33] text-xs font-bold hover:bg-[#c59d50] cursor-pointer whitespace-nowrap shrink-0"
                >
                  Submit Drafts for Approval
                </button>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#0F294A]/12 text-[#525B66] font-mono uppercase">
                <tr>
                  <th className="py-2 pr-3">Roll</th>
                  <th className="py-2 pr-3">Student</th>
                  <th className="py-2 pr-3">Marks</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">Subject Remarks</th>
                  <th className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#0F294A]/10">
                {studentsInMarksClass.map((stu) => {
                  const existing = data.marks.find(
                    (m) =>
                      m.examination_id === activeExam.id &&
                      m.student_id === stu.id &&
                      m.subject_id === marksSubjectId
                  );
                  const editable =
                    mode === 'controller' || isMarkEditableByTeacher(existing, activeExam);
                  const val =
                    draftScores[stu.id]?.score ??
                    (existing ? String(existing.marks_obtained) : '');
                  const rem =
                    draftScores[stu.id]?.remarks ?? existing?.remarks ?? '';

                  return (
                    <tr key={stu.id}>
                      <td className="py-2 pr-3 font-mono">{stu.roll_number}</td>
                      <td className="py-2 pr-3 font-semibold text-[#0F294A]">
                        {stu.full_name}
                      </td>
                      <td className="py-2 pr-3">
                        <input
                          type="number"
                          disabled={!editable}
                          value={val}
                          onChange={(e) =>
                            setDraftScores((prev) => ({
                              ...prev,
                              [stu.id]: { score: e.target.value, remarks: rem },
                            }))
                          }
                          placeholder="0"
                          className="w-20 px-2 py-1 rounded border border-[#0F294A]/20 font-mono disabled:bg-slate-100"
                        />
                      </td>
                      <td className="py-2 pr-3 font-mono text-[11px]">
                        {existing?.workflow_status || 'Not Entered'}
                      </td>
                      <td className="py-2 pr-3">
                        <input
                          type="text"
                          disabled={!editable}
                          value={rem}
                          onChange={(e) =>
                            setDraftScores((prev) => ({
                              ...prev,
                              [stu.id]: { score: val, remarks: e.target.value },
                            }))
                          }
                          placeholder="Remarks..."
                          className="w-full min-w-[160px] px-2 py-1 rounded border border-[#0F294A]/20 disabled:bg-slate-100"
                        />
                      </td>
                      <td className="py-2 text-right">
                        <button
                          type="button"
                          disabled={!editable}
                          onClick={() => void handleSaveStudentMark(stu.id)}
                          className="px-3 py-1 rounded bg-[#0F294A] text-white text-[11px] font-semibold disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
                        >
                          Save
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Exam Datesheet */}
      {examSchedulesForActive.length > 0 && (
        <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-3">
          <h3 className="font-serif text-lg font-semibold text-[#0F294A]">
            Examination Schedule — {activeExam?.name}
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#0F294A]/10 text-[#525B66] font-mono uppercase">
                <tr>
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 pr-3">Time</th>
                  <th className="py-2 pr-3">Class</th>
                  <th className="py-2 pr-3">Subject</th>
                  <th className="py-2 pr-3">Room</th>
                  <th className="py-2 text-right">Max / Pass</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#0F294A]/10">
                {examSchedulesForActive.map((es) => (
                  <tr key={es.id}>
                    <td className="py-2 pr-3 font-mono">{es.exam_date}</td>
                    <td className="py-2 pr-3 font-mono">{es.time_slot}</td>
                    <td className="py-2 pr-3">{classMap.get(es.class_id) || es.class_id}</td>
                    <td className="py-2 pr-3 font-semibold text-[#0F294A]">
                      {subjectMap.get(es.subject_id) || es.subject_id}
                    </td>
                    <td className="py-2 pr-3">{es.room}</td>
                    <td className="py-2 text-right font-mono tabular-nums">
                      {es.max_marks} / {es.passing_marks ?? Math.ceil(es.max_marks * 0.33)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Merit List & Student Report Cards */}
      <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-serif text-xl font-semibold text-[#0F294A] flex items-center gap-2">
            <FileText className="w-5 h-5 text-[#D4AD60]" />
            <span>
              {mode === 'viewer'
                ? 'Published Results & Printable Report Cards'
                : 'Merit List, Rankings & Student Report Cards'}
            </span>
          </h3>
          {mode !== 'viewer' && (
            <span className="text-xs font-mono text-[#525B66]">
              {filteredSummaries.length} student result(s) computed
            </span>
          )}
        </div>

        {filteredSummaries.length === 0 ? (
          <p className="text-xs text-[#525B66] py-6 text-center">
            {mode === 'viewer'
              ? 'Published results are not yet released for your student profile in this examination.'
              : 'No mark entries recorded yet for this examination.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#0F294A]/12 text-[#525B66] font-mono uppercase">
                <tr>
                  <th className="py-2 pr-3">Rank</th>
                  <th className="py-2 pr-3">Student</th>
                  <th className="py-2 pr-3">Class</th>
                  <th className="py-2 pr-3 text-right">Marks</th>
                  <th className="py-2 pr-3 text-right">Percentage</th>
                  <th className="py-2 pr-3">Grade</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 text-right">Report Card</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#0F294A]/10">
                {filteredSummaries.map((sum) => (
                  <tr key={sum.student.id}>
                    <td className="py-2.5 pr-3 font-mono font-bold text-[#0F294A]">
                      #{sum.rank}
                    </td>
                    <td className="py-2.5 pr-3 font-semibold text-[#0F294A]">
                      {sum.student.full_name}
                    </td>
                    <td className="py-2.5 pr-3 text-[#525B66]">{sum.className}</td>
                    <td className="py-2.5 pr-3 text-right font-mono tabular-nums">
                      {sum.totalObtained} / {sum.totalMax}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono tabular-nums font-semibold text-[#0F294A]">
                      {sum.percentage}%
                    </td>
                    <td className="py-2.5 pr-3 font-mono font-bold">{sum.grade}</td>
                    <td className="py-2.5 pr-3">
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                          sum.resultStatus === 'PASS'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {sum.resultStatus}
                      </span>
                    </td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => setReportModalStudent(sum)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0F294A] text-white text-[11px] font-semibold hover:bg-[#1B4170] cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <Printer className="w-3 h-3 text-[#D4AD60]" />
                        <span>Report Card</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Subject Analytics + Remarks Form (Non-viewer) */}
      {mode !== 'viewer' && subjectStats.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-3">
            <h3 className="font-serif text-lg font-semibold text-[#0F294A]">
              Subject-Wise Examination Analytics
            </h3>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#0F294A]/10 text-[#525B66] font-mono uppercase">
                <tr>
                  <th className="py-2 pr-2">Subject</th>
                  <th className="py-2 pr-2 text-right">Avg %</th>
                  <th className="py-2 pr-2 text-right">High / Low</th>
                  <th className="py-2 text-right">Pass %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#0F294A]/10 font-mono tabular-nums">
                {subjectStats.map((st) => (
                  <tr key={st.subjectId}>
                    <td className="py-2 pr-2 font-sans font-semibold text-[#0F294A]">
                      {st.subjectName}
                    </td>
                    <td className="py-2 pr-2 text-right">{st.averagePct}%</td>
                    <td className="py-2 pr-2 text-right">
                      {st.highestMarks} / {st.lowestMarks}
                    </td>
                    <td className="py-2 text-right text-emerald-700 font-semibold">
                      {st.passRate}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <form
            onSubmit={handleSaveRemarks}
            className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-3"
          >
            <h3 className="font-serif text-lg font-semibold text-[#0F294A]">
              Update Report Card Remarks
            </h3>
            <select
              value={remarkStudentId}
              onChange={(e) => setRemarkStudentId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#0F294A]/15 bg-[#F7F6F1] text-xs"
            >
              {data.students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.full_name} ({s.admission_number})
                </option>
              ))}
            </select>
            <input
              type="text"
              value={teacherRemarkInput}
              onChange={(e) => setTeacherRemarkInput(e.target.value)}
              placeholder="Class Teacher Remarks..."
              className="w-full px-3 py-2 rounded-lg border border-[#0F294A]/15 text-xs"
            />
            {mode === 'controller' && (
              <input
                type="text"
                value={principalRemarkInput}
                onChange={(e) => setPrincipalRemarkInput(e.target.value)}
                placeholder="Principal Remarks..."
                className="w-full px-3 py-2 rounded-lg border border-[#0F294A]/15 text-xs"
              />
            )}
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#0F294A] text-white text-xs font-semibold hover:bg-[#1B4170] cursor-pointer"
            >
              Save Remarks
            </button>
          </form>
        </div>
      )}

      {/* Printable Official Report Card Modal */}
      {reportModalStudent && activeExam && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto print:bg-white print:p-0 print:static">
          <div className="bg-white w-full max-w-3xl rounded-2xl border-2 border-[#0F294A] shadow-2xl overflow-hidden print:shadow-none print:border print:rounded-none">
            <div className="px-6 py-4 bg-[#0F294A] text-white flex items-center justify-between print:hidden">
              <span className="font-serif text-lg font-semibold">
                Official CBSE Progress Report Card
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#D4AD60] text-[#091B33] text-xs font-bold cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print / Save PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setReportModalStudent(null)}
                  className="p-1.5 text-white/80 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-8 space-y-6">
              {/* School Header */}
              <div className="text-center border-b-2 border-[#D4AD60] pb-4">
                <p className="text-[11px] font-mono uppercase tracking-[0.22em] text-[#B68F43]">
                  CBSE Affiliation No. {data.settings.affiliation_number} · School ID{' '}
                  {data.settings.doe_school_id}
                </p>
                <h2 className="font-serif text-2xl font-bold text-[#0F294A] mt-1">
                  {data.settings.school_name}
                </h2>
                <p className="text-xs text-[#525B66]">
                  {data.settings.address_line}, {data.settings.city}, {data.settings.state} –{' '}
                  {data.settings.postal_code}
                </p>
                <p className="mt-2 inline-block px-3 py-1 rounded bg-[#0F294A] text-[#D4AD60] text-xs font-semibold uppercase tracking-wider">
                  Statement of Marks — {activeExam.name} ({activeExam.academic_year})
                </p>
              </div>

              {/* Student Details */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-[#F7F6F1] p-4 rounded-xl border border-[#0F294A]/12 text-xs">
                <div>
                  <span className="text-[#525B66] block">Student Name</span>
                  <strong className="text-[#0F294A]">{reportModalStudent.student.full_name}</strong>
                </div>
                <div>
                  <span className="text-[#525B66] block">Admission No.</span>
                  <strong className="font-mono text-[#0F294A]">
                    {reportModalStudent.student.admission_number}
                  </strong>
                </div>
                <div>
                  <span className="text-[#525B66] block">Class &amp; Section</span>
                  <strong className="text-[#0F294A]">
                    {reportModalStudent.className} –{' '}
                    {sectionMap.get(reportModalStudent.student.section_id) || 'A'} (Roll{' '}
                    {reportModalStudent.student.roll_number})
                  </strong>
                </div>
                <div>
                  <span className="text-[#525B66] block">Attendance &amp; Rank</span>
                  <strong className="font-mono text-[#0F294A]">
                    {reportModalStudent.attendancePercentage}% · Rank #{reportModalStudent.rank}
                  </strong>
                </div>
              </div>

              {/* Marks Table */}
              <table className="w-full text-left text-xs border border-[#0F294A]/20">
                <thead className="bg-[#0F294A] text-white font-mono uppercase">
                  <tr>
                    <th className="p-2.5">Subject</th>
                    <th className="p-2.5 text-right">Max</th>
                    <th className="p-2.5 text-right">Pass</th>
                    <th className="p-2.5 text-right">Obtained</th>
                    <th className="p-2.5 text-center">Grade</th>
                    <th className="p-2.5">Teacher Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#0F294A]/15">
                  {reportModalStudent.subjectMarks.map((sm) => (
                    <tr key={sm.subjectId}>
                      <td className="p-2.5 font-semibold text-[#0F294A]">{sm.subjectName}</td>
                      <td className="p-2.5 text-right font-mono">{sm.max}</td>
                      <td className="p-2.5 text-right font-mono">{sm.passingMarks}</td>
                      <td className="p-2.5 text-right font-mono font-semibold text-[#0F294A]">
                        {sm.obtained}
                      </td>
                      <td className="p-2.5 text-center font-mono font-bold">{sm.grade}</td>
                      <td className="p-2.5 text-[#525B66]">{sm.remarks || '—'}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-[#F7F6F1] font-semibold border-t-2 border-[#0F294A]/20">
                  <tr>
                    <td className="p-2.5 text-[#0F294A]">Grand Total</td>
                    <td className="p-2.5 text-right font-mono">{reportModalStudent.totalMax}</td>
                    <td className="p-2.5 text-right font-mono">—</td>
                    <td className="p-2.5 text-right font-mono text-[#0F294A]">
                      {reportModalStudent.totalObtained} ({reportModalStudent.percentage}%)
                    </td>
                    <td className="p-2.5 text-center font-mono">{reportModalStudent.grade}</td>
                    <td className="p-2.5 font-mono text-[#0F294A]">
                      Result: {reportModalStudent.resultStatus}
                    </td>
                  </tr>
                </tfoot>
              </table>

              {/* Remarks */}
              {(() => {
                const comment = data.examReportComments.find(
                  (c) =>
                    c.examination_id === activeExam.id &&
                    c.student_id === reportModalStudent.student.id
                );
                return (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    <div className="p-3 rounded-lg border border-[#0F294A]/15">
                      <span className="font-semibold text-[#0F294A] block mb-1">
                        Class Teacher Remarks
                      </span>
                      <p className="text-[#525B66]">
                        {comment?.class_teacher_remarks || 'Steady academic progress and discipline.'}
                      </p>
                    </div>
                    <div className="p-3 rounded-lg border border-[#0F294A]/15">
                      <span className="font-semibold text-[#0F294A] block mb-1">
                        Principal Remarks
                      </span>
                      <p className="text-[#525B66]">
                        {comment?.principal_remarks || 'Verified and approved for academic record.'}
                      </p>
                    </div>
                  </div>
                );
              })()}

              {/* Signatures */}
              <div className="grid grid-cols-3 gap-6 pt-8 text-center text-xs text-[#0F294A]">
                <div className="border-t border-[#0F294A]/40 pt-2 font-semibold">
                  Class Teacher
                </div>
                <div className="border-t border-[#0F294A]/40 pt-2 font-semibold">
                  Parent / Guardian
                </div>
                <div className="border-t border-[#0F294A]/40 pt-2 font-semibold">
                  Principal · {data.principal.principal_name}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
