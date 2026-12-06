import React, { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  CalendarCheck,
  CreditCard,
  LayoutDashboard,
  MessageSquare,
  Printer,
  Users,
} from 'lucide-react';
import { SeoHead } from '../../components/SeoHead';
import { useAuth } from '../../context/AuthContext';
import { useSchoolData } from '../../context/SchoolDataContext';
import { PortalLayout, type PortalNavItem } from '../../layouts/PortalLayout';
import { schoolRepository } from '../../services/repository';
import type { FeePayment } from '../../types/school';
import { computeGrade } from './admin/AdminOperationsTab';

type ParentTab = 'overview' | 'attendance' | 'academics' | 'results' | 'fees' | 'messages';

export const ParentPortalPage: React.FC = () => {
  const { user } = useAuth();
  const { data, recordFeePayment, sendMessage } = useSchoolData();
  const [activeTab, setActiveTab] = useState<ParentTab>('overview');
  const [toast, setToast] = useState<string | null>(null);
  const [activeReceipt, setActiveReceipt] = useState<FeePayment | null>(null);
  const [enquiryText, setEnquiryText] = useState({ subject: '', body: '' });

  const parent =
    data.parents.find((p) => p.id === user?.linkedEntityId || p.user_id === user?.id) ||
    data.parents[0];

  const linkedStudents = useMemo(() => {
    const ids = data.studentParents
      .filter((sp) => sp.parent_id === parent?.id)
      .map((sp) => sp.student_id);
    const matched = data.students.filter((s) => ids.includes(s.id));
    return matched.length > 0 ? matched : data.students.slice(0, 2);
  }, [data.studentParents, data.students, parent?.id]);

  const [selectedChildId, setSelectedChildId] = useState<string>(linkedStudents[0]?.id || 'stu-1');
  const child = linkedStudents.find((s) => s.id === selectedChildId) || linkedStudents[0];

  const childClass = data.classes.find((c) => c.id === child?.class_id);
  const childSection = data.sections.find((s) => s.id === child?.section_id);
  const childAttendance = data.attendance.filter((a) => a.student_id === child?.id);
  const presentDays = childAttendance.filter((a) => a.status !== 'Absent').length;
  const attendancePct =
    childAttendance.length > 0 ? Math.round((presentDays / childAttendance.length) * 100) : 100;

  const childHomework = data.homework.filter((h) => h.class_id === child?.class_id);
  const childMaterials = data.studyMaterials.filter((m) => m.class_id === child?.class_id);
  const childMarks = data.marks.filter((m) => m.student_id === child?.id);
  const childFees = data.feeRecords.filter((f) => f.student_id === child?.id);
  const childPayments = data.feePayments.filter((p) => p.student_id === child?.id);

  const pendingFeesTotal = childFees.reduce(
    (sum, f) => sum + Math.max(0, f.amount_due - f.discount_amount - f.amount_paid),
    0
  );

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const navItems: PortalNavItem[] = [
    { id: 'overview', label: 'Child Overview', icon: LayoutDashboard },
    { id: 'attendance', label: 'Attendance Record', icon: CalendarCheck },
    { id: 'academics', label: 'Homework & Materials', icon: BookOpen },
    { id: 'results', label: 'Exams & Report Card', icon: Award },
    {
      id: 'fees',
      label: 'Fees & Receipts',
      icon: CreditCard,
      badge: pendingFeesTotal > 0 ? 'Due' : undefined,
    },
    { id: 'messages', label: 'Messages & Support', icon: MessageSquare },
  ];

  const childSwitcher = (
    <div className="flex items-center gap-2">
      <Users className="w-4 h-4 text-[#B68F43] hidden sm:block" aria-hidden="true" />
      <select
        aria-label="Select child"
        value={child?.id || ''}
        onChange={(e) => setSelectedChildId(e.target.value)}
        className="px-3 py-1.5 rounded-lg border border-[#0F294A]/20 bg-[#F7F6F1] text-xs font-semibold text-[#0F294A]"
      >
        {linkedStudents.map((stu) => {
          const c = data.classes.find((cl) => cl.id === stu.class_id)?.name;
          return (
            <option key={stu.id} value={stu.id}>
              {stu.full_name} ({c})
            </option>
          );
        })}
      </select>
    </div>
  );

  return (
    <PortalLayout
      portalTitle="Parent Portal"
      portalSubtitle={`Welcome, ${parent?.full_name || 'Parent'} · Multi-Child Family View`}
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={(id) => setActiveTab(id as ParentTab)}
      headerRightExtra={childSwitcher}
    >
      <SeoHead
        title={`Parent Portal | ${data.settings.school_name}`}
        description="Track child attendance, homework, exam results, report cards, fee payments, and school notices."
      />

      {toast && (
        <div
          role="status"
          className="mb-5 px-4 py-3 rounded-xl bg-[#0F294A] text-white text-xs font-medium shadow-md no-print"
        >
          {toast}
        </div>
      )}

      {/* Selected Child Identity Strip */}
      {child && (
        <div className="mb-6 bg-[#0F294A] text-white rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-[11px] uppercase tracking-widest text-[#D4AD60]">
              Viewing Student Profile
            </p>
            <h2 className="font-serif text-2xl font-semibold">{child.full_name}</h2>
            <p className="text-xs text-[#F7F6F1]/80 font-mono">
              {childClass?.name} – Section {childSection?.name} · Roll #{child.roll_number} · Adm.{' '}
              {child.admission_number}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 no-print">
            {linkedStudents.map((stu) => (
              <button
                key={stu.id}
                type="button"
                onClick={() => setSelectedChildId(stu.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  stu.id === child.id
                    ? 'bg-[#D4AD60] text-[#091B33]'
                    : 'bg-white/10 text-white hover:bg-white/20'
                }`}
              >
                {stu.full_name}
              </button>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5">
              <p className="text-xs uppercase tracking-wider text-[#525B66]">Attendance Rate</p>
              <p className="mt-1 text-3xl font-mono font-semibold text-[#0F294A]">
                {attendancePct}%
              </p>
              <p className="text-xs text-[#525B66] mt-1">
                {presentDays} of {childAttendance.length} recorded days present
              </p>
            </div>
            <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5">
              <p className="text-xs uppercase tracking-wider text-[#525B66]">Active Homework</p>
              <p className="mt-1 text-3xl font-mono font-semibold text-[#0F294A]">
                {childHomework.length}
              </p>
              <p className="text-xs text-[#525B66] mt-1">Assigned for {childClass?.name}</p>
            </div>
            <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5">
              <p className="text-xs uppercase tracking-wider text-[#525B66]">Fee Balance</p>
              <p className="mt-1 text-3xl font-mono font-semibold text-[#0F294A]">
                ₹{pendingFeesTotal.toLocaleString('en-IN')}
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('fees')}
                className="text-xs font-semibold text-[#1B4170] underline mt-1 cursor-pointer"
              >
                {pendingFeesTotal > 0 ? 'Pay or View Breakdown →' : 'All dues settled'}
              </button>
            </div>
          </div>

          <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-3 text-xs">
            <h3 className="font-serif text-lg font-semibold text-[#0F294A]">
              Latest School Notices &amp; Circulars
            </h3>
            {data.announcements
              .filter((a) => a.status === 'published')
              .slice(0, 4)
              .map((a) => (
                <div key={a.id} className="p-3 rounded-xl bg-[#F7F6F1] space-y-0.5">
                  <p className="font-mono text-[11px] text-[#B68F43]">
                    {a.published_at} · {a.category}
                  </p>
                  <p className="font-semibold text-[#0F294A]">{a.title}</p>
                  <p className="text-[#525B66]">{a.summary}</p>
                </div>
              ))}
          </div>
        </div>
      )}

      {activeTab === 'attendance' && (
        <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-4 text-xs">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-xl font-semibold text-[#0F294A]">
              Attendance History ({attendancePct}%)
            </h3>
          </div>
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#0F294A]/12 text-[#525B66]">
                <th className="py-2.5 pr-4">Date</th>
                <th className="py-2.5 pr-4">Status</th>
                <th className="py-2.5">Teacher Remarks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#0F294A]/10">
              {childAttendance.map((att) => (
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

      {activeTab === 'academics' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
          <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-3">
            <h3 className="font-serif text-lg font-semibold text-[#0F294A]">
              Assigned Homework ({childClass?.name})
            </h3>
            {childHomework.map((hw) => {
              const sub = data.subjects.find((s) => s.id === hw.subject_id)?.name;
              const submission = data.homeworkSubmissions.find(
                (s) => s.homework_id === hw.id && s.student_id === child?.id
              );
              return (
                <div key={hw.id} className="p-4 rounded-xl bg-[#F7F6F1] space-y-1">
                  <div className="flex justify-between">
                    <span className="font-semibold text-[#B68F43]">{sub}</span>
                    <span className="font-mono text-[#525B66]">Due {hw.due_date}</span>
                  </div>
                  <p className="font-semibold text-[#0F294A] text-sm">{hw.title}</p>
                  <p className="text-[#525B66]">{hw.instructions}</p>
                  <p className="pt-1 font-semibold text-[#1B4170]">
                    Status: {submission ? `${submission.status}` : 'Pending Student Submission'}
                    {submission?.marks_obtained !== null && submission?.marks_obtained !== undefined
                      ? ` · Score ${submission.marks_obtained}/${submission.max_marks}`
                      : ''}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-3">
            <h3 className="font-serif text-lg font-semibold text-[#0F294A]">Study Materials</h3>
            {childMaterials.map((mat) => (
              <div key={mat.id} className="p-4 rounded-xl border border-[#0F294A]/10 space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#B68F43]">
                  {mat.material_type}
                </p>
                <p className="font-semibold text-[#0F294A]">{mat.title}</p>
                <p className="text-[#525B66]">{mat.description}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'results' && (
        <div className="space-y-6 text-xs">
          <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="font-serif text-xl font-semibold text-[#0F294A]">
                  Published Examination Report Card
                </h3>
                <p className="text-[#525B66]">
                  {child?.full_name} · {childClass?.name} – Section {childSection?.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F294A] text-white font-semibold cursor-pointer no-print"
              >
                <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Print Report Card</span>
              </button>
            </div>

            {data.examinations
              .filter((ex) => ex.is_published)
              .map((ex) => {
                const examMarks = childMarks.filter((m) => m.examination_id === ex.id);
                const totalObt = examMarks.reduce((a, b) => a + b.marks_obtained, 0);
                const totalMax = examMarks.reduce((a, b) => a + b.max_marks, 0);
                return (
                  <div key={ex.id} className="border-t border-[#0F294A]/12 pt-4 space-y-3">
                    <div className="flex justify-between font-semibold text-[#0F294A]">
                      <span>{ex.name}</span>
                      <span className="font-mono">
                        Aggregate: {totalObt}/{totalMax} (
                        {totalMax > 0 ? Math.round((totalObt / totalMax) * 100) : 0}%)
                      </span>
                    </div>
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-[#F7F6F1] text-[#525B66]">
                          <th className="py-2 px-3">Subject</th>
                          <th className="py-2 px-3">Marks</th>
                          <th className="py-2 px-3">Grade</th>
                          <th className="py-2 px-3">Teacher Remarks</th>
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

      {activeTab === 'fees' && (
        <div className="space-y-6 text-xs">
          <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-4">
            <h3 className="font-serif text-xl font-semibold text-[#0F294A]">
              Fee Records &amp; Online Payment
            </h3>
            {childFees.map((fr) => {
              const net = Math.max(0, fr.amount_due - fr.discount_amount);
              const bal = Math.max(0, net - fr.amount_paid);
              return (
                <div
                  key={fr.id}
                  className="p-4 rounded-xl bg-[#F7F6F1] flex flex-wrap items-center justify-between gap-4"
                >
                  <div>
                    <p className="font-semibold text-[#0F294A] text-sm">{fr.term_label}</p>
                    <p className="font-mono text-[#525B66]">
                      Due Date {fr.due_date} · Net ₹{net.toLocaleString('en-IN')} · Paid ₹
                      {fr.amount_paid.toLocaleString('en-IN')}
                    </p>
                  </div>
                  {bal > 0 ? (
                    <button
                      type="button"
                      onClick={async () => {
                        const payment: FeePayment = {
                          id: `fp-${Date.now()}`,
                          fee_record_id: fr.id,
                          student_id: fr.student_id,
                          receipt_number: `RIS-ONL-${Date.now().toString().slice(-6)}`,
                          amount: bal,
                          payment_method: 'Online',
                          paid_at: new Date().toISOString().slice(0, 10),
                        };
                        await recordFeePayment(payment);
                        setActiveReceipt(payment);
                        notify(`Online payment recorded. Receipt ${payment.receipt_number} generated.`);
                      }}
                      className="px-4 py-2 rounded-lg bg-[#D4AD60] text-[#091B33] font-semibold cursor-pointer"
                    >
                      Pay ₹{bal.toLocaleString('en-IN')} Online
                    </button>
                  ) : (
                    <span className="font-semibold text-emerald-700">Paid in Full</span>
                  )}
                </div>
              );
            })}
          </div>

          <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-3">
            <h3 className="font-serif text-lg font-semibold text-[#0F294A]">Payment Receipts</h3>
            {childPayments.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between py-2 border-b border-[#0F294A]/10"
              >
                <div>
                  <p className="font-mono font-semibold text-[#0F294A]">{p.receipt_number}</p>
                  <p className="text-[#525B66]">
                    {p.paid_at} · {p.payment_method}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono font-semibold">
                    ₹{p.amount.toLocaleString('en-IN')}
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveReceipt(p)}
                    className="px-3 py-1 rounded bg-[#0F294A] text-white cursor-pointer"
                  >
                    View / Print
                  </button>
                </div>
              </div>
            ))}
          </div>

          {activeReceipt && (
            <div className="bg-white border-2 border-[#0F294A] rounded-2xl p-6 space-y-3">
              <div className="flex justify-between items-center">
                <h4 className="font-serif text-lg font-semibold text-[#0F294A]">
                  Fee Receipt · {activeReceipt.receipt_number}
                </h4>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3 py-1.5 rounded bg-[#0F294A] text-white font-semibold no-print cursor-pointer"
                >
                  Print
                </button>
              </div>
              <p>
                Student: <strong>{child?.full_name}</strong> · Amount:{' '}
                <strong className="font-mono">
                  ₹{activeReceipt.amount.toLocaleString('en-IN')}
                </strong>{' '}
                · Date: <span className="font-mono">{activeReceipt.paid_at}</span>
              </p>
            </div>
          )}
        </div>
      )}

      {activeTab === 'messages' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!enquiryText.subject.trim() || !enquiryText.body.trim()) return;
              await sendMessage({
                id: `msg-${Date.now()}`,
                sender_name: parent?.full_name || 'Parent',
                sender_role: 'parent',
                recipient_role: 'teacher',
                recipient_id: null,
                student_id: child?.id || null,
                subject: enquiryText.subject.trim(),
                body: enquiryText.body.trim(),
                is_read: false,
                created_at: new Date().toISOString(),
              });
              await schoolRepository.submitContactEnquiry({
                full_name: parent?.full_name || 'Parent',
                phone: parent?.phone || data.settings.phone,
                email: parent?.email || data.settings.email,
                subject: `[Parent Portal: ${child?.full_name}] ${enquiryText.subject.trim()}`,
                message: enquiryText.body.trim(),
              });
              setEnquiryText({ subject: '', body: '' });
              notify('Message sent to class teacher & school office.');
            }}
            className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-3"
          >
            <h3 className="font-serif text-lg font-semibold text-[#0F294A]">
              Message Teacher / Submit School Enquiry
            </h3>
            <input
              type="text"
              required
              placeholder="Subject"
              value={enquiryText.subject}
              onChange={(e) => setEnquiryText({ ...enquiryText, subject: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-[#0F294A]/20"
            />
            <textarea
              rows={4}
              required
              placeholder="Write your query regarding attendance, academics, or transport..."
              value={enquiryText.body}
              onChange={(e) => setEnquiryText({ ...enquiryText, body: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-[#0F294A]/20"
            />
            <button
              type="submit"
              className="px-5 py-2.5 rounded-lg bg-[#0F294A] text-white font-semibold cursor-pointer"
            >
              Send Message
            </button>
          </form>

          <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-3">
            <h3 className="font-serif text-lg font-semibold text-[#0F294A]">Inbox</h3>
            {data.messages.map((m) => (
              <div key={m.id} className="p-3 rounded-xl bg-[#F7F6F1] space-y-0.5">
                <p className="font-semibold text-[#0F294A]">{m.subject}</p>
                <p className="text-[#525B66]">
                  {m.sender_name} · {m.created_at.slice(0, 10)}
                </p>
                <p className="text-[#1E242B]">{m.body}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </PortalLayout>
  );
};
