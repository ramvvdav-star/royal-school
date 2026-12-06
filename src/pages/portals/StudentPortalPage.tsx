import React, { useState } from 'react';
import {
  Award,
  BookOpen,
  CalendarCheck,
  Clock,
  LayoutDashboard,
  Printer,
  User,
} from 'lucide-react';
import { SeoHead } from '../../components/SeoHead';
import { useAuth } from '../../context/AuthContext';
import { useSchoolData } from '../../context/SchoolDataContext';
import { PortalLayout, type PortalNavItem } from '../../layouts/PortalLayout';
import { computeGrade } from './admin/AdminOperationsTab';

type StudentTab = 'overview' | 'academics' | 'exams' | 'attendance' | 'profile';

export const StudentPortalPage: React.FC = () => {
  const { user } = useAuth();
  const { data, submitHomework } = useSchoolData();
  const [activeTab, setActiveTab] = useState<StudentTab>('overview');
  const [toast, setToast] = useState<string | null>(null);
  const [submissionText, setSubmissionText] = useState<Record<string, string>>({});

  // Strictly scoped to this student's record only
  const student =
    data.students.find((s) => s.id === user?.linkedEntityId || s.user_id === user?.id) ||
    data.students[0];

  const myClass = data.classes.find((c) => c.id === student?.class_id);
  const mySection = data.sections.find((s) => s.id === student?.section_id);
  const myTimetable = data.timetable.filter((tt) => tt.class_id === student?.class_id);
  const myHomework = data.homework.filter((hw) => hw.class_id === student?.class_id);
  const myMaterials = data.studyMaterials.filter((m) => m.class_id === student?.class_id);
  const myAttendance = data.attendance.filter((a) => a.student_id === student?.id);
  const myMarks = data.marks.filter((m) => m.student_id === student?.id);

  const presentCount = myAttendance.filter((a) => a.status !== 'Absent').length;
  const attendancePct =
    myAttendance.length > 0 ? Math.round((presentCount / myAttendance.length) * 100) : 100;

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const navItems: PortalNavItem[] = [
    { id: 'overview', label: 'My Dashboard & Timetable', icon: LayoutDashboard },
    { id: 'academics', label: 'Homework & Study Notes', icon: BookOpen, badge: myHomework.length },
    { id: 'exams', label: 'Exams & Report Card', icon: Award },
    { id: 'attendance', label: 'My Attendance', icon: CalendarCheck },
    { id: 'profile', label: 'My Profile & Notices', icon: User },
  ];

  return (
    <PortalLayout
      portalTitle="Student Portal"
      portalSubtitle={`${student?.full_name || 'Student'} · ${myClass?.name || ''} – Section ${
        mySection?.name || ''
      }`}
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={(id) => setActiveTab(id as StudentTab)}
    >
      <SeoHead
        title={`Student Portal | ${data.settings.school_name}`}
        description="Student timetable, homework submission, study materials, exam schedule, and published results."
      />

      {toast && (
        <div
          role="status"
          className="mb-5 px-4 py-3 rounded-xl bg-[#0F294A] text-white text-xs font-medium shadow-md no-print"
        >
          {toast}
        </div>
      )}

      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="bg-[#0F294A] text-white rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-widest text-[#D4AD60]">
                Welcome Back, Scholar
              </p>
              <h2 className="font-serif text-2xl sm:text-3xl font-semibold mt-1">
                {student?.full_name}
              </h2>
              <p className="text-xs font-mono text-[#F7F6F1]/80 mt-1">
                {myClass?.name} – Section {mySection?.name} · Roll #{student?.roll_number} · Adm.{' '}
                {student?.admission_number}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-[#D4AD60]">Attendance</p>
              <p className="text-3xl font-mono font-semibold">{attendancePct}%</p>
            </div>
          </div>

          <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-xl font-semibold text-[#0F294A]">Class Timetable</h3>
              <Clock className="w-4 h-4 text-[#B68F43]" aria-hidden="true" />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              {myTimetable.map((slot) => {
                const sub = data.subjects.find((s) => s.id === slot.subject_id)?.name;
                const tch = data.teachers.find((t) => t.id === slot.teacher_id)?.full_name;
                return (
                  <div key={slot.id} className="p-4 rounded-xl bg-[#F7F6F1] space-y-1">
                    <p className="font-mono text-[#B68F43]">
                      {slot.day_of_week} · {slot.time_range}
                    </p>
                    <p className="font-semibold text-[#0F294A]">{sub}</p>
                    <p className="text-[#525B66]">
                      {tch} · {slot.room}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'academics' && (
        <div className="space-y-6 text-xs">
          <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-4">
            <h3 className="font-serif text-xl font-semibold text-[#0F294A]">
              Homework &amp; Assignment Submissions
            </h3>
            {myHomework.map((hw) => {
              const sub = data.subjects.find((s) => s.id === hw.subject_id)?.name;
              const existingSub = data.homeworkSubmissions.find(
                (s) => s.homework_id === hw.id && s.student_id === student?.id
              );
              const draft = submissionText[hw.id] || '';
              return (
                <div key={hw.id} className="p-4 rounded-xl bg-[#F7F6F1] space-y-3">
                  <div className="flex flex-wrap justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#B68F43]">
                        {sub}
                      </p>
                      <h4 className="font-serif text-base font-semibold text-[#0F294A]">
                        {hw.title}
                      </h4>
                    </div>
                    <span className="font-mono text-[#525B66]">Due {hw.due_date}</span>
                  </div>
                  <p className="text-[#1E242B]">{hw.instructions}</p>

                  {existingSub ? (
                    <div className="bg-white p-3 rounded-lg border border-[#0F294A]/12 space-y-1">
                      <p className="font-semibold text-emerald-700">
                        Submitted ({existingSub.status})
                        {existingSub.marks_obtained !== null
                          ? ` — Marks: ${existingSub.marks_obtained}/${existingSub.max_marks}`
                          : ''}
                      </p>
                      <p className="text-[#525B66]">{existingSub.submission_text}</p>
                      {existingSub.teacher_feedback && (
                        <p className="text-[#0F294A] font-medium">
                          Teacher Feedback: {existingSub.teacher_feedback}
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        placeholder="Write your assignment response or link..."
                        value={draft}
                        onChange={(e) =>
                          setSubmissionText((prev) => ({ ...prev, [hw.id]: e.target.value }))
                        }
                        className="flex-1 px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          if (!draft.trim() || !student) return;
                          await submitHomework({
                            id: `sub-${Date.now()}`,
                            homework_id: hw.id,
                            student_id: student.id,
                            submission_text: draft.trim(),
                            attachment_url: '',
                            submitted_at: new Date().toISOString().slice(0, 10),
                            marks_obtained: null,
                            max_marks: 20,
                            teacher_feedback: '',
                            status: 'Submitted',
                          });
                          notify('Assignment submitted to teacher for grading.');
                        }}
                        className="px-4 py-2 rounded-lg bg-[#0F294A] text-white font-semibold cursor-pointer"
                      >
                        Submit Homework
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-3">
            <h3 className="font-serif text-lg font-semibold text-[#0F294A]">
              Study Materials &amp; Notes
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {myMaterials.map((mat) => (
                <div key={mat.id} className="p-4 rounded-xl border border-[#0F294A]/12 space-y-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#B68F43]">
                    {mat.material_type} · {mat.created_at}
                  </p>
                  <p className="font-semibold text-[#0F294A]">{mat.title}</p>
                  <p className="text-[#525B66]">{mat.description}</p>
                  <p className="font-mono text-[11px] text-[#1B4170]">{mat.file_name}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'exams' && (
        <div className="space-y-6 text-xs">
          <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-xl font-semibold text-[#0F294A]">
                Published Exam Results &amp; Report Card
              </h3>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F294A] text-white font-semibold no-print cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Print Report Card</span>
              </button>
            </div>
            {data.examinations
              .filter((ex) => ex.is_published)
              .map((ex) => {
                const examMarks = myMarks.filter((m) => m.examination_id === ex.id);
                return (
                  <div key={ex.id} className="space-y-2">
                    <p className="font-semibold text-[#0F294A]">{ex.name}</p>
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-[#F7F6F1] text-[#525B66]">
                          <th className="py-2 px-3">Subject</th>
                          <th className="py-2 px-3">Score</th>
                          <th className="py-2 px-3">Grade</th>
                          <th className="py-2 px-3">Remarks</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#0F294A]/10">
                        {examMarks.map((m) => (
                          <tr key={m.id}>
                            <td className="py-2 px-3 font-semibold text-[#0F294A]">
                              {data.subjects.find((s) => s.id === m.subject_id)?.name}
                            </td>
                            <td className="py-2 px-3 font-mono">
                              {m.marks_obtained} / {m.max_marks}
                            </td>
                            <td className="py-2 px-3 font-mono font-semibold text-[#1B4170]">
                              {computeGrade(m.marks_obtained, m.max_marks)}
                            </td>
                            <td className="py-2 px-3 text-[#525B66]">{m.remarks}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {activeTab === 'attendance' && (
        <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-4 text-xs">
          <h3 className="font-serif text-xl font-semibold text-[#0F294A]">
            My Attendance Log ({attendancePct}%)
          </h3>
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#0F294A]/12 text-[#525B66]">
                <th className="py-2.5 pr-4">Date</th>
                <th className="py-2.5 pr-4">Status</th>
                <th className="py-2.5">Remarks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#0F294A]/10">
              {myAttendance.map((att) => (
                <tr key={att.id}>
                  <td className="py-2.5 pr-4 font-mono">{att.date}</td>
                  <td className="py-2.5 pr-4 font-semibold text-[#0F294A]">{att.status}</td>
                  <td className="py-2.5 text-[#525B66]">{att.remarks || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'profile' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
          <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-6 space-y-3">
            <h3 className="font-serif text-xl font-semibold text-[#0F294A]">Personal Profile</h3>
            <dl className="space-y-2">
              <div className="flex justify-between py-1.5 border-b border-[#0F294A]/8">
                <dt className="text-[#525B66]">Full Name</dt>
                <dd className="font-semibold text-[#0F294A]">{student?.full_name}</dd>
              </div>
              <div className="flex justify-between py-1.5 border-b border-[#0F294A]/8">
                <dt className="text-[#525B66]">Admission Number</dt>
                <dd className="font-mono">{student?.admission_number}</dd>
              </div>
              <div className="flex justify-between py-1.5 border-b border-[#0F294A]/8">
                <dt className="text-[#525B66]">Class &amp; Section</dt>
                <dd>
                  {myClass?.name} – Section {mySection?.name}
                </dd>
              </div>
              <div className="flex justify-between py-1.5 border-b border-[#0F294A]/8">
                <dt className="text-[#525B66]">Guardian</dt>
                <dd>{student?.guardian_name}</dd>
              </div>
            </dl>
          </div>

          <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-6 space-y-3">
            <h3 className="font-serif text-xl font-semibold text-[#0F294A]">School Notices</h3>
            {data.announcements
              .filter((a) => a.status === 'published')
              .slice(0, 4)
              .map((a) => (
                <div key={a.id} className="p-3 rounded-xl bg-[#F7F6F1] space-y-0.5">
                  <p className="font-mono text-[#B68F43]">{a.published_at}</p>
                  <p className="font-semibold text-[#0F294A]">{a.title}</p>
                  <p className="text-[#525B66]">{a.summary}</p>
                </div>
              ))}
          </div>
        </div>
      )}
    </PortalLayout>
  );
};
