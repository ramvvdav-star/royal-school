import React, { useMemo, useState } from 'react';
import {
  Briefcase,
  Building2,
  CalendarCheck,
  CheckCircle2,
  ClipboardList,
  Clock,
  Download,
  Plus,
  Search,
  UserPlus,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSchoolData } from '../../context/SchoolDataContext';
import { exportCsvReport } from '../../services/repository';
import type { EmployeeAttendanceRecord, EmployeeRecord, EmployeeTask } from '../../types/school';
import { PaginationBar } from './PaginationBar';

export const HrManagementModule: React.FC<{ canApproveLeaves?: boolean }> = ({
  canApproveLeaves = true,
}) => {
  const { user } = useAuth();
  const {
    data,
    upsertDepartment,
    upsertEmployee,
    saveEmployeeAttendanceBatch,
    reviewLeaveApplication,
    upsertEmployeeTask,
  } = useSchoolData();

  const [tab, setTab] = useState<'employees' | 'attendance' | 'leaves' | 'tasks' | 'departments'>(
    'employees'
  );
  const [banner, setBanner] = useState<string | null>(null);

  // Employee directory filters
  const [empSearch, setEmpSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [empPage, setEmpPage] = useState(1);

  // Add Employee form
  const [newEmpName, setNewEmpName] = useState('');
  const [newEmpEmail, setNewEmpEmail] = useState('');
  const [newEmpPhone, setNewEmpPhone] = useState('');
  const [newEmpDept, setNewEmpDept] = useState(data.departments[0]?.id || '');
  const [newEmpDesignation, setNewEmpDesignation] = useState('');
  const [newEmpType, setNewEmpType] = useState<EmployeeRecord['employment_type']>('Full-Time');

  // Attendance logger
  const [attDate, setAttDate] = useState(new Date().toISOString().slice(0, 10));
  const [attDrafts, setAttDrafts] = useState<
    Record<string, { status: EmployeeAttendanceRecord['status']; inTime: string; remarks: string }>
  >({});

  // Task creation form
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [taskEmpId, setTaskEmpId] = useState(data.employees[0]?.id || '');
  const [taskDueDate, setTaskDueDate] = useState(new Date().toISOString().slice(0, 10));
  const [taskPriority, setTaskPriority] = useState<EmployeeTask['priority']>('Medium');

  // Department form
  const [deptName, setDeptName] = useState('');
  const [deptHead, setDeptHead] = useState('');
  const [deptDesc, setDeptDesc] = useState('');

  // Leave review notes
  const [leaveNotes, setLeaveNotes] = useState<Record<string, string>>({});

  const deptMap = useMemo(
    () => new Map(data.departments.map((d) => [d.id, d.name])),
    [data.departments]
  );
  const empMap = useMemo(
    () => new Map(data.employees.map((e) => [e.id, e])),
    [data.employees]
  );

  const filteredEmployees = useMemo(() => {
    const q = empSearch.trim().toLowerCase();
    return data.employees.filter((emp) => {
      if (deptFilter !== 'ALL' && emp.department_id !== deptFilter) return false;
      if (!q) return true;
      return (
        emp.full_name.toLowerCase().includes(q) ||
        emp.employee_code.toLowerCase().includes(q) ||
        emp.designation.toLowerCase().includes(q) ||
        emp.email.toLowerCase().includes(q)
      );
    });
  }, [data.employees, empSearch, deptFilter]);

  const empPageSize = 10;
  const pagedEmployees = useMemo(() => {
    const start = (empPage - 1) * empPageSize;
    return filteredEmployees.slice(start, start + empPageSize);
  }, [filteredEmployees, empPage]);

  const todayIso = new Date().toISOString().slice(0, 10);
  const pendingLeavesCount = data.leaveApplications.filter((l) => l.status === 'Pending').length;
  const overdueTasksCount = data.employeeTasks.filter(
    (t) => t.status !== 'Completed' && t.due_date < todayIso
  ).length;

  const handleAddEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextCode = `RIS-EMP-${String(data.employees.length + 101).padStart(3, '0')}`;
    const record: EmployeeRecord = {
      id: `emp-${Date.now()}`,
      user_id: null,
      employee_code: nextCode,
      full_name: newEmpName.trim(),
      email: newEmpEmail.trim().toLowerCase(),
      phone: newEmpPhone.trim(),
      department_id: newEmpDept || data.departments[0]?.id || '',
      designation: newEmpDesignation.trim(),
      employment_type: newEmpType,
      join_date: new Date().toISOString().slice(0, 10),
      leave_balance_casual: 12,
      leave_balance_earned: 15,
      leave_balance_sick: 8,
      documents: [{ title: 'Identity & Joining Dossier', verified: true }],
      is_active: true,
      is_sample: false,
      created_at: new Date().toISOString(),
    };
    await upsertEmployee(record);
    setNewEmpName('');
    setNewEmpEmail('');
    setNewEmpPhone('');
    setNewEmpDesignation('');
    setBanner(`Added employee ${record.full_name} (${record.employee_code}).`);
  };

  const handleSaveAttendance = async () => {
    const batch: EmployeeAttendanceRecord[] = data.employees.map((emp) => {
      const existing = data.employeeAttendance.find(
        (a) => a.employee_id === emp.id && a.date === attDate
      );
      const draft = attDrafts[emp.id];
      return {
        id: existing?.id || `eatt-${emp.id}-${attDate}`,
        employee_id: emp.id,
        date: attDate,
        check_in_time: draft?.inTime || existing?.check_in_time || '07:50',
        check_out_time: existing?.check_out_time || '14:30',
        status: draft?.status || existing?.status || 'Present',
        remarks: draft?.remarks ?? existing?.remarks ?? '',
      };
    });
    await saveEmployeeAttendanceBatch(batch);
    setBanner(`Saved daily attendance register for ${batch.length} staff members on ${attDate}.`);
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    const assignee = empMap.get(taskEmpId);
    const task: EmployeeTask = {
      id: `task-${Date.now()}`,
      title: taskTitle.trim(),
      description: taskDesc.trim(),
      assigned_to_employee_id: taskEmpId,
      department_id: assignee?.department_id || data.departments[0]?.id || '',
      assigned_by: user?.fullName || 'School Administration',
      due_date: taskDueDate,
      priority: taskPriority,
      status: 'Pending',
      attachment_name: '',
      completion_notes: '',
      completed_at: '',
      created_at: new Date().toISOString(),
    };
    await upsertEmployeeTask(task);
    setTaskTitle('');
    setTaskDesc('');
    setBanner(`Assigned task "${task.title}" to ${assignee?.full_name || 'Employee'}.`);
  };

  const handleCreateDept = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deptName.trim()) return;
    await upsertDepartment({
      id: `dept-${Date.now()}`,
      name: deptName.trim(),
      head_name: deptHead.trim() || 'TBA',
      description: deptDesc.trim(),
    });
    setDeptName('');
    setDeptHead('');
    setDeptDesc('');
    setBanner('Department saved.');
  };

  return (
    <div className="space-y-6">
      {banner && (
        <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          <span>{banner}</span>
          <button type="button" onClick={() => setBanner(null)} className="text-xs underline">
            Dismiss
          </button>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs font-semibold text-slate-500">Active Employees</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#0F294A]">
            {data.employees.filter((e) => e.is_active).length}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs font-semibold text-slate-500">Departments</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#0F294A]">
            {data.departments.length}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs font-semibold text-slate-500">Pending Leave Requests</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-amber-700">
            {pendingLeavesCount}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs font-semibold text-slate-500">Overdue Staff Tasks</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-rose-700">
            {overdueTasksCount}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'employees', label: 'Employee Directory', icon: Briefcase },
            { id: 'attendance', label: 'Daily Attendance', icon: CalendarCheck },
            { id: 'leaves', label: `Leave Queue (${pendingLeavesCount})`, icon: Clock },
            { id: 'tasks', label: `Task Tracker (${data.employeeTasks.length})`, icon: ClipboardList },
            { id: 'departments', label: 'Departments', icon: Building2 },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as typeof tab)}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md px-3 py-2 text-xs font-semibold transition ${
                  active
                    ? 'bg-[#0F294A] text-white'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() =>
            exportCsvReport(
              'ris-hr-staff-directory.csv',
              ['Code', 'Name', 'Department', 'Designation', 'Type', 'Casual Bal', 'Sick Bal', 'Earned Bal'],
              data.employees.map((e) => [
                e.employee_code,
                e.full_name,
                deptMap.get(e.department_id) || e.department_id,
                e.designation,
                e.employment_type,
                e.leave_balance_casual,
                e.leave_balance_sick,
                e.leave_balance_earned,
              ])
            )
          }
          className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0F294A] hover:bg-slate-50"
        >
          <Download className="h-3.5 w-3.5" />
          Export HR CSV
        </button>
      </div>

      {tab === 'employees' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleAddEmployee}
            className="space-y-3 rounded-lg border border-slate-200 bg-white p-5 lg:col-span-4"
          >
            <h3 className="flex items-center gap-2 font-serif text-lg font-bold text-[#0F294A]">
              <UserPlus className="h-4 w-4" />
              Onboard Employee
            </h3>
            <input
              type="text"
              value={newEmpName}
              onChange={(e) => setNewEmpName(e.target.value)}
              placeholder="Full Name"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              required
            />
            <input
              type="email"
              value={newEmpEmail}
              onChange={(e) => setNewEmpEmail(e.target.value)}
              placeholder="Official Email"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              required
            />
            <input
              type="text"
              value={newEmpPhone}
              onChange={(e) => setNewEmpPhone(e.target.value)}
              placeholder="Phone Number"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              required
            />
            <select
              value={newEmpDept}
              onChange={(e) => setNewEmpDept(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            >
              {data.departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={newEmpDesignation}
              onChange={(e) => setNewEmpDesignation(e.target.value)}
              placeholder="Designation (e.g. Lab Assistant)"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              required
            />
            <select
              value={newEmpType}
              onChange={(e) => setNewEmpType(e.target.value as EmployeeRecord['employment_type'])}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="Full-Time">Full-Time</option>
              <option value="Part-Time">Part-Time</option>
              <option value="Contract">Contract</option>
            </select>
            <button
              type="submit"
              className="w-full rounded-md bg-[#0F294A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#173b69]"
            >
              Create Employee Record
            </button>
          </form>

          <div className="rounded-lg border border-slate-200 bg-white lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={empSearch}
                  onChange={(e) => {
                    setEmpSearch(e.target.value);
                    setEmpPage(1);
                  }}
                  placeholder="Search staff name, code, designation..."
                  className="w-full rounded-md border border-slate-300 py-1.5 pl-8 pr-3 text-xs"
                />
              </div>
              <select
                value={deptFilter}
                onChange={(e) => {
                  setDeptFilter(e.target.value);
                  setEmpPage(1);
                }}
                className="rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
              >
                <option value="ALL">All Departments</option>
                {data.departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Employee</th>
                    <th className="px-4 py-2.5 font-semibold">Department</th>
                    <th className="px-4 py-2.5 font-semibold">Designation</th>
                    <th className="px-4 py-2.5 font-semibold">Leave Balances (C / S / E)</th>
                    <th className="px-4 py-2.5 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pagedEmployees.map((emp) => (
                    <tr key={emp.id}>
                      <td className="px-4 py-2.5">
                        <div className="font-semibold text-[#0F294A]">{emp.full_name}</div>
                        <div className="font-mono text-[11px] text-slate-500">
                          {emp.employee_code} • {emp.email}
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-slate-700">
                        {deptMap.get(emp.department_id) || emp.department_id}
                      </td>
                      <td className="px-4 py-2.5 text-slate-700">
                        {emp.designation}
                        <div className="text-[11px] text-slate-500">{emp.employment_type}</div>
                      </td>
                      <td className="px-4 py-2.5 font-mono tabular-nums text-slate-700">
                        {emp.leave_balance_casual} / {emp.leave_balance_sick} /{' '}
                        {emp.leave_balance_earned}
                      </td>
                      <td className="px-4 py-2.5">
                        <button
                          type="button"
                          onClick={() => upsertEmployee({ ...emp, is_active: !emp.is_active })}
                          className={`font-semibold ${
                            emp.is_active ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {emp.is_active ? 'Active' : 'Inactive'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <PaginationBar
              totalItems={filteredEmployees.length}
              pageSize={empPageSize}
              currentPage={empPage}
              onPageChange={setEmpPage}
              label="employees"
            />
          </div>
        </div>
      )}

      {tab === 'attendance' && (
        <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-serif text-lg font-bold text-[#0F294A]">
                Daily Staff Attendance & Check-In Register
              </h3>
              <p className="text-xs text-slate-500">
                Record arrival time, late marks, half-days, and leave status per employee.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={attDate}
                onChange={(e) => setAttDate(e.target.value)}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-mono"
              />
              <button
                type="button"
                onClick={handleSaveAttendance}
                className="rounded-md bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#173b69]"
              >
                Save Daily Attendance
              </button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2 font-semibold">Staff Member</th>
                  <th className="px-3 py-2 font-semibold">Check-In</th>
                  <th className="px-3 py-2 font-semibold">Status</th>
                  <th className="px-3 py-2 font-semibold">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.employees.map((emp) => {
                  const saved = data.employeeAttendance.find(
                    (a) => a.employee_id === emp.id && a.date === attDate
                  );
                  const draft = attDrafts[emp.id];
                  const curStatus = draft?.status || saved?.status || 'Present';
                  const curIn = draft?.inTime || saved?.check_in_time || '07:50';
                  const curRemarks = draft?.remarks ?? saved?.remarks ?? '';
                  return (
                    <tr key={emp.id}>
                      <td className="px-3 py-2.5">
                        <div className="font-semibold text-[#0F294A]">{emp.full_name}</div>
                        <div className="font-mono text-[11px] text-slate-500">
                          {emp.employee_code} • {emp.designation}
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <input
                          type="time"
                          value={curIn}
                          onChange={(e) =>
                            setAttDrafts((p) => ({
                              ...p,
                              [emp.id]: { status: curStatus, inTime: e.target.value, remarks: curRemarks },
                            }))
                          }
                          className="rounded border border-slate-300 px-2 py-1 font-mono text-xs"
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <select
                          value={curStatus}
                          onChange={(e) =>
                            setAttDrafts((p) => ({
                              ...p,
                              [emp.id]: {
                                status: e.target.value as EmployeeAttendanceRecord['status'],
                                inTime: curIn,
                                remarks: curRemarks,
                              },
                            }))
                          }
                          className="rounded border border-slate-300 px-2 py-1 text-xs"
                        >
                          <option value="Present">Present</option>
                          <option value="Late">Late</option>
                          <option value="Half-Day">Half-Day</option>
                          <option value="Absent">Absent</option>
                          <option value="On Leave">On Leave</option>
                        </select>
                      </td>
                      <td className="px-3 py-2.5">
                        <input
                          type="text"
                          value={curRemarks}
                          onChange={(e) =>
                            setAttDrafts((p) => ({
                              ...p,
                              [emp.id]: { status: curStatus, inTime: curIn, remarks: e.target.value },
                            }))
                          }
                          placeholder="Optional note"
                          className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'leaves' && (
        <div className="space-y-3">
          {data.leaveApplications.map((lv) => (
            <div
              key={lv.id}
              className="flex flex-wrap items-start justify-between gap-4 rounded-lg border border-slate-200 bg-white p-4"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-[#0F294A]">{lv.applicant_name}</span>
                  <span className="font-mono text-xs text-slate-500">({lv.applicant_role})</span>
                  <span
                    className={`font-mono text-xs font-bold ${
                      lv.status === 'Approved'
                        ? 'text-emerald-700'
                        : lv.status === 'Rejected'
                        ? 'text-rose-700'
                        : 'text-amber-700'
                    }`}
                  >
                    {lv.status.toUpperCase()}
                  </span>
                </div>
                <p className="text-xs text-slate-700">
                  <strong>{lv.leave_type} Leave</strong> •{' '}
                  <span className="font-mono tabular-nums">
                    {lv.start_date} to {lv.end_date} ({lv.days_count} day{lv.days_count > 1 ? 's' : ''})
                  </span>
                </p>
                <p className="text-xs text-slate-600">{lv.reason}</p>
                {lv.reviewed_by && (
                  <p className="text-[11px] text-slate-500">
                    Reviewed by {lv.reviewed_by}: {lv.reviewer_notes || 'No remarks'}
                  </p>
                )}
              </div>

              {lv.status === 'Pending' && canApproveLeaves && (
                <div className="flex flex-col gap-2 sm:items-end">
                  <input
                    type="text"
                    value={leaveNotes[lv.id] || ''}
                    onChange={(e) => setLeaveNotes((p) => ({ ...p, [lv.id]: e.target.value }))}
                    placeholder="Approval / rejection note"
                    className="w-60 rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        reviewLeaveApplication({
                          leaveId: lv.id,
                          status: 'Approved',
                          reviewerNotes: leaveNotes[lv.id] || 'Approved.',
                          reviewerName: user?.fullName || 'Administration',
                          actorEmail: user?.email || 'admin@royalinternationalschooldelhi.in',
                          actorRole: user?.role || 'admin',
                        })
                      }
                      className="inline-flex items-center gap-1 rounded bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        reviewLeaveApplication({
                          leaveId: lv.id,
                          status: 'Rejected',
                          reviewerNotes: leaveNotes[lv.id] || 'Declined due to staffing schedule.',
                          reviewerName: user?.fullName || 'Administration',
                          actorEmail: user?.email || 'admin@royalinternationalschooldelhi.in',
                          actorRole: user?.role || 'admin',
                        })
                      }
                      className="inline-flex items-center gap-1 rounded bg-rose-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-800"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Reject
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === 'tasks' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleCreateTask}
            className="space-y-3 rounded-lg border border-slate-200 bg-white p-5 lg:col-span-4"
          >
            <h3 className="flex items-center gap-2 font-serif text-lg font-bold text-[#0F294A]">
              <Plus className="h-4 w-4" />
              Assign Staff Task
            </h3>
            <input
              type="text"
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder="Task Title"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              required
            />
            <textarea
              value={taskDesc}
              onChange={(e) => setTaskDesc(e.target.value)}
              placeholder="Detailed operational instructions..."
              rows={3}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              required
            />
            <select
              value={taskEmpId}
              onChange={(e) => setTaskEmpId(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            >
              {data.employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.full_name} — {e.designation}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                value={taskDueDate}
                onChange={(e) => setTaskDueDate(e.target.value)}
                className="rounded-md border border-slate-300 px-2.5 py-2 font-mono text-xs"
              />
              <select
                value={taskPriority}
                onChange={(e) => setTaskPriority(e.target.value as EmployeeTask['priority'])}
                className="rounded-md border border-slate-300 px-2.5 py-2 text-xs"
              >
                <option value="Low">Low Priority</option>
                <option value="Medium">Medium Priority</option>
                <option value="High">High Priority</option>
                <option value="Urgent">Urgent</option>
              </select>
            </div>
            <button
              type="submit"
              className="w-full rounded-md bg-[#0F294A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#173b69]"
            >
              Assign Task
            </button>
          </form>

          <div className="space-y-3 lg:col-span-8">
            {data.employeeTasks.map((t) => {
              const isOverdue = t.status !== 'Completed' && t.due_date < todayIso;
              const assignee = empMap.get(t.assigned_to_employee_id);
              return (
                <div
                  key={t.id}
                  className="rounded-lg border border-slate-200 bg-white p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="font-semibold text-[#0F294A]">{t.title}</h4>
                    <span
                      className={`font-mono text-xs font-bold ${
                        isOverdue
                          ? 'text-rose-700'
                          : t.status === 'Completed'
                          ? 'text-emerald-700'
                          : 'text-amber-700'
                      }`}
                    >
                      {isOverdue ? 'OVERDUE' : t.status.toUpperCase()} • {t.priority}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">{t.description}</p>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px] text-slate-500">
                    <span>
                      Assigned to: <strong>{assignee?.full_name || 'Staff'}</strong> (
                      {deptMap.get(t.department_id) || 'Dept'})
                    </span>
                    <span className="font-mono tabular-nums">Due: {t.due_date}</span>
                  </div>
                  {t.completion_notes && (
                    <div className="mt-2 rounded bg-slate-50 px-3 py-1.5 text-xs text-slate-700">
                      Completion Note: {t.completion_notes}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'departments' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleCreateDept}
            className="space-y-3 rounded-lg border border-slate-200 bg-white p-5 lg:col-span-4"
          >
            <h3 className="font-serif text-lg font-bold text-[#0F294A]">Add Department</h3>
            <input
              type="text"
              value={deptName}
              onChange={(e) => setDeptName(e.target.value)}
              placeholder="Department Name"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              required
            />
            <input
              type="text"
              value={deptHead}
              onChange={(e) => setDeptHead(e.target.value)}
              placeholder="Department Head"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              value={deptDesc}
              onChange={(e) => setDeptDesc(e.target.value)}
              placeholder="Scope / Responsibilities"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="w-full rounded-md bg-[#0F294A] px-4 py-2 text-sm font-semibold text-white"
            >
              Save Department
            </button>
          </form>

          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-8">
            {data.departments.map((d) => (
              <div key={d.id} className="rounded-lg border border-slate-200 bg-white p-4">
                <h4 className="font-serif text-base font-bold text-[#0F294A]">{d.name}</h4>
                <p className="mt-1 text-xs font-semibold text-slate-700">Head: {d.head_name}</p>
                <p className="mt-1 text-xs text-slate-600">{d.description}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
