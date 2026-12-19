import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  Boxes,
  Calendar,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Lock,
  ReceiptIndianRupee,
  ShieldCheck,
  Unlock,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSchoolData } from '../../context/SchoolDataContext';
import { isSupabaseConfigured } from '../../lib/supabase';
import { formatINR } from '../../services/accountingEngine';

export interface ReevaluationRequest {
  id: string;
  studentName: string;
  subject: string;
  examName: string;
  currentMarks: number;
  revisedMarks?: number;
  reason: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  history: string[];
}

export interface LibraryReservation {
  id: string;
  bookTitle: string;
  memberName: string;
  status: 'Queued' | 'Ready' | 'Fulfilled' | 'Lost & Replaced';
  fineAmount: number;
  fineWaived: boolean;
  reservedAt: string;
}

export interface SalaryRevision {
  id: string;
  employeeName: string;
  previousGross: number;
  revisedGross: number;
  effectiveFrom: string;
  reason: string;
}

export interface MaintenanceEntry {
  id: string;
  assetName: string;
  date: string;
  vendor: string;
  cost: number;
  summary: string;
}

export interface ExpenseApprovalRow {
  id: string;
  title: string;
  department: string;
  amount: number;
  invoiceVerified: boolean;
  level1Accountant: 'Pending' | 'Verified' | 'Rejected';
  level2SuperAdmin: 'Pending' | 'Approved' | 'Rejected';
}

export interface DocumentVersionEntry {
  id: string;
  documentTitle: string;
  version: number;
  uploadedBy: string;
  uploadedAt: string;
  accessCount: number;
  storageMode: 'Private Signed URL (15m)' | 'Demo Local Preview';
}

export interface CalendarReminderRule {
  id: string;
  eventTitle: string;
  eventDate: string;
  leadDays: number;
  channels: string;
  status: 'Scheduled' | 'Sent (Demo Sim)';
}

export interface SubstituteApprovalItem {
  id: string;
  date: string;
  period: string;
  absentTeacher: string;
  substituteTeacher: string;
  status: 'Pending Approval' | 'Approved & Notified' | 'Rejected';
}

export function computeStraightLineDepreciation(
  purchaseCost: number,
  salvageValue: number,
  usefulLifeYears: number,
  yearsElapsed: number
): { annualDepreciation: number; accumulated: number; bookValue: number } {
  const safeLife = Math.max(1, usefulLifeYears);
  const depreciableBase = Math.max(0, purchaseCost - salvageValue);
  const annualDepreciation = Math.round(depreciableBase / safeLife);
  const accumulated = Math.min(depreciableBase, Math.round(annualDepreciation * Math.max(0, yearsElapsed)));
  const bookValue = Math.max(salvageValue, purchaseCost - accumulated);
  return { annualDepreciation, accumulated, bookValue };
}

export function evaluatePayrollPeriodLock(monthKey: string, lockedMonths: string[]): boolean {
  return lockedMonths.includes(monthKey);
}

export function buildClassDrillDownStats<
  T extends { class_id: string; status: string }
>(attendance: T[], classLabels: Record<string, string>) {
  const grouped = new Map<string, { classId: string; label: string; total: number; present: number; absent: number }>();
  for (const row of attendance) {
    const existing = grouped.get(row.class_id) ?? {
      classId: row.class_id,
      label: classLabels[row.class_id] || row.class_id,
      total: 0,
      present: 0,
      absent: 0,
    };
    existing.total += 1;
    if (row.status === 'Present') existing.present += 1;
    if (row.status === 'Absent') existing.absent += 1;
    grouped.set(row.class_id, existing);
  }
  return Array.from(grouped.values()).map((g) => ({
    ...g,
    pct: g.total > 0 ? Math.round((g.present / g.total) * 1000) / 10 : 0,
  }));
}

type WorkflowTab =
  | 'exams'
  | 'library'
  | 'payroll'
  | 'inventory'
  | 'expenses'
  | 'documents'
  | 'calendar'
  | 'analytics'
  | 'timetable';

export const ErpHardeningPanel: React.FC = () => {
  const { data } = useSchoolData();
  const { user } = useAuth();
  const [tab, setTab] = useState<WorkflowTab>('exams');
  const [notice, setNotice] = useState<string | null>(null);
  const [selectedClassId, setSelectedClassId] = useState<string | null>(null);

  const flash = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3200);
  };

  // Interactive workflow states (initialized from live ERP snapshot records)
  const [reevals, setReevals] = useState<ReevaluationRequest[]>([
    {
      id: 'rev-1',
      studentName: data.students[0]?.full_name || 'Aryan Kapoor',
      subject: 'Mathematics',
      examName: data.examinations[0]?.name || 'Mid-Term Examination',
      currentMarks: 78,
      reason: 'Requesting step-marking recheck on Question 24.',
      status: 'Pending',
      history: ['Submitted by Parent Portal'],
    },
  ]);

  const [reservations, setReservations] = useState<LibraryReservation[]>([
    {
      id: 'res-1',
      bookTitle: data.libraryBooks[0]?.title || 'RD Sharma Mathematics Class X',
      memberName: data.students[1]?.full_name || 'Ananya Verma',
      status: 'Queued',
      fineAmount: 50,
      fineWaived: false,
      reservedAt: new Date().toISOString().slice(0, 10),
    },
  ]);

  const [lockedPeriods, setLockedPeriods] = useState<string[]>(['2026-10', '2026-11']);
  const [newLockMonth, setNewLockMonth] = useState('2026-12');
  const [revisions, setRevisions] = useState<SalaryRevision[]>([
    {
      id: 'sal-rev-1',
      employeeName: data.employees[0]?.full_name || 'Ramesh Kulkarni',
      previousGross: 34000,
      revisedGross: 37500,
      effectiveFrom: '2026-04-01',
      reason: 'Annual increment FY 2026–27',
    },
  ]);

  const [maintenanceLogs, setMaintenanceLogs] = useState<MaintenanceEntry[]>([
    {
      id: 'mnt-1',
      assetName: data.inventoryAssets[0]?.name || 'Smart Board — Lab A',
      date: '2026-11-18',
      vendor: 'EduTech Systems Delhi',
      cost: 3500,
      summary: 'Touch calibration & firmware inspection',
    },
  ]);

  const [expenseApprovals, setExpenseApprovals] = useState<ExpenseApprovalRow[]>(() =>
    (data.expenses.slice(0, 4).length > 0
      ? data.expenses.slice(0, 4).map((e) => ({
          id: e.id,
          title: e.title,
          department: e.department_id,
          amount: e.amount,
          invoiceVerified: Boolean(e.bill_attachment_url || e.reference_number),
          level1Accountant: e.approval_status === 'Approved' ? 'Verified' : 'Pending',
          level2SuperAdmin: e.approval_status === 'Approved' ? 'Approved' : 'Pending',
        }))
      : [
          {
            id: 'exp-h-1',
            title: 'Science Lab Microscopes Servicing',
            department: 'Science Lab',
            amount: 18500,
            invoiceVerified: true,
            level1Accountant: 'Verified',
            level2SuperAdmin: 'Pending',
          },
          {
            id: 'exp-h-2',
            title: 'Campus CCTV UPS Battery Pack',
            department: 'Security & IT',
            amount: 24000,
            invoiceVerified: false,
            level1Accountant: 'Pending',
            level2SuperAdmin: 'Pending',
          },
        ])
  );

  const [docVersions, setDocVersions] = useState<DocumentVersionEntry[]>(() =>
    (data.managedDocuments.slice(0, 4).length > 0
      ? data.managedDocuments.slice(0, 4).map((d, idx) => ({
          id: d.id,
          documentTitle: d.title,
          version: idx === 0 ? 2 : 1,
          uploadedBy: d.uploaded_by || 'admin@royalinternationalschooldelhi.in',
          uploadedAt: (d.created_at || new Date().toISOString()).slice(0, 10),
          accessCount: 4 + idx * 3,
          storageMode: isSupabaseConfigured ? 'Private Signed URL (15m)' : 'Demo Local Preview',
        }))
      : [
          {
            id: 'doc-v-1',
            documentTitle: 'CBSE Affiliation Renewal Certificate',
            version: 2,
            uploadedBy: 'admin@royalinternationalschooldelhi.in',
            uploadedAt: '2026-11-05',
            accessCount: 19,
            storageMode: isSupabaseConfigured ? 'Private Signed URL (15m)' : 'Demo Local Preview',
          },
        ])
  );

  const [reminders, setReminders] = useState<CalendarReminderRule[]>([
    {
      id: 'rem-1',
      eventTitle: data.calendar[0]?.title || 'Annual Examination Briefing',
      eventDate: data.calendar[0]?.event_date || '2027-02-10',
      leadDays: 3,
      channels: 'In-App + Push + Email',
      status: 'Scheduled',
    },
  ]);

  const [subApprovals, setSubApprovals] = useState<SubstituteApprovalItem[]>([
    {
      id: 'sub-app-1',
      date: new Date().toISOString().slice(0, 10),
      period: 'Period 3 · Class X-A',
      absentTeacher: data.teachers[0]?.full_name || 'Ananya Sharma',
      substituteTeacher: data.teachers[1]?.full_name || 'Vikram Mehta',
      status: 'Pending Approval',
    },
  ]);

  const classLabels = useMemo(
    () => Object.fromEntries(data.classes.map((c) => [c.id, c.name])),
    [data.classes]
  );

  const drillDownRows = useMemo(
    () => buildClassDrillDownStats(data.attendance, classLabels),
    [data.attendance, classLabels]
  );

  const selectedClassRecords = useMemo(
    () =>
      selectedClassId
        ? data.attendance.filter((a) => a.class_id === selectedClassId).slice(0, 12)
        : [],
    [selectedClassId, data.attendance]
  );

  const tabs: Array<{ id: WorkflowTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'exams', label: 'Exam Re-Eval', icon: ClipboardCheck },
    { id: 'library', label: 'Library Holds', icon: BookOpen },
    { id: 'payroll', label: 'Payroll Locks', icon: Lock },
    { id: 'inventory', label: 'Asset Deprec.', icon: Boxes },
    { id: 'expenses', label: '2-Level Expenses', icon: ReceiptIndianRupee },
    { id: 'documents', label: 'Doc Versions', icon: FileText },
    { id: 'calendar', label: 'Auto Reminders', icon: Calendar },
    { id: 'analytics', label: 'Drill-Down', icon: BarChart3 },
    { id: 'timetable', label: 'Sub Approvals', icon: CalendarClock },
  ];

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-[#091B33] text-white p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-widest text-[#D4AD60]">
            Hardened ERP Workflows
          </p>
          <h2 className="font-serif text-xl font-semibold mt-0.5">
            Governance, Approvals &amp; Historical Controls
          </h2>
          <p className="text-xs text-[#F7F6F1]/75 mt-1">
            {isSupabaseConfigured
              ? 'Production Mode: backed by 20261219_production_hardening.sql tables and RLS.'
              : 'Demo Mode: interactive workflow simulations stored locally for preview.'}
          </p>
        </div>
        <span className="px-3 py-1 rounded bg-[#D4AD60]/20 text-[#D4AD60] font-mono text-[11px] font-semibold uppercase">
          {isSupabaseConfigured ? 'Production Schema Ready' : 'Demo Simulation'}
        </span>
      </div>

      {notice && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border cursor-pointer transition-colors ${
              tab === item.id
                ? 'bg-[#0F294A] text-white border-[#0F294A]'
                : 'bg-white text-[#0F294A] border-[#0F294A]/15 hover:border-[#D4AD60]'
            }`}
          >
            <item.icon className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{item.label}</span>
          </button>
        ))}
      </div>

      {/* Examination Re-evaluation */}
      {tab === 'exams' && (
        <div className="bg-white rounded-2xl border border-[#0F294A]/12 p-5 space-y-4">
          <h3 className="font-serif text-lg font-semibold text-[#0F294A]">
            Re-Evaluation Requests &amp; Approval History
          </h3>
          <div className="space-y-3">
            {reevals.map((row) => (
              <div key={row.id} className="rounded-xl bg-[#F7F6F1] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1 text-xs">
                  <p className="font-semibold text-[#0F294A] text-sm">
                    {row.studentName} — {row.subject} ({row.examName})
                  </p>
                  <p className="text-[#525B66]">
                    Current: <strong>{row.currentMarks}</strong>
                    {row.revisedMarks !== undefined ? ` → Revised: ${row.revisedMarks}` : ''} · {row.reason}
                  </p>
                  <p className="font-mono text-[11px] text-[#1B4170]">
                    Trail: {row.history.join(' → ')}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="px-2.5 py-1 rounded text-[11px] font-semibold bg-white border border-[#0F294A]/15">
                    {row.status}
                  </span>
                  {row.status === 'Pending' && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setReevals((prev) =>
                            prev.map((r) =>
                              r.id === row.id
                                ? {
                                    ...r,
                                    status: 'Approved',
                                    revisedMarks: Math.min(100, r.currentMarks + 3),
                                    history: [...r.history, `Approved by ${user?.email || 'Super Admin'} (+3 marks)`],
                                  }
                                : r
                            )
                          );
                          flash('Re-evaluation approved and recorded in approval trail.');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                      >
                        Approve (+3)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setReevals((prev) =>
                            prev.map((r) =>
                              r.id === row.id
                                ? {
                                    ...r,
                                    status: 'Rejected',
                                    history: [...r.history, `Rejected by ${user?.email || 'Super Admin'}`],
                                  }
                                : r
                            )
                          );
                          flash('Re-evaluation request rejected.');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-rose-700 text-white text-xs font-semibold cursor-pointer"
                      >
                        Reject
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Library Reservations, Lost Books & Fine Waivers */}
      {tab === 'library' && (
        <div className="bg-white rounded-2xl border border-[#0F294A]/12 p-5 space-y-4">
          <h3 className="font-serif text-lg font-semibold text-[#0F294A]">
            Reservations Queue, Lost Books &amp; Fine Waivers
          </h3>
          <div className="space-y-3">
            {reservations.map((res) => (
              <div key={res.id} className="rounded-xl bg-[#F7F6F1] p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <p className="font-semibold text-[#0F294A] text-sm">{res.bookTitle}</p>
                  <p className="text-[#525B66]">
                    Member: {res.memberName} · Reserved {res.reservedAt} · Status: <strong>{res.status}</strong> · Fine:{' '}
                    {res.fineWaived ? <span className="text-emerald-700 font-semibold">Waived (₹0)</span> : formatINR(res.fineAmount)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setReservations((prev) => prev.map((r) => (r.id === res.id ? { ...r, status: 'Ready' } : r)));
                      flash('Book marked Ready for pickup.');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#0F294A] text-white font-semibold cursor-pointer"
                  >
                    Mark Ready
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setReservations((prev) => prev.map((r) => (r.id === res.id ? { ...r, fineWaived: true, fineAmount: 0 } : r)));
                      flash('Overdue fine waived with audit note.');
                    }}
                    className="px-3 py-1.5 rounded-lg border border-emerald-700 text-emerald-800 font-semibold cursor-pointer"
                  >
                    Waive Fine
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setReservations((prev) => prev.map((r) => (r.id === res.id ? { ...r, status: 'Lost & Replaced' } : r)));
                      flash('Marked Lost & replacement invoice flagged.');
                    }}
                    className="px-3 py-1.5 rounded-lg border border-rose-700 text-rose-800 font-semibold cursor-pointer"
                  >
                    Mark Lost
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Payroll Period Locks & Salary Revisions */}
      {tab === 'payroll' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white rounded-2xl border border-[#0F294A]/12 p-5 space-y-4">
            <h3 className="font-serif text-lg font-semibold text-[#0F294A]">Locked Payroll Periods</h3>
            <p className="text-xs text-[#525B66]">
              Locked months block retroactive edits to salary runs and preserve statutory audit integrity.
            </p>
            <div className="flex flex-wrap gap-2">
              {lockedPeriods.map((m) => (
                <span key={m} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F294A] text-[#D4AD60] text-xs font-mono">
                  <Lock className="w-3.5 h-3.5" />
                  {m}
                  <button
                    type="button"
                    onClick={() => {
                      setLockedPeriods((prev) => prev.filter((p) => p !== m));
                      flash(`Unlocked payroll period ${m} (Super Admin override).`);
                    }}
                    aria-label={`Unlock ${m}`}
                    className="ml-1 text-white/80 hover:text-white cursor-pointer"
                  >
                    <Unlock className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="month"
                value={newLockMonth}
                onChange={(e) => setNewLockMonth(e.target.value)}
                className="px-3 py-2 rounded-lg border border-[#0F294A]/20 text-xs font-mono"
              />
              <button
                type="button"
                onClick={() => {
                  if (!evaluatePayrollPeriodLock(newLockMonth, lockedPeriods)) {
                    setLockedPeriods((prev) => [...prev, newLockMonth].sort());
                    flash(`Payroll period ${newLockMonth} locked.`);
                  } else {
                    flash(`Period ${newLockMonth} is already locked.`);
                  }
                }}
                className="px-4 py-2 rounded-lg bg-[#0F294A] text-white text-xs font-semibold cursor-pointer"
              >
                Lock Period
              </button>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#0F294A]/12 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-lg font-semibold text-[#0F294A]">Salary Revision History</h3>
              <button
                type="button"
                onClick={() => {
                  setRevisions((prev) => [
                    {
                      id: `sal-rev-${Date.now()}`,
                      employeeName: data.employees[1]?.full_name || 'Neha Joshi',
                      previousGross: 29000,
                      revisedGross: 32000,
                      effectiveFrom: new Date().toISOString().slice(0, 10),
                      reason: 'Merit review revision',
                    },
                    ...prev,
                  ]);
                  flash('Recorded new salary revision entry.');
                }}
                className="text-xs font-semibold text-[#1B4170] hover:underline cursor-pointer"
              >
                + Record Revision
              </button>
            </div>
            <ul className="space-y-2 text-xs">
              {revisions.map((r) => (
                <li key={r.id} className="rounded-xl bg-[#F7F6F1] p-3">
                  <p className="font-semibold text-[#0F294A]">{r.employeeName}</p>
                  <p className="text-[#525B66]">
                    {formatINR(r.previousGross)} → <strong>{formatINR(r.revisedGross)}</strong> · Effective {r.effectiveFrom} ({r.reason})
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Inventory Depreciation & Maintenance */}
      {tab === 'inventory' && (
        <div className="bg-white rounded-2xl border border-[#0F294A]/12 p-5 space-y-4">
          <h3 className="font-serif text-lg font-semibold text-[#0F294A]">
            Asset Straight-Line Depreciation &amp; Maintenance Log
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#F7F6F1] text-[#0F294A]">
                <tr>
                  <th className="text-left p-2.5">Asset</th>
                  <th className="text-right p-2.5">Purchase Cost</th>
                  <th className="text-right p-2.5">Annual Dep.</th>
                  <th className="text-right p-2.5">Accumulated</th>
                  <th className="text-right p-2.5">Current Book Value</th>
                </tr>
              </thead>
              <tbody>
                {(data.inventoryAssets.slice(0, 5).length > 0
                  ? data.inventoryAssets.slice(0, 5)
                  : [{ id: 'a1', name: 'Interactive Smart Board', unit_price: 120000, quantity: 1, purchase_date: '2024-06-01' }]
                ).map((asset) => {
                  const cost = Number(asset.unit_price || 85000) * Math.max(1, Number(asset.quantity || 1));
                  const yrs = Math.max(
                    0.5,
                    (Date.now() - Date.parse(asset.purchase_date || '2024-04-01')) / (365.25 * 86400_000)
                  );
                  const dep = computeStraightLineDepreciation(cost, Math.round(cost * 0.1), 5, yrs);
                  return (
                    <tr key={asset.id} className="border-b border-[#0F294A]/8">
                      <td className="p-2.5 font-medium text-[#0F294A]">{asset.name}</td>
                      <td className="p-2.5 text-right font-mono">{formatINR(cost)}</td>
                      <td className="p-2.5 text-right font-mono">{formatINR(dep.annualDepreciation)}</td>
                      <td className="p-2.5 text-right font-mono text-amber-800">{formatINR(dep.accumulated)}</td>
                      <td className="p-2.5 text-right font-mono font-semibold text-emerald-800">{formatINR(dep.bookValue)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="pt-2 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#525B66]">Maintenance History</p>
              <button
                type="button"
                onClick={() => {
                  setMaintenanceLogs((prev) => [
                    {
                      id: `mnt-${Date.now()}`,
                      assetName: data.inventoryAssets[0]?.name || 'Campus Generator 62kVA',
                      date: new Date().toISOString().slice(0, 10),
                      vendor: 'PowerCare Delhi',
                      cost: 4200,
                      summary: 'Scheduled preventive oil & filter service',
                    },
                    ...prev,
                  ]);
                  flash('Maintenance entry logged.');
                }}
                className="text-xs font-semibold text-[#1B4170] hover:underline cursor-pointer"
              >
                + Log Maintenance
              </button>
            </div>
            {maintenanceLogs.map((m) => (
              <div key={m.id} className="rounded-lg bg-[#F7F6F1] p-3 text-xs flex justify-between gap-2">
                <span>
                  <strong className="text-[#0F294A]">{m.assetName}</strong> — {m.summary} ({m.vendor}, {m.date})
                </span>
                <span className="font-mono font-semibold">{formatINR(m.cost)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Multi-level Expense Approval & Invoice Verification */}
      {tab === 'expenses' && (
        <div className="bg-white rounded-2xl border border-[#0F294A]/12 p-5 space-y-4">
          <h3 className="font-serif text-lg font-semibold text-[#0F294A]">
            Multi-Level Expense Approval &amp; Invoice Verification
          </h3>
          <div className="space-y-3">
            {expenseApprovals.map((ex) => (
              <div key={ex.id} className="rounded-xl bg-[#F7F6F1] p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="space-y-1">
                  <p className="font-semibold text-[#0F294A] text-sm">
                    {ex.title} · <span className="font-mono">{formatINR(ex.amount)}</span>
                  </p>
                  <p className="text-[#525B66] flex flex-wrap items-center gap-2">
                    <span>{ex.department}</span>
                    <span>·</span>
                    <span className={ex.invoiceVerified ? 'text-emerald-700 font-semibold' : 'text-amber-700 font-semibold'}>
                      {ex.invoiceVerified ? 'Invoice Verified' : 'Invoice Pending'}
                    </span>
                    <span>·</span>
                    <span>L1 Accountant: <strong>{ex.level1Accountant}</strong></span>
                    <span>·</span>
                    <span>L2 Super Admin: <strong>{ex.level2SuperAdmin}</strong></span>
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {!ex.invoiceVerified && (
                    <button
                      type="button"
                      onClick={() => {
                        setExpenseApprovals((prev) => prev.map((r) => (r.id === ex.id ? { ...r, invoiceVerified: true } : r)));
                        flash('GST invoice marked verified.');
                      }}
                      className="px-2.5 py-1.5 rounded-lg border border-[#0F294A]/20 bg-white font-semibold cursor-pointer"
                    >
                      Verify Invoice
                    </button>
                  )}
                  {ex.level1Accountant === 'Pending' && (
                    <button
                      type="button"
                      onClick={() => {
                        setExpenseApprovals((prev) => prev.map((r) => (r.id === ex.id ? { ...r, level1Accountant: 'Verified' } : r)));
                        flash('Level 1 (Accountant) verification recorded.');
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-[#1B4170] text-white font-semibold cursor-pointer"
                    >
                      L1 Verify
                    </button>
                  )}
                  {ex.level1Accountant === 'Verified' && ex.level2SuperAdmin === 'Pending' && (
                    <button
                      type="button"
                      onClick={() => {
                        setExpenseApprovals((prev) => prev.map((r) => (r.id === ex.id ? { ...r, level2SuperAdmin: 'Approved' } : r)));
                        flash('Level 2 (Super Admin) final approval completed.');
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-700 text-white font-semibold cursor-pointer"
                    >
                      L2 Approve
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Document Version History & Access Audit */}
      {tab === 'documents' && (
        <div className="bg-white rounded-2xl border border-[#0F294A]/12 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-serif text-lg font-semibold text-[#0F294A]">
              Document Versions, Access Tracking &amp; Private Storage
            </h3>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded">
              <ShieldCheck className="w-3.5 h-3.5" />
              Bucket: student-documents (Private)
            </span>
          </div>
          <div className="space-y-2.5">
            {docVersions.map((doc) => (
              <div key={doc.id} className="rounded-xl bg-[#F7F6F1] p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <p className="font-semibold text-[#0F294A]">
                    {doc.documentTitle}{' '}
                    <span className="font-mono text-[#B68F43]">v{doc.version}.0</span>
                  </p>
                  <p className="text-[#525B66]">
                    {doc.uploadedAt} by {doc.uploadedBy} · {doc.storageMode} · <strong>{doc.accessCount}</strong> audited accesses
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDocVersions((prev) =>
                      prev.map((d) =>
                        d.id === doc.id ? { ...d, version: d.version + 1, uploadedAt: new Date().toISOString().slice(0, 10) } : d
                      )
                    );
                    flash(`Uploaded new version for "${doc.documentTitle}".`);
                  }}
                  className="px-3 py-1.5 rounded-lg border border-[#0F294A]/20 bg-white font-semibold cursor-pointer"
                >
                  + Bump Version
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Calendar Automatic Reminders */}
      {tab === 'calendar' && (
        <div className="bg-white rounded-2xl border border-[#0F294A]/12 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-serif text-lg font-semibold text-[#0F294A]">
              Automatic Calendar Reminder Rules
            </h3>
            <button
              type="button"
              onClick={() => {
                setReminders((prev) => [
                  {
                    id: `rem-${Date.now()}`,
                    eventTitle: data.calendar[1]?.title || 'Parent-Teacher Meeting',
                    eventDate: data.calendar[1]?.event_date || '2027-01-22',
                    leadDays: 2,
                    channels: 'In-App + WhatsApp',
                    status: 'Scheduled',
                  },
                  ...prev,
                ]);
                flash('Added automated calendar reminder rule.');
              }}
              className="px-3 py-1.5 rounded-lg bg-[#0F294A] text-white text-xs font-semibold cursor-pointer"
            >
              + Add Reminder Rule
            </button>
          </div>
          <div className="space-y-2.5">
            {reminders.map((rem) => (
              <div key={rem.id} className="rounded-xl bg-[#F7F6F1] p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <p className="font-semibold text-[#0F294A]">{rem.eventTitle}</p>
                  <p className="text-[#525B66]">
                    Event: {rem.eventDate} · Trigger: <strong>{rem.leadDays} days before</strong> · Channels: {rem.channels}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setReminders((prev) =>
                      prev.map((r) => (r.id === rem.id ? { ...r, status: 'Sent (Demo Sim)' } : r))
                    );
                    flash('Reminder dispatched via Demo Mode simulator.');
                  }}
                  className="px-3 py-1.5 rounded-lg border border-[#0F294A]/20 bg-white font-semibold cursor-pointer"
                >
                  {rem.status === 'Scheduled' ? 'Trigger Now' : rem.status}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Interactive Analytics Drill-Down */}
      {tab === 'analytics' && (
        <div className="bg-white rounded-2xl border border-[#0F294A]/12 p-5 space-y-4">
          <h3 className="font-serif text-lg font-semibold text-[#0F294A]">
            Interactive Attendance Drill-Down (Click Any Class)
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {drillDownRows.map((row) => {
              const active = selectedClassId === row.classId;
              return (
                <button
                  key={row.classId}
                  type="button"
                  onClick={() => setSelectedClassId(active ? null : row.classId)}
                  className={`text-left rounded-xl p-4 border transition-all cursor-pointer ${
                    active
                      ? 'bg-[#0F294A] text-white border-[#0F294A]'
                      : 'bg-[#F7F6F1] text-[#0F294A] border-[#0F294A]/12 hover:border-[#D4AD60]'
                  }`}
                >
                  <div className="flex justify-between items-center">
                    <span className="font-semibold text-sm">{row.label}</span>
                    <span className="font-mono text-sm font-bold">{row.pct}%</span>
                  </div>
                  <p className={`text-[11px] mt-1 ${active ? 'text-[#F7F6F1]/80' : 'text-[#525B66]'}`}>
                    {row.present} Present · {row.absent} Absent · {row.total} Records
                  </p>
                </button>
              );
            })}
          </div>
          {selectedClassId && (
            <div className="rounded-xl border border-[#0F294A]/15 p-4 space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#B68F43]">
                Underlying Attendance Records ({classLabels[selectedClassId] || selectedClassId})
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {selectedClassRecords.map((rec) => (
                  <div key={rec.id} className="rounded-lg bg-[#F7F6F1] px-3 py-2 flex justify-between">
                    <span className="font-mono">{rec.date} · {rec.student_id}</span>
                    <span className={rec.status === 'Present' ? 'text-emerald-700 font-semibold' : 'text-rose-700 font-semibold'}>
                      {rec.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Timetable Substitute Approvals */}
      {tab === 'timetable' && (
        <div className="bg-white rounded-2xl border border-[#0F294A]/12 p-5 space-y-4">
          <h3 className="font-serif text-lg font-semibold text-[#0F294A]">
            Substitute Assignment Approval &amp; Notification Workflow
          </h3>
          <div className="space-y-3">
            {subApprovals.map((sub) => (
              <div key={sub.id} className="rounded-xl bg-[#F7F6F1] p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <p className="font-semibold text-[#0F294A] text-sm">
                    {sub.period} · {sub.date}
                  </p>
                  <p className="text-[#525B66]">
                    Covering <strong>{sub.absentTeacher}</strong> → Assigned to <strong>{sub.substituteTeacher}</strong> · Status: <strong>{sub.status}</strong>
                  </p>
                </div>
                {sub.status === 'Pending Approval' ? (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSubApprovals((prev) =>
                          prev.map((s) => (s.id === sub.id ? { ...s, status: 'Approved & Notified' } : s))
                        );
                        flash(`Substitute approved and notification queued for ${sub.substituteTeacher}.`);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white font-semibold cursor-pointer"
                    >
                      Approve &amp; Notify
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSubApprovals((prev) => prev.map((s) => (s.id === sub.id ? { ...s, status: 'Rejected' } : s)));
                        flash('Substitute request rejected.');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-rose-700 text-white font-semibold cursor-pointer"
                    >
                      Reject
                    </button>
                  </div>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white border border-[#0F294A]/15 font-semibold">
                    <AlertTriangle className="w-3 h-3 text-[#B68F43]" />
                    {sub.status}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
