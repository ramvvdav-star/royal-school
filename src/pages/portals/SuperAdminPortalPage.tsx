import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  Award,
  Banknote,
  BarChart3,
  BellRing,
  BookOpen,
  Boxes,
  Briefcase,
  Bus,
  Calendar,
  CalendarClock,
  CreditCard,
  Database,
  FileBadge2,
  FolderLock,
  LayoutDashboard,
  Radio,
  ReceiptIndianRupee,
  RotateCcw,
  ShieldAlert,
  UserPlus,
} from 'lucide-react';
import { AccountingWorkspace } from '../../components/accounting/AccountingWorkspace';
import { AdmissionManagementModule } from '../../components/erp/AdmissionManagementModule';
import { AnalyticsDashboardModule } from '../../components/erp/AnalyticsDashboardModule';
import { BackupRestoreCleanupModule } from '../../components/erp/BackupRestoreCleanupModule';
import { CertificateDocumentModule } from '../../components/erp/CertificateDocumentModule';
import { DocumentManagementModule } from '../../components/erp/DocumentManagementModule';
import { ErpHardeningPanel } from '../../components/erp/ErpHardeningPanel';
import { ExaminationManagementModule } from '../../components/erp/ExaminationManagementModule';
import { ExpenseManagementModule } from '../../components/erp/ExpenseManagementModule';
import { HrManagementModule } from '../../components/erp/HrManagementModule';
import { InventoryManagementModule } from '../../components/erp/InventoryManagementModule';
import { LibraryManagementModule } from '../../components/erp/LibraryManagementModule';
import { NotificationManagerModule } from '../../components/erp/NotificationManagerModule';
import { PayrollManagementModule } from '../../components/erp/PayrollManagementModule';
import { RfidManagementModule } from '../../components/erp/RfidManagementModule';
import { SchoolCalendarModule } from '../../components/erp/SchoolCalendarModule';
import { SystemOperationsMonitor } from '../../components/erp/SystemOperationsMonitor';
import { TimetableGeneratorModule } from '../../components/erp/TimetableGeneratorModule';
import { TransportManagementModule } from '../../components/erp/TransportManagementModule';
import { ConfirmModal } from '../../components/MotionPrimitives';
import { SeoHead } from '../../components/SeoHead';
import { useAuth } from '../../context/AuthContext';
import { useSchoolData } from '../../context/SchoolDataContext';
import { PortalLayout, type PortalNavItem } from '../../layouts/PortalLayout';
import { isSupabaseConfigured } from '../../lib/supabase';
import { formatINR } from '../../services/accountingEngine';
import type { PrincipalPermissions, RolePermissionRule } from '../../types/school';

type SuperAdminTab =
  | 'overview'
  | 'analytics'
  | 'expenses'
  | 'payroll'
  | 'accounting'
  | 'exams'
  | 'notifications'
  | 'timetable'
  | 'inventory'
  | 'library'
  | 'documents'
  | 'calendar'
  | 'admissions'
  | 'hr'
  | 'rfid'
  | 'transport'
  | 'certificates'
  | 'erp_workflows'
  | 'ops_health'
  | 'backup_storage'
  | 'security';

export const SuperAdminPortalPage: React.FC = () => {
  const { user } = useAuth();
  const {
    data,
    updatePrincipalPermissions,
    updateRolePermissionRule,
    resetDemoWorkspace,
  } = useSchoolData();

  const [activeTab, setActiveTab] = useState<SuperAdminTab>('overview');
  const [toast, setToast] = useState<string | null>(null);
  const [showResetModal, setShowResetModal] = useState(false);

  const actorEmail = user?.email || 'superadmin@royalinternationalschooldelhi.in';
  const actorRole = user?.role || 'super_admin';

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const kpis = useMemo(() => {
    const onlineDevices = data.rfidDevices.filter((d) => d.connection_status === 'Online').length;
    const offlineDevices = data.rfidDevices.filter((d) => d.connection_status !== 'Online').length;
    const rfidErrorLogs = data.rfidDeviceLogs.filter(
      (l) => l.level === 'Error' || l.level === 'Security'
    ).length;

    const feeRevenue = data.feeReceipts
      .filter((r) => r.status === 'Issued')
      .reduce((s, r) => s + r.total_paid, 0);
    const approvedExpenses = data.expenses
      .filter((e) => e.approval_status === 'Approved' || e.approval_status === 'Paid')
      .reduce((s, e) => s + e.amount, 0);
    const payrollNet = data.payrollRuns
      .filter((p) => p.approval_status !== 'Draft')
      .reduce((s, p) => s + p.net_salary, 0);

    const pendingUpi = data.paymentSubmissions.filter(
      (p) => p.status === 'Pending Verification'
    ).length;
    const pendingLeaves = data.leaveApplications.filter((l) => l.status === 'Pending').length;
    const pendingExpenses = data.expenses.filter(
      (e) => e.approval_status === 'Pending Approval'
    ).length;
    const pendingDocs = data.managedDocuments.filter(
      (d) => d.verification_status === 'Pending Verification'
    ).length;
    const pendingAdmissions = data.admissionApplications.filter(
      (a) => a.status !== 'Approved' && a.status !== 'Rejected'
    ).length;
    const totalApprovals =
      pendingUpi + pendingLeaves + pendingExpenses + pendingDocs + pendingAdmissions;

    const failedLogins = data.securityLoginAttempts.filter((a) => a.status !== 'Success').length;

    return {
      onlineDevices,
      offlineDevices,
      rfidErrorLogs,
      feeRevenue,
      approvedExpenses,
      payrollNet,
      netSurplus: feeRevenue - (approvedExpenses + payrollNet),
      pendingUpi,
      pendingLeaves,
      pendingExpenses,
      pendingDocs,
      pendingAdmissions,
      totalApprovals,
      failedLogins,
    };
  }, [data]);

  const navItems: PortalNavItem[] = [
    { id: 'overview', label: 'Owner Command Center', icon: LayoutDashboard },
    { id: 'analytics', label: 'Executive Analytics (P&L)', icon: BarChart3 },
    {
      id: 'expenses',
      label: 'Expenses & Budgets',
      icon: ReceiptIndianRupee,
      badge: kpis.pendingExpenses > 0 ? kpis.pendingExpenses : undefined,
    },
    { id: 'payroll', label: 'Payroll & Payslips', icon: Banknote },
    {
      id: 'accounting',
      label: 'Fee Accounting',
      icon: CreditCard,
      badge: kpis.pendingUpi > 0 ? kpis.pendingUpi : undefined,
    },
    { id: 'exams', label: 'Examination Controller', icon: Award },
    { id: 'notifications', label: 'Broadcast & Alerts', icon: BellRing },
    { id: 'timetable', label: 'Timetable & Substitutes', icon: CalendarClock },
    { id: 'inventory', label: 'Inventory & Assets', icon: Boxes },
    { id: 'library', label: 'Library Oversight', icon: BookOpen },
    {
      id: 'documents',
      label: 'Document Vault',
      icon: FolderLock,
      badge: kpis.pendingDocs > 0 ? kpis.pendingDocs : undefined,
    },
    { id: 'calendar', label: 'School Calendar', icon: Calendar },
    {
      id: 'admissions',
      label: 'Admissions Pipeline',
      icon: UserPlus,
      badge: kpis.pendingAdmissions > 0 ? kpis.pendingAdmissions : undefined,
    },
    {
      id: 'hr',
      label: 'Employee & HR',
      icon: Briefcase,
      badge: kpis.pendingLeaves > 0 ? kpis.pendingLeaves : undefined,
    },
    { id: 'rfid', label: 'RFID Gates & Devices', icon: Radio },
    { id: 'transport', label: 'Transport & Fleet', icon: Bus },
    { id: 'certificates', label: 'Certificates & TC', icon: FileBadge2 },
    { id: 'erp_workflows', label: 'Hardened ERP Workflows', icon: Activity },
    { id: 'ops_health', label: 'System Health & Ops', icon: RotateCcw },
    { id: 'backup_storage', label: 'Backup, Restore & Storage', icon: Database },
    {
      id: 'security',
      label: 'Security & RBAC Matrix',
      icon: ShieldAlert,
      badge: kpis.failedLogins > 0 ? kpis.failedLogins : undefined,
    },
  ];

  const togglePrincipalPerm = async (key: keyof PrincipalPermissions) => {
    await updatePrincipalPermissions(
      {
        ...data.principalPermissions,
        [key]: !data.principalPermissions[key],
      },
      actorEmail,
      actorRole
    );
    notify('Principal permission flag updated.');
  };

  const toggleRbacFlag = async (
    rule: RolePermissionRule,
    field: keyof Omit<RolePermissionRule, 'role' | 'label'>
  ) => {
    if (rule.role === 'super_admin' && field === 'can_manage_security') return;
    await updateRolePermissionRule(
      { ...rule, [field]: !rule[field] },
      actorEmail,
      actorRole
    );
    notify(`Updated RBAC permission matrix for ${rule.label}.`);
  };

  return (
    <PortalLayout
      portalTitle="Super Admin Command Center"
      portalSubtitle={`${data.settings.school_name} · Owner Governance, Full Finance P&L, Payroll & Security Control`}
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={(id) => setActiveTab(id as SuperAdminTab)}
    >
      <SeoHead
        title={`Super Admin Command Center | ${data.settings.school_name}`}
        description="Executive owner command center with P&L analytics, payroll, expense governance, security logs, and RBAC matrix."
      />

      {toast && (
        <div
          role="status"
          className="mb-5 flex items-center justify-between rounded-xl bg-[#0F294A] px-4 py-3 text-xs font-medium text-white shadow-md no-print"
        >
          <span>{toast}</span>
        </div>
      )}

      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="rounded-2xl bg-[#0F294A] p-6 text-white">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-[#D4AD60]">
                  Exclusive Owner Governance Layer
                </p>
                <h2 className="mt-1 font-serif text-2xl font-bold">
                  Executive School Command Center
                </h2>
                <p className="mt-1 text-xs text-[#F7F6F1]/80">
                  Real-time oversight across net financial balance, RFID gate infrastructure,
                  pending institutional approvals, and authentication security.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('analytics')}
                  className="shrink-0 whitespace-nowrap rounded-lg bg-[#D4AD60] px-3.5 py-2 text-xs font-bold text-[#091B33] hover:bg-[#e1bd74]"
                >
                  Open Executive P&amp;L
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('security')}
                  className="shrink-0 whitespace-nowrap rounded-lg border border-white/25 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/10"
                >
                  Security &amp; RBAC
                </button>
              </div>
            </div>
          </div>

          {/* Command KPI Grid */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500">
                <span>RFID Gate Health</span>
                <Activity className="h-4 w-4 text-[#D4AD60]" />
              </div>
              <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#0F294A]">
                {kpis.onlineDevices} Online / {kpis.offlineDevices} Offline
              </div>
              <div className="mt-1 text-xs text-rose-700">
                {kpis.rfidErrorLogs} error / security log(s)
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Revenue vs Outflow Net
              </div>
              <div
                className={`mt-2 font-mono text-2xl font-bold tabular-nums ${
                  kpis.netSurplus >= 0 ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {formatINR(kpis.netSurplus)}
              </div>
              <div className="mt-1 text-xs text-slate-600">
                In {formatINR(kpis.feeRevenue)} • Out{' '}
                {formatINR(kpis.approvedExpenses + kpis.payrollNet)}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Pending Institutional Approvals
              </div>
              <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#0F294A]">
                {kpis.totalApprovals}
              </div>
              <div className="mt-1 text-xs text-slate-600">
                {kpis.pendingExpenses} Exp · {kpis.pendingUpi} UPI · {kpis.pendingLeaves} Leaves ·{' '}
                {kpis.pendingDocs} Docs
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Failed Login Monitor
              </div>
              <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-rose-700">
                {kpis.failedLogins} Alerts
              </div>
              <div className="mt-1 text-xs text-slate-600">
                Across {data.securityLoginAttempts.length} logged attempts
              </div>
            </div>
          </div>

          {/* Quick Governance Launchers */}
          <div className="grid gap-4 md:grid-cols-3">
            <button
              type="button"
              onClick={() => setActiveTab('expenses')}
              className="rounded-xl border border-slate-200 bg-white p-5 text-left hover:border-[#D4AD60]"
            >
              <p className="text-xs font-bold uppercase tracking-wider text-[#B68F43]">
                Expense &amp; Budget Control
              </p>
              <p className="mt-1 font-serif text-lg font-bold text-[#0F294A]">
                {kpis.pendingExpenses} Expense Voucher(s) Awaiting Review
              </p>
              <p className="mt-1 text-xs text-slate-600">
                Review department utility bills, maintenance claims, and P&amp;L budget allocations.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('payroll')}
              className="rounded-xl border border-slate-200 bg-white p-5 text-left hover:border-[#D4AD60]"
            >
              <p className="text-xs font-bold uppercase tracking-wider text-[#B68F43]">
                Staff Payroll Runs
              </p>
              <p className="mt-1 font-serif text-lg font-bold text-[#0F294A]">
                {data.salaryStructures.length} Configured Staff Structures
              </p>
              <p className="mt-1 text-xs text-slate-600">
                Generate monthly payroll, audit leave deductions, and authorize payslips.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('notifications')}
              className="rounded-xl border border-slate-200 bg-white p-5 text-left hover:border-[#D4AD60]"
            >
              <p className="text-xs font-bold uppercase tracking-wider text-[#B68F43]">
                Campus Broadcasts
              </p>
              <p className="mt-1 font-serif text-lg font-bold text-[#0F294A]">
                {data.notificationDeliveryLogs.length} Delivery Log(s) Recorded
              </p>
              <p className="mt-1 text-xs text-slate-600">
                Dispatch urgent circulars targeted by class, section, or role across channels.
              </p>
            </button>
          </div>
        </div>
      )}

      {activeTab === 'analytics' && (
        <AnalyticsDashboardModule
          includeFinancePnl={true}
          title="Super Admin Executive School & P&L Analytics"
        />
      )}
      {activeTab === 'expenses' && <ExpenseManagementModule />}
      {activeTab === 'payroll' && <PayrollManagementModule />}
      {activeTab === 'accounting' && <AccountingWorkspace notify={notify} />}
      {activeTab === 'exams' && <ExaminationManagementModule mode="controller" />}
      {activeTab === 'notifications' && <NotificationManagerModule />}
      {activeTab === 'timetable' && <TimetableGeneratorModule />}
      {activeTab === 'inventory' && <InventoryManagementModule />}
      {activeTab === 'library' && <LibraryManagementModule mode="librarian" />}
      {activeTab === 'documents' && <DocumentManagementModule role="super_admin" canVerify />}
      {activeTab === 'calendar' && <SchoolCalendarModule role="super_admin" canEdit />}
      {activeTab === 'admissions' && <AdmissionManagementModule />}
      {activeTab === 'hr' && <HrManagementModule canApproveLeaves />}
      {activeTab === 'rfid' && <RfidManagementModule />}
      {activeTab === 'transport' && <TransportManagementModule />}
      {activeTab === 'certificates' && <CertificateDocumentModule canApprove />}
      {activeTab === 'erp_workflows' && <ErpHardeningPanel />}
      {activeTab === 'ops_health' && <SystemOperationsMonitor />}
      {activeTab === 'backup_storage' && <BackupRestoreCleanupModule />}

      {activeTab === 'security' && (
        <div className="space-y-6">
          {/* Role Permission Matrix */}
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="font-serif text-xl font-bold text-[#0F294A]">
              Role-Based Access Control (RBAC) Matrix
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Super Admin exclusive rule matrix governing module visibility across all 9 roles.
            </p>
            <table className="mt-4 w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2 font-semibold">Role</th>
                  <th className="px-2 py-2 font-semibold">Analytics</th>
                  <th className="px-2 py-2 font-semibold">P&amp;L Finance</th>
                  <th className="px-2 py-2 font-semibold">Expenses</th>
                  <th className="px-2 py-2 font-semibold">Payroll</th>
                  <th className="px-2 py-2 font-semibold">Library</th>
                  <th className="px-2 py-2 font-semibold">Inventory</th>
                  <th className="px-2 py-2 font-semibold">Exams</th>
                  <th className="px-2 py-2 font-semibold">Docs</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.rolePermissionRules.map((rule) => (
                  <tr key={rule.role}>
                    <td className="px-3 py-2.5 font-semibold text-[#0F294A]">
                      {rule.label}
                      <div className="font-mono text-[10px] text-slate-500">{rule.role}</div>
                    </td>
                    {(
                      [
                        'can_view_analytics',
                        'can_view_financial_pnl',
                        'can_manage_expenses',
                        'can_manage_payroll',
                        'can_manage_library',
                        'can_manage_inventory',
                        'can_manage_exams',
                        'can_manage_documents',
                      ] as const
                    ).map((field) => (
                      <td key={field} className="px-2 py-2.5">
                        <input
                          type="checkbox"
                          checked={rule[field]}
                          onChange={() => void toggleRbacFlag(rule, field)}
                          className="h-4 w-4 accent-[#0F294A]"
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Principal Delegation Flags */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
            <h2 className="font-serif text-lg font-bold text-[#0F294A]">
              Principal Portal Delegation Flags
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {(
                [
                  {
                    key: 'canViewDetailedLedgers',
                    label: 'View Fee Ledgers & Collection Reports',
                  },
                  {
                    key: 'canApproveFeeWaiversAndRefunds',
                    label: 'Approve Fee Waivers & Refund Requests',
                  },
                  {
                    key: 'canApproveLeaveRequests',
                    label: 'Approve Teacher & Staff Leave Requests',
                  },
                  {
                    key: 'canApproveCertificates',
                    label: 'Approve Official Certificates & TC',
                  },
                  {
                    key: 'canPublishResults',
                    label: 'Authorize Examination Result Publication',
                  },
                  {
                    key: 'canEditSettings',
                    label: 'Edit Principal Profile & Academic Message',
                  },
                ] as const
              ).map((item) => (
                <label
                  key={item.key}
                  className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs font-semibold text-[#0F294A]"
                >
                  <span>{item.label}</span>
                  <input
                    type="checkbox"
                    checked={data.principalPermissions[item.key]}
                    onChange={() => void togglePrincipalPerm(item.key)}
                    className="h-4 w-4 accent-[#0F294A]"
                  />
                </label>
              ))}
            </div>
          </div>

          {/* Failed & Successful Login Attempts Monitor */}
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="font-serif text-lg font-bold text-[#0F294A]">
              Authentication &amp; Failed Login Security Monitor
            </h2>
            <table className="mt-3 w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2 font-semibold">Timestamp</th>
                  <th className="px-3 py-2 font-semibold">Email</th>
                  <th className="px-3 py-2 font-semibold">Target Role</th>
                  <th className="px-3 py-2 font-semibold">Status</th>
                  <th className="px-3 py-2 font-semibold">Diagnostic Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.securityLoginAttempts.map((att) => (
                  <tr key={att.id}>
                    <td className="px-3 py-2.5 font-mono text-slate-500">
                      {new Date(att.created_at).toLocaleString('en-IN')}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[#0F294A]">{att.email}</td>
                    <td className="px-3 py-2.5 font-mono">{att.attempted_role}</td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                          att.status === 'Success'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {att.status}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-slate-600">{att.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Audit Logs & Demo Workspace Reset */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-lg font-bold text-[#0F294A]">
                  System Environment &amp; Demo Workspace Reset
                </h2>
                <p className="text-xs text-slate-600">
                  Runtime:{' '}
                  <strong className="font-mono">
                    {isSupabaseConfigured
                      ? 'PRODUCTION MODE (Supabase PostgreSQL)'
                      : 'DEMO MODE (Local IndexedDB)'}
                  </strong>
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link
                  to="/config"
                  className="rounded-md border border-slate-300 px-3.5 py-2 text-xs font-semibold text-[#0F294A] hover:bg-slate-50"
                >
                  System Readiness Console
                </Link>
                {!isSupabaseConfigured && (
                  <button
                    type="button"
                    onClick={() => setShowResetModal(true)}
                    className="inline-flex items-center gap-1.5 rounded-md bg-rose-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-800 cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    RESET DEMO DATA
                  </button>
                )}
              </div>
            </div>
          </div>

          <ConfirmModal
            open={showResetModal}
            title="Reset All Demo Data?"
            message="Restores all ERP modules, expenses, payroll runs, library stock, inventory, and security logs to the clean verified Royal International School demo snapshot."
            confirmLabel="Reset Demo Workspace"
            onCancel={() => setShowResetModal(false)}
            onConfirm={async () => {
              await resetDemoWorkspace(actorEmail, actorRole);
              setShowResetModal(false);
              notify('Demo workspace restored to clean verified snapshot.');
            }}
          />
        </div>
      )}
    </PortalLayout>
  );
};
