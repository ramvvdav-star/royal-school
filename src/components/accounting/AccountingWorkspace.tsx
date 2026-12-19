import React, { useState } from 'react';
import {
  Banknote,
  BarChart3,
  CheckSquare,
  FileSpreadsheet,
  History,
  Layers,
  LayoutDashboard,
  RotateCcw,
  Scale,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSchoolData } from '../../context/SchoolDataContext';
import { canRoleMutateAccounting } from '../../services/accountingEngine';
import type { FeeReceipt } from '../../types/school';
import { AccountantDashboardTab } from './AccountantDashboardTab';
import { AccountingAuditTab } from './AccountingAuditTab';
import { FeeComponentsStructuresTab } from './FeeComponentsStructuresTab';
import { FinancialReportsTab } from './FinancialReportsTab';
import { OfflinePaymentsTab } from './OfflinePaymentsTab';
import { PaymentVerificationTab } from './PaymentVerificationTab';
import { ReceiptDocumentModal } from './ReceiptDocumentModal';
import { ReconciliationTab } from './ReconciliationTab';
import { RefundsCarryForwardTab } from './RefundsCarryForwardTab';

export type AccountingSubTab =
  | 'dashboard'
  | 'verification'
  | 'components'
  | 'offline'
  | 'reconciliation'
  | 'refunds'
  | 'reports'
  | 'audit';

export const AccountingWorkspace: React.FC<{
  initialSubTab?: AccountingSubTab;
  activeSubTab?: AccountingSubTab;
  onSubTabChange?: (tab: AccountingSubTab) => void;
  notify: (msg: string) => void;
}> = ({ initialSubTab = 'dashboard', activeSubTab, onSubTabChange, notify }) => {
  const { user } = useAuth();
  const { data } = useSchoolData();
  const [internalSubTab, setInternalSubTab] = useState<AccountingSubTab>(initialSubTab);
  const subTab = activeSubTab ?? internalSubTab;
  const setSubTab = (next: AccountingSubTab) => {
    setInternalSubTab(next);
    onSubTabChange?.(next);
  };
  const currentSession = data.academicSessions.find((s) => s.is_current) || data.academicSessions[0];
  const [selectedSessionId, setSelectedSessionId] = useState<string>(
    currentSession?.id || 'sess-2026-27'
  );
  const [activeReceipt, setActiveReceipt] = useState<FeeReceipt | null>(null);

  const canMutate = user ? canRoleMutateAccounting(user.role) : false;
  const pendingCount = data.paymentSubmissions.filter(
    (s) => s.status === 'Pending Verification'
  ).length;

  const tabs: Array<{
    id: AccountingSubTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'dashboard', label: 'Accounting Overview', icon: LayoutDashboard },
    { id: 'verification', label: 'UPI QR & Verification', icon: CheckSquare, badge: pendingCount },
    { id: 'components', label: 'Fee Components & Dues', icon: Layers },
    { id: 'offline', label: 'Offline & Cheques', icon: Banknote },
    { id: 'reconciliation', label: 'Reconciliation', icon: Scale },
    { id: 'refunds', label: 'Refunds & Year Carry-Forward', icon: RotateCcw },
    { id: 'reports', label: 'Financial Reports', icon: BarChart3 },
    { id: 'audit', label: 'Audit Logs', icon: History },
  ];

  return (
    <div className="space-y-6">
      {/* Header Strip & Academic Session Selector */}
      <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-widest text-[#B68F43]">
            School Accounting &amp; Fee Management System
          </p>
          <h2 className="font-serif text-2xl font-semibold text-[#0F294A]">
            Central Financial Control {!canMutate && '· Read-Only Oversight View'}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-xs">
            <FileSpreadsheet className="w-4 h-4 text-[#0F294A]" aria-hidden="true" />
            <label htmlFor="acct-session-select" className="font-semibold text-[#525B66]">
              Academic Year:
            </label>
            <select
              id="acct-session-select"
              value={selectedSessionId}
              onChange={(e) => setSelectedSessionId(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-[#0F294A]/20 bg-[#F7F6F1] font-mono font-semibold text-[#0F294A]"
            >
              <option value="all">All Academic Years</option>
              {data.academicSessions.map((sess) => (
                <option key={sess.id} value={sess.id}>
                  {sess.name} ({sess.status})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Sub-module Navigation Bar */}
      <div className="flex flex-wrap gap-2 no-print">
        {tabs.map((tab) => {
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                active
                  ? 'bg-[#0F294A] text-white shadow-sm'
                  : 'bg-white border border-[#0F294A]/15 text-[#1E242B] hover:border-[#D4AD60]'
              }`}
            >
              <tab.icon
                className={`w-3.5 h-3.5 ${active ? 'text-[#D4AD60]' : 'text-[#0F294A]'}`}
                aria-hidden="true"
              />
              <span>{tab.label}</span>
              {typeof tab.badge === 'number' && tab.badge > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-[#D4AD60] text-[#091B33] font-mono text-[11px] font-bold">
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Active Sub-Module */}
      {subTab === 'dashboard' && (
        <AccountantDashboardTab
          data={data}
          selectedSessionId={selectedSessionId}
          onSwitchSubTab={(t) => setSubTab(t as AccountingSubTab)}
        />
      )}

      {subTab === 'verification' && (
        <PaymentVerificationTab
          canMutate={canMutate}
          onViewReceipt={(rcp) => setActiveReceipt(rcp)}
          notify={notify}
        />
      )}

      {subTab === 'components' && (
        <FeeComponentsStructuresTab
          selectedSessionId={selectedSessionId}
          canMutate={canMutate}
          notify={notify}
        />
      )}

      {subTab === 'offline' && (
        <OfflinePaymentsTab
          selectedSessionId={selectedSessionId}
          canMutate={canMutate}
          onViewReceipt={(rcp) => setActiveReceipt(rcp)}
          notify={notify}
        />
      )}

      {subTab === 'reconciliation' && (
        <ReconciliationTab canMutate={canMutate} notify={notify} />
      )}

      {subTab === 'refunds' && (
        <RefundsCarryForwardTab
          selectedSessionId={selectedSessionId}
          canMutate={canMutate}
          notify={notify}
        />
      )}

      {subTab === 'reports' && (
        <FinancialReportsTab
          selectedSessionId={selectedSessionId}
          onViewReceipt={(rcp) => setActiveReceipt(rcp)}
        />
      )}

      {subTab === 'audit' && <AccountingAuditTab />}

      {activeReceipt && (
        <ReceiptDocumentModal
          receipt={activeReceipt}
          onClose={() => setActiveReceipt(null)}
          onNotify={notify}
        />
      )}
    </div>
  );
};
