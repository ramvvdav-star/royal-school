import React from 'react';
import {
  CalendarDays,
  CreditCard,
  Download,
  GraduationCap,
  Inbox,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { AnimatedCounter } from '../../../components/MotionPrimitives';
import { BarChartCard, DonutMetricCard } from '../../../components/PortalCharts';
import { exportCsvReport } from '../../../services/repository';
import type { AdmissionEnquiry, ContactEnquiry, SchoolDatabaseSnapshot } from '../../../types/school';

export const AdminOverviewTab: React.FC<{
  data: SchoolDatabaseSnapshot;
  admissionEnquiries: AdmissionEnquiry[];
  contactEnquiries: ContactEnquiry[];
  onSwitchTab: (tab: string) => void;
}> = ({ data, admissionEnquiries, contactEnquiries, onSwitchTab }) => {
  const totalStudents = data.students.filter((s) => s.is_active).length;
  const totalTeachers = data.teachers.filter((t) => t.is_active).length;
  const totalParents = data.parents.filter((p) => p.is_active).length;
  const pendingEnquiries =
    admissionEnquiries.filter((e) => e.status === 'New').length +
    contactEnquiries.filter((e) => e.status === 'New').length;

  const totalFeesDue = data.feeRecords.reduce(
    (sum, fr) => sum + Math.max(0, fr.amount_due - fr.discount_amount),
    0
  );
  const totalFeesCollected = data.feeRecords.reduce((sum, fr) => sum + fr.amount_paid, 0);
  const totalFeesPending = Math.max(0, totalFeesDue - totalFeesCollected);

  const attendanceCounts = {
    Present: data.attendance.filter((a) => a.status === 'Present').length,
    Absent: data.attendance.filter((a) => a.status === 'Absent').length,
    Late: data.attendance.filter((a) => a.status === 'Late').length,
  };
  const totalAtt = Math.max(
    1,
    attendanceCounts.Present + attendanceCounts.Absent + attendanceCounts.Late
  );
  const attendancePct = Math.round(
    ((attendanceCounts.Present + attendanceCounts.Late) / totalAtt) * 100
  );

  const classStudentCounts = data.classes.map((cls) => ({
    label: cls.name,
    value: data.students.filter((s) => s.class_id === cls.id).length,
    max: Math.max(5, totalStudents),
    displayValue: `${data.students.filter((s) => s.class_id === cls.id).length} students`,
  }));

  const handleExportSummary = () => {
    exportCsvReport(
      'ris-school-erp-summary.csv',
      ['Metric', 'Value'],
      [
        ['School Name', data.settings.school_name],
        ['Active Students', totalStudents],
        ['Active Teachers', totalTeachers],
        ['Linked Parents', totalParents],
        ['Classes', data.classes.length],
        ['Sections', data.sections.length],
        ['Attendance Rate (%)', attendancePct],
        ['Total Fees Collected (INR)', totalFeesCollected],
        ['Pending Fee Balance (INR)', totalFeesPending],
        ['New Enquiries', pendingEnquiries],
      ]
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl font-semibold text-[#0F294A]">
            Executive School Overview
          </h2>
          <p className="text-xs text-[#525B66]">
            Centralized live metrics across Academics, Attendance, Fees, Website CMS &amp;
            Enquiries.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportSummary}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#1B4170] cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Export Summary CSV</span>
        </button>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onSwitchTab('students')}
          className="text-left bg-white border border-[#0F294A]/12 rounded-2xl p-5 hover:border-[#D4AD60] transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#525B66]">
              Students
            </span>
            <Users className="w-4 h-4 text-[#0F294A]" aria-hidden="true" />
          </div>
          <p className="mt-2 text-3xl font-semibold text-[#0F294A]">
            <AnimatedCounter value={totalStudents} />
          </p>
          <p className="mt-1 text-xs text-[#525B66]">
            Across {data.classes.length} classes · {data.sections.length} sections
          </p>
        </button>

        <button
          type="button"
          onClick={() => onSwitchTab('teachers')}
          className="text-left bg-white border border-[#0F294A]/12 rounded-2xl p-5 hover:border-[#D4AD60] transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#525B66]">
              Teachers &amp; Parents
            </span>
            <GraduationCap className="w-4 h-4 text-[#0F294A]" aria-hidden="true" />
          </div>
          <p className="mt-2 text-3xl font-semibold text-[#0F294A]">
            <AnimatedCounter value={totalTeachers} />{' '}
            <span className="text-sm font-sans font-normal text-[#525B66]">
              / {totalParents} parents
            </span>
          </p>
          <p className="mt-1 text-xs text-[#525B66]">Role-scoped access active</p>
        </button>

        <button
          type="button"
          onClick={() => onSwitchTab('fees')}
          className="text-left bg-white border border-[#0F294A]/12 rounded-2xl p-5 hover:border-[#D4AD60] transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#525B66]">
              Fee Collection
            </span>
            <CreditCard className="w-4 h-4 text-[#B68F43]" aria-hidden="true" />
          </div>
          <p className="mt-2 text-3xl font-semibold text-[#0F294A]">
            <AnimatedCounter value={totalFeesCollected} prefix="₹" />
          </p>
          <p className="mt-1 text-xs text-[#525B66] font-mono tabular-nums">
            Pending: ₹{totalFeesPending.toLocaleString('en-IN')}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onSwitchTab('enquiries')}
          className="text-left bg-white border border-[#0F294A]/12 rounded-2xl p-5 hover:border-[#D4AD60] transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#525B66]">
              New Enquiries
            </span>
            <Inbox className="w-4 h-4 text-[#0F294A]" aria-hidden="true" />
          </div>
          <p className="mt-2 text-3xl font-semibold text-[#0F294A]">
            <AnimatedCounter value={pendingEnquiries} />
          </p>
          <p className="mt-1 text-xs text-[#525B66]">
            {admissionEnquiries.length} admission · {contactEnquiries.length} contact
          </p>
        </button>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <DonutMetricCard
          title="Attendance Distribution"
          subtitle="Live records submitted across sections"
          centerValue={`${attendancePct}%`}
          centerLabel="Present + Late"
          segments={[
            { label: 'Present', value: attendanceCounts.Present, color: '#0F294A' },
            { label: 'Late', value: attendanceCounts.Late, color: '#D4AD60' },
            { label: 'Absent', value: attendanceCounts.Absent, color: '#B91C1C' },
          ]}
        />

        <BarChartCard
          title="Enrollment by Class"
          subtitle="Active student distribution across configured classes"
          items={classStudentCounts}
          accentColor="#1B4170"
        />
      </div>

      {/* Upcoming Exams & Events + Audit Log */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-lg font-semibold text-[#0F294A]">
              Examinations &amp; Campus Events
            </h3>
            <CalendarDays className="w-4 h-4 text-[#B68F43]" aria-hidden="true" />
          </div>
          <div className="space-y-3 text-xs">
            {data.examinations.map((ex) => (
              <div
                key={ex.id}
                className="p-3 rounded-xl bg-[#F7F6F1] flex items-center justify-between gap-3"
              >
                <div>
                  <p className="font-semibold text-[#0F294A]">{ex.name}</p>
                  <p className="text-[#525B66] font-mono">
                    {ex.start_date} to {ex.end_date}
                  </p>
                </div>
                <span className="font-semibold text-[#1B4170]">
                  {ex.is_published ? 'Results Published' : 'Scheduled'}
                </span>
              </div>
            ))}
            {data.events.slice(0, 2).map((ev) => (
              <div
                key={ev.id}
                className="p-3 rounded-xl border border-[#0F294A]/10 flex items-center justify-between gap-3"
              >
                <div>
                  <p className="font-semibold text-[#0F294A]">{ev.title}</p>
                  <p className="text-[#525B66]">{ev.category}</p>
                </div>
                <span className="font-mono text-[#525B66]">{ev.event_date}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-lg font-semibold text-[#0F294A]">Recent Audit Logs</h3>
            <ShieldCheck className="w-4 h-4 text-[#0F294A]" aria-hidden="true" />
          </div>
          <div className="space-y-2.5 max-h-64 overflow-y-auto text-xs">
            {data.auditLogs.length === 0 ? (
              <p className="text-[#525B66]">Administrative actions recorded in this session appear here.</p>
            ) : (
              data.auditLogs.slice(0, 12).map((log) => (
                <div
                  key={log.id}
                  className="p-3 rounded-xl bg-[#F7F6F1]/70 border border-[#0F294A]/8 space-y-0.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#0F294A]">{log.action}</span>
                    <span className="font-mono text-[11px] text-[#525B66]">
                      {log.created_at.slice(0, 16).replace('T', ' ')}
                    </span>
                  </div>
                  <p className="text-[#525B66]">{log.details}</p>
                  <p className="text-[11px] font-mono text-[#B68F43]">
                    {log.actor_role} · {log.actor_email}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
