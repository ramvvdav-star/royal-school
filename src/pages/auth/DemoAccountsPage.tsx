import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Briefcase,
  Calculator,
  GraduationCap,
  KeyRound,
  Settings,
  ShieldAlert,
  ShieldCheck,
  UserCog,
  Users,
} from 'lucide-react';
import { SchoolCrest } from '../../components/SchoolCrest';
import { SeoHead } from '../../components/SeoHead';
import { getPortalPathForRole, SAMPLE_PERSONAS, useAuth } from '../../context/AuthContext';
import { useSchoolData } from '../../context/SchoolDataContext';
import type { UserRole } from '../../types/school';

interface DemoRoleSpec {
  role: UserRole;
  title: string;
  scopeSummary: string;
  capabilities: string[];
  icon: React.ComponentType<{ className?: string }>;
}

const DEMO_ROLES: DemoRoleSpec[] = [
  {
    role: 'super_admin',
    title: 'Super Administrator (Command Center)',
    scopeSummary: 'Owner-level Command Center: P&L finance, payroll, security monitor, RBAC matrix & RFID telemetry',
    capabilities: [
      'Exclusive access to Revenue vs Expenses P&L, Payroll approvals & RBAC rule matrix',
      'Monitor failed login attempts, RFID online/offline gates & reset Demo Mode data',
      'Delegate Principal permissions and inspect every school ERP module',
    ],
    icon: ShieldAlert,
  },
  {
    role: 'admin',
    title: 'School Administrator',
    scopeSummary: 'Complete operations across Admissions, Academics, RFID, HR, Transport & CMS',
    capabilities: [
      'Approve admission applications into live Student + Parent + Fee records',
      'Run deterministic Automated Timetable Generator & publish schedules',
      'Manage RFID hardware registry, student card issuance & website CMS preview',
    ],
    icon: ShieldCheck,
  },
  {
    role: 'principal',
    title: 'Principal & Management',
    scopeSummary: 'Executive academic oversight, leave/certificate approvals & RFID gate telemetry',
    capabilities: [
      'Inspect attendance & student fee insights gated by Principal Permissions',
      'Approve or reject staff leave requests and issued certificate drafts',
      'Monitor RFID gate tap activity and institutional audit logs',
    ],
    icon: Briefcase,
  },
  {
    role: 'accountant',
    title: 'School Accountant',
    scopeSummary: 'UPI verification queue, component fees, FIFO receipts, reconciliation & refunds',
    capabilities: [
      'Verify parent UPI payment screenshots & prevent duplicate UTR credits',
      'Configure class-wise fee components, discounts, late fees & offline cash/DD receipts',
      'Reconcile bank CSV imports and generate Excel-safe financial exports',
    ],
    icon: Calculator,
  },
  {
    role: 'teacher',
    title: 'Faculty / Teacher',
    scopeSummary: 'Class attendance marking, homework grading, marks entry & self-service leaves',
    capabilities: [
      'Mark daily attendance alongside automated RFID gate arrival records',
      'Publish homework, upload study materials & submit subject examination marks',
      'Submit and track personal leave requests directly inside the Teacher Portal',
    ],
    icon: GraduationCap,
  },
  {
    role: 'parent',
    title: 'Parent / Guardian',
    scopeSummary: 'Multi-child fee ledger, UPI screenshot upload, RFID gate logs & transport route',
    capabilities: [
      'View component-wise fee balances, submit UPI payment proofs & download receipts',
      'Monitor child attendance alongside live RFID gate Check-In / Check-Out timestamps',
      'Inspect assigned school bus stop, driver contacts & official issued certificates',
    ],
    icon: Users,
  },
  {
    role: 'student',
    title: 'Student',
    scopeSummary: 'Personal timetable, homework submissions, exam marks, RFID & bus route info',
    capabilities: [
      'Review daily class timetable, study resources & submit homework assignments',
      'Check published examination report cards & RFID gate attendance logs',
      'View assigned transport route, stop timing & download issued certificates',
    ],
    icon: BookOpen,
  },
  {
    role: 'librarian',
    title: 'School Librarian',
    scopeSummary: 'Library catalog CRUD, Code128 barcode labels, student/staff circulation & overdue fines',
    capabilities: [
      'Search and manage catalog books with instant SVG barcode labels & scanner lookup',
      'Issue & return books with duplicate-borrow prevention and auto-calculated daily fines',
      'Export CSV library inventory and inspect school calendar circulars',
    ],
    icon: BookOpen,
  },
  {
    role: 'employee',
    title: 'Non-Teaching Staff / Employee',
    scopeSummary: 'HR self-service attendance, leave applications, assigned tasks & service letters',
    capabilities: [
      'Inspect daily staff attendance log and monthly HR status',
      'Submit leave requests (Casual, Medical, Earned) with approval tracking',
      'Update assigned operational tasks & request experience/service certificates',
    ],
    icon: UserCog,
  },
];

export const DemoAccountsPage: React.FC = () => {
  const { data } = useSchoolData();
  const { isSupabaseMode, enterSamplePortal } = useAuth();
  const navigate = useNavigate();

  const handleLaunchDemo = (role: UserRole) => {
    if (isSupabaseMode) return;
    const session = enterSamplePortal(role);
    navigate(getPortalPathForRole(session.role));
  };

  return (
    <div className="min-h-screen bg-[#F7F6F1] text-[#1E242B]">
      <SeoHead
        title={`Demo Accounts Directory | ${data.settings.school_name}`}
        description={`Explore all 9 role-based ERP portals in Demo Mode for ${data.settings.school_name}.`}
      />

      <header className="bg-[#091B33] text-white border-b border-[#D4AD60]/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-wrap items-center justify-between gap-4">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#D4AD60] hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to Website</span>
          </Link>

          <div className="flex items-center gap-4">
            <Link
              to="/config"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F7F6F1]/85 hover:text-white whitespace-nowrap shrink-0"
            >
              <Settings className="w-3.5 h-3.5 text-[#D4AD60]" aria-hidden="true" />
              <span>System Config</span>
            </Link>
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#D4AD60] text-[#091B33] hover:bg-[#e1bd74] transition-colors whitespace-nowrap shrink-0"
            >
              <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Standard Portal Login</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        <section className="bg-white border border-[#0F294A]/12 rounded-2xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-3xl">
            <div className="flex items-center gap-3">
              <SchoolCrest className="w-10 h-10 shrink-0" />
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-[#B68F43]">
                  {isSupabaseMode ? 'Production Mode Active' : 'Demo Mode — Offline-Capable Workspace'}
                </p>
                <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0F294A] text-balance">
                  9-Role ERP, Library &amp; Finance Demo Directory
                </h1>
              </div>
            </div>
            <p className="text-sm text-[#525B66] leading-relaxed">
              {isSupabaseMode
                ? 'Live Supabase Production Mode is connected. One-click Demo Mode personas are strictly locked out in production. Sign in using provisioned school credentials on the Portal Login screen.'
                : 'Select any role below to inspect live state synchronization across Admissions, Accounting, RFID Attendance, Automated Timetabling, HR, Transport, and Certificates. Changes persist in browser IndexedDB without requiring Supabase keys.'}
            </p>
          </div>

          <div className="bg-[#F7F6F1] border border-[#0F294A]/10 rounded-xl p-4 text-xs space-y-1.5 shrink-0 min-w-[260px]">
            <p className="font-semibold text-[#0F294A]">Active Environment Summary</p>
            <p className="text-[#525B66]">
              Mode · <span className="font-mono text-[#0F294A]">{isSupabaseMode ? 'PRODUCTION' : 'DEMO MODE'}</span>
            </p>
            <p className="text-[#525B66]">
              RFID Gate Events · <span className="font-mono tabular-nums text-[#0F294A]">Software Simulated</span>
            </p>
            <p className="text-[#525B66]">
              Persistence · <span className="font-mono text-[#0F294A]">{isSupabaseMode ? 'PostgreSQL + RLS' : 'IndexedDB / Local'}</span>
            </p>
          </div>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {DEMO_ROLES.map((item) => {
            const persona = SAMPLE_PERSONAS[item.role];
            const Icon = item.icon;
            return (
              <article
                key={item.role}
                className="bg-white border border-[#0F294A]/12 rounded-2xl p-6 flex flex-col justify-between gap-5"
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-[#0F294A] text-[#D4AD60] flex items-center justify-center shrink-0">
                        <Icon className="w-5 h-5" aria-hidden="true" />
                      </div>
                      <div>
                        <p className="text-xs text-[#B68F43] font-semibold">
                          Role: <span className="font-mono">{item.role}</span> · {getPortalPathForRole(item.role)}
                        </p>
                        <h2 className="font-serif text-xl font-semibold text-[#0F294A]">
                          {item.title}
                        </h2>
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-[#525B66]">{item.scopeSummary}</p>

                  <div className="pt-3 border-t border-[#0F294A]/10 text-xs space-y-1">
                    <p className="text-[#1E242B]">
                      <strong>Demo Persona:</strong> {persona.fullName}
                    </p>
                    <p className="text-[#525B66] font-mono break-all">
                      {persona.email}
                    </p>
                  </div>

                  <ul className="space-y-1.5 text-xs text-[#525B66]">
                    {item.capabilities.map((cap) => (
                      <li key={cap} className="flex items-start gap-2">
                        <span className="text-[#B68F43] font-semibold" aria-hidden="true">
                          ·
                        </span>
                        <span>{cap}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-3 border-t border-[#0F294A]/10 flex items-center justify-between gap-3">
                  <span className="text-[11px] font-mono text-[#525B66]">
                    Entity: {persona.linkedEntityId}
                  </span>
                  {isSupabaseMode ? (
                    <Link
                      to={`/login?role=${item.role}`}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#1B4170] transition-colors whitespace-nowrap shrink-0"
                    >
                      <span>Sign In via Supabase</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleLaunchDemo(item.role)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#1B4170] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <span>Enter {item.title} Portal</span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#D4AD60]" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </section>
      </main>
    </div>
  );
};
