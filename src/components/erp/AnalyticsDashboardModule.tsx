import React, { useMemo, useState } from 'react';
import { BarChart3, Download, Printer, ShieldCheck } from 'lucide-react';
import { useSchoolData } from '../../context/SchoolDataContext';
import { formatINR } from '../../services/accountingEngine';
import {
  buildAnalyticsCsv,
  computeSchoolAnalytics,
  type AnalyticsGranularity,
} from '../../services/analyticsEngine';
import { BarChartCard, DonutMetricCard } from '../PortalCharts';

export const AnalyticsDashboardModule: React.FC<{
  includeFinancePnl: boolean;
  title?: string;
}> = ({ includeFinancePnl, title = 'School Analytics & Executive Insights' }) => {
  const { data } = useSchoolData();

  const [granularity, setGranularity] = useState<AnalyticsGranularity>('monthly');
  const [classId, setClassId] = useState<string>('all');
  const [sectionId, setSectionId] = useState<string>('all');
  const [examId, setExamId] = useState<string>('all');
  const [startDate, setStartDate] = useState<string>('2026-01-01');
  const [endDate, setEndDate] = useState<string>('2027-12-31');

  const availableSections = useMemo(
    () => (classId === 'all' ? data.sections : data.sections.filter((s) => s.class_id === classId)),
    [classId, data.sections]
  );

  const analytics = useMemo(
    () =>
      computeSchoolAnalytics(data, {
        granularity,
        classId,
        sectionId,
        startDate,
        endDate,
        examId,
      }),
    [data, granularity, classId, sectionId, startDate, endDate, examId]
  );

  const handleExportCsv = () => {
    const csv = buildAnalyticsCsv(analytics, includeFinancePnl);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `RIS_Analytics_${granularity}_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header & Interactive Filters */}
      <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#B68F43]">
              Live Dynamic Calculations · Zero Hardcoded Charts
            </p>
            <h2 className="font-serif text-2xl font-semibold text-[#0F294A] mt-1 flex items-center gap-2">
              <BarChart3 className="w-6 h-6 text-[#D4AD60]" />
              <span>{title}</span>
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#0F294A]/20 text-xs font-semibold text-[#0F294A] hover:bg-[#F7F6F1] cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV Report</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F294A] text-white text-xs font-semibold hover:bg-[#1B4170] cursor-pointer whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5 text-[#D4AD60]" />
              <span>Print Summary</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 pt-2 border-t border-[#0F294A]/10 print:hidden">
          <label className="block text-xs">
            <span className="font-semibold text-[#0F294A]">Period View</span>
            <select
              value={granularity}
              onChange={(e) => setGranularity(e.target.value as AnalyticsGranularity)}
              className="mt-1 w-full px-3 py-2 rounded-lg border border-[#0F294A]/15 bg-[#F7F6F1] text-xs"
            >
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
              <option value="yearly">Yearly</option>
            </select>
          </label>
          <label className="block text-xs">
            <span className="font-semibold text-[#0F294A]">Class Filter</span>
            <select
              value={classId}
              onChange={(e) => {
                setClassId(e.target.value);
                setSectionId('all');
              }}
              className="mt-1 w-full px-3 py-2 rounded-lg border border-[#0F294A]/15 bg-[#F7F6F1] text-xs"
            >
              <option value="all">All Classes</option>
              {data.classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs">
            <span className="font-semibold text-[#0F294A]">Section Filter</span>
            <select
              value={sectionId}
              onChange={(e) => setSectionId(e.target.value)}
              className="mt-1 w-full px-3 py-2 rounded-lg border border-[#0F294A]/15 bg-[#F7F6F1] text-xs"
            >
              <option value="all">All Sections</option>
              {availableSections.map((s) => (
                <option key={s.id} value={s.id}>
                  Section {s.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs">
            <span className="font-semibold text-[#0F294A]">Examination</span>
            <select
              value={examId}
              onChange={(e) => setExamId(e.target.value)}
              className="mt-1 w-full px-3 py-2 rounded-lg border border-[#0F294A]/15 bg-[#F7F6F1] text-xs"
            >
              <option value="all">All Exams</option>
              {data.examinations.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs">
            <span className="font-semibold text-[#0F294A]">From Date</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="mt-1 w-full px-3 py-2 rounded-lg border border-[#0F294A]/15 bg-[#F7F6F1] text-xs font-mono"
            />
          </label>
          <label className="block text-xs">
            <span className="font-semibold text-[#0F294A]">To Date</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="mt-1 w-full px-3 py-2 rounded-lg border border-[#0F294A]/15 bg-[#F7F6F1] text-xs font-mono"
            />
          </label>
        </div>
      </div>

      {/* Top KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#0F294A]/12 rounded-xl p-4">
          <p className="text-[11px] font-mono uppercase tracking-wider text-[#525B66]">
            Student Attendance Rate
          </p>
          <p className="text-2xl font-serif font-semibold text-[#0F294A] mt-1 font-mono tabular-nums">
            {analytics.attendanceSummary.presentRate}%
          </p>
          <p className="text-xs text-[#525B66] mt-1">
            {analytics.attendanceSummary.present} Present · {analytics.attendanceSummary.late} Late ·{' '}
            {analytics.attendanceSummary.absent} Absent
          </p>
        </div>
        <div className="bg-white border border-[#0F294A]/12 rounded-xl p-4">
          <p className="text-[11px] font-mono uppercase tracking-wider text-[#525B66]">
            Active Enrolled Students
          </p>
          <p className="text-2xl font-serif font-semibold text-[#0F294A] mt-1 font-mono tabular-nums">
            {analytics.admissionsStats.enrolledStudents}
          </p>
          <p className="text-xs text-[#525B66] mt-1">
            {analytics.admissionsStats.applicationsCount} Applications ·{' '}
            {analytics.admissionsStats.enquiriesCount} Enquiries
          </p>
        </div>
        <div className="bg-white border border-[#0F294A]/12 rounded-xl p-4">
          <p className="text-[11px] font-mono uppercase tracking-wider text-[#525B66]">
            {includeFinancePnl ? 'Fee Collection Efficiency' : 'Academic Subjects Evaluated'}
          </p>
          <p className="text-2xl font-serif font-semibold text-[#0F294A] mt-1 font-mono tabular-nums">
            {includeFinancePnl
              ? `${analytics.feeTotals.collectionRate}%`
              : analytics.subjectPerformance.length}
          </p>
          <p className="text-xs text-[#525B66] mt-1">
            {includeFinancePnl
              ? `${formatINR(analytics.feeTotals.collected)} / ${formatINR(analytics.feeTotals.billed)}`
              : 'Computed from active mark entries'}
          </p>
        </div>
        <div className="bg-white border border-[#0F294A]/12 rounded-xl p-4">
          <p className="text-[11px] font-mono uppercase tracking-wider text-[#525B66]">
            {includeFinancePnl ? 'Revenue vs Expense Net' : 'Faculty Active Strength'}
          </p>
          <p className="text-2xl font-serif font-semibold text-[#0F294A] mt-1 font-mono tabular-nums">
            {includeFinancePnl
              ? formatINR(analytics.feeTotals.netSurplus)
              : `${data.teachers.length + data.employees.length} Staff`}
          </p>
          <p className="text-xs text-[#525B66] mt-1">
            {includeFinancePnl
              ? `Expenses: ${formatINR(analytics.feeTotals.totalExpenses)}`
              : `${data.teachers.length} Teachers · ${data.employees.length} Staff`}
          </p>
        </div>
      </div>

      {/* Attendance & Class Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <BarChartCard
          title={`Attendance Trend (${granularity})`}
          subtitle="Percentage of recorded Present + Late marks across selected date range"
          items={
            analytics.attendanceTrend.length > 0
              ? analytics.attendanceTrend.map((t) => ({
                  label: t.label,
                  value: t.presentRate,
                  max: 100,
                  displayValue: `${t.presentRate}% (${t.total} marks)`,
                }))
              : [{ label: 'No records in filter window', value: 0, max: 100, displayValue: '0%' }]
          }
          accentColor="#0F294A"
        />

        <BarChartCard
          title="Class & Section Attendance Comparison"
          subtitle="Calculated dynamically from attendance records"
          items={
            analytics.classSectionAttendance.length > 0
              ? analytics.classSectionAttendance.map((c) => ({
                  label: c.label,
                  value: c.presentRate,
                  max: 100,
                  displayValue: `${c.presentRate}% (${c.present}/${c.total})`,
                }))
              : [{ label: 'No class records in range', value: 0, max: 100, displayValue: '0%' }]
          }
          accentColor="#2F855A"
        />
      </div>

      {/* Subject Performance & Admissions / Staff Donuts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <BarChartCard
          title="Subject-Wise Academic Performance"
          subtitle="Average score percentage and pass rate per subject"
          items={
            analytics.subjectPerformance.length > 0
              ? analytics.subjectPerformance.map((s) => ({
                  label: s.subjectName,
                  value: s.averagePct,
                  max: 100,
                  displayValue: `${s.averagePct}% avg · ${s.passRate}% pass (${s.entries})`,
                }))
              : [{ label: 'No exam marks recorded', value: 0, max: 100, displayValue: '0%' }]
          }
          accentColor="#B68F43"
        />

        <DonutMetricCard
          title="Employee & Staff Attendance Distribution"
          subtitle="Live HR attendance breakdown across recorded dates"
          segments={[
            { label: 'Present', value: analytics.employeeAttendanceStats[0]?.count || 0, color: '#0F294A' },
            { label: 'Late', value: analytics.employeeAttendanceStats[1]?.count || 0, color: '#D4AD60' },
            { label: 'Half-Day', value: analytics.employeeAttendanceStats[2]?.count || 0, color: '#5A789C' },
            { label: 'Absent / Leave', value: (analytics.employeeAttendanceStats[3]?.count || 0) + (analytics.employeeAttendanceStats[4]?.count || 0), color: '#C53030' },
          ]}
          centerValue={String(
            analytics.employeeAttendanceStats.reduce((s, r) => s + r.count, 0)
          )}
          centerLabel="Logs"
        />
      </div>

      {/* Revenue vs Expense (Owner / Accountant only) */}
      {includeFinancePnl ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <BarChartCard
            title="Fee Collection & Operating Expense Comparison"
            subtitle="Restricted Financial P&L view · Fee Receipts vs Approved/Paid Expenses"
            items={[
              {
                label: 'Total Billed (Net of Concessions)',
                value: analytics.feeTotals.billed,
                max: Math.max(analytics.feeTotals.billed, analytics.feeTotals.totalExpenses, 1),
                displayValue: formatINR(analytics.feeTotals.billed),
              },
              {
                label: 'Fee Collected',
                value: analytics.feeTotals.collected,
                max: Math.max(analytics.feeTotals.billed, analytics.feeTotals.totalExpenses, 1),
                displayValue: formatINR(analytics.feeTotals.collected),
              },
              {
                label: 'Outstanding Dues',
                value: analytics.feeTotals.outstanding,
                max: Math.max(analytics.feeTotals.billed, analytics.feeTotals.totalExpenses, 1),
                displayValue: formatINR(analytics.feeTotals.outstanding),
              },
              {
                label: 'Operating Expenses',
                value: analytics.feeTotals.totalExpenses,
                max: Math.max(analytics.feeTotals.billed, analytics.feeTotals.totalExpenses, 1),
                displayValue: formatINR(analytics.feeTotals.totalExpenses),
              },
            ]}
            accentColor="#0F294A"
          />

          <div className="bg-white border border-[#0F294A]/12 rounded-xl p-5 space-y-3">
            <h3 className="font-serif text-lg font-semibold text-[#0F294A]">
              Period Revenue vs Expense Trend
            </h3>
            <p className="text-xs text-[#525B66]">
              Computed from issued fee receipts and non-rejected expenses.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#0F294A]/10 text-[#525B66] uppercase font-mono">
                  <tr>
                    <th className="py-2 pr-3">Period</th>
                    <th className="py-2 pr-3 text-right">Collected</th>
                    <th className="py-2 pr-3 text-right">Expenses</th>
                    <th className="py-2 text-right">Net</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#0F294A]/10 font-mono tabular-nums">
                  {analytics.feeMonthlyTrend.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-4 text-center text-[#525B66]">
                        No financial transactions in selected range.
                      </td>
                    </tr>
                  ) : (
                    analytics.feeMonthlyTrend.map((row) => (
                      <tr key={row.label}>
                        <td className="py-2 pr-3 font-semibold text-[#0F294A]">{row.label}</td>
                        <td className="py-2 pr-3 text-right text-emerald-700">
                          {formatINR(row.collected)}
                        </td>
                        <td className="py-2 pr-3 text-right text-rose-700">
                          {formatINR(row.expenses)}
                        </td>
                        <td className="py-2 text-right font-semibold text-[#0F294A]">
                          {formatINR(row.collected - row.expenses)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-[#F7F6F1] border border-[#0F294A]/15 rounded-xl p-4 flex items-center gap-3 text-xs text-[#525B66]">
          <ShieldCheck className="w-5 h-5 text-[#0F294A] shrink-0" />
          <span>
            Executive Revenue, Expense P&amp;L, and Payroll Analytics are restricted to Super Admin and Accountant roles.
          </span>
        </div>
      )}

      {/* Student Comparison & Teacher Performance Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#0F294A]/12 rounded-xl p-5 space-y-3">
          <h3 className="font-serif text-lg font-semibold text-[#0F294A]">
            Student Performance Comparisons
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#0F294A]/10 text-[#525B66] font-mono uppercase">
                <tr>
                  <th className="py-2 pr-2">Student</th>
                  <th className="py-2 pr-2">Class</th>
                  <th className="py-2 pr-2 text-right">Exam %</th>
                  <th className="py-2 text-right">Attendance %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#0F294A]/10">
                {analytics.studentComparisons.slice(0, 12).map((st) => (
                  <tr key={st.studentId}>
                    <td className="py-2 pr-2 font-semibold text-[#0F294A]">{st.studentName}</td>
                    <td className="py-2 pr-2 text-[#525B66]">{st.className}</td>
                    <td className="py-2 pr-2 text-right font-mono tabular-nums font-semibold text-[#0F294A]">
                      {st.maxMarks > 0 ? `${st.averagePct}%` : '—'}
                    </td>
                    <td className="py-2 text-right font-mono tabular-nums text-[#525B66]">
                      {st.attendancePct}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white border border-[#0F294A]/12 rounded-xl p-5 space-y-3">
          <h3 className="font-serif text-lg font-semibold text-[#0F294A]">
            Teacher Workload &amp; Academic Outcomes
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#0F294A]/10 text-[#525B66] font-mono uppercase">
                <tr>
                  <th className="py-2 pr-2">Teacher</th>
                  <th className="py-2 pr-2 text-right">Weekly Periods</th>
                  <th className="py-2 pr-2 text-right">Subs</th>
                  <th className="py-2 text-right">Subject Avg</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#0F294A]/10">
                {analytics.teacherAnalytics.map((t) => (
                  <tr key={t.teacherId}>
                    <td className="py-2 pr-2 font-semibold text-[#0F294A]">{t.teacherName}</td>
                    <td className="py-2 pr-2 text-right font-mono tabular-nums">
                      {t.weeklyPeriods}
                    </td>
                    <td className="py-2 pr-2 text-right font-mono tabular-nums">
                      {t.substitutionsHandled}
                    </td>
                    <td className="py-2 text-right font-mono tabular-nums font-semibold text-emerald-700">
                      {t.avgMarksPct > 0 ? `${t.avgMarksPct}%` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Admissions & Academic Year Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <BarChartCard
          title="Enrollment by Class & Admissions Pipeline"
          subtitle="Active student distribution & application review stages"
          items={[
            ...analytics.admissionsStats.byClass.map((c) => ({
              label: `Enrolled: ${c.label}`,
              value: c.count,
              displayValue: `${c.count} students`,
            })),
            ...analytics.admissionsStats.byStatus.map((s) => ({
              label: `Applications (${s.label})`,
              value: s.count,
              displayValue: `${s.count}`,
            })),
          ]}
          accentColor="#1B4170"
        />

        <div className="bg-white border border-[#0F294A]/12 rounded-xl p-5 space-y-3">
          <h3 className="font-serif text-lg font-semibold text-[#0F294A]">
            Academic Year Comparison
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#0F294A]/10 text-[#525B66] font-mono uppercase">
                <tr>
                  <th className="py-2 pr-2">Session</th>
                  <th className="py-2 pr-2 text-right">Exams</th>
                  <th className="py-2 pr-2 text-right">Avg Marks</th>
                  {includeFinancePnl && <th className="py-2 text-right">Fee Collected</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#0F294A]/10 font-mono tabular-nums">
                {analytics.academicYearComparison.map((yr) => (
                  <tr key={yr.year}>
                    <td className="py-2 pr-2 font-semibold text-[#0F294A]">{yr.year}</td>
                    <td className="py-2 pr-2 text-right">{yr.examsCount}</td>
                    <td className="py-2 pr-2 text-right">{yr.avgScorePct}%</td>
                    {includeFinancePnl && (
                      <td className="py-2 text-right font-semibold text-emerald-700">
                        {formatINR(yr.feeCollected)}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
