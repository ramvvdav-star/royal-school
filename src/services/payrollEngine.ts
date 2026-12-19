import type {
  EmployeeAttendanceRecord,
  EmployeeSalaryStructure,
  LeaveApplication,
  PayrollRunRecord,
} from '../types/school';

export function computeMonthlyPayrollRun(params: {
  structure: EmployeeSalaryStructure;
  monthKey: string;
  monthLabel: string;
  workingDays: number;
  attendanceRecords: EmployeeAttendanceRecord[];
  leaveApplications: LeaveApplication[];
  overtimeHours?: number;
  bonusAmount?: number;
  isDemoMode: boolean;
  approvedBy: string;
}): PayrollRunRecord {
  const {
    structure,
    monthKey,
    monthLabel,
    workingDays,
    attendanceRecords,
    leaveApplications,
    overtimeHours = 0,
    bonusAmount = 0,
    isDemoMode,
    approvedBy,
  } = params;

  const monthAttendance = attendanceRecords.filter(
    (a) => a.employee_id === structure.staff_id && a.date.startsWith(monthKey)
  );
  const absentDays = monthAttendance.filter((a) => a.status === 'Absent').length;
  const halfDays = monthAttendance.filter((a) => a.status === 'Half-Day').length;

  const unpaidLeaves = leaveApplications
    .filter(
      (l) =>
        l.applicant_id === structure.staff_id &&
        l.leave_type === 'Unpaid' &&
        l.status === 'Approved' &&
        l.start_date.startsWith(monthKey)
    )
    .reduce((sum, l) => sum + l.days_count, 0);

  const unpaidLeaveDays = Math.max(unpaidLeaves, absentDays + halfDays * 0.5);
  const presentDays = Math.max(0, Math.round((workingDays - unpaidLeaveDays) * 10) / 10);

  const allowancesTotal = Math.round(
    structure.hra_allowance + structure.transport_allowance + structure.special_allowance
  );
  const overtimePay = Math.round(overtimeHours * structure.hourly_overtime_rate);
  const grossSalary = Math.round(
    structure.basic_salary + allowancesTotal + bonusAmount + overtimePay
  );
  const standardDeductions = Math.round(structure.pf_deduction + structure.tax_deduction);
  const leaveDeduction = Math.round(unpaidLeaveDays * structure.per_day_leave_deduction);
  const netSalary = Math.max(0, grossSalary - standardDeductions - leaveDeduction);

  const seq = Math.floor(100 + Math.random() * 899);
  return {
    id: `pay-${monthKey}-${structure.staff_type}-${structure.staff_id}`,
    payslip_number: `PAY-${monthKey.replace('-', '')}-${seq}`,
    month_key: monthKey,
    month_label: monthLabel,
    staff_type: structure.staff_type,
    staff_id: structure.staff_id,
    staff_name: structure.staff_name,
    staff_code: structure.staff_code,
    department_id: structure.department_id,
    designation: structure.designation,
    working_days: workingDays,
    present_days: presentDays,
    unpaid_leave_days: unpaidLeaveDays,
    overtime_hours: overtimeHours,
    basic_salary: structure.basic_salary,
    allowances_total: allowancesTotal,
    bonus_amount: Math.round(bonusAmount),
    overtime_pay: overtimePay,
    gross_salary: grossSalary,
    standard_deductions: standardDeductions,
    leave_deduction: leaveDeduction,
    net_salary: netSalary,
    approval_status: isDemoMode ? 'Simulated Demo Run' : 'Draft',
    approved_by: isDemoMode ? `${approvedBy} (Demo Mode)` : '',
    paid_at: isDemoMode ? new Date().toISOString() : '',
    notes: isDemoMode
      ? 'Demo Mode simulation — no live bank payout triggered.'
      : 'Generated monthly payroll run awaiting final approval.',
    created_at: new Date().toISOString(),
  };
}
