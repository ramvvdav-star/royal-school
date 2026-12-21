import type { SchoolDatabaseSnapshot } from '../types/school';

export const BACKUP_SCHEMA_VERSION = '2.0';

/**
 * Tables that must NEVER be removed by automated or post-import cleanup.
 * These hold student identities, academic attendance, financial ledgers,
 * official receipts, essential verification documents, and audit history.
 */
export const PROTECTED_ERP_TABLES: ReadonlyArray<keyof SchoolDatabaseSnapshot> = [
  'students',
  'teachers',
  'parents',
  'studentParents',
  'employees',
  'attendance',
  'periodAttendance',
  'employeeAttendance',
  'rfidEvents',
  'feeReceipts',
  'paymentSubmissions',
  'offlinePayments',
  'studentFeeAssignments',
  'feePayments',
  'feeRecords',
  'discounts',
  'refundRequests',
  'reconciliationRecords',
  'expenses',
  'payrollRuns',
  'managedDocuments',
  'issuedCertificates',
  'marks',
  'auditLogs',
  'accountingAuditLogs',
  'documentActivityLogs',
  'securityLoginAttempts',
];

export const PROTECTED_TABLE_SET = new Set<string>(PROTECTED_ERP_TABLES as readonly string[]);

export interface BackupStorageFileRef {
  bucket: string;
  path: string;
  ownerType: string;
  ownerId: string;
  fileName: string;
  mimeType?: string;
  sizeBytes?: number;
  checksum?: string;
  sourceUrl?: string;
}

export interface BackupArchiveMeta {
  createdAt: string;
  createdBy: string;
  schoolName: string;
  environment: 'demo' | 'production';
  appVersion: string;
  notes?: string;
}

export interface BackupArchive {
  schemaVersion: string;
  meta: BackupArchiveMeta;
  tableCounts: Record<string, number>;
  data: Partial<SchoolDatabaseSnapshot>;
  storageManifest: BackupStorageFileRef[];
  checksumAlgorithm: 'SHA-256';
  checksum: string;
}

export interface BackupValidationResult {
  ok: boolean;
  errors: string[];
  warnings: string[];
  archive?: BackupArchive;
  checksumMatched: boolean;
}

export interface MergeTableSummary {
  table: string;
  totalInBackup: number;
  toInsert: number;
  toUpdateNewer: number;
  skippedIdentical: number;
  preservedExistingNewer: number;
  conflicts: number;
  invalid: number;
}

export interface MergeConflictItem {
  table: string;
  id: string;
  reason: string;
  existingSummary: string;
  incomingSummary: string;
}

export interface MergeRestorePlan {
  summaries: MergeTableSummary[];
  conflicts: MergeConflictItem[];
  totals: {
    toInsert: number;
    toUpdateNewer: number;
    skippedIdentical: number;
    preservedExistingNewer: number;
    conflicts: number;
    invalid: number;
  };
  mergedData: Partial<SchoolDatabaseSnapshot>;
}

export interface CleanupCandidate {
  id: string;
  category: 'duplicate_upload' | 'expired_temp_export' | 'stale_read_notice';
  table: keyof SchoolDatabaseSnapshot;
  recordId: string;
  label: string;
  reason: string;
  estimatedBytes: number;
  safeToDelete: true;
}

export interface CleanupScanResult {
  candidates: CleanupCandidate[];
  protectedRecordCounts: Array<{ table: string; count: number }>;
  totalProtectedRecords: number;
  totalReclaimableBytes: number;
}

export interface StorageUsageReport {
  databaseJsonBytes: number;
  databaseJsonMb: number;
  fileAttachmentsEstimatedBytes: number;
  fileAttachmentsEstimatedMb: number;
  totalEstimatedBytes: number;
  totalEstimatedMb: number;
  duplicateFileGroups: Array<{ key: string; count: number; urls: string[] }>;
  configuredQuotaMb: number | null;
  quotaVerified: boolean;
  utilizationPercent: number | null;
  status: 'unknown_quota' | 'healthy' | 'warning' | 'critical';
  tableBreakdown: Array<{ table: string; records: number; bytes: number }>;
}

export interface BackupScheduleConfig {
  enabled: boolean;
  frequency: 'daily' | 'weekly' | 'monthly';
  retentionCount: number;
  includeStorageManifest: boolean;
  lastBackupAt: string | null;
  nextScheduledAt: string | null;
  updatedBy: string;
}

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((v) => stableStringify(v)).join(',')}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`).join(',')}}`;
}

export async function computeSha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  if (globalThis.crypto?.subtle?.digest) {
    const hashBuffer = await globalThis.crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback deterministic FNV-1a double-width digest for restricted non-WebCrypto runtimes
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < bytes.length; i++) {
    h1 ^= bytes[i];
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= bytes[bytes.length - 1 - i];
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

export function extractStorageManifest(snapshot: SchoolDatabaseSnapshot): BackupStorageFileRef[] {
  const files: BackupStorageFileRef[] = [];

  for (const doc of snapshot.managedDocuments || []) {
    if (doc.file_url) {
      files.push({
        bucket: 'school-private-documents',
        path: `${doc.owner_type}/${doc.owner_id}/${doc.file_name || doc.id}`,
        ownerType: doc.owner_type,
        ownerId: doc.owner_id,
        fileName: doc.file_name || doc.title,
        sourceUrl: doc.file_url,
      });
    }
  }

  for (const sub of snapshot.paymentSubmissions || []) {
    if (sub.screenshot_path || sub.screenshot_url) {
      files.push({
        bucket: 'payment-screenshots',
        path: sub.screenshot_path || `upi/${sub.student_id}/${sub.id}`,
        ownerType: 'payment_submission',
        ownerId: sub.id,
        fileName: sub.screenshot_path?.split('/').pop() || `${sub.transaction_id}.png`,
        sourceUrl: sub.screenshot_url,
      });
    }
  }

  for (const exp of snapshot.expenses || []) {
    if (exp.bill_attachment_url) {
      files.push({
        bucket: 'expense-bills',
        path: `expenses/${exp.id}/${exp.reference_number || exp.id}`,
        ownerType: 'expense',
        ownerId: exp.id,
        fileName: `${exp.reference_number || exp.id}.pdf`,
        sourceUrl: exp.bill_attachment_url,
      });
    }
  }

  for (const disc of snapshot.disclosures || []) {
    if (disc.pdf_url) {
      files.push({
        bucket: 'public-disclosures',
        path: `disclosures/${disc.id}`,
        ownerType: 'disclosure',
        ownerId: disc.id,
        fileName: disc.title,
        sourceUrl: disc.pdf_url,
      });
    }
  }

  for (const stu of snapshot.students || []) {
    for (const d of stu.documents || []) {
      if (d.url) {
        files.push({
          bucket: 'student-documents',
          path: `students/${stu.id}/${d.title}`,
          ownerType: 'student',
          ownerId: stu.id,
          fileName: d.title,
          sourceUrl: d.url,
        });
      }
    }
  }

  return files;
}

export async function buildBackupArchive(
  snapshot: SchoolDatabaseSnapshot,
  meta: BackupArchiveMeta,
  options?: { includeStorageManifest?: boolean; customStorageFiles?: BackupStorageFileRef[] }
): Promise<BackupArchive> {
  const clonedData = JSON.parse(JSON.stringify(snapshot)) as Partial<SchoolDatabaseSnapshot>;
  const tableCounts: Record<string, number> = {};

  for (const [key, value] of Object.entries(clonedData)) {
    if (Array.isArray(value)) {
      tableCounts[key] = value.length;
    } else if (value && typeof value === 'object') {
      tableCounts[key] = 1;
    }
  }

  const storageManifest =
    options?.includeStorageManifest === false
      ? []
      : options?.customStorageFiles || extractStorageManifest(snapshot);

  const payloadToHash = stableStringify({
    schemaVersion: BACKUP_SCHEMA_VERSION,
    meta,
    tableCounts,
    data: clonedData,
    storageManifest,
  });

  const checksum = await computeSha256Hex(payloadToHash);

  return {
    schemaVersion: BACKUP_SCHEMA_VERSION,
    meta,
    tableCounts,
    data: clonedData,
    storageManifest,
    checksumAlgorithm: 'SHA-256',
    checksum,
  };
}

export async function validateBackupArchive(rawInput: unknown): Promise<BackupValidationResult> {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!rawInput || typeof rawInput !== 'object') {
    return {
      ok: false,
      errors: ['Backup file must be a valid JSON object.'],
      warnings,
      checksumMatched: false,
    };
  }

  const candidate = rawInput as Partial<BackupArchive>;

  if (!candidate.schemaVersion || typeof candidate.schemaVersion !== 'string') {
    errors.push('Missing backup schemaVersion.');
  } else if (candidate.schemaVersion !== BACKUP_SCHEMA_VERSION) {
    warnings.push(
      `Archive schema version (${candidate.schemaVersion}) differs from current (${BACKUP_SCHEMA_VERSION}); merge will inspect matching tables only.`
    );
  }

  if (!candidate.data || typeof candidate.data !== 'object') {
    errors.push('Missing backup data payload.');
  }

  if (!candidate.meta || typeof candidate.meta !== 'object') {
    errors.push('Missing backup metadata header.');
  }

  if (!candidate.checksum || typeof candidate.checksum !== 'string') {
    errors.push('Missing SHA-256 integrity checksum.');
  }

  if (errors.length > 0) {
    return { ok: false, errors, warnings, checksumMatched: false };
  }

  const recomputed = await computeSha256Hex(
    stableStringify({
      schemaVersion: candidate.schemaVersion,
      meta: candidate.meta,
      tableCounts: candidate.tableCounts || {},
      data: candidate.data,
      storageManifest: candidate.storageManifest || [],
    })
  );

  const checksumMatched = recomputed === candidate.checksum;
  if (!checksumMatched) {
    errors.push(
      'SHA-256 integrity checksum mismatch. The archive may be modified, corrupted, or incomplete.'
    );
    return { ok: false, errors, warnings, checksumMatched: false };
  }

  // Verify declared array counts match actual contents
  for (const [key, expectedCount] of Object.entries(candidate.tableCounts || {})) {
    const val = (candidate.data as Record<string, unknown>)[key];
    if (Array.isArray(val) && val.length !== expectedCount) {
      errors.push(`Table count mismatch for "${key}": expected ${expectedCount}, found ${val.length}.`);
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    archive: candidate as BackupArchive,
    checksumMatched: true,
  };
}

function getRecordTimestampMs(record: Record<string, unknown>): number | null {
  const candidates = [
    record.updated_at,
    record.verified_at,
    record.marked_at,
    record.issued_at,
    record.event_timestamp,
    record.created_at,
  ];
  for (const c of candidates) {
    if (typeof c === 'string') {
      const parsed = Date.parse(c);
      if (!Number.isNaN(parsed)) return parsed;
    }
  }
  return null;
}

function summarizeRecord(record: Record<string, unknown>): string {
  const label =
    record.full_name ||
    record.title ||
    record.receipt_number ||
    record.admission_number ||
    record.transaction_id ||
    record.name ||
    record.id;
  const ts = record.updated_at || record.created_at || '';
  return `${String(label ?? 'Record')}${ts ? ` (${String(ts).slice(0, 10)})` : ''}`;
}

/**
 * Computes a non-destructive, idempotent MERGE plan comparing an incoming backup
 * archive against the live database snapshot.
 * - Matches records by stable unique `id`.
 * - Never deletes existing records.
 * - Skips identical records so importing the same backup twice produces 0 duplicates.
 * - Preserves newer existing records when timestamps differ.
 * - Flags content conflicts when timestamps match or are absent.
 */
export function computeMergeRestorePlan(
  currentSnapshot: SchoolDatabaseSnapshot,
  archive: BackupArchive
): MergeRestorePlan {
  const summaries: MergeTableSummary[] = [];
  const conflicts: MergeConflictItem[] = [];
  const mergedData: Partial<SchoolDatabaseSnapshot> = {};

  const totals = {
    toInsert: 0,
    toUpdateNewer: 0,
    skippedIdentical: 0,
    preservedExistingNewer: 0,
    conflicts: 0,
    invalid: 0,
  };

  for (const [tableKey, incomingVal] of Object.entries(archive.data || {})) {
    const key = tableKey as keyof SchoolDatabaseSnapshot;
    const currentVal = currentSnapshot[key];

    if (!Array.isArray(incomingVal) || !Array.isArray(currentVal)) {
      // Singleton config objects (settings, principal, principalPermissions, timetableConstraints)
      if (incomingVal && typeof incomingVal === 'object' && currentVal && typeof currentVal === 'object') {
        const incStr = stableStringify(incomingVal);
        const curStr = stableStringify(currentVal);
        if (incStr === curStr) {
          summaries.push({
            table: tableKey,
            totalInBackup: 1,
            toInsert: 0,
            toUpdateNewer: 0,
            skippedIdentical: 1,
            preservedExistingNewer: 0,
            conflicts: 0,
            invalid: 0,
          });
          totals.skippedIdentical += 1;
        } else {
          const curTs = getRecordTimestampMs(currentVal as unknown as Record<string, unknown>);
          const incTs = getRecordTimestampMs(incomingVal as unknown as Record<string, unknown>);
          if (curTs !== null && incTs !== null && incTs > curTs) {
            (mergedData as Record<string, unknown>)[key] = incomingVal;
            summaries.push({
              table: tableKey,
              totalInBackup: 1,
              toInsert: 0,
              toUpdateNewer: 1,
              skippedIdentical: 0,
              preservedExistingNewer: 0,
              conflicts: 0,
              invalid: 0,
            });
            totals.toUpdateNewer += 1;
          } else {
            summaries.push({
              table: tableKey,
              totalInBackup: 1,
              toInsert: 0,
              toUpdateNewer: 0,
              skippedIdentical: 0,
              preservedExistingNewer: 1,
              conflicts: 0,
              invalid: 0,
            });
            totals.preservedExistingNewer += 1;
          }
        }
      }
      continue;
    }

    const summary: MergeTableSummary = {
      table: tableKey,
      totalInBackup: incomingVal.length,
      toInsert: 0,
      toUpdateNewer: 0,
      skippedIdentical: 0,
      preservedExistingNewer: 0,
      conflicts: 0,
      invalid: 0,
    };

    const existingMap = new Map<string, Record<string, unknown>>();
    const nextRows: Array<Record<string, unknown>> = [];

    for (const row of currentVal as unknown as Array<Record<string, unknown>>) {
      const clonedRow = JSON.parse(JSON.stringify(row)) as Record<string, unknown>;
      nextRows.push(clonedRow);
      if (typeof clonedRow.id === 'string' && clonedRow.id.trim()) {
        existingMap.set(clonedRow.id, clonedRow);
      }
    }

    const indexById = new Map<string, number>();
    nextRows.forEach((r, idx) => {
      if (typeof r.id === 'string' && r.id.trim()) indexById.set(r.id, idx);
    });

    const seenIncomingIds = new Set<string>();

    for (const rawRow of incomingVal as unknown as Array<Record<string, unknown>>) {
      if (!rawRow || typeof rawRow !== 'object' || typeof rawRow.id !== 'string' || !rawRow.id.trim()) {
        summary.invalid += 1;
        continue;
      }

      const rowId = rawRow.id.trim();
      if (seenIncomingIds.has(rowId)) {
        summary.skippedIdentical += 1;
        continue;
      }
      seenIncomingIds.add(rowId);

      const existing = existingMap.get(rowId);
      if (!existing) {
        const clonedNew = JSON.parse(JSON.stringify(rawRow)) as Record<string, unknown>;
        nextRows.push(clonedNew);
        existingMap.set(rowId, clonedNew);
        indexById.set(rowId, nextRows.length - 1);
        summary.toInsert += 1;
        continue;
      }

      if (stableStringify(existing) === stableStringify(rawRow)) {
        summary.skippedIdentical += 1;
        continue;
      }

      const curTs = getRecordTimestampMs(existing);
      const incTs = getRecordTimestampMs(rawRow);

      if (curTs !== null && incTs !== null) {
        if (incTs > curTs) {
          const idx = indexById.get(rowId);
          if (idx !== undefined) {
            nextRows[idx] = JSON.parse(JSON.stringify(rawRow)) as Record<string, unknown>;
          }
          summary.toUpdateNewer += 1;
        } else if (curTs > incTs) {
          summary.preservedExistingNewer += 1;
        } else {
          summary.conflicts += 1;
          conflicts.push({
            table: tableKey,
            id: rowId,
            reason: 'Different values with identical timestamp — existing record preserved.',
            existingSummary: summarizeRecord(existing),
            incomingSummary: summarizeRecord(rawRow),
          });
        }
      } else {
        summary.conflicts += 1;
        conflicts.push({
          table: tableKey,
          id: rowId,
          reason: 'Content differs without comparable timestamps — existing record preserved.',
          existingSummary: summarizeRecord(existing),
          incomingSummary: summarizeRecord(rawRow),
        });
      }
    }

    (mergedData as Record<string, unknown>)[key] = nextRows;
    summaries.push(summary);

    totals.toInsert += summary.toInsert;
    totals.toUpdateNewer += summary.toUpdateNewer;
    totals.skippedIdentical += summary.skippedIdentical;
    totals.preservedExistingNewer += summary.preservedExistingNewer;
    totals.conflicts += summary.conflicts;
    totals.invalid += summary.invalid;
  }

  return { summaries, conflicts, totals, mergedData };
}

export function applyMergeRestore(
  currentSnapshot: SchoolDatabaseSnapshot,
  plan: MergeRestorePlan
): SchoolDatabaseSnapshot {
  return {
    ...currentSnapshot,
    ...plan.mergedData,
  };
}

/**
 * Scans ONLY non-essential temporary/duplicate items safe for optional cleanup.
 * Hard-blocks every table in PROTECTED_ERP_TABLES.
 */
export function scanPostImportCleanupCandidates(
  snapshot: SchoolDatabaseSnapshot
): CleanupScanResult {
  const candidates: CleanupCandidate[] = [];

  // 1. Stale read notifications older than 90 days (never unread or emergency)
  const ninetyDaysAgoMs = Date.now() - 90 * 24 * 60 * 60 * 1000;
  for (const n of snapshot.notifications || []) {
    if (n.is_read && Date.parse(n.created_at) < ninetyDaysAgoMs) {
      candidates.push({
        id: `clean-notif-${n.id}`,
        category: 'stale_read_notice',
        table: 'notifications',
        recordId: n.id,
        label: n.title,
        reason: 'Already-read alert older than 90 days.',
        estimatedBytes: JSON.stringify(n).length,
        safeToDelete: true,
      });
    }
  }

  // 2. Duplicate gallery image entries pointing to identical image_url (keeps the first copy)
  const seenGalleryUrls = new Set<string>();
  for (const img of snapshot.galleryImages || []) {
    const key = (img.image_url || '').trim().toLowerCase();
    if (!key) continue;
    if (seenGalleryUrls.has(key)) {
      candidates.push({
        id: `clean-gal-${img.id}`,
        category: 'duplicate_upload',
        table: 'galleryImages',
        recordId: img.id,
        label: img.title || img.id,
        reason: 'Duplicate gallery entry referencing an identical image URL (original retained).',
        estimatedBytes: JSON.stringify(img).length,
        safeToDelete: true,
      });
    } else {
      seenGalleryUrls.add(key);
    }
  }

  // 3. Expired draft/temporary announcements past expiry_date (never pinned or published circulars)
  const nowIso = new Date().toISOString().slice(0, 10);
  for (const ann of snapshot.announcements || []) {
    if (
      !ann.is_pinned &&
      ann.status === 'draft' &&
      ann.expiry_date &&
      ann.expiry_date < nowIso
    ) {
      candidates.push({
        id: `clean-ann-${ann.id}`,
        category: 'expired_temp_export',
        table: 'announcements',
        recordId: ann.id,
        label: ann.title,
        reason: `Expired draft notice (expired ${ann.expiry_date}).`,
        estimatedBytes: JSON.stringify(ann).length,
        safeToDelete: true,
      });
    }
  }

  // Safety guarantee: strip any candidate that ever touches a protected table
  const safeCandidates = candidates.filter((c) => !PROTECTED_TABLE_SET.has(c.table));

  const protectedRecordCounts = PROTECTED_ERP_TABLES.map((table) => {
    const val = snapshot[table];
    return {
      table,
      count: Array.isArray(val) ? val.length : val ? 1 : 0,
    };
  });

  return {
    candidates: safeCandidates,
    protectedRecordCounts,
    totalProtectedRecords: protectedRecordCounts.reduce((s, r) => s + r.count, 0),
    totalReclaimableBytes: safeCandidates.reduce((s, c) => s + c.estimatedBytes, 0),
  };
}

export function applySelectiveCleanup(
  snapshot: SchoolDatabaseSnapshot,
  selectedCandidates: CleanupCandidate[]
): { nextSnapshot: SchoolDatabaseSnapshot; removedCount: number; blockedCount: number } {
  const toRemoveByTable = new Map<string, Set<string>>();
  let blockedCount = 0;

  for (const c of selectedCandidates) {
    if (PROTECTED_TABLE_SET.has(c.table)) {
      blockedCount += 1;
      continue;
    }
    const set = toRemoveByTable.get(c.table) || new Set<string>();
    set.add(c.recordId);
    toRemoveByTable.set(c.table, set);
  }

  const nextSnapshot: SchoolDatabaseSnapshot = { ...snapshot };
  let removedCount = 0;

  for (const [table, ids] of toRemoveByTable.entries()) {
    const key = table as keyof SchoolDatabaseSnapshot;
    const current = nextSnapshot[key];
    if (Array.isArray(current)) {
      const filtered = current.filter((row) => {
        const rec = row as unknown as Record<string, unknown>;
        const shouldDrop = typeof rec.id === 'string' && ids.has(rec.id);
        if (shouldDrop) removedCount += 1;
        return !shouldDrop;
      });
      (nextSnapshot as unknown as Record<string, unknown>)[key] = filtered;
    }
  }

  return { nextSnapshot, removedCount, blockedCount };
}

/**
 * Computes separate Database JSON vs File Storage estimates without assuming
 * a fixed Supabase plan quota unless the Admin explicitly supplies one.
 */
export function estimateStorageUsage(
  snapshot: SchoolDatabaseSnapshot,
  verifiedQuotaMb: number | null = null
): StorageUsageReport {
  const tableBreakdown: Array<{ table: string; records: number; bytes: number }> = [];
  let databaseJsonBytes = 0;

  for (const [table, value] of Object.entries(snapshot)) {
    const json = JSON.stringify(value ?? '');
    const bytes = new TextEncoder().encode(json).length;
    databaseJsonBytes += bytes;
    tableBreakdown.push({
      table,
      records: Array.isArray(value) ? value.length : value ? 1 : 0,
      bytes,
    });
  }

  tableBreakdown.sort((a, b) => b.bytes - a.bytes);

  // Separate file storage estimate from manifest references
  const manifest = extractStorageManifest(snapshot);
  const urlBuckets = new Map<string, string[]>();
  let fileAttachmentsEstimatedBytes = 0;

  for (const ref of manifest) {
    // Base64 data URLs give exact byte size; remote URLs use conservative 250 KB metadata estimate
    const url = ref.sourceUrl || '';
    if (url.startsWith('data:')) {
      fileAttachmentsEstimatedBytes += Math.round((url.length * 3) / 4);
    } else if (ref.sizeBytes) {
      fileAttachmentsEstimatedBytes += ref.sizeBytes;
    } else {
      fileAttachmentsEstimatedBytes += 250 * 1024;
    }
    const norm = url.trim().toLowerCase();
    if (norm) {
      const list = urlBuckets.get(norm) || [];
      list.push(ref.fileName);
      urlBuckets.set(norm, list);
    }
  }

  const duplicateFileGroups = Array.from(urlBuckets.entries())
    .filter(([, names]) => names.length > 1)
    .map(([key, names]) => ({ key: key.slice(0, 80), count: names.length, urls: names }));

  const totalEstimatedBytes = databaseJsonBytes + fileAttachmentsEstimatedBytes;
  const databaseJsonMb = Number((databaseJsonBytes / (1024 * 1024)).toFixed(2));
  const fileAttachmentsEstimatedMb = Number(
    (fileAttachmentsEstimatedBytes / (1024 * 1024)).toFixed(2)
  );
  const totalEstimatedMb = Number((totalEstimatedBytes / (1024 * 1024)).toFixed(2));

  const quotaVerified = typeof verifiedQuotaMb === 'number' && verifiedQuotaMb > 0;
  const utilizationPercent = quotaVerified
    ? Math.min(100, Number(((totalEstimatedMb / verifiedQuotaMb) * 100).toFixed(1)))
    : null;

  let status: StorageUsageReport['status'] = 'unknown_quota';
  if (utilizationPercent !== null) {
    if (utilizationPercent >= 90) status = 'critical';
    else if (utilizationPercent >= 75) status = 'warning';
    else status = 'healthy';
  }

  return {
    databaseJsonBytes,
    databaseJsonMb,
    fileAttachmentsEstimatedBytes,
    fileAttachmentsEstimatedMb,
    totalEstimatedBytes,
    totalEstimatedMb,
    duplicateFileGroups,
    configuredQuotaMb: quotaVerified ? verifiedQuotaMb : null,
    quotaVerified,
    utilizationPercent,
    status,
    tableBreakdown,
  };
}

export function computeNextBackupIso(
  frequency: BackupScheduleConfig['frequency'],
  fromIso = new Date().toISOString()
): string {
  const dt = new Date(fromIso);
  if (frequency === 'daily') dt.setDate(dt.getDate() + 1);
  else if (frequency === 'weekly') dt.setDate(dt.getDate() + 7);
  else dt.setMonth(dt.getMonth() + 1);
  return dt.toISOString();
}
