import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  HardDrive,
  Lock,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSchoolData } from '../../context/SchoolDataContext';
import { isSupabaseConfigured } from '../../lib/supabase';
import {
  applyMergeRestore,
  applySelectiveCleanup,
  buildBackupArchive,
  computeMergeRestorePlan,
  computeNextBackupIso,
  estimateStorageUsage,
  PROTECTED_ERP_TABLES,
  scanPostImportCleanupCandidates,
  validateBackupArchive,
  type BackupArchive,
  type BackupScheduleConfig,
  type MergeRestorePlan,
} from '../../services/backupEngine';
import { ConfirmModal } from '../MotionPrimitives';

type SubTab = 'backup' | 'restore' | 'cleanup' | 'storage';

const SCHEDULE_KEY = 'ris_backup_schedule_v1';
const QUOTA_KEY = 'ris_storage_verified_quota_mb_v1';

function loadScheduleConfig(): BackupScheduleConfig {
  try {
    const raw = localStorage.getItem(SCHEDULE_KEY);
    if (raw) return JSON.parse(raw) as BackupScheduleConfig;
  } catch {
    // ignore
  }
  return {
    enabled: false,
    frequency: 'daily',
    retentionCount: 14,
    includeStorageManifest: true,
    lastBackupAt: null,
    nextScheduledAt: null,
    updatedBy: 'System',
  };
}

function loadVerifiedQuotaMb(): number | null {
  try {
    const raw = localStorage.getItem(QUOTA_KEY);
    if (!raw) return null;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const BackupRestoreCleanupModule: React.FC = () => {
  const { user } = useAuth();
  const { data, applyMergedSnapshot } = useSchoolData();

  const [tab, setTab] = useState<SubTab>('backup');
  const [banner, setBanner] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  // Backup schedule
  const [schedule, setSchedule] = useState<BackupScheduleConfig>(() => loadScheduleConfig());
  const [backupNotes, setBackupNotes] = useState('');

  // Merge restore state
  const [validatedArchive, setValidatedArchive] = useState<BackupArchive | null>(null);
  const [mergePlan, setMergePlan] = useState<MergeRestorePlan | null>(null);
  const [restoreWarnings, setRestoreWarnings] = useState<string[]>([]);
  const [restoreErrors, setRestoreErrors] = useState<string[]>([]);
  const [confirmMergeOpen, setConfirmMergeOpen] = useState(false);
  const [lastImportReport, setLastImportReport] = useState<{
    timestamp: string;
    fileLabel: string;
    inserted: number;
    updatedNewer: number;
    skippedDuplicates: number;
    preservedExistingNewer: number;
    conflicts: number;
  } | null>(null);

  // Cleanup state
  const [selectedCleanupIds, setSelectedCleanupIds] = useState<Record<string, boolean>>({});
  const [confirmCleanupOpen, setConfirmCleanupOpen] = useState(false);

  // Storage quota state (never assumes fixed quota unless Admin verifies & enters it)
  const [verifiedQuotaMb, setVerifiedQuotaMb] = useState<number | null>(() => loadVerifiedQuotaMb());
  const [quotaInput, setQuotaInput] = useState<string>(() => {
    const q = loadVerifiedQuotaMb();
    return q ? String(q) : '';
  });

  const actorEmail = user?.email || 'admin@royalinternationalschooldelhi.in';
  const actorRole = user?.role || 'admin';
  const isAuthorized = actorRole === 'admin' || actorRole === 'super_admin';

  const cleanupScan = useMemo(() => scanPostImportCleanupCandidates(data), [data]);
  const storageReport = useMemo(
    () => estimateStorageUsage(data, verifiedQuotaMb),
    [data, verifiedQuotaMb]
  );

  const saveSchedule = (next: BackupScheduleConfig) => {
    setSchedule(next);
    try {
      localStorage.setItem(SCHEDULE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handleDownloadBackup = async () => {
    setBusy(true);
    try {
      const nowIso = new Date().toISOString();
      const archive = await buildBackupArchive(
        data,
        {
          createdAt: nowIso,
          createdBy: actorEmail,
          schoolName: data.settings.school_name,
          environment: isSupabaseConfigured ? 'production' : 'demo',
          appVersion: '2.0',
          notes: backupNotes.trim() || undefined,
        },
        { includeStorageManifest: schedule.includeStorageManifest }
      );
      const json = JSON.stringify(archive, null, 2);
      const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ris_erp_backup_${nowIso.slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      saveSchedule({
        ...schedule,
        lastBackupAt: nowIso,
        nextScheduledAt: schedule.enabled
          ? computeNextBackupIso(schedule.frequency, nowIso)
          : schedule.nextScheduledAt,
        updatedBy: actorEmail,
      });

      setBanner({
        ok: true,
        text: `Downloaded complete backup archive (${formatBytes(blob.size)}, ${archive.storageManifest.length} file refs, SHA-256: ${archive.checksum.slice(0, 12)}...).`,
      });
    } catch (err) {
      setBanner({
        ok: false,
        text: err instanceof Error ? err.message : 'Unable to generate backup archive.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleUploadArchiveFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setRestoreErrors([]);
    setRestoreWarnings([]);
    setValidatedArchive(null);
    setMergePlan(null);

    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      const result = await validateBackupArchive(parsed);

      setRestoreWarnings(result.warnings);
      if (!result.ok || !result.archive) {
        setRestoreErrors(result.errors);
        return;
      }

      const plan = computeMergeRestorePlan(data, result.archive);
      setValidatedArchive(result.archive);
      setMergePlan(plan);
      setBanner({
        ok: true,
        text: `Checksum verified (${result.archive.checksum.slice(0, 12)}...). Preview ready: ${plan.totals.toInsert} new, ${plan.totals.toUpdateNewer} newer updates, ${plan.totals.skippedIdentical} identical skipped, ${plan.totals.conflicts} conflict(s).`,
      });
    } catch (err) {
      setRestoreErrors([
        err instanceof Error
          ? `Could not read backup file: ${err.message}`
          : 'Invalid JSON backup file.',
      ]);
    }
  };

  const handleCommitMergeRestore = async () => {
    if (!mergePlan || !validatedArchive) return;
    setConfirmMergeOpen(false);
    setBusy(true);
    try {
      const merged = applyMergeRestore(data, mergePlan);
      await applyMergedSnapshot(
        merged,
        actorEmail,
        actorRole,
        'MERGE_RESTORE_BACKUP',
        `Merged archive from ${validatedArchive.meta.createdAt.slice(0, 10)}: +${mergePlan.totals.toInsert} inserted, ${mergePlan.totals.toUpdateNewer} updated, ${mergePlan.totals.skippedIdentical} duplicate skipped, ${mergePlan.totals.preservedExistingNewer} newer preserved, ${mergePlan.totals.conflicts} conflicts.`
      );
      setLastImportReport({
        timestamp: new Date().toISOString(),
        fileLabel: `Backup ${validatedArchive.meta.createdAt.slice(0, 10)} (${validatedArchive.checksum.slice(0, 10)})`,
        inserted: mergePlan.totals.toInsert,
        updatedNewer: mergePlan.totals.toUpdateNewer,
        skippedDuplicates: mergePlan.totals.skippedIdentical,
        preservedExistingNewer: mergePlan.totals.preservedExistingNewer,
        conflicts: mergePlan.totals.conflicts,
      });
      setValidatedArchive(null);
      setMergePlan(null);
      setBanner({
        ok: true,
        text: 'Non-destructive merge restore completed. Existing records were preserved and duplicate entries were skipped.',
      });
    } catch (err) {
      setBanner({
        ok: false,
        text: err instanceof Error ? err.message : 'Merge restore failed.',
      });
    } finally {
      setBusy(false);
    }
  };

  const selectedCleanupItems = useMemo(
    () => cleanupScan.candidates.filter((c) => selectedCleanupIds[c.id]),
    [cleanupScan.candidates, selectedCleanupIds]
  );

  const handleConfirmCleanup = async () => {
    setConfirmCleanupOpen(false);
    if (selectedCleanupItems.length === 0) return;
    setBusy(true);
    try {
      const { nextSnapshot, removedCount, blockedCount } = applySelectiveCleanup(
        data,
        selectedCleanupItems
      );
      await applyMergedSnapshot(
        nextSnapshot,
        actorEmail,
        actorRole,
        'POST_IMPORT_CLEANUP',
        `Removed ${removedCount} approved non-essential item(s). ${blockedCount} protected attempt(s) blocked.`
      );
      setSelectedCleanupIds({});
      setBanner({
        ok: true,
        text: `Cleaned ${removedCount} non-essential item(s). All protected student, finance, attendance, document, and audit records remain untouched.`,
      });
    } catch (err) {
      setBanner({
        ok: false,
        text: err instanceof Error ? err.message : 'Cleanup failed.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveQuota = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(quotaInput);
    if (!Number.isFinite(num) || num <= 0) {
      setVerifiedQuotaMb(null);
      localStorage.removeItem(QUOTA_KEY);
      setBanner({
        ok: true,
        text: 'Cleared verified storage quota. Capacity warnings paused until confirmed in Supabase Dashboard.',
      });
      return;
    }
    setVerifiedQuotaMb(num);
    localStorage.setItem(QUOTA_KEY, String(num));
    setBanner({
      ok: true,
      text: `Saved verified Supabase project quota (${num} MB).`,
    });
  };

  if (!isAuthorized) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-xs text-amber-900">
        Only Admin and Super Admin accounts can access backup, merge restore, cleanup, and storage monitoring tools.
      </div>
    );
  }

  return (
    <div className="space-y-6 text-xs">
      {/* Header Banner */}
      <div className="rounded-2xl bg-[#0F294A] p-6 text-white">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-widest text-[#D4AD60]">
              Data Protection &amp; Continuity
            </p>
            <h2 className="mt-1 font-serif text-2xl font-bold">
              Backup, Safe Merge Restore &amp; Storage Monitor
            </h2>
            <p className="mt-1 max-w-2xl text-xs text-[#F7F6F1]/80">
              Download checksum-verified archives, merge backups without erasing existing records,
              clean only non-essential leftovers, and monitor database vs file storage separately.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['backup', 'Backup & Schedule', Download],
                ['restore', 'Merge Restore', Upload],
                ['cleanup', `Safe Cleanup (${cleanupScan.candidates.length})`, Trash2],
                ['storage', 'Storage Usage', HardDrive],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                  tab === id
                    ? 'bg-[#D4AD60] text-[#091B33]'
                    : 'bg-white/10 text-white hover:bg-white/20'
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {banner && (
        <div
          role="status"
          className={`flex items-center justify-between rounded-xl border px-4 py-3 ${
            banner.ok
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-rose-200 bg-rose-50 text-rose-900'
          }`}
        >
          <span>{banner.text}</span>
          <button type="button" onClick={() => setBanner(null)} className="underline cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {/* TAB 1: BACKUP & SCHEDULE */}
      {tab === 'backup' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
            <h3 className="flex items-center gap-2 font-serif text-lg font-bold text-[#0F294A]">
              <Database className="h-5 w-5 text-[#D4AD60]" />
              Download Complete School Archive
            </h3>
            <p className="text-slate-600 leading-relaxed">
              Exports every ERP table (students, staff, attendance, accounting ledgers, fee receipts,
              UPI payment submission metadata, exams, timetables, library, transport, and audit logs)
              plus a storage file manifest sealed with a SHA-256 integrity checksum.
            </p>

            <div>
              <label className="mb-1 block font-semibold text-slate-700">
                Archive Note (optional)
              </label>
              <input
                type="text"
                value={backupNotes}
                onChange={(e) => setBackupNotes(e.target.value)}
                placeholder="e.g. Pre-Term-2 backup verified by Admin"
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>

            <label className="flex items-center gap-2 font-semibold text-[#0F294A] cursor-pointer">
              <input
                type="checkbox"
                checked={schedule.includeStorageManifest}
                onChange={(e) =>
                  saveSchedule({ ...schedule, includeStorageManifest: e.target.checked })
                }
                className="h-4 w-4 accent-[#0F294A]"
              />
              Include uploaded documents, disclosures &amp; payment screenshot file manifest
            </label>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg bg-[#F7F6F1] p-3">
                <p className="text-[11px] text-slate-500">Students</p>
                <p className="mt-0.5 font-mono text-base font-bold text-[#0F294A]">
                  {data.students.length}
                </p>
              </div>
              <div className="rounded-lg bg-[#F7F6F1] p-3">
                <p className="text-[11px] text-slate-500">Fee Receipts</p>
                <p className="mt-0.5 font-mono text-base font-bold text-[#0F294A]">
                  {data.feeReceipts.length}
                </p>
              </div>
              <div className="rounded-lg bg-[#F7F6F1] p-3">
                <p className="text-[11px] text-slate-500">Attendance Rows</p>
                <p className="mt-0.5 font-mono text-base font-bold text-[#0F294A]">
                  {data.attendance.length}
                </p>
              </div>
              <div className="rounded-lg bg-[#F7F6F1] p-3">
                <p className="text-[11px] text-slate-500">Est. DB JSON</p>
                <p className="mt-0.5 font-mono text-base font-bold text-[#0F294A]">
                  {storageReport.databaseJsonMb} MB
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={() => void handleDownloadBackup()}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0F294A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#193b68] disabled:opacity-60 cursor-pointer"
            >
              <Download className="h-4 w-4 text-[#D4AD60]" />
              {busy ? 'Generating Checksummed Archive...' : 'Download Full Backup (.json)'}
            </button>
          </div>

          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
            <h3 className="flex items-center gap-2 font-serif text-lg font-bold text-[#0F294A]">
              <RefreshCw className="h-4 w-4 text-[#D4AD60]" />
              Backup Schedule Preferences
            </h3>
            <p className="text-slate-600">
              In production, pair this schedule preference with Supabase Scheduled Backups or a
              cron job calling your backup export worker.
            </p>

            <label className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 font-semibold text-[#0F294A] cursor-pointer">
              <span>Enable Scheduled Backups</span>
              <input
                type="checkbox"
                checked={schedule.enabled}
                onChange={(e) => {
                  const enabled = e.target.checked;
                  saveSchedule({
                    ...schedule,
                    enabled,
                    nextScheduledAt: enabled ? computeNextBackupIso(schedule.frequency) : null,
                    updatedBy: actorEmail,
                  });
                }}
                className="h-4 w-4 accent-[#0F294A]"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Frequency</label>
                <select
                  value={schedule.frequency}
                  onChange={(e) => {
                    const freq = e.target.value as BackupScheduleConfig['frequency'];
                    saveSchedule({
                      ...schedule,
                      frequency: freq,
                      nextScheduledAt: schedule.enabled ? computeNextBackupIso(freq) : null,
                      updatedBy: actorEmail,
                    });
                  }}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                >
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Retain Copies</label>
                <input
                  type="number"
                  min={3}
                  max={90}
                  value={schedule.retentionCount}
                  onChange={(e) =>
                    saveSchedule({
                      ...schedule,
                      retentionCount: Math.max(3, Math.min(90, Number(e.target.value) || 14)),
                      updatedBy: actorEmail,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
                />
              </div>
            </div>

            <div className="space-y-1.5 rounded-lg border border-slate-100 bg-slate-50 p-3 font-mono text-[11px] text-slate-700">
              <div>
                Last Archive:{' '}
                {schedule.lastBackupAt
                  ? new Date(schedule.lastBackupAt).toLocaleString('en-IN')
                  : 'Not created yet'}
              </div>
              <div>
                Next Due:{' '}
                {schedule.nextScheduledAt
                  ? new Date(schedule.nextScheduledAt).toLocaleString('en-IN')
                  : 'Schedule paused'}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: MERGE RESTORE */}
      {tab === 'restore' && (
        <div className="space-y-5">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-950">
            <div className="flex items-center gap-2 font-semibold">
              <ShieldCheck className="h-4 w-4 text-emerald-700" />
              Non-Destructive Merge Guarantee
            </div>
            <p className="mt-1">
              Restore matches records by unique ID, never deletes existing data, skips identical
              records so re-importing the same backup creates <strong>0 duplicates</strong>, and
              preserves newer existing records while flagging conflicts for review.
            </p>
          </div>

          <div className="rounded-xl border border-dashed border-[#0F294A]/30 bg-white p-6 text-center">
            <Upload className="mx-auto h-7 w-7 text-[#0F294A]" />
            <h3 className="mt-2 font-serif text-lg font-bold text-[#0F294A]">
              Upload Backup Archive (.json) for Dry-Run Preview
            </h3>
            <p className="mt-1 text-slate-600">
              Validates SHA-256 checksum and counts before previewing every insert, update, skip, or
              conflict.
            </p>
            <label className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#0F294A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#193b68]">
              <Upload className="h-4 w-4 text-[#D4AD60]" />
              Select Backup File
              <input
                type="file"
                accept="application/json,.json"
                onChange={(e) => void handleUploadArchiveFile(e)}
                className="sr-only"
              />
            </label>
          </div>

          {restoreErrors.length > 0 && (
            <div className="rounded-xl border border-rose-300 bg-rose-50 p-4 text-rose-900">
              <div className="flex items-center gap-2 font-bold">
                <AlertTriangle className="h-4 w-4" />
                Archive Validation Failed
              </div>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                {restoreErrors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          {restoreWarnings.length > 0 && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-900">
              <ul className="list-disc space-y-1 pl-5">
                {restoreWarnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          )}

          {mergePlan && validatedArchive && (
            <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-serif text-lg font-bold text-[#0F294A]">
                    Merge Restore Dry-Run Preview
                  </h3>
                  <p className="font-mono text-[11px] text-slate-500">
                    Checksum OK: {validatedArchive.checksum} · Created:{' '}
                    {new Date(validatedArchive.meta.createdAt).toLocaleString('en-IN')}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmMergeOpen(true)}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 cursor-pointer"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Apply Safe Merge Restore
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3">
                  <p className="text-[11px] text-emerald-700">New Records</p>
                  <p className="font-mono text-lg font-bold text-emerald-900">
                    +{mergePlan.totals.toInsert}
                  </p>
                </div>
                <div className="rounded-lg border border-sky-200 bg-sky-50 p-3">
                  <p className="text-[11px] text-sky-700">Newer Updates</p>
                  <p className="font-mono text-lg font-bold text-sky-900">
                    {mergePlan.totals.toUpdateNewer}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <p className="text-[11px] text-slate-600">Duplicates Skipped</p>
                  <p className="font-mono text-lg font-bold text-slate-800">
                    {mergePlan.totals.skippedIdentical}
                  </p>
                </div>
                <div className="rounded-lg border border-indigo-200 bg-indigo-50 p-3">
                  <p className="text-[11px] text-indigo-700">Newer Existing Kept</p>
                  <p className="font-mono text-lg font-bold text-indigo-900">
                    {mergePlan.totals.preservedExistingNewer}
                  </p>
                </div>
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
                  <p className="text-[11px] text-amber-800">Conflicts Flagged</p>
                  <p className="font-mono text-lg font-bold text-amber-900">
                    {mergePlan.totals.conflicts}
                  </p>
                </div>
              </div>

              <div className="max-h-72 overflow-y-auto rounded-lg border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 border-b border-slate-200 bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Table</th>
                      <th className="px-3 py-2 font-semibold">In Backup</th>
                      <th className="px-3 py-2 font-semibold">Insert</th>
                      <th className="px-3 py-2 font-semibold">Update Newer</th>
                      <th className="px-3 py-2 font-semibold">Skipped Dup</th>
                      <th className="px-3 py-2 font-semibold">Kept Existing</th>
                      <th className="px-3 py-2 font-semibold">Conflicts</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono">
                    {mergePlan.summaries.map((s) => (
                      <tr key={s.table}>
                        <td className="px-3 py-1.5 font-sans font-semibold text-[#0F294A]">
                          {s.table}
                        </td>
                        <td className="px-3 py-1.5">{s.totalInBackup}</td>
                        <td className="px-3 py-1.5 text-emerald-700">+{s.toInsert}</td>
                        <td className="px-3 py-1.5 text-sky-700">{s.toUpdateNewer}</td>
                        <td className="px-3 py-1.5 text-slate-500">{s.skippedIdentical}</td>
                        <td className="px-3 py-1.5 text-indigo-700">{s.preservedExistingNewer}</td>
                        <td className="px-3 py-1.5 text-amber-700">{s.conflicts}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {mergePlan.conflicts.length > 0 && (
                <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 space-y-2">
                  <h4 className="font-bold text-amber-950">
                    Flagged Conflicts (Existing Record Preserved Automatically)
                  </h4>
                  <ul className="space-y-1 text-[11px] text-amber-900">
                    {mergePlan.conflicts.slice(0, 12).map((c) => (
                      <li key={`${c.table}-${c.id}`}>
                        <strong>{c.table}</strong> ({c.id}): {c.reason} [{c.existingSummary} vs{' '}
                        {c.incomingSummary}]
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {lastImportReport && (
            <div className="rounded-xl border border-emerald-200 bg-white p-5 space-y-2">
              <h4 className="font-serif text-base font-bold text-[#0F294A]">
                Latest Merge Import Report
              </h4>
              <p className="text-slate-600">
                {lastImportReport.fileLabel} · Completed{' '}
                {new Date(lastImportReport.timestamp).toLocaleString('en-IN')}
              </p>
              <p className="font-mono text-slate-800">
                Inserted: {lastImportReport.inserted} | Updated Newer:{' '}
                {lastImportReport.updatedNewer} | Duplicates Skipped:{' '}
                {lastImportReport.skippedDuplicates} | Kept Existing Newer:{' '}
                {lastImportReport.preservedExistingNewer} | Conflicts:{' '}
                {lastImportReport.conflicts}
              </p>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: POST-IMPORT SELECTIVE CLEANUP */}
      {tab === 'cleanup' && (
        <div className="space-y-5">
          <div className="rounded-xl border border-[#0F294A]/20 bg-[#FBF9F4] p-5 space-y-2">
            <div className="flex items-center gap-2 font-serif text-base font-bold text-[#0F294A]">
              <Lock className="h-4 w-4 text-[#B68F43]" />
              Hard-Protected Institutional Records ({cleanupScan.totalProtectedRecords} records locked)
            </div>
            <p className="text-slate-700">
              Post-import cleanup can <strong>never</strong> delete student records, financial
              transactions, fee receipts, attendance, essential documents, marks, or audit history.
            </p>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {PROTECTED_ERP_TABLES.slice(0, 12).map((t) => (
                <span
                  key={t}
                  className="rounded border border-slate-300 bg-white px-2 py-0.5 font-mono text-[10px] text-slate-700"
                >
                  {t}
                </span>
              ))}
              <span className="px-2 py-0.5 font-mono text-[10px] text-slate-500">
                +{Math.max(0, PROTECTED_ERP_TABLES.length - 12)} more protected tables
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-serif text-lg font-bold text-[#0F294A]">
                  Optional Non-Essential Cleanup Preview
                </h3>
                <p className="text-slate-600">
                  {cleanupScan.candidates.length} safe candidate(s) found · Estimated reclaimable:{' '}
                  <strong className="font-mono">{formatBytes(cleanupScan.totalReclaimableBytes)}</strong>
                </p>
              </div>
              <button
                type="button"
                disabled={selectedCleanupItems.length === 0 || busy}
                onClick={() => setConfirmCleanupOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-700 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-40 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remove Selected ({selectedCleanupItems.length})
              </button>
            </div>

            {cleanupScan.candidates.length === 0 ? (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-6 text-center text-emerald-900">
                No expired drafts, duplicate gallery uploads, or stale read alerts need cleanup.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-3 py-2">Select</th>
                      <th className="px-3 py-2 font-semibold">Item</th>
                      <th className="px-3 py-2 font-semibold">Table</th>
                      <th className="px-3 py-2 font-semibold">Reason</th>
                      <th className="px-3 py-2 font-semibold">Size</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {cleanupScan.candidates.map((c) => (
                      <tr key={c.id}>
                        <td className="px-3 py-2">
                          <input
                            type="checkbox"
                            checked={Boolean(selectedCleanupIds[c.id])}
                            onChange={(e) =>
                              setSelectedCleanupIds((prev) => ({
                                ...prev,
                                [c.id]: e.target.checked,
                              }))
                            }
                            className="h-4 w-4 accent-rose-700"
                          />
                        </td>
                        <td className="px-3 py-2 font-semibold text-[#0F294A]">{c.label}</td>
                        <td className="px-3 py-2 font-mono">{c.table}</td>
                        <td className="px-3 py-2 text-slate-600">{c.reason}</td>
                        <td className="px-3 py-2 font-mono">{formatBytes(c.estimatedBytes)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: SUPABASE STORAGE MONITOR */}
      {tab === 'storage' && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Database JSON Estimate
              </p>
              <p className="mt-1 font-mono text-2xl font-bold text-[#0F294A]">
                {storageReport.databaseJsonMb} MB
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                PostgreSQL rows &amp; structured records
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                File Attachments Estimate
              </p>
              <p className="mt-1 font-mono text-2xl font-bold text-[#0F294A]">
                {storageReport.fileAttachmentsEstimatedMb} MB
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                Docs, disclosures &amp; payment screenshots
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Duplicate Upload Groups
              </p>
              <p className="mt-1 font-mono text-2xl font-bold text-[#0F294A]">
                {storageReport.duplicateFileGroups.length}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                Shared file references detected
              </p>
            </div>
            <div
              className={`rounded-xl border p-5 ${
                storageReport.status === 'critical'
                  ? 'border-rose-300 bg-rose-50'
                  : storageReport.status === 'warning'
                  ? 'border-amber-300 bg-amber-50'
                  : 'border-slate-200 bg-white'
              }`}
            >
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Plan Quota Status
              </p>
              <p className="mt-1 font-mono text-xl font-bold text-[#0F294A]">
                {storageReport.quotaVerified && storageReport.utilizationPercent !== null
                  ? `${storageReport.utilizationPercent}% used`
                  : 'Unverified Quota'}
              </p>
              <p className="mt-1 text-[11px] text-slate-600">
                {storageReport.quotaVerified
                  ? `Against ${storageReport.configuredQuotaMb} MB verified limit`
                  : 'Confirm exact plan limits in Supabase Dashboard'}
              </p>
            </div>
          </div>

          <form
            onSubmit={handleSaveQuota}
            className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-5"
          >
            <div className="flex-1 min-w-[220px]">
              <label className="mb-1 block font-semibold text-[#0F294A]">
                Verified Supabase Project Storage Limit (MB)
              </label>
              <p className="mb-1.5 text-[11px] text-slate-500">
                This app never assumes a fixed quota. Enter the exact capacity shown under Supabase
                Dashboard → Project Settings → Usage to enable 75% / 90% alerts.
              </p>
              <input
                type="number"
                min={1}
                value={quotaInput}
                onChange={(e) => setQuotaInput(e.target.value)}
                placeholder="e.g. Enter verified MB from Supabase Dashboard"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
              />
            </div>
            <button
              type="submit"
              className="rounded-lg bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#193b68] cursor-pointer"
            >
              Save Verified Limit
            </button>
          </form>

          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h3 className="font-serif text-lg font-bold text-[#0F294A] mb-3">
              Largest ERP Tables (Database Footprint)
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Table</th>
                    <th className="px-3 py-2 font-semibold">Records</th>
                    <th className="px-3 py-2 font-semibold">Est. JSON Size</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono">
                  {storageReport.tableBreakdown.slice(0, 12).map((row) => (
                    <tr key={row.table}>
                      <td className="px-3 py-2 font-sans font-semibold text-[#0F294A]">
                        {row.table}
                      </td>
                      <td className="px-3 py-2">{row.records}</td>
                      <td className="px-3 py-2">{formatBytes(row.bytes)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={confirmMergeOpen}
        title="Apply Non-Destructive Merge Restore?"
        message="Existing records will NOT be erased or replaced. Identical records will be skipped, newer incoming records will update matching IDs, and conflicts will preserve existing data."
        confirmLabel="Confirm Merge Restore"
        onCancel={() => setConfirmMergeOpen(false)}
        onConfirm={() => void handleCommitMergeRestore()}
      />

      <ConfirmModal
        open={confirmCleanupOpen}
        title="Remove Selected Non-Essential Items?"
        message={`Removes ${selectedCleanupItems.length} selected non-essential item(s). Student records, financial ledgers, receipts, attendance, documents, and audit logs are hard-protected and cannot be deleted here.`}
        confirmLabel="Remove Selected"
        onCancel={() => setConfirmCleanupOpen(false)}
        onConfirm={() => void handleConfirmCleanup()}
      />
    </div>
  );
};
