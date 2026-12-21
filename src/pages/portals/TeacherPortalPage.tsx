import React, { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  CalendarCheck,
  CalendarDays,
  ClipboardList,
  Clock,
  FileUp,
  FolderLock,
  LayoutDashboard,
  Library,
  MessageSquare,
  RefreshCw,
} from 'lucide-react';
import { DocumentManagementModule } from '../../components/erp/DocumentManagementModule';
import { ExaminationManagementModule } from '../../components/erp/ExaminationManagementModule';
import { LibraryManagementModule } from '../../components/erp/LibraryManagementModule';
import { SchoolCalendarModule } from '../../components/erp/SchoolCalendarModule';
import { StudentProfileModal } from '../../components/erp/StudentProfileModal';
import { SeoHead } from '../../components/SeoHead';
import { useAuth } from '../../context/AuthContext';
import { useSchoolData } from '../../context/SchoolDataContext';
import { PortalLayout, type PortalNavItem } from '../../layouts/PortalLayout';
import { schoolRepository } from '../../services/repository';
import type {
  AttendanceRecord,
  AttendanceStatus,
  HomeworkItem,
  LeaveApplication,
  StudyMaterialItem,
} from '../../types/school';

type TeacherTab =
  | 'overview'
  | 'attendance'
  | 'substitutions'
  | 'homework'
  | 'materials'
  | 'marks'
  | 'library'
  | 'documents'
  | 'calendar'
  | 'leaves'
  | 'messages';

export const TeacherPortalPage: React.FC = () => {
  const { user } = useAuth();
  const {
    data,
    saveAttendanceBatch,
    upsertHomework,
    gradeHomeworkSubmission,
    upsertStudyMaterial,
    sendMessage,
    submitLeaveApplication,
  } = useSchoolData();

  const [activeTab, setActiveTab] = useState<TeacherTab>('overview');
  const [toast, setToast] = useState<string | null>(null);
  const [profileStudentId, setProfileStudentId] = useState<string | null>(null);

  const teacher =
    data.teachers.find((t) => t.id === user?.linkedEntityId || t.user_id === user?.id) ||
    data.teachers[0];

  const myAssignments = useMemo(
    () => data.teacherAssignments.filter((ta) => ta.teacher_id === teacher?.id),
    [data.teacherAssignments, teacher?.id]
  );
  const mySectionIds = Array.from(new Set(myAssignments.map((a) => a.section_id)));
  const myTimetable = data.timetable.filter((tt) => tt.teacher_id === teacher?.id);

  const [attSectionId, setAttSectionId] = useState<string>(
    mySectionIds[0] || data.sections[0]?.id || 'sec-10a'
  );
  const [attDate, setAttDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [attDraft, setAttDraft] = useState<
    Record<string, { status: AttendanceStatus; remarks: string }>
  >({});

  const [newHw, setNewHw] = useState({
    class_id: myAssignments[0]?.class_id || data.classes[0]?.id || 'cls-10',
    section_id: mySectionIds[0] || data.sections[0]?.id || 'sec-10a',
    subject_id: myAssignments[0]?.subject_id || data.subjects[0]?.id || 'sub-math10',
    title: '',
    instructions: '',
    due_date: new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10),
    attachment_url: '',
    attachment_name: '',
  });

  const [newMat, setNewMat] = useState({
    class_id: myAssignments[0]?.class_id || data.classes[0]?.id || 'cls-10',
    subject_id: myAssignments[0]?.subject_id || data.subjects[0]?.id || 'sub-math10',
    title: '',
    description: '',
    material_type: 'Notes' as StudyMaterialItem['material_type'],
    file_url: '',
    file_name: '',
  });

  const [gradeInputs, setGradeInputs] = useState<
    Record<string, { marks: number; feedback: string }>
  >({});

  const [msgDraft, setMsgDraft] = useState({
    recipient_role: 'parent' as 'parent' | 'student',
    subject: '',
    body: '',
  });

  const [leaveForm, setLeaveForm] = useState({
    leave_type: 'Casual' as LeaveApplication['leave_type'],
    start_date: new Date().toISOString().slice(0, 10),
    end_date: new Date().toISOString().slice(0, 10),
    days_count: 1,
    reason: '',
  });

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const pendingGradingCount = data.homeworkSubmissions.filter(
    (s) => s.status === 'Submitted'
  ).length;
  const myLeaves = data.leaveApplications.filter((l) => l.applicant_id === teacher?.id);
  const mySubstitutions = data.substituteAssignments.filter(
    (s) => s.substitute_teacher_id === teacher?.id || s.absent_teacher_id === teacher?.id
  );
  const myPeriodLogs = data.periodAttendance.filter(
    (p) => p.teacher_id === teacher?.id || mySectionIds.includes(p.section_id)
  );

  const navItems: PortalNavItem[] = [
    { id: 'overview', label: 'Dashboard & Timetable', icon: LayoutDashboard },
    { id: 'attendance', label: 'Mark Attendance', icon: CalendarCheck },
    {
      id: 'substitutions',
      label: 'Substitutions & Periods',
      icon: RefreshCw,
      badge: mySubstitutions.filter((s) => s.substitute_teacher_id === teacher?.id).length || undefined,
    },
    { id: 'homework', label: 'Homework & Grading', icon: ClipboardList, badge: pendingGradingCount },
    { id: 'materials', label: 'Study Materials', icon: BookOpen },
    { id: 'marks', label: 'Exams & Marks Entry', icon: Award },
    { id: 'library', label: 'Library & Borrowings', icon: Library },
    { id: 'documents', label: 'My Documents', icon: FolderLock },
    { id: 'calendar', label: 'School Calendar', icon: CalendarDays },
    { id: 'leaves', label: 'My Leave Requests', icon: Clock },
    { id: 'messages', label: 'Messages & Notices', icon: MessageSquare },
  ];

  const sectionStudents = data.students.filter((s) => s.section_id === attSectionId);

  const getAttendanceChoice = (studentId: string) => {
    if (attDraft[studentId]) return attDraft[studentId];
    const existing = data.attendance.find(
      (a) => a.student_id === studentId && a.date === attDate
    );
    return {
      status: existing?.status || ('Present' as AttendanceStatus),
      remarks: existing?.remarks || '',
    };
  };

  const handleSaveAttendance = async () => {
    if (teacher && !teacher.can_edit_attendance) {
      notify('Attendance editing permission is currently disabled by Administrator.');
      return;
    }
    const sec = data.sections.find((s) => s.id === attSectionId);
    const records: AttendanceRecord[] = sectionStudents.map((stu) => {
      const choice = getAttendanceChoice(stu.id);
      return {
        id: `att-${stu.id}-${attDate}`,
        student_id: stu.id,
        class_id: sec?.class_id || stu.class_id,
        section_id: attSectionId,
        date: attDate,
        status: choice.status,
        remarks: choice.remarks,
        marked_by_teacher_id: teacher?.id || null,
      };
    });
    await saveAttendanceBatch(records);
    notify(`Attendance saved for ${records.length} students on ${attDate}. Parents notified.`);
  };

  return (
    <PortalLayout
      portalTitle="Teacher Portal"
      portalSubtitle={`${teacher?.full_name || 'Faculty'} · ${teacher?.designation || 'Educator'}`}
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={(id) => setActiveTab(id as TeacherTab)}
    >
      <SeoHead
        title={`Teacher Portal | ${data.settings.school_name}`}
        description="Assigned classes, attendance marking, homework management, study materials, and marks entry."
      />

      {toast && (
        <div
          role="status"
          className="mb-5 px-4 py-3 rounded-xl bg-[#0F294A] text-white text-xs font-medium shadow-md"
        >
          {toast}
        </div>
      )}

      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5">
              <p className="text-xs uppercase tracking-wider text-[#525B66]">Assigned Sections</p>
              <p className="mt-1 text-2xl font-mono font-semibold text-[#0F294A]">
                {mySectionIds.length}
              </p>
              <p className="text-xs text-[#525B66] mt-1">
                {myAssignments
                  .map((a) => {
                    const cls = data.classes.find((c) => c.id === a.class_id)?.name;
                    const sec = data.sections.find((s) => s.id === a.section_id)?.name;
                    const sub = data.subjects.find((sb) => sb.id === a.subject_id)?.name;
                    return `${cls}-${sec} (${sub})`;
                  })
                  .join(' · ')}
              </p>
            </div>
            <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5">
              <p className="text-xs uppercase tracking-wider text-[#525B66]">
                Submissions Pending Review
              </p>
              <p className="mt-1 text-2xl font-mono font-semibold text-[#0F294A]">
                {pendingGradingCount}
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('homework')}
                className="text-xs font-semibold text-[#1B4170] underline mt-1 cursor-pointer"
              >
                Review Homework Submissions →
              </button>
            </div>
            <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5">
              <p className="text-xs uppercase tracking-wider text-[#525B66]">Today&apos;s Status</p>
              <p className="mt-1 text-2xl font-serif font-semibold text-[#0F294A]">
                {teacher?.attendance_status_today || 'Present'}
              </p>
              <p className="text-xs text-[#525B66] mt-1 font-mono">{teacher?.employee_id}</p>
            </div>
          </div>

          <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-xl font-semibold text-[#0F294A]">
                My Weekly Teaching Timetable
              </h2>
              <Clock className="w-4 h-4 text-[#B68F43]" aria-hidden="true" />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              {myTimetable.map((slot) => {
                const cls = data.classes.find((c) => c.id === slot.class_id)?.name;
                const sec = data.sections.find((s) => s.id === slot.section_id)?.name;
                const sub = data.subjects.find((sb) => sb.id === slot.subject_id)?.name;
                return (
                  <div key={slot.id} className="p-4 rounded-xl bg-[#F7F6F1] space-y-1">
                    <p className="font-mono text-[#B68F43]">
                      {slot.day_of_week} · {slot.time_range}
                    </p>
                    <p className="font-semibold text-[#0F294A]">
                      {sub} ({cls} – {sec})
                    </p>
                    <p className="text-[#525B66]">
                      Period {slot.period_number} · {slot.room}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'attendance' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 flex flex-wrap items-end gap-4 text-xs">
            <div>
              <label className="block font-semibold text-[#525B66] mb-1">Class &amp; Section</label>
              <select
                value={attSectionId}
                onChange={(e) => setAttSectionId(e.target.value)}
                className="px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white"
              >
                {data.sections.map((sec) => {
                  const cls = data.classes.find((c) => c.id === sec.class_id)?.name;
                  return (
                    <option key={sec.id} value={sec.id}>
                      {cls} – Section {sec.name}
                    </option>
                  );
                })}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#525B66] mb-1">Date</label>
              <input
                type="date"
                value={attDate}
                onChange={(e) => setAttDate(e.target.value)}
                className="px-3 py-2 rounded-lg border border-[#0F294A]/20 font-mono"
              />
            </div>
            <button
              type="button"
              onClick={handleSaveAttendance}
              className="ml-auto px-5 py-2.5 rounded-lg bg-[#0F294A] text-white font-semibold hover:bg-[#1B4170] cursor-pointer"
            >
              Save Attendance &amp; Notify Parents
            </button>
          </div>

          <div className="bg-white border border-[#0F294A]/12 rounded-2xl overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#F7F6F1] border-b border-[#0F294A]/12 text-[#525B66]">
                  <th className="py-3 px-4">Roll No.</th>
                  <th className="py-3 px-4">Student Name</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#0F294A]/10">
                {sectionStudents.map((stu) => {
                  const current = getAttendanceChoice(stu.id);
                  return (
                    <tr key={stu.id}>
                      <td className="py-3 px-4 font-mono">{stu.roll_number}</td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => setProfileStudentId(stu.id)}
                          className="font-semibold text-[#0F294A] hover:text-[#B68F43] hover:underline text-left cursor-pointer"
                        >
                          {stu.full_name}
                        </button>
                      </td>
                      <td className="py-3 px-4">
                        <div className="inline-flex gap-1.5">
                          {(['Present', 'Absent', 'Late'] as AttendanceStatus[]).map((st) => (
                            <button
                              key={st}
                              type="button"
                              onClick={() =>
                                setAttDraft((prev) => ({
                                  ...prev,
                                  [stu.id]: { ...current, status: st },
                                }))
                              }
                              className={`px-3 py-1 rounded-md font-semibold cursor-pointer ${
                                current.status === st
                                  ? st === 'Absent'
                                    ? 'bg-red-700 text-white'
                                    : st === 'Late'
                                    ? 'bg-[#D4AD60] text-[#091B33]'
                                    : 'bg-[#0F294A] text-white'
                                  : 'bg-[#F7F6F1] text-[#525B66]'
                              }`}
                            >
                              {st}
                            </button>
                          ))}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <input
                          type="text"
                          placeholder="Optional note"
                          value={current.remarks}
                          onChange={(e) =>
                            setAttDraft((prev) => ({
                              ...prev,
                              [stu.id]: { ...current, remarks: e.target.value },
                            }))
                          }
                          className="w-full px-2.5 py-1.5 rounded border border-[#0F294A]/15"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'homework' && (
        <div className="space-y-6 text-xs">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!newHw.title.trim()) return;
              const hw: HomeworkItem = {
                id: `hw-${Date.now()}`,
                class_id: newHw.class_id,
                section_id: newHw.section_id,
                subject_id: newHw.subject_id,
                teacher_id: teacher?.id || 'tch-1',
                title: newHw.title.trim(),
                instructions: newHw.instructions.trim(),
                due_date: newHw.due_date,
                attachment_url: newHw.attachment_url,
                attachment_name: newHw.attachment_name,
                created_at: new Date().toISOString().slice(0, 10),
              };
              await upsertHomework(hw);
              setNewHw({ ...newHw, title: '', instructions: '', attachment_url: '', attachment_name: '' });
              notify('Homework published to Student & Parent portals.');
            }}
            className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-3"
          >
            <p className="font-semibold uppercase tracking-wider text-[#B68F43]">
              Assign New Homework
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <input
                type="text"
                required
                placeholder="Homework Title *"
                value={newHw.title}
                onChange={(e) => setNewHw({ ...newHw, title: e.target.value })}
                className="px-3 py-2 rounded-lg border border-[#0F294A]/20 sm:col-span-2"
              />
              <select
                value={newHw.subject_id}
                onChange={(e) => setNewHw({ ...newHw, subject_id: e.target.value })}
                className="px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white"
              >
                {data.subjects.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.name}
                  </option>
                ))}
              </select>
              <input
                type="date"
                value={newHw.due_date}
                onChange={(e) => setNewHw({ ...newHw, due_date: e.target.value })}
                className="px-3 py-2 rounded-lg border border-[#0F294A]/20 font-mono"
              />
            </div>
            <textarea
              rows={2}
              placeholder="Assignment instructions..."
              value={newHw.instructions}
              onChange={(e) => setNewHw({ ...newHw, instructions: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-[#0F294A]/20"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-[#0F294A]/20 cursor-pointer">
                <FileUp className="w-4 h-4 text-[#0F294A]" />
                <span>{newHw.attachment_name || 'Attach Worksheet (PDF/Image)'}</span>
                <input
                  type="file"
                  accept="application/pdf,image/png,image/jpeg"
                  className="sr-only"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const url = await schoolRepository.uploadFile('academic-materials', file);
                    setNewHw({ ...newHw, attachment_url: url, attachment_name: file.name });
                  }}
                />
              </label>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-lg bg-[#0F294A] text-white font-semibold cursor-pointer"
              >
                Publish Homework
              </button>
            </div>
          </form>

          {/* Student Submissions & Grading */}
          <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-4">
            <h3 className="font-serif text-lg font-semibold text-[#0F294A]">
              Student Submissions &amp; Grading
            </h3>
            {data.homeworkSubmissions.length === 0 ? (
              <p className="text-[#525B66]">No homework submissions yet.</p>
            ) : (
              data.homeworkSubmissions.map((sub) => {
                const hw = data.homework.find((h) => h.id === sub.homework_id);
                const stu = data.students.find((s) => s.id === sub.student_id);
                const input = gradeInputs[sub.id] || {
                  marks: sub.marks_obtained ?? 18,
                  feedback: sub.teacher_feedback || 'Well structured solution.',
                };
                return (
                  <div
                    key={sub.id}
                    className="p-4 rounded-xl bg-[#F7F6F1] border border-[#0F294A]/10 space-y-3"
                  >
                    <div className="flex flex-wrap justify-between gap-2">
                      <p className="font-semibold text-[#0F294A]">
                        {stu?.full_name} — {hw?.title}
                      </p>
                      <span className="font-mono text-[#1B4170]">
                        {sub.status} {sub.marks_obtained !== null ? `(${sub.marks_obtained}/${sub.max_marks})` : ''}
                      </span>
                    </div>
                    <p className="text-[#1E242B] bg-white p-3 rounded-lg border border-[#0F294A]/10">
                      {sub.submission_text}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="number"
                        min={0}
                        max={sub.max_marks}
                        value={input.marks}
                        onChange={(e) =>
                          setGradeInputs((prev) => ({
                            ...prev,
                            [sub.id]: { ...input, marks: Number(e.target.value) },
                          }))
                        }
                        className="w-24 px-2.5 py-1.5 rounded border border-[#0F294A]/20 font-mono bg-white"
                      />
                      <input
                        type="text"
                        value={input.feedback}
                        onChange={(e) =>
                          setGradeInputs((prev) => ({
                            ...prev,
                            [sub.id]: { ...input, feedback: e.target.value },
                          }))
                        }
                        placeholder="Teacher feedback"
                        className="flex-1 min-w-[200px] px-3 py-1.5 rounded border border-[#0F294A]/20 bg-white"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          await gradeHomeworkSubmission({
                            ...sub,
                            marks_obtained: input.marks,
                            teacher_feedback: input.feedback,
                            status: 'Graded',
                          });
                          notify(`Graded submission for ${stu?.full_name}.`);
                        }}
                        className="px-4 py-1.5 rounded-lg bg-[#0F294A] text-white font-semibold cursor-pointer"
                      >
                        Save Grade
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {activeTab === 'materials' && (
        <div className="space-y-6 text-xs">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!newMat.title.trim()) return;
              await upsertStudyMaterial({
                id: `mat-${Date.now()}`,
                class_id: newMat.class_id,
                section_id: null,
                subject_id: newMat.subject_id,
                teacher_id: teacher?.id || 'tch-1',
                title: newMat.title.trim(),
                description: newMat.description.trim(),
                material_type: newMat.material_type,
                file_url: newMat.file_url,
                file_name: newMat.file_name || 'Study_Notes.pdf',
                created_at: new Date().toISOString().slice(0, 10),
              });
              setNewMat({ ...newMat, title: '', description: '', file_url: '', file_name: '' });
              notify('Study material uploaded.');
            }}
            className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-3"
          >
            <p className="font-semibold uppercase tracking-wider text-[#B68F43]">
              Upload Study Material (Notes / PDFs / Worksheets)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                placeholder="Material Title *"
                value={newMat.title}
                onChange={(e) => setNewMat({ ...newMat, title: e.target.value })}
                className="px-3 py-2 rounded-lg border border-[#0F294A]/20"
              />
              <select
                value={newMat.subject_id}
                onChange={(e) => setNewMat({ ...newMat, subject_id: e.target.value })}
                className="px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white"
              >
                {data.subjects.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.name}
                  </option>
                ))}
              </select>
              <select
                value={newMat.material_type}
                onChange={(e) =>
                  setNewMat({
                    ...newMat,
                    material_type: e.target.value as StudyMaterialItem['material_type'],
                  })
                }
                className="px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white"
              >
                <option value="Notes">Notes</option>
                <option value="PDF">PDF</option>
                <option value="Worksheet">Worksheet</option>
                <option value="Reference">Reference</option>
              </select>
            </div>
            <input
              type="text"
              placeholder="Brief description"
              value={newMat.description}
              onChange={(e) => setNewMat({ ...newMat, description: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-[#0F294A]/20"
            />
            <div className="flex items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-[#0F294A]/20 cursor-pointer">
                <FileUp className="w-4 h-4 text-[#0F294A]" />
                <span>{newMat.file_name || 'Select PDF or Document'}</span>
                <input
                  type="file"
                  accept="application/pdf,image/png,image/jpeg"
                  className="sr-only"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const url = await schoolRepository.uploadFile('academic-materials', file);
                    setNewMat({ ...newMat, file_url: url, file_name: file.name });
                  }}
                />
              </label>
              <button
                type="submit"
                className="px-5 py-2 rounded-lg bg-[#0F294A] text-white font-semibold cursor-pointer"
              >
                Share Material
              </button>
            </div>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {data.studyMaterials.map((mat) => (
              <div
                key={mat.id}
                className="bg-white border border-[#0F294A]/12 rounded-2xl p-4 space-y-1"
              >
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#B68F43]">
                  {mat.material_type} · {mat.created_at}
                </p>
                <h3 className="font-serif text-base font-semibold text-[#0F294A]">{mat.title}</h3>
                <p className="text-[#525B66]">{mat.description}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'substitutions' && (
        <div className="space-y-6 text-xs">
          <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-3">
            <h3 className="font-serif text-lg font-semibold text-[#0F294A]">
              My Substitute Cover Duties &amp; Coverage Schedule
            </h3>
            {mySubstitutions.length === 0 ? (
              <p className="text-[#525B66]">
                No substitute class allocations assigned to you currently.
              </p>
            ) : (
              <div className="space-y-2.5">
                {mySubstitutions.map((sub) => {
                  const cls = data.classes.find((c) => c.id === sub.class_id)?.name;
                  const sec = data.sections.find((s) => s.id === sub.section_id)?.name;
                  const subj = data.subjects.find((sb) => sb.id === sub.subject_id)?.name;
                  const orig = data.teachers.find((t) => t.id === sub.absent_teacher_id)?.full_name;
                  const cov = data.teachers.find((t) => t.id === sub.substitute_teacher_id)?.full_name;
                  const linkedSlot = data.timetable.find((tt) => tt.id === sub.timetable_slot_id);
                  const isCovering = sub.substitute_teacher_id === teacher?.id;
                  return (
                    <div
                      key={sub.id}
                      className="p-4 rounded-xl bg-[#F7F6F1] border border-[#0F294A]/10 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="space-y-0.5">
                        <p className="font-semibold text-[#0F294A]">
                          {isCovering ? 'Cover Duty Assigned to You' : 'Covered by Substitute Faculty'} ·{' '}
                          {subj} ({cls} – {sec})
                        </p>
                        <p className="font-mono text-[#525B66]">
                          {sub.date}
                          {linkedSlot ? ` · ${linkedSlot.day_of_week}` : ''} · Period{' '}
                          {sub.period_number}
                          {linkedSlot ? ` (${linkedSlot.time_range})` : ''} · {sub.room}
                        </p>
                        <p className="text-[#525B66]">
                          Absent Teacher: {orig} → Substitute: <strong>{cov}</strong> · {sub.reason}
                        </p>
                      </div>
                      <span
                        className={`font-mono font-bold ${
                          isCovering ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {sub.status}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-3">
            <h3 className="font-serif text-lg font-semibold text-[#0F294A]">
              Recent Period-Wise Attendance Logs
            </h3>
            {myPeriodLogs.length === 0 ? (
              <p className="text-[#525B66]">No period-wise logs recorded yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#F7F6F1] border-b border-[#0F294A]/12 text-[#525B66]">
                      <th className="py-2 px-3">Date</th>
                      <th className="py-2 px-3">Period</th>
                      <th className="py-2 px-3">Class / Section</th>
                      <th className="py-2 px-3">Subject</th>
                      <th className="py-2 px-3">Attendance Summary</th>
                      <th className="py-2 px-3">Topic Covered</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#0F294A]/10">
                    {myPeriodLogs.slice(0, 20).map((log) => (
                      <tr key={log.id}>
                        <td className="py-2 px-3 font-mono">{log.date}</td>
                        <td className="py-2 px-3 font-mono">P{log.period_number}</td>
                        <td className="py-2 px-3">
                          {data.classes.find((c) => c.id === log.class_id)?.name} –{' '}
                          {data.sections.find((s) => s.id === log.section_id)?.name}
                        </td>
                        <td className="py-2 px-3">
                          {data.subjects.find((sb) => sb.id === log.subject_id)?.name}
                        </td>
                        <td className="py-2 px-3 font-mono text-[#0F294A]">
                          P: {log.present_student_ids.length} · A: {log.absent_student_ids.length} · L:{' '}
                          {log.late_student_ids.length}
                        </td>
                        <td className="py-2 px-3 text-[#525B66]">{log.topic_covered || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'marks' && <ExaminationManagementModule mode="teacher" />}

      {activeTab === 'library' && (
        <LibraryManagementModule
          mode="member"
          memberType="teacher"
          memberId={teacher?.id}
          memberName={teacher?.full_name}
          memberCode={teacher?.employee_id}
        />
      )}

      {activeTab === 'documents' && (
        <DocumentManagementModule
          role="teacher"
          scopedOwnerType="teacher"
          scopedOwnerId={teacher?.id}
        />
      )}

      {activeTab === 'calendar' && <SchoolCalendarModule role="teacher" canEdit={false} />}

      {activeTab === 'leaves' && (
        <div className="grid gap-6 lg:grid-cols-12 text-xs">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!teacher) return;
              await submitLeaveApplication({
                applicant_id: teacher.id,
                applicant_name: teacher.full_name,
                applicant_role: 'teacher',
                leave_type: leaveForm.leave_type,
                start_date: leaveForm.start_date,
                end_date: leaveForm.end_date,
                days_count: Math.max(1, Number(leaveForm.days_count)),
                reason: leaveForm.reason.trim(),
              });
              setLeaveForm({ ...leaveForm, reason: '' });
              notify('Leave application sent to Principal for approval.');
            }}
            className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-3 lg:col-span-5"
          >
            <h3 className="font-serif text-lg font-semibold text-[#0F294A]">
              Apply for Faculty Leave
            </h3>
            <select
              value={leaveForm.leave_type}
              onChange={(e) =>
                setLeaveForm({
                  ...leaveForm,
                  leave_type: e.target.value as LeaveApplication['leave_type'],
                })
              }
              className="w-full px-3 py-2 rounded-lg border border-[#0F294A]/20"
            >
              <option value="Casual">Casual Leave</option>
              <option value="Sick">Sick Leave</option>
              <option value="Earned">Earned Leave</option>
              <option value="Unpaid">Unpaid Leave</option>
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                value={leaveForm.start_date}
                onChange={(e) => setLeaveForm({ ...leaveForm, start_date: e.target.value })}
                className="px-2.5 py-2 rounded-lg border border-[#0F294A]/20 font-mono"
              />
              <input
                type="date"
                value={leaveForm.end_date}
                onChange={(e) => setLeaveForm({ ...leaveForm, end_date: e.target.value })}
                className="px-2.5 py-2 rounded-lg border border-[#0F294A]/20 font-mono"
              />
            </div>
            <input
              type="number"
              min={1}
              max={30}
              value={leaveForm.days_count}
              onChange={(e) => setLeaveForm({ ...leaveForm, days_count: Number(e.target.value) })}
              placeholder="Days"
              className="w-full px-3 py-2 rounded-lg border border-[#0F294A]/20 font-mono"
            />
            <textarea
              rows={3}
              required
              placeholder="Reason & class substitution details..."
              value={leaveForm.reason}
              onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-[#0F294A]/20"
            />
            <button
              type="submit"
              className="w-full px-4 py-2.5 rounded-lg bg-[#0F294A] text-white font-semibold cursor-pointer"
            >
              Submit Leave Request
            </button>
          </form>

          <div className="space-y-3 lg:col-span-7">
            {myLeaves.map((lv) => (
              <div
                key={lv.id}
                className="bg-white border border-[#0F294A]/12 rounded-2xl p-4 space-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#0F294A]">
                    {lv.leave_type} ({lv.days_count} day{lv.days_count > 1 ? 's' : ''})
                  </span>
                  <span
                    className={`font-mono font-bold ${
                      lv.status === 'Approved'
                        ? 'text-emerald-700'
                        : lv.status === 'Rejected'
                        ? 'text-rose-700'
                        : 'text-amber-700'
                    }`}
                  >
                    {lv.status.toUpperCase()}
                  </span>
                </div>
                <p className="font-mono text-[#525B66]">
                  {lv.start_date} to {lv.end_date}
                </p>
                <p className="text-[#1E242B]">{lv.reason}</p>
                {lv.reviewed_by && (
                  <p className="text-[11px] text-[#525B66]">
                    Reviewed by {lv.reviewed_by}: {lv.reviewer_notes}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'messages' && (
        <div className="space-y-6 text-xs">
          {teacher?.can_message_parents ? (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!msgDraft.subject.trim() || !msgDraft.body.trim()) return;
                await sendMessage({
                  id: `msg-${Date.now()}`,
                  sender_name: teacher.full_name,
                  sender_role: 'teacher',
                  recipient_role: msgDraft.recipient_role,
                  recipient_id: null,
                  student_id: null,
                  subject: msgDraft.subject.trim(),
                  body: msgDraft.body.trim(),
                  is_read: false,
                  created_at: new Date().toISOString(),
                });
                setMsgDraft({ recipient_role: 'parent', subject: '', body: '' });
                notify('Message sent to portal inbox.');
              }}
              className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-3"
            >
              <p className="font-semibold uppercase tracking-wider text-[#B68F43]">
                Send Message to Parents / Students
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select
                  value={msgDraft.recipient_role}
                  onChange={(e) =>
                    setMsgDraft({
                      ...msgDraft,
                      recipient_role: e.target.value as 'parent' | 'student',
                    })
                  }
                  className="px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white"
                >
                  <option value="parent">Parents</option>
                  <option value="student">Students</option>
                </select>
                <input
                  type="text"
                  required
                  placeholder="Subject"
                  value={msgDraft.subject}
                  onChange={(e) => setMsgDraft({ ...msgDraft, subject: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-[#0F294A]/20 sm:col-span-2"
                />
              </div>
              <textarea
                rows={3}
                required
                placeholder="Write message..."
                value={msgDraft.body}
                onChange={(e) => setMsgDraft({ ...msgDraft, body: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[#0F294A]/20"
              />
              <button
                type="submit"
                className="px-5 py-2 rounded-lg bg-[#0F294A] text-white font-semibold cursor-pointer"
              >
                Send Message
              </button>
            </form>
          ) : (
            <p className="p-4 bg-white rounded-xl border border-[#0F294A]/12 text-[#525B66]">
              Parent messaging is currently restricted by school administration.
            </p>
          )}

          <div className="space-y-3">
            {data.messages.map((m) => (
              <div
                key={m.id}
                className="bg-white border border-[#0F294A]/12 rounded-xl p-4 space-y-1"
              >
                <div className="flex justify-between">
                  <span className="font-semibold text-[#0F294A]">{m.subject}</span>
                  <span className="font-mono text-[#525B66]">{m.created_at.slice(0, 10)}</span>
                </div>
                <p className="text-[#525B66]">
                  From {m.sender_name} · To {m.recipient_role}
                </p>
                <p className="text-[#1E242B]">{m.body}</p>
              </div>
            ))}
          </div>
        </div>
      )}
      <StudentProfileModal
        studentId={profileStudentId}
        onClose={() => setProfileStudentId(null)}
      />
    </PortalLayout>
  );
};
