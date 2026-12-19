import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Award,
  BookOpen,
  CalendarCheck,
  CalendarDays,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  ExternalLink,
  FileCheck2,
  FolderLock,
  Image as ImageIcon,
  LayoutDashboard,
  MessageSquare,
  Printer,
  QrCode,
  Receipt,
  Upload,
  Users,
} from 'lucide-react';
import { DocumentManagementModule } from '../../components/erp/DocumentManagementModule';
import { ExaminationManagementModule } from '../../components/erp/ExaminationManagementModule';
import { SchoolCalendarModule } from '../../components/erp/SchoolCalendarModule';
import { SeoHead } from '../../components/SeoHead';
import { ReceiptDocumentModal } from '../../components/accounting/ReceiptDocumentModal';
import { useAuth } from '../../context/AuthContext';
import { useSchoolData } from '../../context/SchoolDataContext';
import { PortalLayout, type PortalNavItem } from '../../layouts/PortalLayout';
import {
  calculateStudentLedgerSummary,
  computeAssignmentStatus,
  formatINR,
  getAssignmentNetPayable,
  getAssignmentRemaining,
  roundCurrency,
} from '../../services/accountingEngine';
import { sanitizeUrl, schoolRepository } from '../../services/repository';
import type { FeeReceipt, PaymentAllocation } from '../../types/school';

type ParentTab =
  | 'overview'
  | 'attendance'
  | 'academics'
  | 'results'
  | 'fees'
  | 'documents'
  | 'calendar'
  | 'messages';

export const ParentPortalPage: React.FC = () => {
  const { user } = useAuth();
  const { data, submitParentUpiPayment, sendMessage } = useSchoolData();
  const [activeTab, setActiveTab] = useState<ParentTab>('overview');
  const [toast, setToast] = useState<string | null>(null);
  const [activeReceipt, setActiveReceipt] = useState<FeeReceipt | null>(null);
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

  const activeSession =
    data.academicSessions.find((s) => s.is_current) || data.academicSessions[0];
  const [selectedSessionId, setSelectedSessionId] = useState<string>(activeSession?.id || 'all');

  const childClass = data.classes.find((c) => c.id === child?.class_id);
  const childSection = data.sections.find((s) => s.id === child?.section_id);
  const childAttendance = data.attendance.filter((a) => a.student_id === child?.id);
  const presentDays = childAttendance.filter((a) => a.status !== 'Absent').length;
  const attendancePct =
    childAttendance.length > 0 ? Math.round((presentDays / childAttendance.length) * 100) : 100;

  const childHomework = data.homework.filter((h) => h.class_id === child?.class_id);
  const childMaterials = data.studyMaterials.filter((m) => m.class_id === child?.class_id);
  const childRfidEvents = data.rfidEvents.filter((e) => e.student_id === child?.id);
  const childTransport = data.studentTransport.find((st) => st.student_id === child?.id && st.is_active);
  const childRoute = childTransport
    ? data.transportRoutes.find((r) => r.id === childTransport.route_id)
    : undefined;
  const childStop = childTransport
    ? data.transportStops.find((s) => s.id === childTransport.stop_id)
    : undefined;
  const childCertificates = data.issuedCertificates.filter(
    (c) => c.target_kind === 'student' && c.target_id === child?.id
  );

  // Component-wise fee data scoped strictly to the selected child
  const sessionFilter = selectedSessionId === 'all' ? undefined : selectedSessionId;
  const childAssignments = useMemo(
    () =>
      data.studentFeeAssignments
        .filter(
          (a) =>
            a.student_id === child?.id &&
            (!sessionFilter || a.academic_session_id === sessionFilter)
        )
        .sort((a, b) => a.due_date.localeCompare(b.due_date)),
    [data.studentFeeAssignments, child?.id, sessionFilter]
  );

  const ledgerSummary = useMemo(
    () =>
      child
        ? calculateStudentLedgerSummary(
            data.studentFeeAssignments,
            data.discounts,
            data.refundRequests,
            child.id,
            sessionFilter
          )
        : {
            totalBase: 0,
            totalLateFee: 0,
            totalDiscount: 0,
            totalNetDue: 0,
            totalPaid: 0,
            totalOutstanding: 0,
            totalOverdue: 0,
            activeDiscounts: [],
            processedRefunds: 0,
          },
    [child, data.studentFeeAssignments, data.discounts, data.refundRequests, sessionFilter]
  );

  const overviewSummary = useMemo(
    () =>
      child
        ? calculateStudentLedgerSummary(
            data.studentFeeAssignments,
            data.discounts,
            data.refundRequests,
            child.id,
            activeSession?.id
          )
        : ledgerSummary,
    [child, data.studentFeeAssignments, data.discounts, data.refundRequests, activeSession?.id, ledgerSummary]
  );

  const childSubmissions = useMemo(
    () =>
      data.paymentSubmissions
        .filter((s) => s.student_id === child?.id)
        .sort((a, b) => b.created_at.localeCompare(a.created_at)),
    [data.paymentSubmissions, child?.id]
  );

  const childOfflinePayments = useMemo(
    () =>
      data.offlinePayments
        .filter((o) => o.student_id === child?.id)
        .sort((a, b) => b.recorded_at.localeCompare(a.recorded_at)),
    [data.offlinePayments, child?.id]
  );

  const childReceipts = useMemo(
    () =>
      data.feeReceipts
        .filter(
          (r) =>
            r.student_id === child?.id &&
            (!sessionFilter || r.academic_session_id === sessionFilter)
        )
        .sort((a, b) => b.created_at.localeCompare(a.created_at)),
    [data.feeReceipts, child?.id, sessionFilter]
  );

  const childReminders = useMemo(
    () =>
      data.feeReminders
        .filter((r) => r.student_id === child?.id)
        .sort((a, b) => b.created_at.localeCompare(a.created_at)),
    [data.feeReminders, child?.id]
  );

  const activeUpiConfigs = useMemo(
    () => data.upiConfigs.filter((u) => u.is_active),
    [data.upiConfigs]
  );

  const [selectedUpiId, setSelectedUpiId] = useState<string>(activeUpiConfigs[0]?.id || '');
  const selectedUpi =
    activeUpiConfigs.find((u) => u.id === selectedUpiId) || activeUpiConfigs[0] || null;

  const [selectedComponentIds, setSelectedComponentIds] = useState<string[]>([]);
  const [payAmount, setPayAmount] = useState<string>('');
  const [paymentDate, setPaymentDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [transactionId, setTransactionId] = useState<string>('');
  const [upiRef, setUpiRef] = useState<string>('');
  const [paymentNotes, setPaymentNotes] = useState<string>('');
  const [screenshotFileName, setScreenshotFileName] = useState<string>('');
  const [screenshotPath, setScreenshotPath] = useState<string>('');
  const [screenshotUrl, setScreenshotUrl] = useState<string>('');
  const [uploadingScreenshot, setUploadingScreenshot] = useState<boolean>(false);
  const [submittingProof, setSubmittingProof] = useState<boolean>(false);
  const [proofError, setProofError] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  useEffect(() => {
    setSelectedComponentIds([]);
    if (ledgerSummary.totalOutstanding > 0) {
      setPayAmount(String(ledgerSummary.totalOutstanding));
    } else {
      setPayAmount('');
    }
    setProofError(null);
  }, [child?.id, selectedSessionId, ledgerSummary.totalOutstanding]);

  const selectedComponentsTotal = useMemo(() => {
    if (selectedComponentIds.length === 0) return 0;
    return roundCurrency(
      childAssignments
        .filter((a) => selectedComponentIds.includes(a.id))
        .reduce((sum, a) => sum + getAssignmentRemaining(a), 0)
    );
  }, [childAssignments, selectedComponentIds]);

  const toggleComponentSelection = (assignmentId: string) => {
    setSelectedComponentIds((prev) => {
      const next = prev.includes(assignmentId)
        ? prev.filter((id) => id !== assignmentId)
        : [...prev, assignmentId];
      const nextSum = roundCurrency(
        childAssignments
          .filter((a) => next.includes(a.id))
          .reduce((sum, a) => sum + getAssignmentRemaining(a), 0)
      );
      setPayAmount(
        next.length > 0
          ? String(nextSum)
          : ledgerSummary.totalOutstanding > 0
          ? String(ledgerSummary.totalOutstanding)
          : ''
      );
      return next;
    });
  };

  const pendingOrOverdueCount = childAssignments.filter((a) => getAssignmentRemaining(a) > 0).length;

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  const handleScreenshotChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProofError(null);
    setUploadingScreenshot(true);
    try {
      const uploaded = await schoolRepository.uploadPaymentScreenshot(file);
      setScreenshotPath(uploaded.path);
      setScreenshotUrl(uploaded.signedUrl);
      setScreenshotFileName(file.name);
    } catch (err) {
      setProofError(err instanceof Error ? err.message : 'Unable to upload payment screenshot.');
    } finally {
      setUploadingScreenshot(false);
    }
  };

  const handleSubmitUpiProof = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!child || !parent) return;
    setProofError(null);

    const parsedAmount = roundCurrency(Number(payAmount));
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setProofError('Enter a valid payment amount greater than ₹0.');
      return;
    }
    if (parsedAmount > ledgerSummary.totalOutstanding) {
      setProofError(
        `Payment amount (${formatINR(parsedAmount)}) cannot exceed outstanding balance (${formatINR(
          ledgerSummary.totalOutstanding
        )}).`
      );
      return;
    }
    if (!screenshotPath && !screenshotUrl) {
      setProofError('Please upload your UPI payment confirmation screenshot before submitting.');
      return;
    }

    let explicitAllocations: PaymentAllocation[] | undefined;
    if (selectedComponentIds.length > 0) {
      let rem = parsedAmount;
      explicitAllocations = [];
      for (const a of childAssignments.filter((item) => selectedComponentIds.includes(item.id))) {
        if (rem <= 0) break;
        const due = getAssignmentRemaining(a);
        const apply = roundCurrency(Math.min(due, rem));
        if (apply > 0) {
          explicitAllocations.push({
            assignment_id: a.id,
            component_name: a.component_name,
            allocated_amount: apply,
          });
          rem = roundCurrency(rem - apply);
        }
      }
    }

    const submissionSessionId =
      selectedSessionId !== 'all'
        ? selectedSessionId
        : childAssignments[0]?.academic_session_id || activeSession?.id || 'sess-2026-27';

    setSubmittingProof(true);
    try {
      await submitParentUpiPayment({
        studentId: child.id,
        parentId: parent.id,
        academicSessionId: submissionSessionId,
        upiConfigId: selectedUpi?.id || 'upi-main',
        amount: parsedAmount,
        paymentDate,
        transactionId: transactionId.trim(),
        upiRef: upiRef.trim(),
        screenshotPath,
        screenshotUrl,
        explicitAllocations,
        notes: paymentNotes.trim(),
        actorEmail: parent.email || user?.email || 'parent@royalinternationalschooldelhi.in',
      });
      setTransactionId('');
      setUpiRef('');
      setPaymentNotes('');
      setScreenshotFileName('');
      setScreenshotPath('');
      setScreenshotUrl('');
      setSelectedComponentIds([]);
      notify(
        'UPI payment proof submitted to the Accountant verification queue. Official receipt will be issued after manual approval.'
      );
    } catch (err) {
      setProofError(err instanceof Error ? err.message : 'Unable to submit payment proof.');
    } finally {
      setSubmittingProof(false);
    }
  };

  const navItems: PortalNavItem[] = [
    { id: 'overview', label: 'Child Overview', icon: LayoutDashboard },
    { id: 'attendance', label: 'Attendance Record', icon: CalendarCheck },
    { id: 'academics', label: 'Homework & Materials', icon: BookOpen },
    { id: 'results', label: 'Exams & Report Card', icon: Award },
    {
      id: 'fees',
      label: 'Fees, UPI & Receipts',
      icon: CreditCard,
      badge: pendingOrOverdueCount > 0 ? pendingOrOverdueCount : undefined,
    },
    { id: 'documents', label: 'Child Documents', icon: FolderLock },
    { id: 'calendar', label: 'School Calendar', icon: CalendarDays },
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
              <p className="text-xs uppercase tracking-wider text-[#525B66]">
                Outstanding Fee Balance
              </p>
              <p className="mt-1 text-3xl font-mono tabular-nums font-semibold text-[#0F294A]">
                {formatINR(overviewSummary.totalOutstanding)}
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('fees')}
                className="text-xs font-semibold text-[#1B4170] underline mt-1 cursor-pointer"
              >
                {overviewSummary.totalOutstanding > 0
                  ? 'Pay via UPI or View Statement →'
                  : 'View Fee Statement & Receipts →'}
              </button>
            </div>
          </div>

          {childReminders.length > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 space-y-2 text-xs">
              <p className="font-semibold uppercase tracking-wider text-amber-900">
                Fee Reminders ({childReminders.length})
              </p>
              {childReminders.slice(0, 3).map((rem) => (
                <div key={rem.id} className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[#1E242B]">
                    {rem.reminder_type} · {rem.message}
                  </span>
                  <span className="font-mono text-[#525B66]">{rem.created_at.slice(0, 10)}</span>
                </div>
              ))}
            </div>
          )}

          {(childRoute || childCertificates.length > 0) && (
            <div className="grid gap-4 md:grid-cols-2 text-xs">
              {childRoute && (
                <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#B68F43]">
                    School Transport Route
                  </p>
                  <p className="font-serif text-base font-semibold text-[#0F294A]">
                    {childRoute.route_code} — {childRoute.route_name}
                  </p>
                  <p className="text-[#525B66]">
                    Stop: <strong>{childStop?.stop_name}</strong> · Pickup{' '}
                    <span className="font-mono">{childStop?.pickup_time}</span> · Drop{' '}
                    <span className="font-mono">{childStop?.drop_time}</span>
                  </p>
                </div>
              )}
              {childCertificates.length > 0 && (
                <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#B68F43]">
                    Issued Official Certificates
                  </p>
                  {childCertificates.slice(0, 3).map((cert) => (
                    <div key={cert.id} className="flex items-center justify-between">
                      <span className="font-semibold text-[#0F294A]">
                        {cert.certificate_type} ({cert.certificate_number})
                      </span>
                      <span className="font-mono text-[#525B66]">{cert.status}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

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
        <div className="space-y-6 text-xs">
          <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-4">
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

          <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-3">
            <h3 className="font-serif text-lg font-semibold text-[#0F294A]">
              RFID Gate Entry &amp; Exit Logs ({childRfidEvents.length})
            </h3>
            {childRfidEvents.length === 0 ? (
              <p className="text-[#525B66]">No RFID gate scans logged yet for this student.</p>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#0F294A]/12 text-[#525B66]">
                    <th className="py-2 pr-4">Timestamp</th>
                    <th className="py-2 pr-4">Direction</th>
                    <th className="py-2 pr-4">Card UID</th>
                    <th className="py-2">Verification</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#0F294A]/10">
                  {childRfidEvents.slice(0, 10).map((ev) => (
                    <tr key={ev.id}>
                      <td className="py-2 pr-4 font-mono tabular-nums">
                        {new Date(ev.event_timestamp).toLocaleString('en-IN')}
                      </td>
                      <td className="py-2 pr-4 font-semibold text-[#0F294A]">{ev.direction}</td>
                      <td className="py-2 pr-4 font-mono">{ev.card_uid}</td>
                      <td className="py-2 text-[#525B66]">
                        {ev.is_simulated ? 'SIMULATED DEMO EVENT' : 'Hardware Verified'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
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
        <ExaminationManagementModule mode="viewer" scopedStudentId={child?.id} />
      )}

      {activeTab === 'fees' && child && (
        <div className="space-y-6 text-xs">
          {/* Header & Academic Session Filter */}
          <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="font-serif text-xl font-semibold text-[#0F294A]">
                Component-Wise Fee Statement &amp; UPI Payment
              </h3>
              <p className="text-[#525B66]">
                {child.full_name} · {childClass?.name} – Section {childSection?.name} · Adm.{' '}
                {child.admission_number}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="parent-fee-session" className="text-[#525B66] font-semibold">
                Academic Session:
              </label>
              <select
                id="parent-fee-session"
                value={selectedSessionId}
                onChange={(e) => setSelectedSessionId(e.target.value)}
                className="px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-[#F7F6F1] font-semibold text-[#0F294A]"
              >
                {data.academicSessions.map((sess) => (
                  <option key={sess.id} value={sess.id}>
                    {sess.name} {sess.is_current ? '(Active)' : `(${sess.status})`}
                  </option>
                ))}
                <option value="all">All Academic Sessions</option>
              </select>
            </div>
          </div>

          {/* Ledger KPI Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-4">
              <p className="text-[11px] uppercase tracking-wider text-[#525B66]">Net Payable</p>
              <p className="mt-1 text-2xl font-mono tabular-nums font-semibold text-[#0F294A]">
                {formatINR(ledgerSummary.totalNetDue)}
              </p>
              <p className="text-[11px] text-[#525B66] mt-0.5">
                Base {formatINR(ledgerSummary.totalBase)} + Late {formatINR(ledgerSummary.totalLateFee)}
              </p>
            </div>
            <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-4">
              <p className="text-[11px] uppercase tracking-wider text-[#525B66]">Verified Paid</p>
              <p className="mt-1 text-2xl font-mono tabular-nums font-semibold text-emerald-800">
                {formatINR(ledgerSummary.totalPaid)}
              </p>
              <p className="text-[11px] text-[#525B66] mt-0.5">
                Approved UPI &amp; cleared office payments
              </p>
            </div>
            <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-4">
              <p className="text-[11px] uppercase tracking-wider text-[#525B66]">
                Outstanding Balance
              </p>
              <p className="mt-1 text-2xl font-mono tabular-nums font-semibold text-[#0F294A]">
                {formatINR(ledgerSummary.totalOutstanding)}
              </p>
              <p className="text-[11px] text-[#525B66] mt-0.5">
                Remaining dues across components
              </p>
            </div>
            <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-4">
              <p className="text-[11px] uppercase tracking-wider text-[#525B66]">Overdue Dues</p>
              <p
                className={`mt-1 text-2xl font-mono tabular-nums font-semibold ${
                  ledgerSummary.totalOverdue > 0 ? 'text-red-700' : 'text-[#0F294A]'
                }`}
              >
                {formatINR(ledgerSummary.totalOverdue)}
              </p>
              <p className="text-[11px] text-[#525B66] mt-0.5">Past due date balance</p>
            </div>
            <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-4">
              <p className="text-[11px] uppercase tracking-wider text-[#525B66]">
                Concessions Applied
              </p>
              <p className="mt-1 text-2xl font-mono tabular-nums font-semibold text-[#1B4170]">
                {formatINR(ledgerSummary.totalDiscount)}
              </p>
              <p className="text-[11px] text-[#525B66] mt-0.5">
                {ledgerSummary.activeDiscounts.length} active concession(s)
              </p>
            </div>
          </div>

          {/* Component-Wise Breakdown Table */}
          <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="font-serif text-lg font-semibold text-[#0F294A]">
                  Fee Components &amp; Installment Schedule
                </h4>
                <p className="text-[#525B66]">
                  Optional: check specific components below to pay them selectively, or leave
                  unchecked to auto-allocate oldest dues first.
                </p>
              </div>
              {selectedComponentIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedComponentIds([]);
                    setPayAmount(
                      ledgerSummary.totalOutstanding > 0
                        ? String(ledgerSummary.totalOutstanding)
                        : ''
                    );
                  }}
                  className="text-xs font-semibold text-[#1B4170] underline cursor-pointer"
                >
                  Clear Component Selection ({selectedComponentIds.length})
                </button>
              )}
            </div>

            {childAssignments.length === 0 ? (
              <p className="p-4 rounded-xl bg-[#F7F6F1] text-[#525B66]">
                No fee components assigned for this session yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#0F294A]/12 bg-[#F7F6F1] text-[#525B66]">
                      <th className="py-2.5 px-3">Pay</th>
                      <th className="py-2.5 px-3">Fee Component</th>
                      <th className="py-2.5 px-3">Installment / Cycle</th>
                      <th className="py-2.5 px-3 text-right">Base</th>
                      <th className="py-2.5 px-3 text-right">Discount</th>
                      <th className="py-2.5 px-3 text-right">Late Fee</th>
                      <th className="py-2.5 px-3 text-right">Net</th>
                      <th className="py-2.5 px-3 text-right">Paid</th>
                      <th className="py-2.5 px-3 text-right">Balance</th>
                      <th className="py-2.5 px-3">Due Date</th>
                      <th className="py-2.5 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#0F294A]/10">
                    {childAssignments.map((a) => {
                      const net = getAssignmentNetPayable(a);
                      const remaining = getAssignmentRemaining(a);
                      const status = computeAssignmentStatus(a);
                      const structureFreq = data.feeStructures.find(
                        (fs) => fs.id === a.fee_structure_id
                      )?.frequency;
                      return (
                        <tr key={a.id} className="hover:bg-[#F7F6F1]/50">
                          <td className="py-2.5 px-3">
                            <input
                              type="checkbox"
                              aria-label={`Select ${a.component_name}`}
                              disabled={remaining <= 0}
                              checked={selectedComponentIds.includes(a.id)}
                              onChange={() => toggleComponentSelection(a.id)}
                              className="cursor-pointer disabled:opacity-40"
                            />
                          </td>
                          <td className="py-2.5 px-3 font-semibold text-[#0F294A]">
                            {a.component_name}
                            {a.is_carried_forward && (
                              <span className="block text-[11px] font-normal text-[#B68F43]">
                                Carried Forward
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-[#525B66]">
                            {a.installment_label}
                            {structureFreq ? ` · ${structureFreq}` : ''}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                            {formatINR(a.base_amount)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#1B4170]">
                            {a.discount_amount > 0 ? `-${formatINR(a.discount_amount)}` : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-red-700">
                            {a.late_fee_amount > 0 ? formatINR(a.late_fee_amount) : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold">
                            {formatINR(net)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-800">
                            {formatINR(a.amount_paid)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-[#0F294A]">
                            {formatINR(remaining)}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[#525B66]">{a.due_date}</td>
                          <td
                            className={`py-2.5 px-3 font-semibold ${
                              status === 'Paid'
                                ? 'text-emerald-700'
                                : status === 'Overdue'
                                ? 'text-red-700'
                                : status === 'Partial'
                                ? 'text-amber-700'
                                : 'text-[#0F294A]'
                            }`}
                          >
                            {status}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* UPI QR / Payment Links + Payment Proof Submission */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* School UPI QR & Payment Links */}
            <div className="lg:col-span-5 bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-4">
              <div className="flex items-center gap-2 text-[#0F294A]">
                <QrCode className="w-5 h-5 text-[#B68F43]" aria-hidden="true" />
                <h4 className="font-serif text-lg font-semibold">Official School UPI Payment</h4>
              </div>

              {activeUpiConfigs.length === 0 ? (
                <div className="p-4 rounded-xl bg-[#F7F6F1] text-[#525B66]">
                  No active school UPI account is published yet. Please contact the school accounts
                  office ({data.settings.phone}).
                </div>
              ) : (
                <>
                  {activeUpiConfigs.length > 1 && (
                    <div className="space-y-1">
                      <label
                        htmlFor="upi-channel-select"
                        className="font-semibold text-[#525B66]"
                      >
                        Select UPI Counter / Account
                      </label>
                      <select
                        id="upi-channel-select"
                        value={selectedUpi?.id || ''}
                        onChange={(e) => setSelectedUpiId(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-[#F7F6F1] font-semibold text-[#0F294A]"
                      >
                        {activeUpiConfigs.map((cfg) => (
                          <option key={cfg.id} value={cfg.id}>
                            {cfg.label} ({cfg.upi_id})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {selectedUpi && (
                    <div className="p-4 rounded-xl bg-[#F7F6F1] border border-[#0F294A]/10 space-y-3">
                      <div>
                        <p className="text-[11px] uppercase tracking-wider text-[#B68F43] font-semibold">
                          {selectedUpi.label}
                        </p>
                        <p className="font-semibold text-[#0F294A] text-sm">
                          {selectedUpi.merchant_name}
                        </p>
                      </div>

                      {selectedUpi.qr_image_url && sanitizeUrl(selectedUpi.qr_image_url) ? (
                        <div className="bg-white p-3 rounded-xl border border-[#0F294A]/10 flex justify-center">
                          <img
                            src={sanitizeUrl(selectedUpi.qr_image_url)}
                            alt={`${selectedUpi.merchant_name} UPI QR Code`}
                            className="w-44 h-44 object-contain"
                          />
                        </div>
                      ) : (
                        <div className="p-4 rounded-xl bg-white border border-dashed border-[#0F294A]/25 text-center text-[#525B66]">
                          <QrCode
                            className="w-10 h-10 mx-auto text-[#0F294A]/40 mb-1"
                            aria-hidden="true"
                          />
                          <p className="font-medium text-[#0F294A]">
                            UPI QR image pending upload by Accounts Office
                          </p>
                          <p className="text-[11px] mt-0.5">
                            Use the verified UPI ID or payment link below to complete your transfer.
                          </p>
                        </div>
                      )}

                      <div className="flex items-center justify-between gap-2 bg-white px-3 py-2 rounded-lg border border-[#0F294A]/15">
                        <span className="font-mono font-semibold text-[#0F294A] truncate">
                          {selectedUpi.upi_id}
                        </span>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(selectedUpi.upi_id);
                              notify(`UPI ID ${selectedUpi.upi_id} copied.`);
                            } catch {
                              notify('Clipboard copy unavailable.');
                            }
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#0F294A] text-white font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Copy className="w-3 h-3" aria-hidden="true" />
                          <span>Copy UPI</span>
                        </button>
                      </div>

                      {selectedUpi.payment_link && sanitizeUrl(selectedUpi.payment_link) && (
                        <a
                          href={sanitizeUrl(selectedUpi.payment_link)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#D4AD60] text-[#091B33] font-semibold whitespace-nowrap"
                        >
                          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Open UPI Payment Link</span>
                        </a>
                      )}

                      {selectedUpi.notes && (
                        <p className="text-[11px] text-[#525B66] leading-relaxed">
                          {selectedUpi.notes}
                        </p>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Submit Payment Screenshot & Reference Form */}
            <form
              onSubmit={handleSubmitUpiProof}
              className="lg:col-span-7 bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="font-serif text-lg font-semibold text-[#0F294A]">
                    Submit UPI Payment Proof for Verification
                  </h4>
                  <p className="text-[#525B66]">
                    Your fee ledger updates only after the school accountant verifies your
                    screenshot and UPI reference number.
                  </p>
                </div>
                {selectedComponentsTotal > 0 && (
                  <span className="font-mono text-[11px] text-[#1B4170] font-semibold">
                    Selected Components: {formatINR(selectedComponentsTotal)}
                  </span>
                )}
              </div>

              {proofError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{proofError}</span>
                </div>
              )}

              {ledgerSummary.totalOutstanding <= 0 ? (
                <div className="p-5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-center gap-3">
                  <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <div>
                    <p className="font-semibold">No Outstanding Dues for Selected Scope</p>
                    <p>
                      All assigned fee components for this session are settled. Download official
                      receipts below.
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="upi-amount"
                        className="block font-semibold text-[#0F294A] mb-1"
                      >
                        Amount Paid (₹) *
                      </label>
                      <input
                        id="upi-amount"
                        type="number"
                        step="0.01"
                        min={1}
                        max={ledgerSummary.totalOutstanding}
                        required
                        value={payAmount}
                        onChange={(e) => setPayAmount(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-[#0F294A]/20 font-mono"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="upi-pay-date"
                        className="block font-semibold text-[#0F294A] mb-1"
                      >
                        Payment Date *
                      </label>
                      <input
                        id="upi-pay-date"
                        type="date"
                        required
                        value={paymentDate}
                        onChange={(e) => setPaymentDate(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-[#0F294A]/20 font-mono"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="upi-txn-id"
                        className="block font-semibold text-[#0F294A] mb-1"
                      >
                        Transaction ID *
                      </label>
                      <input
                        id="upi-txn-id"
                        type="text"
                        required
                        placeholder="e.g. T260412991234"
                        value={transactionId}
                        onChange={(e) => setTransactionId(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-[#0F294A]/20 font-mono"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="upi-utr-ref"
                        className="block font-semibold text-[#0F294A] mb-1"
                      >
                        UPI Reference / UTR Number *
                      </label>
                      <input
                        id="upi-utr-ref"
                        type="text"
                        required
                        placeholder="12-digit UTR number"
                        value={upiRef}
                        onChange={(e) => setUpiRef(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-[#0F294A]/20 font-mono"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="upi-screenshot-input"
                      className="block font-semibold text-[#0F294A] mb-1"
                    >
                      Payment Screenshot * (JPG, PNG, WebP or PDF, max 5 MB)
                    </label>
                    <label
                      htmlFor="upi-screenshot-input"
                      className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl border border-dashed border-[#0F294A]/30 bg-[#F7F6F1] cursor-pointer hover:border-[#0F294A]"
                    >
                      <span className="inline-flex items-center gap-2 text-[#0F294A] font-medium">
                        <Upload className="w-4 h-4 text-[#B68F43]" aria-hidden="true" />
                        <span>
                          {uploadingScreenshot
                            ? 'Uploading screenshot securely...'
                            : screenshotFileName
                            ? `Uploaded: ${screenshotFileName}`
                            : 'Choose payment confirmation screenshot'}
                        </span>
                      </span>
                      {screenshotUrl && (
                        <span className="text-emerald-700 font-semibold">Attached</span>
                      )}
                    </label>
                    <input
                      id="upi-screenshot-input"
                      type="file"
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                      onChange={handleScreenshotChange}
                      className="sr-only"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="upi-notes"
                      className="block font-semibold text-[#0F294A] mb-1"
                    >
                      Remarks for Accounts Office (Optional)
                    </label>
                    <input
                      id="upi-notes"
                      type="text"
                      placeholder="e.g. April Tuition & Smart Class partial payment"
                      value={paymentNotes}
                      onChange={(e) => setPaymentNotes(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[#0F294A]/20"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submittingProof || uploadingScreenshot}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#0F294A] text-white font-semibold hover:bg-[#1B4170] disabled:opacity-60 whitespace-nowrap cursor-pointer"
                  >
                    <FileCheck2 className="w-4 h-4 text-[#D4AD60]" aria-hidden="true" />
                    <span>
                      {submittingProof
                        ? 'Submitting for Verification...'
                        : 'Submit Payment Proof for Verification'}
                    </span>
                  </button>
                </>
              )}
            </form>
          </div>

          {/* Payment Submission & Cheque Verification Status Tracker */}
          <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-4">
            <h4 className="font-serif text-lg font-semibold text-[#0F294A]">
              Verification Queue &amp; Submitted Payment Tracker
            </h4>

            {childSubmissions.length === 0 && childOfflinePayments.length === 0 ? (
              <p className="text-[#525B66]">
                No UPI proof submissions or offline payment records logged yet for {child.full_name}.
              </p>
            ) : (
              <div className="space-y-3">
                {childSubmissions.map((sub) => {
                  const linkedReceipt = data.feeReceipts.find(
                    (r) => r.source_id === sub.id && r.payment_source === 'UPI Submission'
                  );
                  return (
                    <div
                      key={sub.id}
                      className="p-4 rounded-xl bg-[#F7F6F1] border border-[#0F294A]/10 flex flex-wrap items-start justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-semibold text-[#0F294A] text-sm">
                            {formatINR(sub.amount)}
                          </span>
                          <span className="text-[#525B66]">·</span>
                          <span
                            className={`font-semibold ${
                              sub.status === 'Approved'
                                ? 'text-emerald-700'
                                : sub.status === 'Rejected'
                                ? 'text-red-700'
                                : 'text-amber-800'
                            }`}
                          >
                            {sub.status}
                          </span>
                          <span className="text-[#525B66]">·</span>
                          <span className="font-mono text-[#525B66]">{sub.payment_date}</span>
                        </div>
                        <p className="font-mono text-[#525B66]">
                          TXN ID: {sub.transaction_id} · UPI Ref: {sub.upi_reference_number}
                        </p>
                        {sub.status === 'Rejected' && sub.rejection_reason && (
                          <p className="text-red-800 font-medium">
                            Rejection Reason: {sub.rejection_reason}
                          </p>
                        )}
                        {sub.status === 'Pending Verification' && (
                          <p className="text-[#525B66] flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
                            <span>Awaiting accountant verification against school bank records.</span>
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {(sub.screenshot_url || sub.screenshot_path) && (
                          <button
                            type="button"
                            onClick={async () => {
                              const resolved = await schoolRepository.getSignedScreenshotUrl(
                                sub.screenshot_path,
                                sub.screenshot_url
                              );
                              if (resolved) setLightboxUrl(resolved);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#0F294A]/20 bg-white text-[#0F294A] font-semibold whitespace-nowrap cursor-pointer"
                          >
                            <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>View Proof</span>
                          </button>
                        )}
                        {linkedReceipt && (
                          <button
                            type="button"
                            onClick={() => setActiveReceipt(linkedReceipt)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F294A] text-white font-semibold whitespace-nowrap cursor-pointer"
                          >
                            <Receipt className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Receipt {linkedReceipt.receipt_number}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}

                {childOfflinePayments.map((off) => {
                  const linkedReceipt = data.feeReceipts.find(
                    (r) => r.source_id === off.id && r.payment_source === 'Offline Payment'
                  );
                  return (
                    <div
                      key={off.id}
                      className="p-4 rounded-xl bg-white border border-[#0F294A]/12 flex flex-wrap items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <p className="font-semibold text-[#0F294A]">
                          {off.payment_method}
                          {off.payment_method === 'Cheque'
                            ? ` · Cheque #${off.cheque_number || 'N/A'} (${off.cheque_status})`
                            : ''}{' '}
                          · <span className="font-mono">{formatINR(off.amount)}</span>
                        </p>
                        <p className="font-mono text-[#525B66]">
                          Date {off.payment_date} · Ref {off.reference_number || 'Office Entry'}
                        </p>
                      </div>
                      {linkedReceipt && (
                        <button
                          type="button"
                          onClick={() => setActiveReceipt(linkedReceipt)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F294A] text-white font-semibold whitespace-nowrap cursor-pointer"
                        >
                          <Receipt className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Receipt {linkedReceipt.receipt_number}</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Official Verified Receipts History */}
          <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-3">
            <h4 className="font-serif text-lg font-semibold text-[#0F294A]">
              Official Fee Receipts &amp; Payment History
            </h4>
            {childReceipts.length === 0 ? (
              <p className="text-[#525B66]">
                No verified receipts issued yet. Receipts become available automatically once your
                UPI or offline payment is verified.
              </p>
            ) : (
              <div className="divide-y divide-[#0F294A]/10">
                {childReceipts.map((rec) => (
                  <div
                    key={rec.id}
                    className="py-3 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <p className="font-mono font-semibold text-[#0F294A]">
                        {rec.receipt_number} ·{' '}
                        <span
                          className={
                            rec.status === 'Issued' ? 'text-emerald-700' : 'text-red-700'
                          }
                        >
                          {rec.status}
                        </span>
                      </p>
                      <p className="text-[#525B66]">
                        {rec.payment_date} · {rec.payment_method} · Ref{' '}
                        {rec.transaction_ref || 'N/A'} · Remaining {formatINR(rec.remaining_balance)}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono tabular-nums font-semibold text-[#0F294A]">
                        {formatINR(rec.total_paid)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveReceipt(rec)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F294A] text-white font-semibold whitespace-nowrap cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>View / Print / Share</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {activeReceipt && (
            <ReceiptDocumentModal
              receipt={activeReceipt}
              onClose={() => setActiveReceipt(null)}
              onNotify={notify}
            />
          )}

          {lightboxUrl && (
            <div
              className="fixed inset-0 z-50 bg-[#091B33]/75 flex items-center justify-center p-4"
              onClick={() => setLightboxUrl(null)}
              role="dialog"
              aria-modal="true"
              aria-label="Uploaded UPI Screenshot"
            >
              <div
                className="bg-white rounded-2xl p-4 max-w-xl w-full space-y-3"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between">
                  <p className="font-serif font-semibold text-[#0F294A]">
                    Submitted Payment Screenshot
                  </p>
                  <button
                    type="button"
                    onClick={() => setLightboxUrl(null)}
                    className="px-3 py-1 rounded bg-[#0F294A] text-white font-semibold cursor-pointer"
                  >
                    Close
                  </button>
                </div>
                {lightboxUrl.startsWith('data:application/pdf') ? (
                  <p className="text-[#525B66]">
                    PDF proof attached.{' '}
                    <a
                      href={lightboxUrl}
                      download="payment-proof.pdf"
                      className="underline font-semibold text-[#0F294A]"
                    >
                      Download PDF
                    </a>
                  </p>
                ) : (
                  <img
                    src={lightboxUrl}
                    alt="Submitted UPI payment proof"
                    className="w-full max-h-[70vh] object-contain rounded-xl border border-[#0F294A]/10"
                  />
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'documents' && (
        <DocumentManagementModule
          role="parent"
          scopedOwnerType="student"
          scopedOwnerId={child?.id}
        />
      )}

      {activeTab === 'calendar' && <SchoolCalendarModule role="parent" canEdit={false} />}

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
