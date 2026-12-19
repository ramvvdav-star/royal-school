import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Cpu,
  Database,
  Gauge,
  KeyRound,
  Server,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { SchoolCrest } from '../../components/SchoolCrest';
import { SeoHead } from '../../components/SeoHead';
import { useAuth } from '../../context/AuthContext';
import { useSchoolData } from '../../context/SchoolDataContext';
import type { RfidCard, StudentRecord } from '../../types/school';

interface BenchmarkResult {
  totalGenerated: number;
  matchedCount: number;
  pagedCount: number;
  generationMs: number;
  filterAndSliceMs: number;
  measuredAt: string;
}

export const SystemConfigPage: React.FC = () => {
  const { data } = useSchoolData();
  const { isSupabaseMode } = useAuth();
  const isDemoMode = !isSupabaseMode;
  const [benchmark, setBenchmark] = useState<BenchmarkResult | null>(null);
  const [queryText, setQueryText] = useState('Aarav');

  const hasSupabaseUrl = Boolean(import.meta.env.VITE_SUPABASE_URL);
  const hasSupabaseAnonKey = Boolean(import.meta.env.VITE_SUPABASE_ANON_KEY);
  const hasSiteUrl = Boolean(import.meta.env.VITE_SITE_URL);

  const runScaleBenchmark = () => {
    const t0 = performance.now();
    const syntheticStudents: StudentRecord[] = [];
    const syntheticCards: RfidCard[] = [];
    const classIds = data.classes.map((c) => c.id);
    const secIds = data.sections.map((s) => s.id);
    const sampleFirstNames = [
      'Aarav',
      'Ananya',
      'Vihaan',
      'Ishita',
      'Reyansh',
      'Diya',
      'Kabir',
      'Meera',
      'Arjun',
      'Saanvi',
    ];
    const sampleLastNames = ['Sharma', 'Verma', 'Kapoor', 'Malhotra', 'Gupta', 'Yadav', 'Nair', 'Singh'];

    for (let i = 1; i <= 1500; i += 1) {
      const f = sampleFirstNames[i % sampleFirstNames.length];
      const l = sampleLastNames[(i * 3) % sampleLastNames.length];
      const stuId = `bench-stu-${i}`;
      syntheticStudents.push({
        id: stuId,
        user_id: null,
        admission_number: `RIS-2026-${String(1000 + i)}`,
        full_name: `${f} ${l} #${i}`,
        date_of_birth: '2012-04-12',
        gender: i % 2 === 0 ? 'Male' : 'Female',
        class_id: classIds[i % Math.max(classIds.length, 1)] || 'cls-10',
        section_id: secIds[i % Math.max(secIds.length, 1)] || 'sec-10a',
        roll_number: String((i % 45) + 1),
        guardian_name: `Parent of ${f} ${i}`,
        phone: `98991${String(10000 + i).slice(-5)}`,
        email: `student${i}@royalinternationalschooldelhi.in`,
        address: 'Kotla Vihar Phase II, New Delhi',
        blood_group: 'O+',
        photo_url: '',
        documents: [],
        is_active: true,
        is_sample: true,
        created_at: '2026-04-01',
      });
      syntheticCards.push({
        id: `bench-card-${i}`,
        card_uid: `RFID-${String(100000 + i)}`,
        student_id: stuId,
        status: 'Active',
        issued_at: '2026-04-01',
        deactivated_at: '',
        replaced_by_card_id: null,
        notes: 'Benchmark synthetic card',
      });
    }
    const t1 = performance.now();

    const q = queryText.trim().toLowerCase();
    const cardMap = new Map(syntheticCards.map((c) => [c.student_id, c.card_uid]));
    const filtered = syntheticStudents.filter((stu) => {
      const uid = cardMap.get(stu.id) || '';
      return (
        !q ||
        stu.full_name.toLowerCase().includes(q) ||
        stu.admission_number.toLowerCase().includes(q) ||
        uid.toLowerCase().includes(q)
      );
    });
    const paged = filtered.slice(0, 25);
    const t2 = performance.now();

    setBenchmark({
      totalGenerated: syntheticStudents.length,
      matchedCount: filtered.length,
      pagedCount: paged.length,
      generationMs: Number((t1 - t0).toFixed(2)),
      filterAndSliceMs: Number((t2 - t1).toFixed(2)),
      measuredAt: new Date().toLocaleTimeString('en-IN'),
    });
  };

  return (
    <div className="min-h-screen bg-[#F7F6F1] text-[#1E242B]">
      <SeoHead
        title={`System Config & Production Readiness | ${data.settings.school_name}`}
        description={`Inspect Demo Mode vs Production Mode configuration, SQL migrations, hardware adapters, and 1,500-student benchmark for ${data.settings.school_name}.`}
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
              to="/demo-accounts"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F7F6F1]/85 hover:text-white whitespace-nowrap shrink-0"
            >
              <Users className="w-3.5 h-3.5 text-[#D4AD60]" aria-hidden="true" />
              <span>Demo Accounts</span>
            </Link>
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#D4AD60] text-[#091B33] hover:bg-[#e1bd74] transition-colors whitespace-nowrap shrink-0"
            >
              <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Portal Login</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        {/* Header Card */}
        <section className="bg-white border border-[#0F294A]/12 rounded-2xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-3xl">
            <div className="flex items-center gap-3">
              <SchoolCrest className="w-10 h-10 shrink-0" />
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-[#B68F43]">
                  Architecture &amp; Deployment Console
                </p>
                <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0F294A]">
                  Production Readiness &amp; System Configuration
                </h1>
              </div>
            </div>
            <p className="text-sm text-[#525B66]">
              Transparent runtime diagnostics comparing offline-capable Demo Mode against live
              Supabase PostgreSQL, RLS, Storage, Hardware Webhooks, and 1,500-student scaling.
            </p>
          </div>

          <div className="bg-[#0F294A] text-white rounded-xl p-5 min-w-[260px] space-y-1">
            <p className="text-xs text-[#D4AD60] font-semibold uppercase tracking-wider">
              Runtime Mode
            </p>
            <p className="font-serif text-xl font-semibold">
              {isDemoMode ? 'Demo Mode Active' : 'Production Mode Active'}
            </p>
            <p className="text-xs text-[#F7F6F1]/75">
              {isDemoMode
                ? 'IndexedDB persistence · Hardware & webhooks simulated'
                : 'Connected to Supabase PostgreSQL & Auth'}
            </p>
          </div>
        </section>

        {/* Environment & Migration Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Env Variables */}
          <section className="bg-white border border-[#0F294A]/12 rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2 text-[#0F294A]">
              <Server className="w-5 h-5 text-[#B68F43]" aria-hidden="true" />
              <h2 className="font-serif text-xl font-semibold">Environment Variables Check</h2>
            </div>
            <p className="text-xs text-[#525B66]">
              Presence-only verification. Actual secret values are never exposed or displayed in the
              frontend bundle.
            </p>
            <div className="divide-y divide-[#0F294A]/10 text-xs">
              <div className="py-3 flex items-center justify-between gap-4">
                <div>
                  <p className="font-mono font-semibold text-[#0F294A]">VITE_SUPABASE_URL</p>
                  <p className="text-[#525B66]">Required to switch from Demo Mode to Production Mode</p>
                </div>
                <span className="font-mono font-semibold text-[#0F294A]">
                  {hasSupabaseUrl ? 'Configured' : 'Not Set (Demo Mode)'}
                </span>
              </div>
              <div className="py-3 flex items-center justify-between gap-4">
                <div>
                  <p className="font-mono font-semibold text-[#0F294A]">VITE_SUPABASE_ANON_KEY</p>
                  <p className="text-[#525B66]">Public anon client key protected by Postgres RLS</p>
                </div>
                <span className="font-mono font-semibold text-[#0F294A]">
                  {hasSupabaseAnonKey ? 'Configured' : 'Not Set (Demo Mode)'}
                </span>
              </div>
              <div className="py-3 flex items-center justify-between gap-4">
                <div>
                  <p className="font-mono font-semibold text-[#0F294A]">VITE_SITE_URL</p>
                  <p className="text-[#525B66]">Canonical institution origin for metadata &amp; links</p>
                </div>
                <span className="font-mono font-semibold text-[#0F294A]">
                  {hasSiteUrl ? 'Configured' : 'Default Local Origin'}
                </span>
              </div>
              <div className="py-3 flex items-center justify-between gap-4">
                <div>
                  <p className="font-mono font-semibold text-[#0F294A]">SUPABASE_SERVICE_ROLE_KEY</p>
                  <p className="text-[#525B66]">Server/Edge Function only — strictly prohibited in client code</p>
                </div>
                <span className="font-mono font-semibold text-emerald-800">
                  Excluded From Browser
                </span>
              </div>
            </div>
          </section>

          {/* SQL Migration Sequence */}
          <section className="bg-white border border-[#0F294A]/12 rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2 text-[#0F294A]">
              <Database className="w-5 h-5 text-[#B68F43]" aria-hidden="true" />
              <h2 className="font-serif text-xl font-semibold">
                Supabase Migration Sequence &amp; Buckets
              </h2>
            </div>
            <ol className="space-y-2.5 text-xs text-[#1E242B]">
              <li className="p-3 rounded-xl bg-[#F7F6F1] space-y-0.5">
                <p className="font-mono font-semibold text-[#0F294A]">
                  01. supabase/schema.sql
                </p>
                <p className="text-[#525B66]">
                  Core website CMS, profiles, classes, students, teachers, parents, attendance,
                  homework, exams &amp; initial RLS policies.
                </p>
              </li>
              <li className="p-3 rounded-xl bg-[#F7F6F1] space-y-0.5">
                <p className="font-mono font-semibold text-[#0F294A]">
                  02. supabase/migrations/20261213_accounting_fee_system.sql
                </p>
                <p className="text-[#525B66]">
                  Component fee categories, UPI verification queue, duplicate TXN/UTR unique indexes,
                  FIFO receipts, bank reconciliation &amp; accounting audit logs.
                </p>
              </li>
              <li className="p-3 rounded-xl bg-[#F7F6F1] space-y-0.5">
                <p className="font-mono font-semibold text-[#0F294A]">
                  03. supabase/migrations/20261217_erp_rfid_hr_transport_certs.sql
                </p>
                <p className="text-[#525B66]">
                  Core ERP support, Principal permissions, Admissions pipeline, HR, RFID tables &amp;
                  1,500-student composite indexes, Timetable, Transport &amp; Certificates.
                </p>
              </li>
              <li className="p-3 rounded-xl bg-[#F7F6F1] space-y-0.5">
                <p className="font-mono font-semibold text-[#0F294A]">
                  04. supabase/migrations/20261218_advanced_erp_modules.sql
                </p>
                <p className="text-[#525B66]">
                  9-role constraint (librarian), Exam grading/locks, Library &amp; Inventory barcodes,
                  Substitutes, Expenses/Budgets, Payroll, Document Vault &amp; Super Admin Security RLS.
                </p>
              </li>
            </ol>
            <div className="pt-2 border-t border-[#0F294A]/10 text-xs text-[#525B66]">
              <strong>Storage &amp; PWA Security:</strong> Public CMS (<span className="font-mono">school-media</span>)
              + Private buckets (<span className="font-mono">payment-screenshots</span>,{' '}
              <span className="font-mono">school-documents</span>). PWA Service Worker caches static
              app shell only and enforces <span className="font-mono">NetworkOnly</span> for Supabase/APIs.
            </div>
          </section>
        </div>

        {/* Live Data Inventory & External Integrations */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="bg-white border border-[#0F294A]/12 rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2 text-[#0F294A]">
              <ShieldCheck className="w-5 h-5 text-[#B68F43]" aria-hidden="true" />
              <h2 className="font-serif text-xl font-semibold">Current Workspace Record Counts</h2>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
              {[
                { label: 'Students', count: data.students.length },
                { label: 'Teachers', count: data.teachers.length },
                { label: 'Employees', count: data.employees.length },
                { label: 'Library Books', count: data.libraryBooks.length },
                { label: 'Inventory Assets', count: data.inventoryAssets.length },
                { label: 'Expenses', count: data.expenses.length },
                { label: 'Payroll Runs', count: data.payrollRuns.length },
                { label: 'Vault Docs', count: data.managedDocuments.length },
                { label: 'Calendar Events', count: data.calendar.length },
              ].map((stat) => (
                <div key={stat.label} className="p-3 rounded-xl bg-[#F7F6F1]">
                  <p className="text-[#525B66]">{stat.label}</p>
                  <p className="font-serif text-2xl font-semibold text-[#0F294A] font-mono tabular-nums mt-0.5">
                    {stat.count}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section className="bg-white border border-[#0F294A]/12 rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2 text-[#0F294A]">
              <Cpu className="w-5 h-5 text-[#B68F43]" aria-hidden="true" />
              <h2 className="font-serif text-xl font-semibold">
                Hardware &amp; External Gateway Boundary
              </h2>
            </div>
            <ul className="space-y-3 text-xs">
              <li className="p-3 rounded-xl bg-[#F7F6F1] space-y-1">
                <div className="flex justify-between gap-2">
                  <span className="font-semibold text-[#0F294A]">RFID Reader / Writer Hardware</span>
                  <span className="font-mono text-[#B68F43]">Simulated in Demo Mode</span>
                </div>
                <p className="text-[#525B66]">
                  Modular <span className="font-mono">RfidHardwareAdapter</span> contract + duplicate
                  tap cooldown (120s) + offline replay queue implemented. Physical hardware requires
                  USB/Wiegand/TCP bridge posting HMAC-signed events to a Supabase Edge Function.
                </p>
              </li>
              <li className="p-3 rounded-xl bg-[#F7F6F1] space-y-1">
                <div className="flex justify-between gap-2">
                  <span className="font-semibold text-[#0F294A]">SMS / WhatsApp / Email Gateways</span>
                  <span className="font-mono text-[#B68F43]">Awaiting Provider Keys</span>
                </div>
                <p className="text-[#525B66]">
                  In-portal parent &amp; staff notifications update immediately. External MSG91 /
                  Twilio / WhatsApp Cloud API delivery requires server-side Edge Function webhooks.
                </p>
              </li>
              <li className="p-3 rounded-xl bg-[#F7F6F1] space-y-1">
                <div className="flex justify-between gap-2">
                  <span className="font-semibold text-[#0F294A]">Bus GPS Telemetry</span>
                  <span className="font-mono text-[#B68F43]">Static Route Assignment</span>
                </div>
                <p className="text-[#525B66]">
                  Vehicles, drivers, stops, and student transport assignments are fully operational;
                  live moving bus coordinates await physical vehicle GPS webhook integration.
                </p>
              </li>
            </ul>
          </section>
        </div>

        {/* Interactive 1,500-Student Scale Benchmark */}
        <section className="bg-white border border-[#0F294A]/12 rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-[#0F294A]">
                <Gauge className="w-5 h-5 text-[#B68F43]" aria-hidden="true" />
                <h2 className="font-serif text-xl font-semibold">
                  Interactive 1,500-Student Client Scale Benchmark
                </h2>
              </div>
              <p className="text-xs text-[#525B66]">
                Verifies client-side memory generation, RFID UID indexing, search filtering, and
                25-row page slicing across 1,500 student records. (Does not claim remote network load
                testing on an undeployed server.)
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <input
                type="text"
                value={queryText}
                onChange={(e) => setQueryText(e.target.value)}
                placeholder="Filter term (e.g. Aarav)"
                aria-label="Benchmark search query"
                className="px-3 py-2 rounded-lg border border-[#0F294A]/20 text-xs"
              />
              <button
                type="button"
                onClick={runScaleBenchmark}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#1B4170] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Run 1,500-Student Benchmark
              </button>
            </div>
          </div>

          {benchmark && (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-3 border-t border-[#0F294A]/10 text-xs">
              <div className="p-3 rounded-xl bg-[#F7F6F1]">
                <p className="text-[#525B66]">Synthetic Cohort</p>
                <p className="font-mono tabular-nums font-semibold text-[#0F294A] text-base mt-0.5">
                  {benchmark.totalGenerated} students
                </p>
              </div>
              <div className="p-3 rounded-xl bg-[#F7F6F1]">
                <p className="text-[#525B66]">Matched Query</p>
                <p className="font-mono tabular-nums font-semibold text-[#0F294A] text-base mt-0.5">
                  {benchmark.matchedCount} rows
                </p>
              </div>
              <div className="p-3 rounded-xl bg-[#F7F6F1]">
                <p className="text-[#525B66]">Rendered Page Slice</p>
                <p className="font-mono tabular-nums font-semibold text-[#0F294A] text-base mt-0.5">
                  {benchmark.pagedCount} rows
                </p>
              </div>
              <div className="p-3 rounded-xl bg-[#F7F6F1]">
                <p className="text-[#525B66]">Dataset Build Time</p>
                <p className="font-mono tabular-nums font-semibold text-[#0F294A] text-base mt-0.5">
                  {benchmark.generationMs} ms
                </p>
              </div>
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                <p className="text-emerald-900 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Filter + Slice</span>
                </p>
                <p className="font-mono tabular-nums font-semibold text-emerald-900 text-base mt-0.5">
                  {benchmark.filterAndSliceMs} ms
                </p>
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
};
