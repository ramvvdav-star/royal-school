import React, { useState } from 'react';
import {
  Banknote,
  BarChart3,
  CalendarDays,
  CheckSquare,
  History,
  Layers,
  LayoutDashboard,
  ReceiptIndianRupee,
  RotateCcw,
  Scale,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  AccountingWorkspace,
  type AccountingSubTab,
} from '../../components/accounting/AccountingWorkspace';
import { AnalyticsDashboardModule } from '../../components/erp/AnalyticsDashboardModule';
import { ExpenseManagementModule } from '../../components/erp/ExpenseManagementModule';
import { PayrollManagementModule } from '../../components/erp/PayrollManagementModule';
import { SchoolCalendarModule } from '../../components/erp/SchoolCalendarModule';
import { SeoHead } from '../../components/SeoHead';
import { useAuth } from '../../context/AuthContext';
import { useSchoolData } from '../../context/SchoolDataContext';
import { PortalLayout, type PortalNavItem } from '../../layouts/PortalLayout';

type AccountantPortalTab =
  | AccountingSubTab
  | 'expenses'
  | 'payroll'
  | 'analytics'
  | 'calendar';

const ACCOUNTING_SUB_TABS: readonly AccountingSubTab[] = [
  'dashboard',
  'verification',
  'components',
  'offline',
  'reconciliation',
  'refunds',
  'reports',
  'audit',
];

export const AccountantPortalPage: React.FC = () => {
  const { user } = useAuth();
  const { data } = useSchoolData();
  const [activeTab, setActiveTab] = useState<AccountantPortalTab>('dashboard');
  const [toast, setToast] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  const pendingVerificationCount = data.paymentSubmissions.filter(
    (s) => s.status === 'Pending Verification'
  ).length;
  const pendingChequeCount = data.offlinePayments.filter(
    (o) => o.payment_method === 'Cheque' && o.cheque_status === 'Pending Clearance'
  ).length;

  const navItems: PortalNavItem[] = [
    { id: 'dashboard', label: 'Accounting Dashboard', icon: LayoutDashboard },
    {
      id: 'verification',
      label: 'UPI QR & Verification',
      icon: CheckSquare,
      badge: pendingVerificationCount,
    },
    { id: 'components', label: 'Fee Components & Dues', icon: Layers },
    {
      id: 'offline',
      label: 'Offline & Cheques',
      icon: Banknote,
      badge: pendingChequeCount,
    },
    { id: 'reconciliation', label: 'Bank Reconciliation', icon: Scale },
    { id: 'refunds', label: 'Refunds & Year Carry-Forward', icon: RotateCcw },
    { id: 'expenses', label: 'Expenses & Budgets', icon: ReceiptIndianRupee },
    { id: 'payroll', label: 'Staff Payroll', icon: Wallet },
    { id: 'analytics', label: 'Financial & P&L Analytics', icon: TrendingUp },
    { id: 'reports', label: 'Financial Reports', icon: BarChart3 },
    { id: 'audit', label: 'Accounting Audit Logs', icon: History },
    { id: 'calendar', label: 'Fee & Exam Calendar', icon: CalendarDays },
  ];

  const isAccountingSubTab = (tab: AccountantPortalTab): tab is AccountingSubTab =>
    (ACCOUNTING_SUB_TABS as readonly string[]).includes(tab);

  return (
    <PortalLayout
      portalTitle="Accountant Portal"
      portalSubtitle={`${user?.fullName || 'School Accountant'} · ${data.settings.school_name}`}
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={(id) => setActiveTab(id as AccountantPortalTab)}
    >
      <SeoHead
        title={`Accountant Portal | ${data.settings.school_name}`}
        description="School fee management, UPI screenshot verification, component structures, expenses, payroll, P&L analytics, receipts, and financial reports."
      />

      {toast && (
        <div
          role="status"
          className="mb-5 px-4 py-3 rounded-xl bg-[#0F294A] text-white text-xs font-medium shadow-md no-print"
        >
          {toast}
        </div>
      )}

      {isAccountingSubTab(activeTab) && (
        <AccountingWorkspace
          activeSubTab={activeTab}
          onSubTabChange={(sub) => setActiveTab(sub)}
          notify={notify}
        />
      )}

      {activeTab === 'expenses' && <ExpenseManagementModule />}
      {activeTab === 'payroll' && <PayrollManagementModule />}
      {activeTab === 'analytics' && (
        <AnalyticsDashboardModule
          includeFinancePnl={true}
          title="Financial, Collection & P&L Analytics"
        />
      )}
      {activeTab === 'calendar' && <SchoolCalendarModule role="accountant" canEdit={false} />}
    </PortalLayout>
  );
};
