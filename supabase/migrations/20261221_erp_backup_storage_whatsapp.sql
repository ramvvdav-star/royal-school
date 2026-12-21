-- Migration: ERP Backup, Merge Restore, Storage Tracking, Timetable Templates,
-- Google Sheets Sync Queue & Centralized WhatsApp Enquiry Number
-- Date: 2026-12-21

-- 1. Centralized WhatsApp enquiry number in school_settings
ALTER TABLE public.school_settings
  ADD COLUMN IF NOT EXISTS whatsapp_number text;

-- 2. Reusable timetable templates (cross-device persistence for Admin/Academic teams)
CREATE TABLE IF NOT EXISTS public.timetable_templates (
  id text PRIMARY KEY,
  name text NOT NULL,
  description text,
  periods_per_day integer NOT NULL DEFAULT 7 CHECK (periods_per_day BETWEEN 1 AND 12),
  working_days jsonb NOT NULL DEFAULT '["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"]'::jsonb,
  slot_presets jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Scheduled backup configuration
CREATE TABLE IF NOT EXISTS public.backup_schedules (
  id text PRIMARY KEY DEFAULT 'default',
  enabled boolean NOT NULL DEFAULT false,
  frequency text NOT NULL DEFAULT 'daily' CHECK (frequency IN ('daily', 'weekly', 'monthly')),
  retention_count integer NOT NULL DEFAULT 14 CHECK (retention_count BETWEEN 3 AND 90),
  include_storage_manifest boolean NOT NULL DEFAULT true,
  last_backup_at timestamptz,
  next_scheduled_at timestamptz,
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 4. Backup archive metadata & SHA-256 checksum catalog
CREATE TABLE IF NOT EXISTS public.backup_archives (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  schema_version text NOT NULL,
  storage_path text,
  checksum_sha256 text NOT NULL,
  table_counts jsonb NOT NULL DEFAULT '{}'::jsonb,
  storage_manifest_count integer NOT NULL DEFAULT 0,
  size_bytes bigint NOT NULL DEFAULT 0,
  notes text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 5. Non-destructive merge restore & post-import cleanup audit trail
CREATE TABLE IF NOT EXISTS public.import_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  operation_type text NOT NULL CHECK (operation_type IN ('merge_restore', 'post_import_cleanup')),
  archive_checksum text,
  inserted_count integer NOT NULL DEFAULT 0,
  updated_newer_count integer NOT NULL DEFAULT 0,
  skipped_duplicate_count integer NOT NULL DEFAULT 0,
  preserved_existing_count integer NOT NULL DEFAULT 0,
  conflict_count integer NOT NULL DEFAULT 0,
  removed_temp_count integer NOT NULL DEFAULT 0,
  summary jsonb NOT NULL DEFAULT '{}'::jsonb,
  performed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  performed_at timestamptz NOT NULL DEFAULT now()
);

-- 6. Storage usage snapshots (database vs file storage tracked separately; never assumes fixed quota)
CREATE TABLE IF NOT EXISTS public.storage_usage_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  database_bytes bigint NOT NULL DEFAULT 0,
  file_storage_bytes bigint NOT NULL DEFAULT 0,
  verified_quota_mb numeric,
  quota_verified boolean NOT NULL DEFAULT false,
  duplicate_upload_groups integer NOT NULL DEFAULT 0,
  notes text,
  captured_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  captured_at timestamptz NOT NULL DEFAULT now()
);

-- 7. Google Sheets outbound sync queue (consumed strictly by sync-google-sheets Edge Function)
CREATE TABLE IF NOT EXISTS public.google_sheets_sync_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type text NOT NULL,
  source_table text NOT NULL,
  source_record_id text NOT NULL,
  row_values jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'synced', 'failed')),
  last_error text,
  synced_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (source_table, source_record_id, event_type)
);

CREATE INDEX IF NOT EXISTS idx_gsheets_queue_status_created
  ON public.google_sheets_sync_queue (status, created_at);

-- Helper: verify current user is admin or super_admin
CREATE OR REPLACE FUNCTION public.is_ris_admin_or_owner()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.role IN ('admin', 'super_admin')
  );
$$;

-- Enable Row Level Security on all new tables
ALTER TABLE public.timetable_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.backup_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.backup_archives ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.import_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.storage_usage_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.google_sheets_sync_queue ENABLE ROW LEVEL SECURITY;

-- Policies: timetable_templates (staff read, admin/super_admin write)
DROP POLICY IF EXISTS timetable_templates_select_staff ON public.timetable_templates;
CREATE POLICY timetable_templates_select_staff
  ON public.timetable_templates FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.role IN ('admin', 'super_admin', 'principal', 'teacher')
    )
  );

DROP POLICY IF EXISTS timetable_templates_manage_admin ON public.timetable_templates;
CREATE POLICY timetable_templates_manage_admin
  ON public.timetable_templates FOR ALL
  USING (public.is_ris_admin_or_owner())
  WITH CHECK (public.is_ris_admin_or_owner());

-- Policies: backup_schedules (admin/super_admin only)
DROP POLICY IF EXISTS backup_schedules_admin_all ON public.backup_schedules;
CREATE POLICY backup_schedules_admin_all
  ON public.backup_schedules FOR ALL
  USING (public.is_ris_admin_or_owner())
  WITH CHECK (public.is_ris_admin_or_owner());

-- Policies: backup_archives (admin/super_admin only; no public read)
DROP POLICY IF EXISTS backup_archives_admin_all ON public.backup_archives;
CREATE POLICY backup_archives_admin_all
  ON public.backup_archives FOR ALL
  USING (public.is_ris_admin_or_owner())
  WITH CHECK (public.is_ris_admin_or_owner());

-- Policies: import_audit_logs (append-only audit for admin/super_admin; no deletes)
DROP POLICY IF EXISTS import_audit_logs_admin_select ON public.import_audit_logs;
CREATE POLICY import_audit_logs_admin_select
  ON public.import_audit_logs FOR SELECT
  USING (public.is_ris_admin_or_owner());

DROP POLICY IF EXISTS import_audit_logs_admin_insert ON public.import_audit_logs;
CREATE POLICY import_audit_logs_admin_insert
  ON public.import_audit_logs FOR INSERT
  WITH CHECK (public.is_ris_admin_or_owner());

-- Policies: storage_usage_snapshots (admin/super_admin only)
DROP POLICY IF EXISTS storage_usage_snapshots_admin_all ON public.storage_usage_snapshots;
CREATE POLICY storage_usage_snapshots_admin_all
  ON public.storage_usage_snapshots FOR ALL
  USING (public.is_ris_admin_or_owner())
  WITH CHECK (public.is_ris_admin_or_owner());

-- Policies: google_sheets_sync_queue (admin/super_admin/accountant read & enqueue; Edge Function updates via service role)
DROP POLICY IF EXISTS gsheets_queue_staff_select ON public.google_sheets_sync_queue;
CREATE POLICY gsheets_queue_staff_select
  ON public.google_sheets_sync_queue FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.role IN ('admin', 'super_admin', 'accountant')
    )
  );

DROP POLICY IF EXISTS gsheets_queue_admin_insert ON public.google_sheets_sync_queue;
CREATE POLICY gsheets_queue_admin_insert
  ON public.google_sheets_sync_queue FOR INSERT
  WITH CHECK (public.is_ris_admin_or_owner());
