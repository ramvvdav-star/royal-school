import React from 'react';
import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  Clock,
  CreditCard,
  IndianRupee,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import { BarChartCard, DonutMetricCard } from '../PortalCharts';
import {
  computeAccountingDashboardMetrics,
  formatINR,
  getAssignmentRemaining,
} from '../../services/accountingEngine';
import type { SchoolDatabaseSnapshot } from '../../types/school';

export const AccountantDashboardTab: React.FC<{
  data: SchoolDatabaseSnapshot;
  selectedSessionId: string;
  onSwitchSubTab: (tab: string) => void;
}> = ({ data, selectedSessionId, onSwitchSubTab }) => {
  const metrics = computeAccountingDashboardMetrics({
    assignments: data.studentFeeAssignments,
    submissions: data.paymentSubmissions,
    offlinePayments: data.offlinePayments,
    receipts: data.feeReceipts,
    refunds: data.refundRequests,
    sessionId: selectedSessionId === 'all' ? undefined : selectedSessionId,
  });

  const scopedAssignments =
    selectedSessionId === 'all'
      ? data.studentFeeAssignments
      : data.studentFeeAssignments.filter((a) => a.academic_session_id === selectedSessionId);

  // Component-wise breakdown derived strictly from student assignments
  const componentMap = new Map<string, { collected: number; expected: number }>();
  for (const a of scopedAssignments) {
    const prev = componentMap.get(a.component_name) || { collected: 0, expected: 0 };
    const net = Math.max(0, a.base_amount + a.late_fee_amount - a.discount_amount);
    componentMap.set(a.component_name, {
      collected: prev.collected + a.amount_paid,
      expected: prev.expected + net,
    });
  }
  const componentChartItems = Array.from(componentMap.entries()).map(([label, vals]) => ({
    label,
    value: vals.collected,
    max: Math.max(vals.expected, 1),
    displayValue: `${formatINR(vals.collected)} / ${formatINR(vals.expected)}`,
  }));

  const collectionRate =
    metrics.totalExpected > 0
      ? Math.round((metrics.totalCollected / metrics.totalExpected) * 100)
      : 0;

  // Class-wise outstanding calculation
  const classOutstandingItems = data.classes.map((cls) => {
    const stuIds = new Set(data.students.filter((s) => s.class_id === cls.id).map((s) => s.id));
    const classAssn = scopedAssignments.filter((a) => stuIds.has(a.student_id));
    const out = classAssn.reduce((sum, a) => sum + getAssignmentRemaining(a), 0);
    const exp = classAssn.reduce(
      (sum, a) => sum + Math.max(0, a.base_amount + a.late_fee_amount - a.discount_amount),
      0
    );
    return {
      label: cls.name,
      value: out,
      max: Math.max(exp, 1),
      displayValue: `${formatINR(out)} due`,
    };
  });

  return (
    <div className="space-y-6">
      {/* Attention Banner when Pending Verifications or Uncleared Cheques exist */}
      {(metrics.pendingVerifications > 0 || metrics.unclearedChequeCount > 0) && (
        <div className="rounded-2xl bg-[#0F294A] text-white p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-[#D4AD60]">
              Verification Queue Requires Action
            </p>
            <p className="text-sm">
              {metrics.pendingVerifications} UPI submission(s) (
              <span className="font-mono tabular-nums font-semibold">
                {formatINR(metrics.pendingVerificationAmount)}
              </span>
              ) awaiting screenshot verification · {metrics.unclearedChequeCount} cheque(s) pending
              bank clearance.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {metrics.pendingVerifications > 0 && (
              <button
                type="button"
                onClick={() => onSwitchSubTab('verification')}
                className="px-4 py-2 rounded-lg bg-[#D4AD60] text-[#091B33] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                Verify UPI Queue →
              </button>
            )}
            {metrics.unclearedChequeCount > 0 && (
              <button
                type="button"
                onClick={() => onSwitchSubTab('offline')}
                className="px-4 py-2 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                Manage Cheques →
              </button>
            )}
          </div>
        </div>
      )}

      {/* Primary KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-[#525B66]">
            <span>Total Expected Fees</span>
            <IndianRupee className="w-4 h-4 text-[#0F294A]" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-[#0F294A]">
            {formatINR(metrics.totalExpected)}
          </p>
          <p className="mt-1 text-xs text-[#525B66]">
            Net after {formatINR(metrics.totalDiscounts)} discounts
          </p>
        </div>

        <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-[#525B66]">
            <span>Verified Collected</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-700" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-emerald-800">
            {formatINR(metrics.totalCollected)}
          </p>
          <p className="mt-1 text-xs text-[#525B66]">
            Collection rate: <span className="font-mono font-semibold">{collectionRate}%</span>
          </p>
        </div>

        <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-[#525B66]">
            <span>Outstanding Balance</span>
            <Clock className="w-4 h-4 text-[#B68F43]" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-[#0F294A]">
            {formatINR(metrics.totalOutstanding)}
          </p>
          <p className="mt-1 text-xs text-red-700 font-medium">
            Overdue: <span className="font-mono">{formatINR(metrics.totalOverdue)}</span>
          </p>
        </div>

        <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-[#525B66]">
            <span>Pending UPI Queue</span>
            <ShieldAlert className="w-4 h-4 text-amber-700" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-amber-800">
            {metrics.pendingVerifications}
          </p>
          <p className="mt-1 text-xs text-[#525B66]">
            Held uncredited: <span className="font-mono">{formatINR(metrics.pendingVerificationAmount)}</span>
          </p>
        </div>
      </div>

      {/* Period & Mode Breakdown Row */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
        <div className="bg-[#F7F6F1] border border-[#0F294A]/10 rounded-xl p-4">
          <p className="text-[#525B66]">Today&apos;s Collection</p>
          <p className="mt-1 font-mono tabular-nums text-base font-bold text-[#0F294A]">
            {formatINR(metrics.todayCollection)}
          </p>
        </div>
        <div className="bg-[#F7F6F1] border border-[#0F294A]/10 rounded-xl p-4">
          <p className="text-[#525B66]">This Week (7d)</p>
          <p className="mt-1 font-mono tabular-nums text-base font-bold text-[#0F294A]">
            {formatINR(metrics.weekCollection)}
          </p>
        </div>
        <div className="bg-[#F7F6F1] border border-[#0F294A]/10 rounded-xl p-4">
          <p className="text-[#525B66]">This Month</p>
          <p className="mt-1 font-mono tabular-nums text-base font-bold text-[#0F294A]">
            {formatINR(metrics.monthCollection)}
          </p>
        </div>
        <div className="bg-[#F7F6F1] border border-[#0F294A]/10 rounded-xl p-4">
          <p className="text-[#525B66]">Rejected Proofs</p>
          <p className="mt-1 font-mono tabular-nums text-base font-bold text-red-700">
            {metrics.rejectedPayments}
          </p>
        </div>
        <div className="bg-[#F7F6F1] border border-[#0F294A]/10 rounded-xl p-4">
          <p className="text-[#525B66]">Discounts Granted</p>
          <p className="mt-1 font-mono tabular-nums text-base font-bold text-[#0F294A]">
            {formatINR(metrics.totalDiscounts)}
          </p>
        </div>
        <div className="bg-[#F7F6F1] border border-[#0F294A]/10 rounded-xl p-4">
          <p className="text-[#525B66] inline-flex items-center gap-1">
            <RotateCcw className="w-3 h-3" aria-hidden="true" />
            <span>Refunds Issued</span>
          </p>
          <p className="mt-1 font-mono tabular-nums text-base font-bold text-[#0F294A]">
            {formatINR(metrics.totalRefunds)}
          </p>
        </div>
      </div>

      {/* Mode Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
        <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-[#525B66]">UPI Verified Collection</p>
            <p className="font-mono tabular-nums text-lg font-bold text-[#0F294A]">
              {formatINR(metrics.upiCollection)}
            </p>
          </div>
          <CreditCard className="w-6 h-6 text-[#B68F43]" aria-hidden="true" />
        </div>
        <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-[#525B66]">Cash Office Collection</p>
            <p className="font-mono tabular-nums text-lg font-bold text-[#0F294A]">
              {formatINR(metrics.cashCollection)}
            </p>
          </div>
          <Banknote className="w-6 h-6 text-emerald-700" aria-hidden="true" />
        </div>
        <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-[#525B66]">Cheque &amp; Other Cleared</p>
            <p className="font-mono tabular-nums text-lg font-bold text-[#0F294A]">
              {formatINR(metrics.chequeCollection + metrics.otherCollection)}
            </p>
          </div>
          <AlertTriangle className="w-6 h-6 text-[#1B4170]" aria-hidden="true" />
        </div>
      </div>

      {/* Dynamic Analytics Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <DonutMetricCard
          title="Verified Collection by Payment Mode"
          subtitle="Live distribution across issued receipts (excludes pending or bounced entries)"
          centerLabel="Collected"
          centerValue={formatINR(metrics.yearCollection)}
          segments={[
            { label: 'UPI Transfers', value: metrics.upiCollection, color: '#0F294A' },
            { label: 'Cash Office', value: metrics.cashCollection, color: '#D4AD60' },
            { label: 'Cheque Cleared', value: metrics.chequeCollection, color: '#2F6F4E' },
            { label: 'Other Methods', value: metrics.otherCollection, color: '#7D8A99' },
          ]}
        />

        <BarChartCard
          title="Component-Wise Fee Collection"
          subtitle="Collected vs total assigned payable per fee component"
          items={
            componentChartItems.length > 0
              ? componentChartItems
              : [{ label: 'No fee assignments in selected session', value: 0, max: 1, displayValue: '₹0' }]
          }
          accentColor="#0F294A"
        />
      </div>

      <BarChartCard
        title="Class-Wise Outstanding Dues"
        subtitle="Remaining unpaid fee balance across enrolled classes"
        items={classOutstandingItems}
        accentColor="#B68F43"
      />
    </div>
  );
};
