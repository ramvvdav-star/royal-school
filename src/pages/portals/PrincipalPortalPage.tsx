import React, { useState } from 'react';
import {
  Award,
  BarChart3,
  BellRing,
  BookOpen,
  Boxes,
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  FolderLock,
  History,
  LayoutDashboard,
  Radio,
  TrendingUp,
  Users,
  XCircle,
} from 'lucide-react';
import { AccountingWorkspace } from '../../components/accounting/AccountingWorkspace';
import { AnalyticsDashboardModule } from '../../components/erp/AnalyticsDashboardModule';
import { DocumentManagementModule } from '../../components/erp/DocumentManagementModule';
import { ExaminationManagementModule } from '../../components/erp/ExaminationManagementModule';
import { InventoryManagementModule } from '../../components/erp/InventoryManagementModule';
import { NotificationManagerModule } from '../../components/erp/NotificationManagerModule';
import { RfidManagementModule } from '../../components/erp/RfidManagementModule';
import { SchoolCalendarModule } from '../../components/erp/SchoolCalendarModule';
import { TimetableGeneratorModule } from '../../components/erp/TimetableGeneratorModule';
import { SeoHead } from '../../components/SeoHead';
import { useAuth } from '../../context/AuthContext';
import { useSchoolData } from '../../context/SchoolDataContext';
import { PortalLayout, type PortalNavItem } from '../../layouts/PortalLayout';
import { computeAccountingDashboardMetrics, formatINR } from '../../services/accountingEngine';

type PrincipalTab =
  | 'overview'
  | 'analytics'
  | 'approvals'
  | 'finance'
  | 'reports'
  | 'academics'
  | 'exams'
  | 'timetable'
  | 'inventory'
  | 'documents'
  | 'calendar'
  | 'notifications'
  | 'rfid'
  | 'audit';

export const PrincipalPortalPage: React.FC = () => {
  const { user } = useAuth();
  const { data, reviewLeaveApplication, updateCertificateStatus } = useSchoolData();
  const [activeTab, setActiveTab] = useState<PrincipalTab>('overview');
  const [toast, setToast] = useState<string | null>(null);

  const perms = data.principalPermissions;

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const currentSession = data.academicSessions.find((s) => s.is_current);
  const metrics = computeAccountingDashboardMetrics({
    assignments: data.studentFeeAssignments,
    submissions: data.paymentSubmissions,
    offlinePayments: data.offlinePayments,
    receipts: data.feeReceipts,
    refunds: data.refundRequests,
    sessionId: currentSession?.id,
  });

  const pendingLeaves = data.leaveApplications.filter((l) => l.status === 'Pending');
  const pendingCerts = data.issuedCertificates.filter((c) => c.status === 'Pending Approval');
  const pendingApprovalsBadge =
    (perms.canApproveLeaveRequests ? pendingLeaves.length : 0) +
    (perms.canApproveCertificates ? pendingCerts.length : 0);

  const navItems: PortalNavItem[] = [
    { id: 'overview', label: 'Executive Summary', icon: LayoutDashboard },
    { id: 'analytics', label: 'School Analytics', icon: TrendingUp },
    {
      id: 'approvals',
      label: 'Approvals & HR',
      icon: ClipboardCheck,
      badge: pendingApprovalsBadge > 0 ? pendingApprovalsBadge : undefined,
    },
    ...(perms.canViewDetailedLedgers
      ? [
          { id: 'finance', label: 'Fee & Finance Oversight', icon: BarChart3 },
          { id: 'reports', label: 'Financial Reports', icon: CalendarCheck },
        ]
      : []),
    { id: 'exams', label: 'Exams & Results', icon: Award },
    { id: 'timetable', label: 'Timetable & Substitutes', icon: CalendarClock },
    { id: 'academics', label: 'Academic & Staff Overview', icon: BookOpen },
    { id: 'inventory', label: 'Inventory & Assets', icon: Boxes },
    { id: 'documents', label: 'Document Vault', icon: FolderLock },
    { id: 'calendar', label: 'School Calendar', icon: CalendarDays },
    { id: 'notifications', label: 'Alerts & Broadcasts', icon: BellRing },
    { id: 'rfid', label: 'RFID Gate Monitor', icon: Radio },
    { id: 'audit', label: 'Accounting Audit Logs', icon: History },
  ];

  const actorName = user?.fullName || 'Principal';
  const actorEmail = user?.email || 'principal@royalinternationalschooldelhi.in';

  return (
    <PortalLayout
      portalTitle="Principal Oversight Portal"
      portalSubtitle={`${actorName} · Institutional Oversight, Approvals & Governance`}
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={(id) => setActiveTab(id as PrincipalTab)}
    >
      <SeoHead
        title={`Principal Portal | ${data.settings.school_name}`}
        description="Executive oversight of academic strength, HR leave approvals, certificates, RFID logs, fee collections, and audit logs."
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
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5">
              <p className="text-xs uppercase tracking-wider text-[#525B66] flex items-center justify-between">
                <span>Active Students</span>
                <Users className="w-4 h-4 text-[#0F294A]" aria-hidden="true" />
              </p>
              <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-[#0F294A]">
                {data.students.filter((s) => s.is_active).length}
              </p>
              <p className="text-xs text-[#525B66] mt-1">Across {data.classes.length} classes</p>
            </div>

            <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5">
              <p className="text-xs uppercase tracking-wider text-[#525B66] flex items-center justify-between">
                <span>Faculty &amp; Non-Teaching Staff</span>
                <Award className="w-4 h-4 text-[#B68F43]" aria-hidden="true" />
              </p>
              <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-[#0F294A]">
                {data.teachers.filter((t) => t.is_active).length} /{' '}
                {data.employees.filter((e) => e.is_active).length}
              </p>
              <p className="text-xs text-[#525B66] mt-1">Teachers / Administrative &amp; Support</p>
            </div>

            <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5">
              <p className="text-xs uppercase tracking-wider text-[#525B66]">
                Session Fee Collection
              </p>
              <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-emerald-800">
                {formatINR(metrics.totalCollected)}
              </p>
              <p className="text-xs text-[#525B66] mt-1">
                Expected: <span className="font-mono">{formatINR(metrics.totalExpected)}</span>
              </p>
            </div>

            <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5">
              <p className="text-xs uppercase tracking-wider text-[#525B66]">
                Pending Approvals &amp; Overdue
              </p>
              <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-[#0F294A]">
                {pendingApprovalsBadge} items
              </p>
              <p className="text-xs text-red-700 mt-1">
                Overdue Dues: <span className="font-mono">{formatINR(metrics.totalOverdue)}</span>
              </p>
            </div>
          </div>

          <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-3 text-xs">
            <h3 className="font-serif text-lg font-semibold text-[#0F294A]">
              Published Examinations &amp; Academic Activity
            </h3>
            {data.examinations.map((ex) => (
              <div
                key={ex.id}
                className="p-3 rounded-xl bg-[#F7F6F1] flex items-center justify-between"
              >
                <div>
                  <p className="font-semibold text-[#0F294A]">{ex.name}</p>
                  <p className="font-mono text-[#525B66]">
                    {ex.academic_year} · {ex.start_date} to {ex.end_date}
                  </p>
                </div>
                <span
                  className={ex.is_published ? 'text-emerald-700 font-semibold' : 'text-[#525B66]'}
                >
                  {ex.is_published ? 'Published' : 'In Progress'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'approvals' && (
        <div className="space-y-6 text-xs">
          <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-3">
            <h3 className="font-serif text-lg font-semibold text-[#0F294A]">
              Staff &amp; Teacher Leave Approvals ({pendingLeaves.length} Pending)
            </h3>
            {!perms.canApproveLeaveRequests ? (
              <p className="text-[#525B66]">
                Leave approval permission is currently delegated to Administration.
              </p>
            ) : pendingLeaves.length === 0 ? (
              <p className="text-[#525B66]">No pending leave requests in queue.</p>
            ) : (
              pendingLeaves.map((lv) => (
                <div
                  key={lv.id}
                  className="p-4 rounded-xl bg-[#F7F6F1] flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <p className="font-semibold text-[#0F294A]">
                      {lv.applicant_name} ({lv.applicant_role}) — {lv.leave_type} Leave (
                      {lv.days_count}d)
                    </p>
                    <p className="font-mono text-[#525B66]">
                      {lv.start_date} to {lv.end_date}
                    </p>
                    <p className="text-[#1E242B] mt-1">{lv.reason}</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        await reviewLeaveApplication({
                          leaveId: lv.id,
                          status: 'Approved',
                          reviewerNotes: 'Approved by Principal.',
                          reviewerName: actorName,
                          actorEmail,
                          actorRole: 'principal',
                        });
                        notify(`Approved leave for ${lv.applicant_name}.`);
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-emerald-700 text-white font-semibold cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await reviewLeaveApplication({
                          leaveId: lv.id,
                          status: 'Rejected',
                          reviewerNotes: 'Declined by Principal.',
                          reviewerName: actorName,
                          actorEmail,
                          actorRole: 'principal',
                        });
                        notify(`Rejected leave for ${lv.applicant_name}.`);
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-rose-700 text-white font-semibold cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Reject
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-3">
            <h3 className="font-serif text-lg font-semibold text-[#0F294A]">
              Certificate Authorization Queue ({pendingCerts.length} Pending)
            </h3>
            {!perms.canApproveCertificates ? (
              <p className="text-[#525B66]">
                Certificate sign-off is currently managed by Administration.
              </p>
            ) : pendingCerts.length === 0 ? (
              <p className="text-[#525B66]">No certificates awaiting Principal authorization.</p>
            ) : (
              pendingCerts.map((c) => (
                <div
                  key={c.id}
                  className="p-4 rounded-xl bg-[#F7F6F1] flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <p className="font-mono font-bold text-[#0F294A]">{c.certificate_number}</p>
                    <p className="font-semibold">
                      {c.certificate_type} — {c.target_name} ({c.class_or_dept})
                    </p>
                    <p className="text-[#525B66]">Purpose: {c.purpose}</p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await updateCertificateStatus({
                        certificateId: c.id,
                        status: 'Issued',
                        approvedBy: actorName,
                        actorEmail,
                        actorRole: 'principal',
                      });
                      notify(`Authorized & issued ${c.certificate_number}.`);
                    }}
                    className="px-3.5 py-1.5 rounded-md bg-[#0F294A] text-white font-semibold cursor-pointer"
                  >
                    Authorize &amp; Issue
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {activeTab === 'finance' && perms.canViewDetailedLedgers && (
        <AccountingWorkspace initialSubTab="dashboard" notify={notify} />
      )}

      {activeTab === 'reports' && perms.canViewDetailedLedgers && (
        <AccountingWorkspace activeSubTab="reports" notify={notify} />
      )}

      {activeTab === 'academics' && (
        <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-4 text-xs">
          <h3 className="font-serif text-lg font-semibold text-[#0F294A]">
            Class-Wise Enrolment &amp; Attendance Roster
          </h3>
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F7F6F1] border-b border-[#0F294A]/12 text-[#525B66]">
                <th className="py-2.5 px-3">Class</th>
                <th className="py-2.5 px-3">Enrolled Students</th>
                <th className="py-2.5 px-3">Sections</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#0F294A]/10">
              {data.classes.map((cls) => (
                <tr key={cls.id}>
                  <td className="py-2.5 px-3 font-semibold text-[#0F294A]">{cls.name}</td>
                  <td className="py-2.5 px-3 font-mono">
                    {data.students.filter((s) => s.class_id === cls.id).length}
                  </td>
                  <td className="py-2.5 px-3">
                    {data.sections
                      .filter((sec) => sec.class_id === cls.id)
                      .map((sec) => `Section ${sec.name}`)
                      .join(', ') || '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'analytics' && (
        <AnalyticsDashboardModule
          includeFinancePnl={false}
          title="Principal Academic, Attendance & Operations Analytics"
        />
      )}

      {activeTab === 'exams' && <ExaminationManagementModule mode="controller" />}
      {activeTab === 'timetable' && <TimetableGeneratorModule />}
      {activeTab === 'inventory' && <InventoryManagementModule />}
      {activeTab === 'documents' && <DocumentManagementModule role="principal" canVerify />}
      {activeTab === 'calendar' && <SchoolCalendarModule role="principal" canEdit />}
      {activeTab === 'notifications' && <NotificationManagerModule />}

      {activeTab === 'rfid' && <RfidManagementModule readOnly />}

      {activeTab === 'audit' && <AccountingWorkspace activeSubTab="audit" notify={notify} />}
    </PortalLayout>
  );
};
