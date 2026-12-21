import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  BarChart3,
  BellRing,
  BookOpen,
  Boxes,
  Briefcase,
  Bus,
  CalendarClock,
  CalendarCheck,
  CalendarDays,
  CreditCard,
  Database,
  FileBadge2,
  FolderLock,
  Globe,
  GraduationCap,
  Inbox,
  LayoutDashboard,
  Library,
  Megaphone,
  Radio,
  RotateCcw,
  Settings,
  ShieldAlert,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { AdmissionManagementModule } from '../../components/erp/AdmissionManagementModule';
import { AnalyticsDashboardModule } from '../../components/erp/AnalyticsDashboardModule';
import { BackupRestoreCleanupModule } from '../../components/erp/BackupRestoreCleanupModule';
import { CertificateDocumentModule } from '../../components/erp/CertificateDocumentModule';
import { DocumentManagementModule } from '../../components/erp/DocumentManagementModule';
import { ExaminationManagementModule } from '../../components/erp/ExaminationManagementModule';
import { HrManagementModule } from '../../components/erp/HrManagementModule';
import { InventoryManagementModule } from '../../components/erp/InventoryManagementModule';
import { LibraryManagementModule } from '../../components/erp/LibraryManagementModule';
import { NotificationManagerModule } from '../../components/erp/NotificationManagerModule';
import { RfidManagementModule } from '../../components/erp/RfidManagementModule';
import { SchoolCalendarModule } from '../../components/erp/SchoolCalendarModule';
import { TimetableGeneratorModule } from '../../components/erp/TimetableGeneratorModule';
import { TransportManagementModule } from '../../components/erp/TransportManagementModule';
import { ConfirmModal } from '../../components/MotionPrimitives';
import { SeoHead } from '../../components/SeoHead';
import { useAuth } from '../../context/AuthContext';
import { useSchoolData } from '../../context/SchoolDataContext';
import { PortalLayout, type PortalNavItem } from '../../layouts/PortalLayout';
import { isSupabaseConfigured } from '../../lib/supabase';
import { schoolRepository } from '../../services/repository';
import type { AdmissionEnquiry, ContactEnquiry, PrincipalPermissions } from '../../types/school';
import { AdminAcademicPeopleTab } from './admin/AdminAcademicPeopleTab';
import { AdminOperationsTab } from './admin/AdminOperationsTab';
import { AdminOverviewTab } from './admin/AdminOverviewTab';
import { AdminWebsiteCmsTab } from './admin/AdminWebsiteCmsTab';

type AdminTab =
  | 'overview'
  | 'analytics'
  | 'admissions'
  | 'students'
  | 'teachers'
  | 'parents'
  | 'academics'
  | 'timetable'
  | 'attendance'
  | 'rfid'
  | 'hr'
  | 'transport'
  | 'certificates'
  | 'fees'
  | 'exams'
  | 'library'
  | 'inventory'
  | 'documents'
  | 'calendar'
  | 'notifications'
  | 'cms'
  | 'communication'
  | 'enquiries'
  | 'backup_storage'
  | 'settings';

export const AdminPortalPage: React.FC = () => {
  const { user } = useAuth();
  const { data, updatePrincipalPermissions, resetDemoWorkspace } = useSchoolData();
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [toast, setToast] = useState<string | null>(null);
  const [admissionEnquiries, setAdmissionEnquiries] = useState<AdmissionEnquiry[]>([]);
  const [contactEnquiries, setContactEnquiries] = useState<ContactEnquiry[]>([]);
  const [showResetModal, setShowResetModal] = useState(false);

  const loadEnquiries = useCallback(async () => {
    try {
      const res = await schoolRepository.fetchAdminEnquiries();
      setAdmissionEnquiries(res.admissionEnquiries);
      setContactEnquiries(res.contactEnquiries);
    } catch {
      // Handled gracefully
    }
  }, []);

  useEffect(() => {
    void loadEnquiries();
  }, [loadEnquiries]);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const newEnquiryCount =
    admissionEnquiries.filter((e) => e.status === 'New').length +
    contactEnquiries.filter((e) => e.status === 'New').length;

  const pendingVerificationCount = data.paymentSubmissions.filter(
    (s) => s.status === 'Pending Verification'
  ).length;

  const pendingLeavesCount = data.leaveApplications.filter((l) => l.status === 'Pending').length;
  const pendingAdmissionsCount = data.admissionApplications.filter(
    (a) => a.status !== 'Approved' && a.status !== 'Rejected'
  ).length;

  const navItems: PortalNavItem[] = [
    { id: 'overview', label: 'Overview & Reports', icon: LayoutDashboard },
    { id: 'analytics', label: 'School Analytics', icon: BarChart3 },
    {
      id: 'admissions',
      label: 'Admissions Pipeline',
      icon: UserPlus,
      badge: pendingAdmissionsCount > 0 ? pendingAdmissionsCount : undefined,
    },
    { id: 'students', label: 'Students', icon: Users, badge: data.students.length },
    { id: 'teachers', label: 'Teachers', icon: GraduationCap, badge: data.teachers.length },
    { id: 'parents', label: 'Parents', icon: UserCheck, badge: data.parents.length },
    { id: 'academics', label: 'Classes & Manual Grid', icon: BookOpen },
    { id: 'timetable', label: 'Timetable & Substitutes', icon: CalendarClock },
    { id: 'attendance', label: 'Attendance Monitor', icon: CalendarCheck },
    { id: 'rfid', label: 'RFID Gates & Cards', icon: Radio },
    {
      id: 'hr',
      label: 'Employee & HR',
      icon: Briefcase,
      badge: pendingLeavesCount > 0 ? pendingLeavesCount : undefined,
    },
    { id: 'transport', label: 'Transport & Fleet', icon: Bus },
    { id: 'certificates', label: 'Certificates & TC', icon: FileBadge2 },
    {
      id: 'fees',
      label: 'Accounting & Fees',
      icon: CreditCard,
      badge: pendingVerificationCount > 0 ? pendingVerificationCount : undefined,
    },
    { id: 'exams', label: 'Exams & Results', icon: Award },
    { id: 'library', label: 'Library & Circulation', icon: Library },
    { id: 'inventory', label: 'Inventory & Assets', icon: Boxes },
    { id: 'documents', label: 'Document Vault', icon: FolderLock },
    { id: 'calendar', label: 'School Calendar', icon: CalendarDays },
    { id: 'notifications', label: 'Alerts & Broadcasts', icon: BellRing },
    { id: 'cms', label: 'Website CMS', icon: Globe },
    { id: 'communication', label: 'Communication Centre', icon: Megaphone },
    { id: 'enquiries', label: 'Enquiries', icon: Inbox, badge: newEnquiryCount },
    { id: 'backup_storage', label: 'Backup, Restore & Storage', icon: Database },
    { id: 'settings', label: 'System & Boundaries', icon: Settings },
  ];

  const actorEmail = user?.email || 'admin@royalinternationalschooldelhi.in';
  const actorRole = user?.role || 'admin';
  const isOwner = actorRole === 'super_admin';
  const canResetDemo = !isSupabaseConfigured && isOwner;

  const togglePermission = async (key: keyof PrincipalPermissions) => {
    const next = {
      ...data.principalPermissions,
      [key]: !data.principalPermissions[key],
    };
    await updatePrincipalPermissions(next, actorEmail, actorRole);
    notify('Principal portal permissions updated.');
  };

  return (
    <PortalLayout
      portalTitle={actorRole === 'super_admin' ? 'Super Administrator Portal' : 'Administrator Portal'}
      portalSubtitle={`${data.settings.school_name} · Central School ERP, RFID, HR & Website Control`}
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={(id) => setActiveTab(id as AdminTab)}
    >
      <SeoHead
        title={`Administrator Portal | ${data.settings.school_name}`}
        description="Complete school administration, admissions, RFID, HR, automated timetable, transport, certificates, fees, exams, and CMS."
      />

      {toast && (
        <div
          role="status"
          className="mb-5 px-4 py-3 rounded-xl bg-[#0F294A] text-white text-xs font-medium flex items-center justify-between shadow-md no-print"
        >
          <span>{toast}</span>
        </div>
      )}

      {activeTab === 'overview' && (
        <AdminOverviewTab
          data={data}
          admissionEnquiries={admissionEnquiries}
          contactEnquiries={contactEnquiries}
          onSwitchTab={(t) => setActiveTab(t as AdminTab)}
        />
      )}

      {activeTab === 'analytics' && (
        <AnalyticsDashboardModule
          includeFinancePnl={false}
          title="Operational School & Academic Analytics"
        />
      )}

      {activeTab === 'admissions' && <AdmissionManagementModule />}

      {(activeTab === 'students' ||
        activeTab === 'teachers' ||
        activeTab === 'parents' ||
        activeTab === 'academics') && (
        <AdminAcademicPeopleTab sectionView={activeTab} notify={notify} />
      )}

      {activeTab === 'timetable' && <TimetableGeneratorModule />}

      {(activeTab === 'attendance' || activeTab === 'fees') && (
        <AdminOperationsTab sectionView={activeTab} notify={notify} />
      )}

      {activeTab === 'exams' && <ExaminationManagementModule mode="controller" />}
      {activeTab === 'library' && <LibraryManagementModule mode="librarian" />}
      {activeTab === 'inventory' && <InventoryManagementModule />}
      {activeTab === 'documents' && <DocumentManagementModule role={actorRole} canVerify />}
      {activeTab === 'calendar' && <SchoolCalendarModule role={actorRole} canEdit />}
      {activeTab === 'notifications' && <NotificationManagerModule />}

      {activeTab === 'rfid' && <RfidManagementModule />}
      {activeTab === 'hr' && <HrManagementModule canApproveLeaves />}
      {activeTab === 'transport' && <TransportManagementModule />}
      {activeTab === 'certificates' && <CertificateDocumentModule canApprove />}

      {(activeTab === 'cms' || activeTab === 'communication' || activeTab === 'enquiries') && (
        <AdminWebsiteCmsTab
          sectionView={activeTab}
          admissionEnquiries={admissionEnquiries}
          contactEnquiries={contactEnquiries}
          onReloadEnquiries={loadEnquiries}
          notify={notify}
        />
      )}

      {activeTab === 'backup_storage' && <BackupRestoreCleanupModule />}

      {activeTab === 'settings' && (
        <div className="space-y-6">
          {!isOwner ? (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-6 space-y-2 text-xs text-amber-950">
              <div className="flex items-center gap-2 font-serif text-lg font-bold text-[#0F294A]">
                <ShieldAlert className="h-5 w-5 text-amber-700" aria-hidden="true" />
                <span>Owner &amp; Super Admin Governance Separation</span>
              </div>
              <p>
                Institutional P&amp;L statements, Staff Payroll, Expense &amp; Budget approvals, RBAC rule changes,
                security failed-login logs, and Demo Workspace Reset are restricted exclusively to the{' '}
                <strong>Super Admin Command Center (/portal/super-admin)</strong>.
              </p>
              <p className="text-[#525B66]">
                Operational Administration remains active across Admissions, Academics, Substitutions, Examinations,
                Library, Inventory, Documents, Calendar, Fee Ledger Operations, and CMS.
              </p>
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
              <h2 className="font-serif text-xl font-bold text-[#0F294A]">
                Principal Portal Permissions &amp; Governance
              </h2>
            <p className="text-xs text-slate-600">
              Control which institutional approvals and modules are enabled inside the Principal
              Oversight Portal.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              {(
                [
                  {
                    key: 'canViewDetailedLedgers',
                    label: 'View Detailed Fee Ledgers & Collection Reports',
                  },
                  {
                    key: 'canApproveFeeWaiversAndRefunds',
                    label: 'Approve Special Fee Concessions & Refund Requests',
                  },
                  {
                    key: 'canApproveLeaveRequests',
                    label: 'Approve Teacher & Employee Leave Requests',
                  },
                  {
                    key: 'canApproveCertificates',
                    label: 'Approve Bonafide, Transfer & Service Certificates',
                  },
                  {
                    key: 'canPublishResults',
                    label: 'Authorize Final Examination Result Publication',
                  },
                  {
                    key: 'canEditSettings',
                    label: 'Allow Principal Profile / Academic Message Edits',
                  },
                ] as const
              ).map((item) => (
                <label
                  key={item.key}
                  className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs font-semibold text-[#0F294A] cursor-pointer"
                >
                  <span>{item.label}</span>
                  <input
                    type="checkbox"
                    checked={data.principalPermissions[item.key]}
                    onChange={() => void togglePermission(item.key)}
                    className="h-4 w-4 accent-[#0F294A]"
                  />
                </label>
              ))}
            </div>
            </div>
          )}

          <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-xl font-bold text-[#0F294A]">
                  Environment Mode &amp; Demo Workspace Reset
                </h2>
                <p className="text-xs text-slate-600">
                  Current Mode:{' '}
                  <strong className="font-mono">
                    {isSupabaseConfigured ? 'PRODUCTION MODE (Supabase)' : 'DEMO MODE (Local IndexedDB)'}
                  </strong>
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link
                  to="/config"
                  className="rounded-md border border-slate-300 px-3.5 py-2 text-xs font-semibold text-[#0F294A] hover:bg-slate-50"
                >
                  View Production Readiness &amp; Config
                </Link>
                {canResetDemo && (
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
            message="This clears all local edits, simulated payments, RFID events, and admissions back to the clean verified Royal International School demo dataset."
            confirmLabel="Reset Demo Workspace"
            onCancel={() => setShowResetModal(false)}
            onConfirm={async () => {
              await resetDemoWorkspace(actorEmail, actorRole);
              setShowResetModal(false);
              notify('Demo workspace restored to clean verified synthetic dataset.');
            }}
          />
        </div>
      )}
    </PortalLayout>
  );
};
