import React, { useState } from 'react';
import { CheckCircle2, Download } from 'lucide-react';
import { AccountingWorkspace } from '../../../components/accounting/AccountingWorkspace';
import { useSchoolData } from '../../../context/SchoolDataContext';
import { exportCsvReport } from '../../../services/repository';
import type { MarkRecord } from '../../../types/school';

export function computeGrade(obtained: number, max: number): string {
  const pct = max > 0 ? (obtained / max) * 100 : 0;
  if (pct >= 91) return 'A1';
  if (pct >= 81) return 'A2';
  if (pct >= 71) return 'B1';
  if (pct >= 61) return 'B2';
  if (pct >= 51) return 'C1';
  if (pct >= 41) return 'C2';
  if (pct >= 33) return 'D';
  return 'E';
}

export const AdminOperationsTab: React.FC<{
  sectionView: 'attendance' | 'fees' | 'exams';
  notify: (msg: string) => void;
}> = ({ sectionView, notify }) => {
  const {
    data,
    upsertExamination,
    upsertExamSchedule,
    upsertMark,
  } = useSchoolData();

  const [newExam, setNewExam] = useState({
    name: '',
    academic_year: '2026-27',
    start_date: new Date().toISOString().slice(0, 10),
    end_date: new Date().toISOString().slice(0, 10),
  });
  const [newMark, setNewMark] = useState({
    examination_id: data.examinations[0]?.id || 'exm-1',
    student_id: data.students[0]?.id || 'stu-1',
    subject_id: data.subjects[0]?.id || 'sub-math10',
    marks_obtained: 85,
    max_marks: 100,
    remarks: 'Consistent progress',
  });

  if (sectionView === 'attendance') {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-[#0F294A]">
              Attendance Monitor
            </h2>
            <p className="text-xs text-[#525B66]">
              Review daily attendance logs submitted by teachers across all classes and sections.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              exportCsvReport(
                'ris-attendance-report.csv',
                ['Date', 'Student', 'Class', 'Status', 'Remarks'],
                data.attendance.map((a) => {
                  const stu = data.students.find((s) => s.id === a.student_id);
                  const cls = data.classes.find((c) => c.id === a.class_id);
                  return [
                    a.date,
                    stu?.full_name || a.student_id,
                    cls?.name || a.class_id,
                    a.status,
                    a.remarks,
                  ];
                })
              )
            }
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-[#0F294A] text-white cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Export Attendance CSV</span>
          </button>
        </div>

        <div className="bg-white border border-[#0F294A]/12 rounded-2xl overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#F7F6F1] border-b border-[#0F294A]/12 text-[#525B66]">
                <th className="py-3 px-4 font-semibold">Date</th>
                <th className="py-3 px-4 font-semibold">Student</th>
                <th className="py-3 px-4 font-semibold">Class</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold">Remarks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#0F294A]/10">
              {data.attendance.map((att) => {
                const stu = data.students.find((s) => s.id === att.student_id);
                const cls = data.classes.find((c) => c.id === att.class_id);
                return (
                  <tr key={att.id}>
                    <td className="py-3 px-4 font-mono">{att.date}</td>
                    <td className="py-3 px-4 font-semibold text-[#0F294A]">
                      {stu?.full_name || att.student_id}
                    </td>
                    <td className="py-3 px-4">{cls?.name || att.class_id}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`font-semibold ${
                          att.status === 'Absent'
                            ? 'text-red-700'
                            : att.status === 'Late'
                            ? 'text-amber-700'
                            : 'text-emerald-700'
                        }`}
                      >
                        {att.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-[#525B66]">{att.remarks || '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (sectionView === 'fees') {
    return <AccountingWorkspace notify={notify} />;
  }

  // 'exams': Examinations, Date Sheet & Marks Publishing
  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-serif text-2xl font-semibold text-[#0F294A]">
          Examinations &amp; Result Publishing
        </h2>
        <p className="text-xs text-[#525B66]">
          Create exams, enter marks, auto-calculate grades, and publish results to Parent &amp;
          Student portals.
        </p>
      </div>

      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!newExam.name.trim()) return;
          const id = `exm-${Date.now()}`;
          await upsertExamination({
            id,
            name: newExam.name.trim(),
            academic_year: newExam.academic_year,
            start_date: newExam.start_date,
            end_date: newExam.end_date,
            is_published: false,
          });
          await upsertExamSchedule({
            id: `exs-${Date.now()}`,
            examination_id: id,
            class_id: data.classes[0]?.id || 'cls-10',
            subject_id: data.subjects[0]?.id || 'sub-math10',
            exam_date: newExam.start_date,
            time_slot: '09:00 AM – 12:00 PM',
            max_marks: 100,
            room: 'Examination Hall',
            invigilator_teacher_id: data.teachers[0]?.id || null,
          });
          setNewExam({ ...newExam, name: '' });
          notify('Examination created and scheduled.');
        }}
        className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs"
      >
        <input
          type="text"
          required
          placeholder="Exam Title (e.g. Annual Examination 2027)"
          value={newExam.name}
          onChange={(e) => setNewExam({ ...newExam, name: e.target.value })}
          className="px-3 py-2 rounded-lg border border-[#0F294A]/20 lg:col-span-2"
        />
        <input
          type="date"
          value={newExam.start_date}
          onChange={(e) => setNewExam({ ...newExam, start_date: e.target.value })}
          className="px-3 py-2 rounded-lg border border-[#0F294A]/20 font-mono"
        />
        <input
          type="date"
          value={newExam.end_date}
          onChange={(e) => setNewExam({ ...newExam, end_date: e.target.value })}
          className="px-3 py-2 rounded-lg border border-[#0F294A]/20 font-mono"
        />
        <button
          type="submit"
          className="px-4 py-2 rounded-lg bg-[#0F294A] text-white font-semibold cursor-pointer"
        >
          + Create Exam
        </button>
      </form>

      {/* Exams List */}
      <div className="space-y-3">
        {data.examinations.map((ex) => (
          <div
            key={ex.id}
            className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 text-xs"
          >
            <div>
              <h3 className="font-serif text-lg font-semibold text-[#0F294A]">{ex.name}</h3>
              <p className="font-mono text-[#525B66]">
                {ex.academic_year} · {ex.start_date} to {ex.end_date}
              </p>
            </div>
            <button
              type="button"
              onClick={async () => {
                await upsertExamination({ ...ex, is_published: !ex.is_published });
                notify(
                  !ex.is_published
                    ? `Results published for ${ex.name}. Parents & Students notified.`
                    : `Results unpublished for ${ex.name}.`
                );
              }}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg font-semibold cursor-pointer ${
                ex.is_published
                  ? 'bg-emerald-700 text-white'
                  : 'bg-[#D4AD60] text-[#091B33]'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{ex.is_published ? 'Published (Click to Hide)' : 'Publish Results'}</span>
            </button>
          </div>
        ))}
      </div>

      {/* Marks Upload */}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const mark: MarkRecord = {
            id: `mrk-${Date.now()}`,
            ...newMark,
          };
          await upsertMark(mark);
          notify('Marks saved with automatic grade calculation.');
        }}
        className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-4 text-xs"
      >
        <p className="font-semibold uppercase tracking-wider text-[#B68F43]">
          Upload / Update Student Marks
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <select
            value={newMark.examination_id}
            onChange={(e) => setNewMark({ ...newMark, examination_id: e.target.value })}
            className="px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white"
          >
            {data.examinations.map((ex) => (
              <option key={ex.id} value={ex.id}>
                {ex.name}
              </option>
            ))}
          </select>
          <select
            value={newMark.student_id}
            onChange={(e) => setNewMark({ ...newMark, student_id: e.target.value })}
            className="px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white"
          >
            {data.students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.full_name}
              </option>
            ))}
          </select>
          <select
            value={newMark.subject_id}
            onChange={(e) => setNewMark({ ...newMark, subject_id: e.target.value })}
            className="px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white"
          >
            {data.subjects.map((sub) => (
              <option key={sub.id} value={sub.id}>
                {sub.name}
              </option>
            ))}
          </select>
          <input
            type="number"
            min={0}
            max={newMark.max_marks}
            value={newMark.marks_obtained}
            onChange={(e) => setNewMark({ ...newMark, marks_obtained: Number(e.target.value) })}
            className="px-3 py-2 rounded-lg border border-[#0F294A]/20 font-mono"
          />
          <input
            type="text"
            placeholder="Remarks"
            value={newMark.remarks}
            onChange={(e) => setNewMark({ ...newMark, remarks: e.target.value })}
            className="px-3 py-2 rounded-lg border border-[#0F294A]/20"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-[#0F294A] text-white font-semibold cursor-pointer"
          >
            Save Marks
          </button>
        </div>

        <div className="pt-3 border-t border-[#0F294A]/10 overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="text-[#525B66] border-b border-[#0F294A]/10">
                <th className="py-2 pr-4">Student</th>
                <th className="py-2 pr-4">Subject</th>
                <th className="py-2 pr-4">Score</th>
                <th className="py-2 pr-4">Grade</th>
                <th className="py-2">Remarks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#0F294A]/8">
              {data.marks.map((m) => {
                const stu = data.students.find((s) => s.id === m.student_id);
                const sub = data.subjects.find((s) => s.id === m.subject_id);
                return (
                  <tr key={m.id}>
                    <td className="py-2 pr-4 font-semibold text-[#0F294A]">
                      {stu?.full_name || m.student_id}
                    </td>
                    <td className="py-2 pr-4">{sub?.name || m.subject_id}</td>
                    <td className="py-2 pr-4 font-mono">
                      {m.marks_obtained} / {m.max_marks}
                    </td>
                    <td className="py-2 pr-4 font-mono font-semibold text-[#1B4170]">
                      {computeGrade(m.marks_obtained, m.max_marks)}
                    </td>
                    <td className="py-2 text-[#525B66]">{m.remarks}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </form>
    </div>
  );
};
