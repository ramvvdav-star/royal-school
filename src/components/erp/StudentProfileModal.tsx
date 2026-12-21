import React, { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  CalendarCheck,
  Clock,
  CreditCard,
  FileText,
  GraduationCap,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSchoolData } from '../../context/SchoolDataContext';
import {
  formatINR,
  getAssignmentNetPayable,
  getAssignmentRemaining,
} from '../../services/accountingEngine';
import { canRoleAccessAccounting } from '../../services/accountingEngine';

interface StudentProfileModalProps {
  studentId: string | null;
  onClose: () => void;
}

type ProfileTab = 'overview' | 'attendance' | 'academics' | 'timetable' | 'documents' | 'fees';

export const StudentProfileModal: React.FC<StudentProfileModalProps> = ({
  studentId,
  onClose,
}) => {
  const { user } = useAuth();
  const { data } = useSchoolData();
  const [tab, setTab] = useState<ProfileTab>('overview');

  const student = useMemo(
    () => (studentId ? data.students.find((s) => s.id === studentId) || null : null),
    [studentId, data.students]
  );

  if (!studentId || !student) return null;

  const role = user?.role || 'teacher';
  const matchedTeacher =
    role === 'teacher'
      ? data.teachers.find((t) => t.id === user?.linkedEntityId || t.user_id === user?.id)
      : undefined;

  const canViewFees =
    canRoleAccessAccounting(role, Boolean(matchedTeacher?.can_access_finance)) ||
    (role === 'student' && user?.linkedEntityId === student.id) ||
    (role === 'parent' &&
      data.studentParents.some(
        (sp) => sp.parent_id === user?.linkedEntityId && sp.student_id === student.id
      ));

  const className = data.classes.find((c) => c.id === student.class_id)?.name || student.class_id;
  const sectionName =
    data.sections.find((s) => s.id === student.section_id)?.name || student.section_id;

  const attendanceRows = data.attendance
    .filter((a) => a.student_id === student.id)
    .sort((a, b) => b.date.localeCompare(a.date));
  const presentCount = attendanceRows.filter((a) => a.status === 'Present').length;
  const attendancePct =
    attendanceRows.length > 0 ? Math.round((presentCount / attendanceRows.length) * 1000) / 10 : 0;

  const studentMarks = data.marks.filter((m) => m.student_id === student.id);
  const avgMarksPct =
    studentMarks.length > 0
      ? Math.round(
          (studentMarks.reduce((s, m) => s + m.marks_obtained, 0) /
            Math.max(1, studentMarks.reduce((s, m) => s + m.max_marks, 0))) *
            1000
        ) / 10
      : null;

  const timetableSlots = data.timetable
    .filter((t) => t.class_id === student.class_id && t.section_id === student.section_id)
    .sort((a, b) => a.period_number - b.period_number);

  const studentDocs = data.managedDocuments.filter(
    (d) => d.owner_type === 'student' && d.owner_id === student.id
  );

  const linkedParents = data.studentParents
    .filter((sp) => sp.student_id === student.id)
    .map((sp) => data.parents.find((p) => p.id === sp.parent_id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  const feeAssignments = canViewFees
    ? data.studentFeeAssignments.filter((a) => a.student_id === student.id)
    : [];
  const totalNet = feeAssignments.reduce((s, a) => s + getAssignmentNetPayable(a), 0);
  const totalPending = feeAssignments.reduce((s, a) => s + getAssignmentRemaining(a), 0);
  const receipts = canViewFees
    ? data.feeReceipts.filter((r) => r.student_id === student.id)
    : [];

  const transport = data.studentTransport.find((st) => st.student_id === student.id);
  const route = transport
    ? data.transportRoutes.find((r) => r.id === transport.route_id)
    : undefined;

  const tabs: Array<{
    id: ProfileTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    visible?: boolean;
  }> = [
    { id: 'overview', label: 'Overview', icon: User, visible: true },
    { id: 'attendance', label: `Attendance (${attendanceRows.length})`, icon: CalendarCheck, visible: true },
    { id: 'academics', label: `Results (${studentMarks.length})`, icon: Award, visible: true },
    { id: 'timetable', label: 'Timetable', icon: Clock, visible: true },
    { id: 'documents', label: `Documents (${studentDocs.length + student.documents.length})`, icon: FileText, visible: true },
    { id: 'fees', label: 'Fees & Receipts', icon: CreditCard, visible: canViewFees },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={`Student Profile: ${student.full_name}`}
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl bg-white shadow-2xl border border-[#0F294A]/15 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-[#091B33] text-white px-6 py-5 flex items-start justify-between gap-4 shrink-0">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-12 h-12 rounded-xl bg-[#D4AD60] text-[#091B33] font-serif text-xl font-bold flex items-center justify-center shrink-0">
              {student.full_name.slice(0, 1).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-serif text-xl sm:text-2xl font-semibold truncate">
                  {student.full_name}
                </h2>
                <span className="px-2 py-0.5 rounded bg-white/15 font-mono text-[11px] text-[#D4AD60]">
                  {student.admission_number}
                </span>
              </div>
              <p className="text-xs text-[#F7F6F1]/80 mt-1 flex flex-wrap items-center gap-2">
                <span>
                  {className} – Section {sectionName}
                </span>
                <span>·</span>
                <span>Roll No. {student.roll_number}</span>
                <span>·</span>
                <span className={student.is_active ? 'text-emerald-300' : 'text-amber-300'}>
                  {student.is_active ? 'Active' : 'Inactive'}
                </span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close student profile"
            className="p-2 rounded-lg text-white/75 hover:bg-white/10 hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="bg-[#F7F6F1] border-b border-[#0F294A]/10 px-4 py-2.5 flex flex-wrap gap-2 shrink-0">
          {tabs
            .filter((t) => t.visible !== false)
            .map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  tab === t.id
                    ? 'bg-[#0F294A] text-white'
                    : 'bg-white text-[#0F294A] border border-[#0F294A]/12 hover:border-[#D4AD60]'
                }`}
              >
                <t.icon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.label}</span>
              </button>
            ))}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs">
          {tab === 'overview' && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-xl bg-[#F7F6F1] p-3.5 border border-[#0F294A]/10">
                  <p className="text-[#525B66]">Attendance Rate</p>
                  <p className="font-serif text-xl font-semibold text-[#0F294A] mt-0.5">
                    {attendanceRows.length > 0 ? `${attendancePct}%` : '—'}
                  </p>
                </div>
                <div className="rounded-xl bg-[#F7F6F1] p-3.5 border border-[#0F294A]/10">
                  <p className="text-[#525B66]">Exam Average</p>
                  <p className="font-serif text-xl font-semibold text-[#0F294A] mt-0.5">
                    {avgMarksPct !== null ? `${avgMarksPct}%` : '—'}
                  </p>
                </div>
                <div className="rounded-xl bg-[#F7F6F1] p-3.5 border border-[#0F294A]/10">
                  <p className="text-[#525B66]">Blood Group</p>
                  <p className="font-serif text-xl font-semibold text-[#0F294A] mt-0.5">
                    {student.blood_group || '—'}
                  </p>
                </div>
                {canViewFees ? (
                  <div className="rounded-xl bg-[#F7F6F1] p-3.5 border border-[#0F294A]/10">
                    <p className="text-[#525B66]">Pending Fee Balance</p>
                    <p
                      className={`font-serif text-xl font-semibold mt-0.5 ${
                        totalPending > 0 ? 'text-rose-700' : 'text-emerald-700'
                      }`}
                    >
                      {formatINR(totalPending)}
                    </p>
                  </div>
                ) : (
                  <div className="rounded-xl bg-[#F7F6F1] p-3.5 border border-[#0F294A]/10">
                    <p className="text-[#525B66]">Financial Access</p>
                    <p className="font-semibold text-[#0F294A] mt-1 inline-flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#B68F43]" />
                      Restricted
                    </p>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl border border-[#0F294A]/12 p-4 space-y-2.5">
                  <h3 className="font-serif text-base font-semibold text-[#0F294A] inline-flex items-center gap-2">
                    <GraduationCap className="w-4 h-4 text-[#B68F43]" />
                    Personal &amp; Admission Details
                  </h3>
                  <dl className="grid grid-cols-2 gap-y-2 gap-x-3 text-[#525B66]">
                    <div>
                      <dt className="text-[11px] uppercase tracking-wider">Date of Birth</dt>
                      <dd className="font-medium text-[#0F294A]">{student.date_of_birth || '—'}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] uppercase tracking-wider">Gender</dt>
                      <dd className="font-medium text-[#0F294A]">{student.gender || '—'}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] uppercase tracking-wider">Admitted On</dt>
                      <dd className="font-medium text-[#0F294A]">{student.created_at || '—'}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] uppercase tracking-wider">Transport Route</dt>
                      <dd className="font-medium text-[#0F294A]">
                        {route ? route.route_name : 'Self / Not Assigned'}
                      </dd>
                    </div>
                  </dl>
                  <p className="pt-2 border-t border-[#0F294A]/10 flex items-start gap-2 text-[#525B66]">
                    <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#0F294A]" />
                    <span>{student.address || 'No residential address recorded.'}</span>
                  </p>
                </div>

                <div className="rounded-xl border border-[#0F294A]/12 p-4 space-y-2.5">
                  <h3 className="font-serif text-base font-semibold text-[#0F294A] inline-flex items-center gap-2">
                    <Phone className="w-4 h-4 text-[#B68F43]" />
                    Parent &amp; Guardian Contact
                  </h3>
                  <p className="font-semibold text-[#0F294A]">{student.guardian_name || '—'}</p>
                  <p className="flex items-center gap-2 text-[#525B66]">
                    <Phone className="w-3.5 h-3.5 text-[#0F294A]" />
                    <span className="font-mono">{student.phone || '—'}</span>
                  </p>
                  <p className="flex items-center gap-2 text-[#525B66]">
                    <Mail className="w-3.5 h-3.5 text-[#0F294A]" />
                    <span>{student.email || '—'}</span>
                  </p>
                  {linkedParents.length > 0 && (
                    <div className="pt-2 border-t border-[#0F294A]/10 space-y-1">
                      <p className="text-[11px] uppercase tracking-wider text-[#525B66]">
                        Linked Portal Guardians
                      </p>
                      {linkedParents.map((p) => (
                        <p key={p.id} className="font-medium text-[#0F294A]">
                          {p.full_name} ({p.phone})
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {tab === 'attendance' && (
            <div className="space-y-3">
              {attendanceRows.length === 0 ? (
                <p className="p-6 text-center rounded-xl bg-[#F7F6F1] text-[#525B66]">
                  No attendance entries recorded yet for {student.full_name}.
                </p>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-[#0F294A]/12">
                  <table className="w-full text-left">
                    <thead className="bg-[#F7F6F1] text-[#0F294A]">
                      <tr>
                        <th className="p-3">Date</th>
                        <th className="p-3">Status</th>
                        <th className="p-3">Remarks / Source</th>
                      </tr>
                    </thead>
                    <tbody>
                      {attendanceRows.slice(0, 60).map((row) => (
                        <tr key={row.id} className="border-t border-[#0F294A]/8">
                          <td className="p-3 font-mono">{row.date}</td>
                          <td className="p-3">
                            <span
                              className={`px-2 py-0.5 rounded font-semibold ${
                                row.status === 'Present'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : row.status === 'Absent'
                                  ? 'bg-rose-50 text-rose-700'
                                  : 'bg-amber-50 text-amber-700'
                              }`}
                            >
                              {row.status}
                            </span>
                          </td>
                          <td className="p-3 text-[#525B66]">{row.remarks || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {tab === 'academics' && (
            <div className="space-y-3">
              {studentMarks.length === 0 ? (
                <p className="p-6 text-center rounded-xl bg-[#F7F6F1] text-[#525B66]">
                  No examination marks published yet.
                </p>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-[#0F294A]/12">
                  <table className="w-full text-left">
                    <thead className="bg-[#F7F6F1] text-[#0F294A]">
                      <tr>
                        <th className="p-3">Examination</th>
                        <th className="p-3">Subject</th>
                        <th className="p-3 text-right">Marks</th>
                        <th className="p-3">Grade / Remarks</th>
                      </tr>
                    </thead>
                    <tbody>
                      {studentMarks.map((m) => {
                        const examName =
                          data.examinations.find((e) => e.id === m.examination_id)?.name || m.examination_id;
                        const subName =
                          data.subjects.find((s) => s.id === m.subject_id)?.name || m.subject_id;
                        return (
                          <tr key={m.id} className="border-t border-[#0F294A]/8">
                            <td className="p-3 font-medium text-[#0F294A]">{examName}</td>
                            <td className="p-3">{subName}</td>
                            <td className="p-3 text-right font-mono font-semibold">
                              {m.marks_obtained} / {m.max_marks}
                            </td>
                            <td className="p-3 text-[#525B66]">
                              {m.workflow_status || 'Draft'} {m.remarks ? `· ${m.remarks}` : ''}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {tab === 'timetable' && (
            <div className="space-y-3">
              {timetableSlots.length === 0 ? (
                <p className="p-6 text-center rounded-xl bg-[#F7F6F1] text-[#525B66]">
                  No timetable slots published for {className} – {sectionName} yet.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {timetableSlots.map((slot) => {
                    const sub =
                      data.subjects.find((s) => s.id === slot.subject_id)?.name || slot.subject_id;
                    const tch =
                      data.teachers.find((t) => t.id === slot.teacher_id)?.full_name ||
                      slot.teacher_id;
                    return (
                      <div
                        key={slot.id}
                        className="rounded-xl border border-[#0F294A]/12 bg-[#F7F6F1] p-3 space-y-1"
                      >
                        <div className="flex justify-between items-center text-[11px] font-mono text-[#B68F43] font-semibold">
                          <span>{slot.day_of_week}</span>
                          <span>P{slot.period_number}</span>
                        </div>
                        <p className="font-semibold text-[#0F294A] inline-flex items-center gap-1.5">
                          <BookOpen className="w-3.5 h-3.5" />
                          {sub}
                        </p>
                        <p className="text-[11px] text-[#525B66]">
                          {tch} · {slot.time_range} · {slot.room}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {tab === 'documents' && (
            <div className="space-y-2.5">
              {studentDocs.length === 0 && student.documents.length === 0 ? (
                <p className="p-6 text-center rounded-xl bg-[#F7F6F1] text-[#525B66]">
                  No uploaded documents linked to this student yet.
                </p>
              ) : (
                <>
                  {studentDocs.map((doc) => (
                    <div
                      key={doc.id}
                      className="rounded-xl border border-[#0F294A]/12 bg-[#F7F6F1] p-3.5 flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="font-semibold text-[#0F294A]">{doc.title}</p>
                        <p className="text-[11px] text-[#525B66]">
                          {doc.category} · {doc.verification_status} · Uploaded {doc.created_at.slice(0, 10)}
                        </p>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-white border border-[#0F294A]/15 text-[11px] font-mono">
                        Protected
                      </span>
                    </div>
                  ))}
                  {student.documents.map((doc, idx) => (
                    <div
                      key={`${doc.title}-${idx}`}
                      className="rounded-xl border border-[#0F294A]/12 bg-[#F7F6F1] p-3.5 flex items-center justify-between gap-3"
                    >
                      <span className="font-medium text-[#0F294A]">{doc.title}</span>
                      <span className="text-[11px] text-[#525B66]">Student File</span>
                    </div>
                  ))}
                </>
              )}
            </div>
          )}

          {tab === 'fees' && canViewFees && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-xl bg-[#F7F6F1] p-3.5">
                  <p className="text-[#525B66]">Total Payable (Net)</p>
                  <p className="font-serif text-lg font-semibold text-[#0F294A]">
                    {formatINR(totalNet)}
                  </p>
                </div>
                <div className="rounded-xl bg-[#F7F6F1] p-3.5">
                  <p className="text-[#525B66]">Total Paid</p>
                  <p className="font-serif text-lg font-semibold text-emerald-700">
                    {formatINR(Math.max(0, totalNet - totalPending))}
                  </p>
                </div>
                <div className="rounded-xl bg-[#F7F6F1] p-3.5">
                  <p className="text-[#525B66]">Outstanding Due</p>
                  <p className="font-serif text-lg font-semibold text-rose-700">
                    {formatINR(totalPending)}
                  </p>
                </div>
              </div>
              {receipts.length > 0 && (
                <div className="space-y-2">
                  <p className="font-semibold uppercase tracking-wider text-[#525B66] text-[11px]">
                    Issued Receipts ({receipts.length})
                  </p>
                  {receipts.map((r) => (
                    <div
                      key={r.id}
                      className="rounded-xl border border-[#0F294A]/12 p-3 flex items-center justify-between"
                    >
                      <div>
                        <p className="font-mono font-semibold text-[#0F294A]">{r.receipt_number}</p>
                        <p className="text-[#525B66]">
                          {r.payment_date.slice(0, 10)} · {r.payment_method} · {r.status}
                        </p>
                      </div>
                      <span className="font-mono font-semibold text-emerald-700">
                        {formatINR(r.total_paid)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
