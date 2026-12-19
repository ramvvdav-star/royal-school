import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  Download,
  Lock,
  Play,
  Printer,
  Save,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSchoolData } from '../../context/SchoolDataContext';
import type { EmployeeSalaryStructure, PayrollRunRecord } from '../../types/school';

export const PayrollManagementModule: React.FC = () => {
  const { user, isSupabaseMode } = useAuth();
  const isDemoMode = !isSupabaseMode;
  const { data, upsertSalaryStructure, runMonthlyPayroll, approvePayrollRun } = useSchoolData();

  const canAccess = user?.role === 'super_admin' || user?.role === 'accountant';
  const [tab, setTab] = useState<'run' | 'structures' | 'history'>('run');
  const [monthKey, setMonthKey] = useState(() => new Date().toISOString().slice(0, 7));
  const [workingDays, setWorkingDays] = useState(26);
  const [overrides, setOverrides] = useState<
    Record<string, { overtimeHours?: number; bonusAmount?: number }>
  >({});
  const [selectedPayslip, setSelectedPayslip] = useState<PayrollRunRecord | null>(null);
  const [banner, setBanner] = useState<{ ok: boolean; text: string } | null>(null);

  // Salary Structure Editor
  const [selectedStructureId, setSelectedStructureId] = useState(
    data.salaryStructures[0]?.id || ''
  );
  const currentStruct = useMemo(
    () => data.salaryStructures.find((s) => s.id === selectedStructureId) || data.salaryStructures[0],
    [data.salaryStructures, selectedStructureId]
  );

  const [editBasic, setEditBasic] = useState(currentStruct?.basic_salary || 35000);
  const [editHra, setEditHra] = useState(currentStruct?.hra_allowance || 10000);
  const [editTransport, setEditTransport] = useState(currentStruct?.transport_allowance || 2500);
  const [editSpecial, setEditSpecial] = useState(currentStruct?.special_allowance || 3500);
  const [editPf, setEditPf] = useState(currentStruct?.pf_deduction || 1800);
  const [editTax, setEditTax] = useState(currentStruct?.tax_deduction || 1200);
  const [editOtRate, setEditOtRate] = useState(currentStruct?.hourly_overtime_rate || 300);
  const [editLeaveDeduction, setEditLeaveDeduction] = useState(
    currentStruct?.per_day_leave_deduction || 1200
  );

  const actorEmail = user?.email || '';
  const actorRole = user?.role || 'accountant';
  const actorName = user?.fullName || 'Payroll Administrator';

  const deptMap = useMemo(
    () => new Map(data.departments.map((d) => [d.id, d.name])),
    [data.departments]
  );

  const monthLabel = useMemo(() => {
    const [y, m] = monthKey.split('-').map(Number);
    if (!y || !m) return monthKey;
    return new Date(y, m - 1, 1).toLocaleDateString('en-IN', {
      month: 'long',
      year: 'numeric',
    });
  }, [monthKey]);

  const monthRuns = useMemo(
    () => data.payrollRuns.filter((r) => r.month_key === monthKey),
    [data.payrollRuns, monthKey]
  );

  const departmentSummary = useMemo(() => {
    const map = new Map<string, { deptName: string; staffCount: number; netTotal: number }>();
    const sourceRuns = monthRuns.length > 0 ? monthRuns : data.payrollRuns;
    for (const r of sourceRuns) {
      const deptName = deptMap.get(r.department_id) || 'General';
      const entry = map.get(r.department_id) || { deptName, staffCount: 0, netTotal: 0 };
      entry.staffCount += 1;
      entry.netTotal += r.net_salary;
      map.set(r.department_id, entry);
    }
    return Array.from(map.values());
  }, [monthRuns, data.payrollRuns, deptMap]);

  if (!canAccess) {
    return (
      <div className="rounded-lg border border-rose-200 bg-rose-50 p-6 text-sm text-rose-900">
        <div className="flex items-center gap-2 font-bold">
          <Lock className="h-4 w-4" />
          Restricted Payroll Governance Module
        </div>
        <p className="mt-1 text-xs">
          Staff salary structures, monthly payroll runs, and payslip approvals are strictly
          restricted to the Super Admin and Accountant roles.
        </p>
      </div>
    );
  }

  const handleLoadStructure = (id: string) => {
    setSelectedStructureId(id);
    const s = data.salaryStructures.find((item) => item.id === id);
    if (!s) return;
    setEditBasic(s.basic_salary);
    setEditHra(s.hra_allowance);
    setEditTransport(s.transport_allowance);
    setEditSpecial(s.special_allowance);
    setEditPf(s.pf_deduction);
    setEditTax(s.tax_deduction);
    setEditOtRate(s.hourly_overtime_rate);
    setEditLeaveDeduction(s.per_day_leave_deduction);
  };

  const handleSaveStructure = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentStruct) return;
    const updated: EmployeeSalaryStructure = {
      ...currentStruct,
      basic_salary: Number(editBasic),
      hra_allowance: Number(editHra),
      transport_allowance: Number(editTransport),
      special_allowance: Number(editSpecial),
      pf_deduction: Number(editPf),
      tax_deduction: Number(editTax),
      hourly_overtime_rate: Number(editOtRate),
      per_day_leave_deduction: Number(editLeaveDeduction),
      updated_at: new Date().toISOString(),
    };
    await upsertSalaryStructure(updated, actorEmail, actorRole);
    setBanner({
      ok: true,
      text: `Updated salary structure for ${updated.staff_name} (${updated.staff_code}).`,
    });
  };

  const handleRunPayroll = async () => {
    try {
      const runs = await runMonthlyPayroll({
        monthKey,
        monthLabel,
        workingDays: Math.max(1, Number(workingDays)),
        overrides,
        actorName,
        actorEmail,
        actorRole,
      });
      setBanner({
        ok: true,
        text: isDemoMode
          ? `Generated ${runs.length} simulated demo payslips for ${monthLabel} (No live bank payout triggered).`
          : `Generated ${runs.length} draft payroll records for ${monthLabel}.`,
      });
    } catch (err) {
      setBanner({ ok: false, text: err instanceof Error ? err.message : 'Payroll run failed.' });
    }
  };

  const handleExportCsv = () => {
    const header =
      'Payslip No,Month,Staff Code,Staff Name,Designation,Working Days,Present Days,Unpaid Leave,OT Hours,Gross Salary,Deductions,Net Salary,Status';
    const rows = data.payrollRuns.map((r) =>
      [
        r.payslip_number,
        `"${r.month_label}"`,
        r.staff_code,
        `"${r.staff_name}"`,
        `"${r.designation}"`,
        r.working_days,
        r.present_days,
        r.unpaid_leave_days,
        r.overtime_hours,
        r.gross_salary,
        r.standard_deductions + r.leave_deduction,
        r.net_salary,
        `"${r.approval_status}"`,
      ].join(',')
    );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ris_payroll_${monthKey}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-5">
        <div>
          <h2 className="flex items-center gap-2 font-serif text-xl font-bold text-[#0F294A]">
            <Banknote className="h-5 w-5 text-[#D4AD60]" />
            Staff Payroll & Payslip Management
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Configure salary structures, compute attendance & leave deductions, overtime, bonuses,
            and issue printable payslips.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0F294A] hover:bg-slate-50"
        >
          <Download className="h-3.5 w-3.5" />
          Export Payroll CSV
        </button>
      </div>

      {isDemoMode && (
        <div className="flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <div>
            <strong>Demo Mode Payroll Safety Guard Active:</strong> Payroll runs in Demo Mode are
            tagged <span className="font-mono font-bold">Simulated Demo Run</span> and never
            initiate real bank transfers or statutory payouts.
          </div>
        </div>
      )}

      {banner && (
        <div
          className={`flex items-center justify-between rounded-lg border px-4 py-3 text-xs font-medium ${
            banner.ok
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-rose-200 bg-rose-50 text-rose-900'
          }`}
        >
          <span>{banner.text}</span>
          <button type="button" onClick={() => setBanner(null)} className="underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setTab('run')}
          className={`shrink-0 whitespace-nowrap rounded-md px-3.5 py-2 text-xs font-semibold ${
            tab === 'run'
              ? 'bg-[#0F294A] text-white'
              : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          Run Monthly Payroll ({monthLabel})
        </button>
        <button
          type="button"
          onClick={() => setTab('structures')}
          className={`shrink-0 whitespace-nowrap rounded-md px-3.5 py-2 text-xs font-semibold ${
            tab === 'structures'
              ? 'bg-[#0F294A] text-white'
              : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          Salary Structures ({data.salaryStructures.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('history')}
          className={`shrink-0 whitespace-nowrap rounded-md px-3.5 py-2 text-xs font-semibold ${
            tab === 'history'
              ? 'bg-[#0F294A] text-white'
              : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          Payroll History & Dept Reports ({data.payrollRuns.length})
        </button>
      </div>

      {/* Monthly Run */}
      {tab === 'run' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4 rounded-lg border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-end gap-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Payroll Month
                </label>
                <input
                  type="month"
                  value={monthKey}
                  onChange={(e) => setMonthKey(e.target.value)}
                  className="rounded-md border border-slate-300 px-3 py-1.5 font-mono text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Working Days
                </label>
                <input
                  type="number"
                  min={15}
                  max={31}
                  value={workingDays}
                  onChange={(e) => setWorkingDays(Number(e.target.value))}
                  className="w-24 rounded-md border border-slate-300 px-3 py-1.5 font-mono text-xs"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={handleRunPayroll}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#193b68]"
            >
              <Play className="h-3.5 w-3.5 text-[#D4AD60]" />
              Generate {monthLabel} Payroll
            </button>
          </div>

          {/* Pre-run Overtime & Bonus Adjustments */}
          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-4 py-3">
              <h3 className="font-serif text-base font-bold text-[#0F294A]">
                Active Staff Adjustments (Overtime & Performance Bonus)
              </h3>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2 font-semibold">Staff Member</th>
                  <th className="px-3 py-2 font-semibold">Basic + Allowances</th>
                  <th className="px-3 py-2 font-semibold">OT Hours</th>
                  <th className="px-3 py-2 font-semibold">Bonus (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.salaryStructures
                  .filter((s) => s.is_active)
                  .map((s) => {
                    const grossBase =
                      s.basic_salary +
                      s.hra_allowance +
                      s.transport_allowance +
                      s.special_allowance;
                    return (
                      <tr key={s.id}>
                        <td className="px-3 py-2.5">
                          <div className="font-semibold text-[#0F294A]">{s.staff_name}</div>
                          <div className="text-[11px] text-slate-500">
                            {s.staff_code} • {s.designation}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 font-mono">
                          ₹{grossBase.toLocaleString('en-IN')}
                        </td>
                        <td className="px-3 py-2.5">
                          <input
                            type="number"
                            min={0}
                            max={60}
                            value={overrides[s.staff_id]?.overtimeHours ?? 0}
                            onChange={(e) =>
                              setOverrides((prev) => ({
                                ...prev,
                                [s.staff_id]: {
                                  ...prev[s.staff_id],
                                  overtimeHours: Number(e.target.value),
                                },
                              }))
                            }
                            className="w-20 rounded border border-slate-300 px-2 py-1 font-mono text-xs"
                          />
                        </td>
                        <td className="px-3 py-2.5">
                          <input
                            type="number"
                            min={0}
                            step={500}
                            value={overrides[s.staff_id]?.bonusAmount ?? 0}
                            onChange={(e) =>
                              setOverrides((prev) => ({
                                ...prev,
                                [s.staff_id]: {
                                  ...prev[s.staff_id],
                                  bonusAmount: Number(e.target.value),
                                },
                              }))
                            }
                            className="w-24 rounded border border-slate-300 px-2 py-1 font-mono text-xs"
                          />
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>

          {/* Generated Runs for Selected Month */}
          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-4 py-3">
              <h3 className="font-serif text-base font-bold text-[#0F294A]">
                {monthLabel} Payslips ({monthRuns.length})
              </h3>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2.5 font-semibold">Payslip</th>
                  <th className="px-3 py-2.5 font-semibold">Staff</th>
                  <th className="px-3 py-2.5 font-semibold">Attendance</th>
                  <th className="px-3 py-2.5 font-semibold">Gross / Deductions</th>
                  <th className="px-3 py-2.5 font-semibold">Net Salary</th>
                  <th className="px-3 py-2.5 font-semibold">Status & Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {monthRuns.map((run) => (
                  <tr key={run.id}>
                    <td className="px-3 py-3 font-mono text-[11px] font-semibold text-[#0F294A]">
                      {run.payslip_number}
                    </td>
                    <td className="px-3 py-3">
                      <div className="font-semibold text-[#0F294A]">{run.staff_name}</div>
                      <div className="text-[11px] text-slate-500">{run.designation}</div>
                    </td>
                    <td className="px-3 py-3 font-mono text-[11px]">
                      {run.present_days}/{run.working_days}d
                      {run.unpaid_leave_days > 0 && (
                        <div className="text-rose-700">{run.unpaid_leave_days}d unpaid</div>
                      )}
                    </td>
                    <td className="px-3 py-3 font-mono text-[11px]">
                      <div>Gross: ₹{run.gross_salary.toLocaleString('en-IN')}</div>
                      <div className="text-rose-700">
                        Ded: -₹{(run.standard_deductions + run.leave_deduction).toLocaleString('en-IN')}
                      </div>
                    </td>
                    <td className="px-3 py-3 font-mono text-sm font-bold tabular-nums text-emerald-700">
                      ₹{run.net_salary.toLocaleString('en-IN')}
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                            run.approval_status === 'Simulated Demo Run'
                              ? 'bg-amber-50 text-amber-900'
                              : run.approval_status === 'Approved' ||
                                  run.approval_status === 'Disbursed (Live)'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {run.approval_status}
                        </span>
                        {run.approval_status === 'Draft' && (
                          <button
                            type="button"
                            onClick={() =>
                              approvePayrollRun({
                                runId: run.id,
                                actorName,
                                actorEmail,
                                actorRole,
                              })
                            }
                            className="inline-flex items-center gap-1 rounded bg-emerald-700 px-2 py-1 text-[10px] font-semibold text-white"
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            Approve
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setSelectedPayslip(run)}
                          className="inline-flex items-center gap-1 rounded border border-slate-300 px-2 py-1 text-[10px] font-semibold text-[#0F294A] hover:bg-slate-50"
                        >
                          <Printer className="h-3 w-3" />
                          Payslip
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {monthRuns.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                      No payroll records generated for {monthLabel} yet. Click Generate{' '}
                      {monthLabel} Payroll above.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Salary Structure Editor */}
      {tab === 'structures' && currentStruct && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white lg:col-span-7">
            <div className="border-b border-slate-200 px-4 py-3">
              <h3 className="font-serif text-base font-bold text-[#0F294A]">
                Staff Salary Structures
              </h3>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2 font-semibold">Staff</th>
                  <th className="px-3 py-2 font-semibold">Basic</th>
                  <th className="px-3 py-2 font-semibold">Allowances</th>
                  <th className="px-3 py-2 font-semibold">PF + Tax</th>
                  <th className="px-3 py-2 font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.salaryStructures.map((s) => (
                  <tr
                    key={s.id}
                    className={s.id === currentStruct.id ? 'bg-[#F7F6F1]' : 'hover:bg-slate-50'}
                  >
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-[#0F294A]">{s.staff_name}</div>
                      <div className="text-[11px] text-slate-500">
                        {s.staff_code} • {s.designation}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 font-mono">
                      ₹{s.basic_salary.toLocaleString('en-IN')}
                    </td>
                    <td className="px-3 py-2.5 font-mono">
                      ₹
                      {(
                        s.hra_allowance +
                        s.transport_allowance +
                        s.special_allowance
                      ).toLocaleString('en-IN')}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-rose-700">
                      ₹{(s.pf_deduction + s.tax_deduction).toLocaleString('en-IN')}
                    </td>
                    <td className="px-3 py-2.5">
                      <button
                        type="button"
                        onClick={() => handleLoadStructure(s.id)}
                        className="rounded border border-slate-300 px-2.5 py-1 text-[11px] font-semibold text-[#0F294A] hover:bg-white"
                      >
                        Configure
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <form
            onSubmit={handleSaveStructure}
            className="space-y-3 self-start rounded-lg border border-slate-200 bg-white p-5 lg:col-span-5"
          >
            <h3 className="flex items-center gap-2 font-serif text-base font-bold text-[#0F294A]">
              <Save className="h-4 w-4 text-[#D4AD60]" />
              Edit: {currentStruct.staff_name}
            </h3>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Basic Pay (₹)</label>
                <input
                  type="number"
                  value={editBasic}
                  onChange={(e) => setEditBasic(Number(e.target.value))}
                  className="w-full rounded border border-slate-300 px-2.5 py-1.5 font-mono"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">HRA (₹)</label>
                <input
                  type="number"
                  value={editHra}
                  onChange={(e) => setEditHra(Number(e.target.value))}
                  className="w-full rounded border border-slate-300 px-2.5 py-1.5 font-mono"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Transport (₹)</label>
                <input
                  type="number"
                  value={editTransport}
                  onChange={(e) => setEditTransport(Number(e.target.value))}
                  className="w-full rounded border border-slate-300 px-2.5 py-1.5 font-mono"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Special Allow. (₹)</label>
                <input
                  type="number"
                  value={editSpecial}
                  onChange={(e) => setEditSpecial(Number(e.target.value))}
                  className="w-full rounded border border-slate-300 px-2.5 py-1.5 font-mono"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">PF Deduction (₹)</label>
                <input
                  type="number"
                  value={editPf}
                  onChange={(e) => setEditPf(Number(e.target.value))}
                  className="w-full rounded border border-slate-300 px-2.5 py-1.5 font-mono"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">TDS / Tax (₹)</label>
                <input
                  type="number"
                  value={editTax}
                  onChange={(e) => setEditTax(Number(e.target.value))}
                  className="w-full rounded border border-slate-300 px-2.5 py-1.5 font-mono"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">OT Rate / Hr (₹)</label>
                <input
                  type="number"
                  value={editOtRate}
                  onChange={(e) => setEditOtRate(Number(e.target.value))}
                  className="w-full rounded border border-slate-300 px-2.5 py-1.5 font-mono"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">
                  Leave Ded. / Day (₹)
                </label>
                <input
                  type="number"
                  value={editLeaveDeduction}
                  onChange={(e) => setEditLeaveDeduction(Number(e.target.value))}
                  className="w-full rounded border border-slate-300 px-2.5 py-1.5 font-mono"
                />
              </div>
            </div>
            <button
              type="submit"
              className="w-full rounded-md bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#193b68]"
            >
              Save Salary Structure
            </button>
          </form>
        </div>
      )}

      {/* Payroll History & Dept Summary */}
      {tab === 'history' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white lg:col-span-8">
            <div className="border-b border-slate-200 px-4 py-3">
              <h3 className="font-serif text-base font-bold text-[#0F294A]">
                All Payroll History Records
              </h3>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2 font-semibold">Payslip</th>
                  <th className="px-3 py-2 font-semibold">Month</th>
                  <th className="px-3 py-2 font-semibold">Staff</th>
                  <th className="px-3 py-2 font-semibold">Net Pay</th>
                  <th className="px-3 py-2 font-semibold">Status</th>
                  <th className="px-3 py-2 font-semibold">Print</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.payrollRuns.map((run) => (
                  <tr key={run.id}>
                    <td className="px-3 py-2.5 font-mono">{run.payslip_number}</td>
                    <td className="px-3 py-2.5">{run.month_label}</td>
                    <td className="px-3 py-2.5 font-semibold text-[#0F294A]">{run.staff_name}</td>
                    <td className="px-3 py-2.5 font-mono font-bold text-emerald-700">
                      ₹{run.net_salary.toLocaleString('en-IN')}
                    </td>
                    <td className="px-3 py-2.5 text-[11px]">{run.approval_status}</td>
                    <td className="px-3 py-2.5">
                      <button
                        type="button"
                        onClick={() => setSelectedPayslip(run)}
                        className="rounded border border-slate-300 px-2 py-1 text-[10px] font-semibold text-[#0F294A]"
                      >
                        View Payslip
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-5 lg:col-span-4">
            <h3 className="mb-3 font-serif text-base font-bold text-[#0F294A]">
              Department Salary Summary
            </h3>
            <div className="space-y-2.5">
              {departmentSummary.map((d) => (
                <div
                  key={d.deptName}
                  className="flex items-center justify-between rounded border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs"
                >
                  <div>
                    <div className="font-semibold text-[#0F294A]">{d.deptName}</div>
                    <div className="text-[11px] text-slate-500">{d.staffCount} staff entries</div>
                  </div>
                  <div className="font-mono font-bold text-[#0F294A]">
                    ₹{d.netTotal.toLocaleString('en-IN')}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Printable Payslip Modal */}
      {selectedPayslip && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-xl rounded-xl border border-slate-300 bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-200 pb-4">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-widest text-[#D4AD60]">
                  Royal International School • Kotla Vihar Phase II, New Delhi
                </div>
                <h3 className="mt-1 font-serif text-xl font-bold text-[#0F294A]">
                  Salary Payslip — {selectedPayslip.month_label}
                </h3>
                <div className="font-mono text-xs text-slate-500">
                  Payslip No: {selectedPayslip.payslip_number} • Status:{' '}
                  {selectedPayslip.approval_status}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPayslip(null)}
                className="rounded border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-600"
              >
                Close
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 rounded-lg bg-[#F7F6F1] p-3 text-xs">
              <div>
                <span className="text-slate-500">Employee Name:</span>{' '}
                <strong className="text-[#0F294A]">{selectedPayslip.staff_name}</strong>
              </div>
              <div>
                <span className="text-slate-500">Staff Code:</span>{' '}
                <strong className="font-mono">{selectedPayslip.staff_code}</strong>
              </div>
              <div>
                <span className="text-slate-500">Designation:</span>{' '}
                <strong>{selectedPayslip.designation}</strong>
              </div>
              <div>
                <span className="text-slate-500">Attendance:</span>{' '}
                <strong className="font-mono">
                  {selectedPayslip.present_days}/{selectedPayslip.working_days} days
                </strong>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-4 text-xs">
              <div className="space-y-1.5 rounded border border-slate-200 p-3">
                <div className="font-bold text-[#0F294A]">Earnings</div>
                <div className="flex justify-between">
                  <span>Basic Pay</span>
                  <span className="font-mono">
                    ₹{selectedPayslip.basic_salary.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Allowances (HRA/Trans/Spl)</span>
                  <span className="font-mono">
                    ₹{selectedPayslip.allowances_total.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Overtime ({selectedPayslip.overtime_hours} hrs)</span>
                  <span className="font-mono">
                    ₹{selectedPayslip.overtime_pay.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Bonus</span>
                  <span className="font-mono">
                    ₹{selectedPayslip.bonus_amount.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-1 font-bold">
                  <span>Gross Earnings</span>
                  <span className="font-mono">
                    ₹{selectedPayslip.gross_salary.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              <div className="space-y-1.5 rounded border border-slate-200 p-3">
                <div className="font-bold text-rose-800">Deductions</div>
                <div className="flex justify-between">
                  <span>PF & Tax</span>
                  <span className="font-mono">
                    ₹{selectedPayslip.standard_deductions.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Unpaid Leave ({selectedPayslip.unpaid_leave_days}d)</span>
                  <span className="font-mono">
                    ₹{selectedPayslip.leave_deduction.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-1 font-bold text-emerald-700">
                  <span>Net Payable</span>
                  <span className="font-mono text-sm">
                    ₹{selectedPayslip.net_salary.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-4 text-xs">
              <span className="text-slate-500">{selectedPayslip.notes}</span>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#0F294A] px-4 py-2 font-semibold text-white"
              >
                <Printer className="h-3.5 w-3.5" />
                Print / Save PDF
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
