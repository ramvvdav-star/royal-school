import React, { useMemo, useState } from 'react';
import {
  Award,
  Briefcase,
  CalendarCheck,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock,
  FolderLock,
  LayoutDashboard,
  Library,
  Megaphone,
  Printer,
} from 'lucide-react';
import { DocumentManagementModule } from '../../components/erp/DocumentManagementModule';
import { LibraryManagementModule } from '../../components/erp/LibraryManagementModule';
import { SchoolCalendarModule } from '../../components/erp/SchoolCalendarModule';
import { SeoHead } from '../../components/SeoHead';
import { useAuth } from '../../context/AuthContext';
import { useSchoolData } from '../../context/SchoolDataContext';
import { PortalLayout, type PortalNavItem } from '../../layouts/PortalLayout';
import type { EmployeeTask, LeaveApplication } from '../../types/school';

type EmployeeTab =
  | 'overview'
  | 'attendance'
  | 'leaves'
  | 'tasks'
  | 'certificates'
  | 'library'
  | 'documents'
  | 'calendar'
  | 'notices';

export const EmployeePortalPage: React.FC = () => {
  const { user } = useAuth();
  const {
    data,
    submitLeaveApplication,
    updateEmployeeTaskStatus,
    issueOrRequestCertificate,
  } = useSchoolData();

  const [activeTab, setActiveTab] = useState<EmployeeTab>('overview');
  const [toast, setToast] = useState<string | null>(null);

  const employee =
    data.employees.find((e) => e.id === user?.linkedEntityId || e.user_id === user?.id) ||
    data.employees[0];

  const department = data.departments.find((d) => d.id === employee?.department_id);
  const myAttendance = data.employeeAttendance.filter((a) => a.employee_id === employee?.id);
  const myLeaves = data.leaveApplications.filter((l) => l.applicant_id === employee?.id);
  const myTasks = data.employeeTasks.filter((t) => t.assigned_to_employee_id === employee?.id);
  const myCertificates = data.issuedCertificates.filter(
    (c) => c.target_kind === 'employee' && c.target_id === employee?.id
  );

  // Leave form state
  const [leaveType, setLeaveType] = useState<LeaveApplication['leave_type']>('Casual');
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(new Date().toISOString().slice(0, 10));
  const [daysCount, setDaysCount] = useState(1);
  const [leaveReason, setLeaveReason] = useState('');

  // Task completion note state
  const [taskNotes, setTaskNotes] = useState<Record<string, string>>({});
  const [taskAttachment, setTaskAttachment] = useState<Record<string, string>>({});

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const openTasksCount = useMemo(
    () => myTasks.filter((t) => t.status !== 'Completed').length,
    [myTasks]
  );

  const navItems: PortalNavItem[] = [
    { id: 'overview', label: 'Staff Dashboard', icon: LayoutDashboard },
    { id: 'attendance', label: 'My Attendance', icon: CalendarCheck },
    { id: 'leaves', label: 'Leave Requests', icon: Clock },
    { id: 'tasks', label: 'Assigned Tasks', icon: ClipboardList, badge: openTasksCount },
    { id: 'certificates', label: 'Service Certificates', icon: Award },
    { id: 'library', label: 'Library Borrowings', icon: Library },
    { id: 'documents', label: 'My Documents', icon: FolderLock },
    { id: 'calendar', label: 'School Calendar', icon: CalendarDays },
    { id: 'notices', label: 'School Notices', icon: Megaphone },
  ];

  const handleSubmitLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!employee) return;
    await submitLeaveApplication({
      applicant_id: employee.id,
      applicant_name: employee.full_name,
      applicant_role: 'employee',
      leave_type: leaveType,
      start_date: startDate,
      end_date: endDate,
      days_count: Math.max(1, Number(daysCount)),
      reason: leaveReason.trim(),
    });
    setLeaveReason('');
    notify('Leave application submitted to Principal & HR for approval.');
  };

  const handleUpdateTask = async (
    task: EmployeeTask,
    nextStatus: EmployeeTask['status']
  ) => {
    await updateEmployeeTaskStatus(
      task.id,
      nextStatus,
      taskNotes[task.id] ?? task.completion_notes,
      taskAttachment[task.id] ?? task.attachment_name
    );
    notify(`Task "${task.title}" updated to ${nextStatus}.`);
  };

  return (
    <PortalLayout
      portalTitle="Employee & Staff Portal"
      portalSubtitle={`${employee?.full_name || 'Staff Member'} · ${employee?.designation || ''} (${
        department?.name || 'Operations'
      })`}
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={(id) => setActiveTab(id as EmployeeTab)}
    >
      <SeoHead
        title={`Employee Portal | ${data.settings.school_name}`}
        description="Employee attendance, leave self-service, operational tasks, and service certificates."
      />

      {toast && (
        <div
          role="status"
          className="mb-5 px-4 py-3 rounded-xl bg-[#0F294A] text-white text-xs font-medium shadow-md"
        >
          {toast}
        </div>
      )}

      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="bg-[#0F294A] text-white rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-widest text-[#D4AD60]">
                {department?.name || 'Campus Operations'}
              </p>
              <h2 className="font-serif text-2xl font-semibold mt-1">{employee?.full_name}</h2>
              <p className="text-xs font-mono text-[#F7F6F1]/80 mt-1">
                {employee?.employee_code} · {employee?.designation} · {employee?.employment_type}
              </p>
            </div>
            <div className="flex items-center gap-6 text-right">
              <div>
                <p className="text-xs text-[#D4AD60]">Open Tasks</p>
                <p className="text-2xl font-mono font-semibold">{openTasksCount}</p>
              </div>
              <div>
                <p className="text-xs text-[#D4AD60]">Leave Balance</p>
                <p className="text-2xl font-mono font-semibold">
                  {(employee?.leave_balance_casual || 0) +
                    (employee?.leave_balance_sick || 0) +
                    (employee?.leave_balance_earned || 0)}{' '}
                  days
                </p>
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5">
              <p className="text-xs font-semibold text-[#525B66]">Casual Leave Balance</p>
              <p className="mt-1 font-mono text-2xl font-bold text-[#0F294A]">
                {employee?.leave_balance_casual ?? 0} days
              </p>
            </div>
            <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5">
              <p className="text-xs font-semibold text-[#525B66]">Sick Leave Balance</p>
              <p className="mt-1 font-mono text-2xl font-bold text-[#0F294A]">
                {employee?.leave_balance_sick ?? 0} days
              </p>
            </div>
            <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5">
              <p className="text-xs font-semibold text-[#525B66]">Earned Leave Balance</p>
              <p className="mt-1 font-mono text-2xl font-bold text-[#0F294A]">
                {employee?.leave_balance_earned ?? 0} days
              </p>
            </div>
          </div>

          <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-3">
            <h3 className="font-serif text-lg font-semibold text-[#0F294A] flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-[#B68F43]" />
              Current Assigned Tasks
            </h3>
            {myTasks.length === 0 ? (
              <p className="text-xs text-[#525B66]">No tasks assigned currently.</p>
            ) : (
              myTasks.slice(0, 4).map((t) => (
                <div
                  key={t.id}
                  className="p-3.5 rounded-xl bg-[#F7F6F1] flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#0F294A]">{t.title}</p>
                    <p className="text-[#525B66]">{t.description}</p>
                  </div>
                  <span className="font-mono font-semibold text-[#0F294A]">
                    {t.status} · Due {t.due_date}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {activeTab === 'attendance' && (
        <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-4 text-xs">
          <h3 className="font-serif text-xl font-semibold text-[#0F294A]">
            My Daily Attendance &amp; Check-In History
          </h3>
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#0F294A]/12 text-[#525B66]">
                <th className="py-2.5 pr-4">Date</th>
                <th className="py-2.5 pr-4">Check-In</th>
                <th className="py-2.5 pr-4">Check-Out</th>
                <th className="py-2.5 pr-4">Status</th>
                <th className="py-2.5">Remarks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#0F294A]/10">
              {myAttendance.map((att) => (
                <tr key={att.id}>
                  <td className="py-2.5 pr-4 font-mono">{att.date}</td>
                  <td className="py-2.5 pr-4 font-mono">{att.check_in_time || '—'}</td>
                  <td className="py-2.5 pr-4 font-mono">{att.check_out_time || '—'}</td>
                  <td className="py-2.5 pr-4 font-semibold text-[#0F294A]">{att.status}</td>
                  <td className="py-2.5 text-[#525B66]">{att.remarks || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'leaves' && (
        <div className="grid gap-6 lg:grid-cols-12 text-xs">
          <form
            onSubmit={handleSubmitLeave}
            className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-3 lg:col-span-5"
          >
            <h3 className="font-serif text-lg font-semibold text-[#0F294A]">Apply for Leave</h3>
            <select
              value={leaveType}
              onChange={(e) => setLeaveType(e.target.value as LeaveApplication['leave_type'])}
              className="w-full px-3 py-2 rounded-lg border border-[#0F294A]/20"
            >
              <option value="Casual">Casual Leave ({employee?.leave_balance_casual ?? 0} left)</option>
              <option value="Sick">Sick Leave ({employee?.leave_balance_sick ?? 0} left)</option>
              <option value="Earned">Earned Leave ({employee?.leave_balance_earned ?? 0} left)</option>
              <option value="Unpaid">Unpaid Leave</option>
            </select>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-semibold text-[#525B66] mb-1">From Date</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#0F294A]/20 font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#525B66] mb-1">To Date</label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#0F294A]/20 font-mono"
                />
              </div>
            </div>
            <div>
              <label className="block font-semibold text-[#525B66] mb-1">Number of Days</label>
              <input
                type="number"
                min={1}
                max={30}
                value={daysCount}
                onChange={(e) => setDaysCount(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-[#0F294A]/20 font-mono"
              />
            </div>
            <textarea
              rows={3}
              required
              placeholder="Reason for leave..."
              value={leaveReason}
              onChange={(e) => setLeaveReason(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#0F294A]/20"
            />
            <button
              type="submit"
              className="w-full px-4 py-2.5 rounded-lg bg-[#0F294A] text-white font-semibold cursor-pointer"
            >
              Submit Leave Request
            </button>
          </form>

          <div className="space-y-3 lg:col-span-7">
            {myLeaves.map((lv) => (
              <div key={lv.id} className="bg-white border border-[#0F294A]/12 rounded-2xl p-4 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#0F294A]">
                    {lv.leave_type} Leave ({lv.days_count} day{lv.days_count > 1 ? 's' : ''})
                  </span>
                  <span
                    className={`font-mono font-bold ${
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
                <p className="font-mono text-[#525B66]">
                  {lv.start_date} to {lv.end_date}
                </p>
                <p className="text-[#1E242B]">{lv.reason}</p>
                {lv.reviewed_by && (
                  <p className="text-[11px] text-[#525B66]">
                    Reviewed by {lv.reviewed_by}: {lv.reviewer_notes}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'tasks' && (
        <div className="space-y-4 text-xs">
          {myTasks.map((t) => (
            <div key={t.id} className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-serif text-lg font-semibold text-[#0F294A]">{t.title}</h3>
                  <p className="text-[#525B66]">{t.description}</p>
                </div>
                <span className="font-mono font-bold text-[#0F294A]">
                  {t.status} · Due {t.due_date}
                </span>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  placeholder="Progress or completion notes..."
                  value={taskNotes[t.id] ?? t.completion_notes}
                  onChange={(e) => setTaskNotes((p) => ({ ...p, [t.id]: e.target.value }))}
                  className="px-3 py-2 rounded-lg border border-[#0F294A]/20"
                />
                <input
                  type="text"
                  placeholder="Proof / attachment reference (e.g. manifest_signed.pdf)"
                  value={taskAttachment[t.id] ?? t.attachment_name}
                  onChange={(e) => setTaskAttachment((p) => ({ ...p, [t.id]: e.target.value }))}
                  className="px-3 py-2 rounded-lg border border-[#0F294A]/20 font-mono"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleUpdateTask(t, 'In Progress')}
                  className="px-3 py-1.5 rounded-lg border border-[#0F294A]/25 font-semibold text-[#0F294A]"
                >
                  Mark In Progress
                </button>
                <button
                  type="button"
                  onClick={() => handleUpdateTask(t, 'Completed')}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-700 font-semibold text-white"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Mark Completed
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'certificates' && (
        <div className="space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-[#0F294A]/12 rounded-2xl p-5">
            <div>
              <h3 className="font-serif text-lg font-semibold text-[#0F294A]">
                Service &amp; Employment Certificates
              </h3>
              <p className="text-[#525B66]">
                Request an official employment verification certificate or print approved records.
              </p>
            </div>
            <button
              type="button"
              onClick={async () => {
                if (!employee) return;
                await issueOrRequestCertificate({
                  certificateType: 'Employee Service',
                  targetKind: 'employee',
                  targetId: employee.id,
                  purpose: 'Official Employment Verification',
                  issueDate: new Date().toISOString().slice(0, 10),
                  actorName: employee.full_name,
                  actorEmail: employee.email,
                  actorRole: 'employee',
                  initialStatus: 'Pending Approval',
                });
                notify('Service certificate request submitted to Principal & Administration.');
              }}
              className="px-4 py-2 rounded-lg bg-[#0F294A] text-white font-semibold"
            >
              Request Service Certificate
            </button>
          </div>

          {myCertificates.map((c) => (
            <div key={c.id} className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono font-bold text-[#0F294A]">{c.certificate_number}</span>
                <span className="font-mono font-semibold">{c.status}</span>
              </div>
              <p className="text-[#1E242B] leading-relaxed">{c.rendered_body}</p>
              {c.status === 'Issued' && (
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#0F294A]/20 font-semibold text-[#0F294A]"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print Certificate
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {activeTab === 'library' && (
        <LibraryManagementModule
          mode="member"
          memberType="employee"
          memberId={employee?.id}
          memberName={employee?.full_name}
          memberCode={employee?.employee_code}
        />
      )}

      {activeTab === 'documents' && (
        <DocumentManagementModule
          role="employee"
          scopedOwnerType="employee"
          scopedOwnerId={employee?.id}
        />
      )}

      {activeTab === 'calendar' && <SchoolCalendarModule role="employee" canEdit={false} />}

      {activeTab === 'notices' && (
        <div className="space-y-3 text-xs">
          {data.announcements
            .filter((a) => a.status === 'published')
            .map((a) => (
              <div key={a.id} className="bg-white border border-[#0F294A]/12 rounded-2xl p-4 space-y-1">
                <p className="font-mono text-[#B68F43]">
                  {a.published_at} · {a.category}
                </p>
                <p className="font-semibold text-[#0F294A] text-sm">{a.title}</p>
                <p className="text-[#525B66]">{a.summary}</p>
              </div>
            ))}
        </div>
      )}
    </PortalLayout>
  );
};
