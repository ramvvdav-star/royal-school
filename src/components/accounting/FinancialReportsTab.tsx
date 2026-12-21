import React, { useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { useSchoolData } from '../../context/SchoolDataContext';
import {
  computeAssignmentStatus,
  formatINR,
  getAssignmentNetPayable,
  getAssignmentRemaining,
  roundCurrency,
} from '../../services/accountingEngine';
import { exportCsvReport, exportExcelHtmlReport } from '../../services/repository';
import type { FeeReceipt } from '../../types/school';

type ReportSuite = 'collection' | 'outstanding' | 'financial' | 'verification';
type CollectionGranularity =
  | 'daily'
  | 'day-end'
  | 'weekly'
  | 'monthly'
  | 'yearly'
  | 'academic-year'
  | 'custom';

export const FinancialReportsTab: React.FC<{
  selectedSessionId: string;
  onViewReceipt: (receipt: FeeReceipt) => void;
}> = ({ selectedSessionId, onViewReceipt }) => {
  const { data } = useSchoolData();

  const today = new Date().toISOString().slice(0, 10);
  const [suite, setSuite] = useState<ReportSuite>('collection');
  const [granularity, setGranularity] = useState<CollectionGranularity>('academic-year');
  const [fromDate, setFromDate] = useState<string>('2026-04-01');
  const [toDate, setToDate] = useState<string>(today);
  const [classFilter, setClassFilter] = useState<string>('all');
  const [sectionFilter, setSectionFilter] = useState<string>('all');
  const [componentFilter, setComponentFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const studentMatchesClassSection = (studentId: string) => {
    const stu = data.students.find((s) => s.id === studentId);
    if (!stu) return false;
    if (classFilter !== 'all' && stu.class_id !== classFilter) return false;
    if (sectionFilter !== 'all' && stu.section_id !== sectionFilter) return false;
    return true;
  };

  // Effective date bounds based on granularity
  const { effectiveFrom, effectiveTo } = useMemo(() => {
    if (granularity === 'daily' || granularity === 'day-end') {
      return { effectiveFrom: today, effectiveTo: today };
    }
    if (granularity === 'weekly') {
      const wk = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);
      return { effectiveFrom: wk, effectiveTo: today };
    }
    if (granularity === 'monthly') {
      return { effectiveFrom: `${today.slice(0, 7)}-01`, effectiveTo: today };
    }
    if (granularity === 'yearly') {
      return { effectiveFrom: `${today.slice(0, 4)}-01-01`, effectiveTo: `${today.slice(0, 4)}-12-31` };
    }
    if (granularity === 'academic-year') {
      const sess = data.academicSessions.find((s) => s.id === selectedSessionId);
      if (sess) return { effectiveFrom: sess.start_date, effectiveTo: sess.end_date };
      return { effectiveFrom: '2000-01-01', effectiveTo: '2099-12-31' };
    }
    return { effectiveFrom: fromDate, effectiveTo: toDate };
  }, [granularity, fromDate, toDate, today, data.academicSessions, selectedSessionId]);

  const filteredReceipts = useMemo(() => {
    return data.feeReceipts.filter((r) => {
      if (selectedSessionId !== 'all' && r.academic_session_id !== selectedSessionId) return false;
      if (!studentMatchesClassSection(r.student_id)) return false;
      const d = r.payment_date.slice(0, 10);
      if (d < effectiveFrom || d > effectiveTo) return false;
      if (
        componentFilter !== 'all' &&
        !r.component_breakdown.some((b) => b.component_name === componentFilter)
      ) {
        return false;
      }
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      return true;
    });
  }, [
    data.feeReceipts,
    selectedSessionId,
    classFilter,
    sectionFilter,
    effectiveFrom,
    effectiveTo,
    componentFilter,
    statusFilter,
  ]);

  const issuedReceipts = filteredReceipts.filter((r) => r.status === 'Issued');
  const totalCollectedFiltered = roundCurrency(
    issuedReceipts.reduce((s, r) => s + r.total_paid, 0)
  );

  const filteredAssignments = useMemo(() => {
    return data.studentFeeAssignments.filter((a) => {
      if (selectedSessionId !== 'all' && a.academic_session_id !== selectedSessionId) return false;
      if (!studentMatchesClassSection(a.student_id)) return false;
      if (componentFilter !== 'all' && a.component_name !== componentFilter) return false;
      const st = computeAssignmentStatus(a, today);
      if (statusFilter !== 'all' && st !== statusFilter) return false;
      return true;
    });
  }, [
    data.studentFeeAssignments,
    selectedSessionId,
    classFilter,
    sectionFilter,
    componentFilter,
    statusFilter,
    today,
  ]);

  const outstandingRows = filteredAssignments.filter((a) => getAssignmentRemaining(a) > 0);
  const totalOutstandingFiltered = roundCurrency(
    outstandingRows.reduce((s, a) => s + getAssignmentRemaining(a), 0)
  );
  const totalOverdueFiltered = roundCurrency(
    outstandingRows
      .filter((a) => computeAssignmentStatus(a, today) === 'Overdue')
      .reduce((s, a) => s + getAssignmentRemaining(a), 0)
  );

  // Financial Summary Metrics (Scoped)
  const totalGeneratedNet = roundCurrency(
    filteredAssignments.reduce((s, a) => s + getAssignmentNetPayable(a), 0)
  );
  const totalDiscountsFiltered = roundCurrency(
    filteredAssignments.reduce((s, a) => s + a.discount_amount, 0)
  );
  const totalRefundsFiltered = roundCurrency(
    data.refundRequests
      .filter(
        (r) =>
          (selectedSessionId === 'all' || r.academic_session_id === selectedSessionId) &&
          studentMatchesClassSection(r.student_id) &&
          (r.status === 'Approved' || r.status === 'Processed')
      )
      .reduce((s, r) => s + r.amount, 0)
  );

  const cashTotal = roundCurrency(
    issuedReceipts.filter((r) => r.payment_method === 'Cash').reduce((s, r) => s + r.total_paid, 0)
  );
  const upiTotal = roundCurrency(
    issuedReceipts
      .filter((r) => r.payment_method.toLowerCase().includes('upi'))
      .reduce((s, r) => s + r.total_paid, 0)
  );
  const chequeTotal = roundCurrency(
    issuedReceipts
      .filter((r) => r.payment_method.toLowerCase().includes('cheque'))
      .reduce((s, r) => s + r.total_paid, 0)
  );

  // Verification Report Aggregation
  const filteredSubmissions = useMemo(() => {
    return data.paymentSubmissions.filter((s) => {
      if (selectedSessionId !== 'all' && s.academic_session_id !== selectedSessionId) return false;
      if (!studentMatchesClassSection(s.student_id)) return false;
      if (s.payment_date < effectiveFrom || s.payment_date > effectiveTo) return false;
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      return true;
    });
  }, [
    data.paymentSubmissions,
    selectedSessionId,
    classFilter,
    sectionFilter,
    effectiveFrom,
    effectiveTo,
    statusFilter,
  ]);

  const verifierBreakdown = useMemo(() => {
    const map = new Map<string, { approved: number; rejected: number; amount: number }>();
    for (const s of filteredSubmissions) {
      if (s.status === 'Pending Verification') continue;
      const key = s.verified_by || 'Unassigned';
      const cur = map.get(key) || { approved: 0, rejected: 0, amount: 0 };
      if (s.status === 'Approved') {
        cur.approved += 1;
        cur.amount = roundCurrency(cur.amount + s.amount);
      } else {
        cur.rejected += 1;
      }
      map.set(key, cur);
    }
    return Array.from(map.entries());
  }, [filteredSubmissions]);

  const handleExportCurrentReport = (format: 'csv' | 'xls' = 'csv') => {
    const emit = (
      baseName: string,
      title: string,
      headers: string[],
      rows: Array<Array<string | number>>
    ) => {
      if (format === 'xls') {
        exportExcelHtmlReport(`${baseName}.xls`, `${data.settings.school_name} — ${title}`, headers, rows);
      } else {
        exportCsvReport(`${baseName}.csv`, headers, rows);
      }
    };

    if (suite === 'collection') {
      emit(
        `ris-collection-${granularity}-${today}`,
        `Fee Collection Report (${granularity})`,
        [
          'Receipt No',
          'Payment Date',
          'Student',
          'Class',
          'Method',
          'Ref No',
          'Amount Paid (INR)',
          'Verified By',
          'Status',
        ],
        [
          ...filteredReceipts.map((r) => {
            const stu = data.students.find((s) => s.id === r.student_id);
            const cls = data.classes.find((c) => c.id === stu?.class_id);
            return [
              r.receipt_number,
              r.payment_date,
              stu?.full_name || r.student_id,
              cls?.name || '',
              r.payment_method,
              r.transaction_ref,
              r.total_paid,
              r.verified_by,
              r.status,
            ];
          }),
          ['TOTAL ISSUED COLLECTION', '', '', '', '', '', totalCollectedFiltered, '', ''],
        ]
      );
    } else if (suite === 'outstanding') {
      emit(
        `ris-outstanding-report-${today}`,
        'Outstanding Dues & Defaulters Report',
        [
          'Student',
          'Admission No',
          'Class',
          'Component',
          'Installment',
          'Due Date',
          'Net Payable (INR)',
          'Paid (INR)',
          'Outstanding (INR)',
          'Status',
        ],
        [
          ...outstandingRows.map((a) => {
            const stu = data.students.find((s) => s.id === a.student_id);
            const cls = data.classes.find((c) => c.id === stu?.class_id);
            return [
              stu?.full_name || a.student_id,
              stu?.admission_number || '',
              cls?.name || '',
              a.component_name,
              a.installment_label,
              a.due_date,
              getAssignmentNetPayable(a),
              a.amount_paid,
              getAssignmentRemaining(a),
              computeAssignmentStatus(a, today),
            ];
          }),
          ['TOTAL OUTSTANDING', '', '', '', '', '', '', '', totalOutstandingFiltered, ''],
        ]
      );
    } else if (suite === 'financial') {
      emit(
        `ris-financial-summary-${today}`,
        'Institutional Financial Summary',
        ['Financial Metric', 'Amount (INR)'],
        [
          ['Total Fees Generated (Net)', totalGeneratedNet],
          ['Total Discounts & Concessions', totalDiscountsFiltered],
          ['Total Verified Collected', totalCollectedFiltered],
          ['Total Outstanding Balance', totalOutstandingFiltered],
          ['Total Overdue Balance', totalOverdueFiltered],
          ['Cash Collection', cashTotal],
          ['UPI Collection', upiTotal],
          ['Cheque Cleared Collection', chequeTotal],
          ['Total Refunds Approved/Processed', totalRefundsFiltered],
        ]
      );
    } else {
      emit(
        `ris-verification-report-${today}`,
        'UPI Payment Verification Report',
        ['Date', 'Student', 'Transaction ID', 'UPI Ref', 'Amount (INR)', 'Status', 'Verified By', 'Reason'],
        filteredSubmissions.map((s) => {
          const stu = data.students.find((x) => x.id === s.student_id);
          return [
            s.payment_date,
            stu?.full_name || s.student_id,
            s.transaction_id,
            s.upi_reference_number,
            s.amount,
            s.status,
            s.verified_by || 'Pending',
            s.rejection_reason || '',
          ];
        })
      );
    }
  };

  return (
    <div className="space-y-6 text-xs">
      {/* Report Suite Switcher & Filters */}
      <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2 no-print">
            {(
              [
                ['collection', 'Collection Reports'],
                ['outstanding', 'Outstanding & Defaulters'],
                ['financial', 'Financial Summary'],
                ['verification', 'Verification Reports'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setSuite(key);
                  setStatusFilter('all');
                }}
                className={`px-3.5 py-2 rounded-lg font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                  suite === key
                    ? 'bg-[#0F294A] text-white'
                    : 'bg-[#F7F6F1] text-[#525B66] hover:text-[#0F294A]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-2 no-print">
            <button
              type="button"
              onClick={() => handleExportCurrentReport('csv')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white text-[#0F294A] font-semibold whitespace-nowrap shrink-0 cursor-pointer hover:bg-slate-50"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={() => handleExportCurrentReport('xls')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#D4AD60] text-[#091B33] font-semibold whitespace-nowrap shrink-0 cursor-pointer hover:opacity-95"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Export Excel (.xls)</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F294A] text-white font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Print / PDF</span>
            </button>
          </div>
        </div>

        {/* Filter Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-2 border-t border-[#0F294A]/10 no-print">
          <select
            value={granularity}
            onChange={(e) => setGranularity(e.target.value as CollectionGranularity)}
            className="px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white"
          >
            <option value="academic-year">Academic Year</option>
            <option value="daily">Daily (Today)</option>
            <option value="day-end">Day-End Closing ({today})</option>
            <option value="weekly">Weekly (Last 7 Days)</option>
            <option value="monthly">Monthly (Current Month)</option>
            <option value="yearly">Calendar Year</option>
            <option value="custom">Custom Date Range</option>
          </select>

          {granularity === 'custom' && (
            <>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="px-3 py-2 rounded-lg border border-[#0F294A]/20 font-mono"
              />
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="px-3 py-2 rounded-lg border border-[#0F294A]/20 font-mono"
              />
            </>
          )}

          <select
            value={classFilter}
            onChange={(e) => {
              setClassFilter(e.target.value);
              setSectionFilter('all');
            }}
            className="px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white"
          >
            <option value="all">All Classes</option>
            {data.classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={sectionFilter}
            onChange={(e) => setSectionFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white"
          >
            <option value="all">All Sections</option>
            {data.sections
              .filter((s) => classFilter === 'all' || s.class_id === classFilter)
              .map((s) => (
                <option key={s.id} value={s.id}>
                  Section {s.name}
                </option>
              ))}
          </select>

          <select
            value={componentFilter}
            onChange={(e) => setComponentFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white"
          >
            <option value="all">All Fee Components</option>
            {data.feeCategories.map((c) => (
              <option key={c.id} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white"
          >
            <option value="all">All Statuses</option>
            {suite === 'collection' && (
              <>
                <option value="Issued">Issued</option>
                <option value="Cancelled">Cancelled</option>
              </>
            )}
            {suite === 'outstanding' && (
              <>
                <option value="Pending">Pending</option>
                <option value="Partial">Partial</option>
                <option value="Overdue">Overdue</option>
                <option value="Carried Forward">Carried Forward</option>
              </>
            )}
            {suite === 'verification' && (
              <>
                <option value="Pending Verification">Pending Verification</option>
                <option value="Approved">Approved</option>
                <option value="Rejected">Rejected</option>
              </>
            )}
          </select>
        </div>
      </div>

      {/* Report 1: Collection & Day-End Closing */}
      {suite === 'collection' && (
        <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-serif text-lg font-semibold text-[#0F294A]">
                {granularity === 'day-end'
                  ? `Day-End Closing Report (${today})`
                  : `Fee Collection Report (${effectiveFrom} to ${effectiveTo})`}
              </h3>
              <p className="text-[#525B66]">
                Cash: <strong className="font-mono">{formatINR(cashTotal)}</strong> · UPI:{' '}
                <strong className="font-mono">{formatINR(upiTotal)}</strong> · Cheque:{' '}
                <strong className="font-mono">{formatINR(chequeTotal)}</strong>
              </p>
            </div>
            <p className="font-mono tabular-nums text-lg font-bold text-emerald-800">
              Total Collected: {formatINR(totalCollectedFiltered)}
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F7F6F1] border-b border-[#0F294A]/12 text-[#525B66]">
                  <th className="py-2.5 px-3">Receipt No.</th>
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3">Student &amp; Class</th>
                  <th className="py-2.5 px-3">Method &amp; Ref</th>
                  <th className="py-2.5 px-3">Amount</th>
                  <th className="py-2.5 px-3">Verified By</th>
                  <th className="py-2.5 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#0F294A]/10">
                {filteredReceipts.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-[#525B66]">
                      No receipts match the selected date and filter criteria.
                    </td>
                  </tr>
                ) : (
                  filteredReceipts.map((r) => {
                    const stu = data.students.find((s) => s.id === r.student_id);
                    const cls = data.classes.find((c) => c.id === stu?.class_id);
                    return (
                      <tr key={r.id}>
                        <td className="py-2.5 px-3 font-mono font-semibold text-[#0F294A]">
                          <button
                            type="button"
                            onClick={() => onViewReceipt(r)}
                            className="underline cursor-pointer"
                          >
                            {r.receipt_number}
                          </button>
                        </td>
                        <td className="py-2.5 px-3 font-mono">{r.payment_date}</td>
                        <td className="py-2.5 px-3">
                          {stu?.full_name} · <span className="text-[#525B66]">{cls?.name}</span>
                        </td>
                        <td className="py-2.5 px-3 font-mono">
                          {r.payment_method} ({r.transaction_ref || '—'})
                        </td>
                        <td className="py-2.5 px-3 font-mono tabular-nums font-bold text-[#0F294A]">
                          {formatINR(r.total_paid)}
                        </td>
                        <td className="py-2.5 px-3">{r.verified_by}</td>
                        <td
                          className={`py-2.5 px-3 font-semibold ${
                            r.status === 'Issued' ? 'text-emerald-700' : 'text-red-700'
                          }`}
                        >
                          {r.status}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              {filteredReceipts.length > 0 && (
                <tfoot>
                  <tr className="bg-[#F7F6F1] border-t-2 border-[#0F294A] font-bold text-[#0F294A]">
                    <td colSpan={4} className="py-2.5 px-3">
                      Auto-Total (Issued Receipts Only)
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums">
                      {formatINR(totalCollectedFiltered)}
                    </td>
                    <td colSpan={2} />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      )}

      {/* Report 2: Outstanding & Defaulters */}
      {suite === 'outstanding' && (
        <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-serif text-lg font-semibold text-[#0F294A]">
                Outstanding, Installment &amp; Defaulters Report
              </h3>
              <p className="text-[#525B66]">
                Overdue Balance:{' '}
                <strong className="font-mono text-red-700">{formatINR(totalOverdueFiltered)}</strong>
              </p>
            </div>
            <p className="font-mono tabular-nums text-lg font-bold text-[#0F294A]">
              Total Outstanding: {formatINR(totalOutstandingFiltered)}
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F7F6F1] border-b border-[#0F294A]/12 text-[#525B66]">
                  <th className="py-2.5 px-3">Student &amp; Class</th>
                  <th className="py-2.5 px-3">Component / Installment</th>
                  <th className="py-2.5 px-3">Due Date</th>
                  <th className="py-2.5 px-3">Net Payable</th>
                  <th className="py-2.5 px-3">Paid</th>
                  <th className="py-2.5 px-3">Outstanding</th>
                  <th className="py-2.5 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#0F294A]/10">
                {outstandingRows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-[#525B66]">
                      No outstanding fee balances match the selected filters.
                    </td>
                  </tr>
                ) : (
                  outstandingRows.map((a) => {
                    const stu = data.students.find((s) => s.id === a.student_id);
                    const cls = data.classes.find((c) => c.id === stu?.class_id);
                    const status = computeAssignmentStatus(a, today);
                    return (
                      <tr key={a.id}>
                        <td className="py-2.5 px-3 font-semibold text-[#0F294A]">
                          {stu?.full_name} · <span className="font-normal text-[#525B66]">{cls?.name}</span>
                        </td>
                        <td className="py-2.5 px-3">
                          {a.component_name} ({a.installment_label})
                        </td>
                        <td className="py-2.5 px-3 font-mono">{a.due_date}</td>
                        <td className="py-2.5 px-3 font-mono tabular-nums">
                          {formatINR(getAssignmentNetPayable(a))}
                        </td>
                        <td className="py-2.5 px-3 font-mono tabular-nums text-emerald-700">
                          {formatINR(a.amount_paid)}
                        </td>
                        <td className="py-2.5 px-3 font-mono tabular-nums font-bold text-[#0F294A]">
                          {formatINR(getAssignmentRemaining(a))}
                        </td>
                        <td
                          className={`py-2.5 px-3 font-semibold ${
                            status === 'Overdue' ? 'text-red-700' : 'text-amber-700'
                          }`}
                        >
                          {status}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              {outstandingRows.length > 0 && (
                <tfoot>
                  <tr className="bg-[#F7F6F1] border-t-2 border-[#0F294A] font-bold text-[#0F294A]">
                    <td colSpan={5} className="py-2.5 px-3">
                      Total Outstanding Dues
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums">
                      {formatINR(totalOutstandingFiltered)}
                    </td>
                    <td />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      )}

      {/* Report 3: Financial Summary */}
      {suite === 'financial' && (
        <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-6 space-y-5">
          <h3 className="font-serif text-lg font-semibold text-[#0F294A]">
            Comprehensive Financial Position Summary
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              ['Total Fees Generated (Net)', totalGeneratedNet],
              ['Total Collected (Issued Receipts)', totalCollectedFiltered],
              ['Total Outstanding Balance', totalOutstandingFiltered],
              ['Total Overdue Balance', totalOverdueFiltered],
              ['Discounts & Concessions Granted', totalDiscountsFiltered],
              ['Refunds Approved / Processed', totalRefundsFiltered],
              ['UPI Verified Collection', upiTotal],
              ['Cash Counter Collection', cashTotal],
              ['Cleared Cheque Collection', chequeTotal],
            ].map(([label, amount]) => (
              <div key={String(label)} className="p-4 rounded-xl bg-[#F7F6F1] border border-[#0F294A]/10">
                <p className="text-[#525B66]">{label}</p>
                <p className="mt-1 font-mono tabular-nums text-xl font-bold text-[#0F294A]">
                  {formatINR(Number(amount))}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Report 4: Verification Activity & Accountant-Wise Report */}
      {suite === 'verification' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-3">
            <h3 className="font-serif text-lg font-semibold text-[#0F294A]">
              Accountant-Wise Verification Summary
            </h3>
            {verifierBreakdown.length === 0 ? (
              <p className="text-[#525B66]">No verified or rejected UPI submissions in this range.</p>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F7F6F1] border-b border-[#0F294A]/12 text-[#525B66]">
                    <th className="py-2 px-3">Accountant / Admin</th>
                    <th className="py-2 px-3">Approved Count</th>
                    <th className="py-2 px-3">Rejected Count</th>
                    <th className="py-2 px-3">Approved Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#0F294A]/10">
                  {verifierBreakdown.map(([name, stats]) => (
                    <tr key={name}>
                      <td className="py-2 px-3 font-semibold text-[#0F294A]">{name}</td>
                      <td className="py-2 px-3 font-mono text-emerald-700">{stats.approved}</td>
                      <td className="py-2 px-3 font-mono text-red-700">{stats.rejected}</td>
                      <td className="py-2 px-3 font-mono tabular-nums font-bold">
                        {formatINR(stats.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-3">
            <h3 className="font-serif text-lg font-semibold text-[#0F294A]">
              UPI Submission Verification Log
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F7F6F1] border-b border-[#0F294A]/12 text-[#525B66]">
                    <th className="py-2 px-3">Date</th>
                    <th className="py-2 px-3">Student</th>
                    <th className="py-2 px-3">TXN / UTR</th>
                    <th className="py-2 px-3">Amount</th>
                    <th className="py-2 px-3">Status</th>
                    <th className="py-2 px-3">Verifier &amp; Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#0F294A]/10">
                  {filteredSubmissions.map((s) => {
                    const stu = data.students.find((x) => x.id === s.student_id);
                    return (
                      <tr key={s.id}>
                        <td className="py-2 px-3 font-mono">{s.payment_date}</td>
                        <td className="py-2 px-3 font-semibold text-[#0F294A]">
                          {stu?.full_name || s.student_id}
                        </td>
                        <td className="py-2 px-3 font-mono">
                          {s.transaction_id} / {s.upi_reference_number || '—'}
                        </td>
                        <td className="py-2 px-3 font-mono tabular-nums font-bold">
                          {formatINR(s.amount)}
                        </td>
                        <td className="py-2 px-3 font-semibold">{s.status}</td>
                        <td className="py-2 px-3 text-[#525B66]">
                          {s.verified_by || 'Pending'} {s.rejection_reason ? `· ${s.rejection_reason}` : ''}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
