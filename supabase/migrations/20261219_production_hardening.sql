-- ============================================================================
-- ROYAL INTERNATIONAL SCHOOL ERP — PRODUCTION HARDENING MIGRATION
-- Date: 2026-12-19
-- Covers: RLS Audit & Tightening (9 roles), Class/Section Scoping,
--         Parent-Child Ownership, Private Storage, RFID Nonce/Replay Table,
--         Notification Retries & Preferences, Monitoring Tables,
--         ERP Hardening Tables, SQL Aggregation RPCs & Composite Indexes.
-- ============================================================================

-- 1. SECURITY & OWNERSHIP HELPER FUNCTIONS (SECURITY DEFINER, safe search_path)
CREATE OR REPLACE FUNCTION public.current_teacher_id()
RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id::text FROM public.teachers WHERE user_id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.current_student_id()
RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id::text FROM public.students WHERE user_id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.current_parent_id()
RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id::text FROM public.parents WHERE user_id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.current_employee_id()
RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id::text FROM public.employees WHERE user_id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role::text FROM public.profiles WHERE id = auth.uid() AND is_active = true LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_sensitive_admin()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(public.current_user_role() IN ('super_admin', 'admin', 'principal', 'accountant'), false);
$$;

CREATE OR REPLACE FUNCTION public.is_teacher_of_section(p_class_id text, p_section_id text)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.teacher_assignments ta
    WHERE ta.teacher_id::text = public.current_teacher_id()
      AND ta.class_id::text = p_class_id
      AND (p_section_id IS NULL OR ta.section_id::text = p_section_id)
  );
$$;

CREATE OR REPLACE FUNCTION public.is_parent_of_student(p_student_id text)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.student_parents sp
    WHERE sp.parent_id::text = public.current_parent_id()
      AND sp.student_id::text = p_student_id
  );
$$;

-- 2. PRIVATE STORAGE BUCKET FOR SENSITIVE STUDENT & STAFF DOCUMENTS
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'student-documents',
  'student-documents',
  false,
  15728640,
  ARRAY['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET public = false;

DROP POLICY IF EXISTS "student_documents_bucket_read" ON storage.objects;
CREATE POLICY "student_documents_bucket_read" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'student-documents'
    AND (
      public.current_user_role() IN ('super_admin', 'admin', 'principal')
      OR (storage.foldername(name))[1] = public.current_student_id()
      OR public.is_parent_of_student((storage.foldername(name))[1])
      OR (storage.foldername(name))[1] = public.current_teacher_id()
      OR (storage.foldername(name))[1] = public.current_employee_id()
    )
  );

DROP POLICY IF EXISTS "student_documents_bucket_write" ON storage.objects;
CREATE POLICY "student_documents_bucket_write" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'student-documents'
    AND public.current_user_role() IN ('super_admin', 'admin', 'principal', 'teacher', 'employee')
  );

-- 3. RLS AUDIT & HARDENING ON EXISTING ERP TABLES
-- 3a. Library issues: allow self-read for students, teachers & employees
ALTER TABLE IF EXISTS public.library_issues ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "library_issues_member_self_read" ON public.library_issues;
CREATE POLICY "library_issues_member_self_read" ON public.library_issues
  FOR SELECT TO authenticated
  USING (
    public.current_user_role() IN ('super_admin', 'admin', 'principal', 'librarian')
    OR member_id::text IN (
      public.current_student_id(),
      public.current_teacher_id(),
      public.current_employee_id()
    )
    OR public.is_parent_of_student(member_id::text)
  );

-- 3b. Period attendance: enforce teacher class/section assignment scoping
ALTER TABLE IF EXISTS public.period_attendance ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "period_attendance_teacher_write" ON public.period_attendance;
CREATE POLICY "period_attendance_teacher_write" ON public.period_attendance
  FOR ALL TO authenticated
  USING (
    public.current_user_role() IN ('super_admin', 'admin', 'principal')
    OR (
      public.current_user_role() = 'teacher'
      AND public.is_teacher_of_section(class_id::text, section_id::text)
    )
  )
  WITH CHECK (
    public.current_user_role() IN ('super_admin', 'admin', 'principal')
    OR (
      public.current_user_role() = 'teacher'
      AND public.is_teacher_of_section(class_id::text, section_id::text)
    )
  );

-- 3c. Marks: restrict teacher writes to assigned class/section & parent/student to own rows
ALTER TABLE IF EXISTS public.marks ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "marks_scoped_read" ON public.marks;
CREATE POLICY "marks_scoped_read" ON public.marks
  FOR SELECT TO authenticated
  USING (
    public.current_user_role() IN ('super_admin', 'admin', 'principal')
    OR student_id::text = public.current_student_id()
    OR public.is_parent_of_student(student_id::text)
    OR (
      public.current_user_role() = 'teacher'
      AND EXISTS (
        SELECT 1 FROM public.students s
        WHERE s.id::text = marks.student_id::text
          AND public.is_teacher_of_section(s.class_id::text, s.section_id::text)
      )
    )
  );

DROP POLICY IF EXISTS "marks_scoped_teacher_write" ON public.marks;
CREATE POLICY "marks_scoped_teacher_write" ON public.marks
  FOR ALL TO authenticated
  USING (
    public.current_user_role() IN ('super_admin', 'admin', 'principal')
    OR (
      public.current_user_role() = 'teacher'
      AND EXISTS (
        SELECT 1 FROM public.students s
        WHERE s.id::text = marks.student_id::text
          AND public.is_teacher_of_section(s.class_id::text, s.section_id::text)
      )
    )
  )
  WITH CHECK (
    public.current_user_role() IN ('super_admin', 'admin', 'principal')
    OR (
      public.current_user_role() = 'teacher'
      AND EXISTS (
        SELECT 1 FROM public.students s
        WHERE s.id::text = marks.student_id::text
          AND public.is_teacher_of_section(s.class_id::text, s.section_id::text)
      )
    )
  );

-- 3d. Managed documents: owner-scoped access, admins see all
ALTER TABLE IF EXISTS public.managed_documents ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "managed_documents_owner_read" ON public.managed_documents;
CREATE POLICY "managed_documents_owner_read" ON public.managed_documents
  FOR SELECT TO authenticated
  USING (
    public.current_user_role() IN ('super_admin', 'admin', 'principal')
    OR entity_id::text IN (
      public.current_student_id(),
      public.current_teacher_id(),
      public.current_employee_id()
    )
    OR (entity_type = 'student' AND public.is_parent_of_student(entity_id::text))
    OR (public.current_user_role() = 'accountant' AND entity_type IN ('invoice', 'expense', 'payroll'))
  );

ALTER TABLE IF EXISTS public.document_activity_logs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "doc_activity_admin_only" ON public.document_activity_logs;
CREATE POLICY "doc_activity_admin_only" ON public.document_activity_logs
  FOR SELECT TO authenticated
  USING (public.current_user_role() IN ('super_admin', 'admin', 'principal'));

-- 3e. Financial tables: strict authorization (accountant & super_admin; parents own children)
ALTER TABLE IF EXISTS public.student_fee_assignments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "fee_assignments_strict_read" ON public.student_fee_assignments;
CREATE POLICY "fee_assignments_strict_read" ON public.student_fee_assignments
  FOR SELECT TO authenticated
  USING (
    public.current_user_role() IN ('super_admin', 'accountant', 'principal', 'admin')
    OR student_id::text = public.current_student_id()
    OR public.is_parent_of_student(student_id::text)
  );

ALTER TABLE IF EXISTS public.payment_submissions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "payment_submissions_strict_read" ON public.payment_submissions;
CREATE POLICY "payment_submissions_strict_read" ON public.payment_submissions
  FOR SELECT TO authenticated
  USING (
    public.current_user_role() IN ('super_admin', 'accountant', 'principal', 'admin')
    OR parent_id::text = public.current_parent_id()
    OR public.is_parent_of_student(student_id::text)
  );

-- 4. PRODUCTION RFID SECURITY TABLES (HMAC CREDENTIALS + REPLAY PROTECTION)
CREATE TABLE IF NOT EXISTS public.rfid_device_credentials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  device_id text NOT NULL UNIQUE,
  key_version integer NOT NULL DEFAULT 1,
  secret_hash text NOT NULL,
  secret_env_key text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  last_heartbeat_at timestamptz,
  last_ip text,
  firmware_version text,
  rotated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.rfid_device_credentials ENABLE ROW LEVEL SECURITY;
-- Zero client access: Edge Function uses service_role key exclusively.
DROP POLICY IF EXISTS "rfid_creds_super_admin_meta_only" ON public.rfid_device_credentials;
CREATE POLICY "rfid_creds_super_admin_meta_only" ON public.rfid_device_credentials
  FOR SELECT TO authenticated
  USING (public.current_user_role() = 'super_admin');

CREATE TABLE IF NOT EXISTS public.rfid_nonces (
  nonce text PRIMARY KEY,
  device_id text NOT NULL,
  seen_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '15 minutes')
);
ALTER TABLE public.rfid_nonces ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS idx_rfid_nonces_expires_at ON public.rfid_nonces (expires_at);

-- 5. NOTIFICATION INFRASTRUCTURE TABLES
CREATE TABLE IF NOT EXISTS public.notification_preferences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  channel text NOT NULL CHECK (channel IN ('push', 'email', 'whatsapp', 'in_app')),
  category text NOT NULL CHECK (category IN ('attendance', 'fees', 'exams', 'timetable', 'calendar', 'security')),
  is_enabled boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, channel, category)
);
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "notif_prefs_self" ON public.notification_preferences;
CREATE POLICY "notif_prefs_self" ON public.notification_preferences
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE TABLE IF NOT EXISTS public.notification_delivery_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  notification_id text NOT NULL,
  recipient_id text NOT NULL,
  recipient_address text NOT NULL,
  channel text NOT NULL CHECK (channel IN ('push', 'email', 'whatsapp', 'in_app')),
  provider text NOT NULL DEFAULT 'unconfigured',
  status text NOT NULL CHECK (status IN ('queued', 'sent', 'delivered', 'failed', 'retrying', 'simulated')),
  attempt_count integer NOT NULL DEFAULT 1,
  max_attempts integer NOT NULL DEFAULT 3,
  last_error text,
  provider_message_id text,
  next_retry_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.notification_delivery_attempts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "notif_attempts_admin_read" ON public.notification_delivery_attempts;
CREATE POLICY "notif_attempts_admin_read" ON public.notification_delivery_attempts
  FOR SELECT TO authenticated
  USING (public.current_user_role() IN ('super_admin', 'admin', 'principal'));

CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  endpoint text NOT NULL UNIQUE,
  p256dh text NOT NULL,
  auth_secret text NOT NULL,
  user_agent text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "push_subs_owner" ON public.push_subscriptions;
CREATE POLICY "push_subs_owner" ON public.push_subscriptions
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- 6. SUPER ADMIN OPERATIONS & SECURITY MONITORING TABLES
CREATE TABLE IF NOT EXISTS public.user_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL,
  device_hint text,
  ip_hint text,
  aal text DEFAULT 'aal1',
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked', 'expired')),
  started_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '8 hours')
);
ALTER TABLE public.user_sessions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "user_sessions_self_or_super" ON public.user_sessions;
CREATE POLICY "user_sessions_self_or_super" ON public.user_sessions
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.current_user_role() = 'super_admin');

CREATE TABLE IF NOT EXISTS public.background_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_type text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'running', 'completed', 'failed')),
  attempts integer NOT NULL DEFAULT 0,
  last_error text,
  scheduled_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.background_jobs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "bg_jobs_super_admin" ON public.background_jobs;
CREATE POLICY "bg_jobs_super_admin" ON public.background_jobs
  FOR ALL TO authenticated
  USING (public.current_user_role() = 'super_admin')
  WITH CHECK (public.current_user_role() = 'super_admin');

CREATE TABLE IF NOT EXISTS public.backup_status_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  backup_type text NOT NULL CHECK (backup_type IN ('automated_daily', 'manual_snapshot', 'pitr_checkpoint')),
  status text NOT NULL CHECK (status IN ('succeeded', 'warning', 'failed', 'restore_verified')),
  size_mb numeric(10, 2) NOT NULL DEFAULT 0,
  checksum_sha256 text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.backup_status_logs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "backup_logs_super_admin" ON public.backup_status_logs;
CREATE POLICY "backup_logs_super_admin" ON public.backup_status_logs
  FOR SELECT TO authenticated
  USING (public.current_user_role() = 'super_admin');

CREATE TABLE IF NOT EXISTS public.security_incidents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  severity text NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  category text NOT NULL,
  summary text NOT NULL,
  actor_email text,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'investigating', 'resolved')),
  resolved_by uuid REFERENCES auth.users(id),
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.security_incidents ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "sec_incidents_super_admin" ON public.security_incidents;
CREATE POLICY "sec_incidents_super_admin" ON public.security_incidents
  FOR ALL TO authenticated
  USING (public.current_user_role() = 'super_admin')
  WITH CHECK (public.current_user_role() = 'super_admin');

-- 7. ERP HARDENING TABLES (Re-eval, Library Reservations, Payroll Locks, Expenses, Docs, Calendar, Subs)
CREATE TABLE IF NOT EXISTS public.exam_reevaluation_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id text NOT NULL,
  student_id text NOT NULL,
  subject_id text NOT NULL,
  current_marks numeric(5, 2) NOT NULL,
  revised_marks numeric(5, 2),
  reason text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'under_review', 'approved', 'rejected')),
  reviewed_by text,
  review_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.exam_reevaluation_requests ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "reeval_scoped_read" ON public.exam_reevaluation_requests;
CREATE POLICY "reeval_scoped_read" ON public.exam_reevaluation_requests
  FOR SELECT TO authenticated
  USING (
    public.current_user_role() IN ('super_admin', 'admin', 'principal', 'teacher')
    OR student_id = public.current_student_id()
    OR public.is_parent_of_student(student_id)
  );

CREATE TABLE IF NOT EXISTS public.library_reservations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  book_id text NOT NULL,
  member_id text NOT NULL,
  member_name text NOT NULL,
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'ready', 'fulfilled', 'cancelled')),
  reserved_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz
);
ALTER TABLE public.library_reservations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "lib_res_access" ON public.library_reservations;
CREATE POLICY "lib_res_access" ON public.library_reservations
  FOR SELECT TO authenticated
  USING (
    public.current_user_role() IN ('super_admin', 'admin', 'principal', 'librarian')
    OR member_id IN (public.current_student_id(), public.current_teacher_id(), public.current_employee_id())
  );

CREATE TABLE IF NOT EXISTS public.salary_revisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id text NOT NULL,
  previous_gross numeric(12, 2) NOT NULL,
  revised_gross numeric(12, 2) NOT NULL,
  effective_from date NOT NULL,
  reason text NOT NULL,
  approved_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.salary_revisions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "salary_rev_finance" ON public.salary_revisions;
CREATE POLICY "salary_rev_finance" ON public.salary_revisions
  FOR SELECT TO authenticated
  USING (public.current_user_role() IN ('super_admin', 'accountant'));

CREATE TABLE IF NOT EXISTS public.payroll_period_locks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  month_key text NOT NULL UNIQUE, -- e.g. '2026-12'
  locked_by text NOT NULL,
  locked_at timestamptz NOT NULL DEFAULT now(),
  notes text
);
ALTER TABLE public.payroll_period_locks ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "payroll_locks_finance" ON public.payroll_period_locks;
CREATE POLICY "payroll_locks_finance" ON public.payroll_period_locks
  FOR ALL TO authenticated
  USING (public.current_user_role() IN ('super_admin', 'accountant'))
  WITH CHECK (public.current_user_role() IN ('super_admin', 'accountant'));

CREATE TABLE IF NOT EXISTS public.inventory_maintenance_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_id text NOT NULL,
  maintenance_date date NOT NULL,
  vendor text NOT NULL,
  cost numeric(12, 2) NOT NULL DEFAULT 0,
  summary text NOT NULL,
  next_due_date date,
  recorded_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.inventory_maintenance_logs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "inv_maint_read" ON public.inventory_maintenance_logs;
CREATE POLICY "inv_maint_read" ON public.inventory_maintenance_logs
  FOR SELECT TO authenticated
  USING (public.current_user_role() IN ('super_admin', 'admin', 'principal', 'accountant'));

CREATE TABLE IF NOT EXISTS public.expense_approvals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  expense_id text NOT NULL,
  level integer NOT NULL CHECK (level IN (1, 2)),
  approver_role text NOT NULL,
  approver_email text NOT NULL,
  decision text NOT NULL CHECK (decision IN ('verified', 'approved', 'rejected')),
  remarks text,
  decided_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.expense_approvals ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "exp_approvals_finance" ON public.expense_approvals;
CREATE POLICY "exp_approvals_finance" ON public.expense_approvals
  FOR ALL TO authenticated
  USING (public.current_user_role() IN ('super_admin', 'accountant', 'principal'))
  WITH CHECK (public.current_user_role() IN ('super_admin', 'accountant', 'principal'));

CREATE TABLE IF NOT EXISTS public.document_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id text NOT NULL,
  version_number integer NOT NULL,
  storage_path text NOT NULL,
  uploaded_by text NOT NULL,
  change_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (document_id, version_number)
);
ALTER TABLE public.document_versions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "doc_versions_admin" ON public.document_versions;
CREATE POLICY "doc_versions_admin" ON public.document_versions
  FOR SELECT TO authenticated
  USING (public.current_user_role() IN ('super_admin', 'admin', 'principal'));

CREATE TABLE IF NOT EXISTS public.calendar_reminders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  calendar_event_id text NOT NULL,
  lead_days integer NOT NULL DEFAULT 3,
  target_roles text[] NOT NULL DEFAULT ARRAY['teacher', 'parent', 'student'],
  channel text NOT NULL DEFAULT 'in_app',
  status text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'sent', 'cancelled')),
  scheduled_for timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.calendar_reminders ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "cal_reminders_read" ON public.calendar_reminders;
CREATE POLICY "cal_reminders_read" ON public.calendar_reminders
  FOR SELECT TO authenticated
  USING (auth.uid() IS NOT NULL);

-- 8. SQL AGGREGATION RPC FUNCTIONS (AVOIDS DOWNLOADING FULL HISTORIES)
CREATE OR REPLACE FUNCTION public.get_dashboard_attendance_summary(
  p_date_from date DEFAULT (current_date - interval '30 days')::date,
  p_date_to date DEFAULT current_date,
  p_class_id text DEFAULT NULL
)
RETURNS TABLE (
  class_id text,
  total_records bigint,
  present_count bigint,
  absent_count bigint,
  attendance_pct numeric
)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    s.class_id::text,
    COUNT(*)::bigint AS total_records,
    COUNT(*) FILTER (WHERE a.status = 'Present')::bigint AS present_count,
    COUNT(*) FILTER (WHERE a.status = 'Absent')::bigint AS absent_count,
    ROUND(
      (COUNT(*) FILTER (WHERE a.status = 'Present')::numeric / NULLIF(COUNT(*), 0)) * 100,
      2
    ) AS attendance_pct
  FROM public.attendance a
  JOIN public.students s ON s.id = a.student_id
  WHERE public.current_user_role() IN ('super_admin', 'admin', 'principal', 'teacher')
    AND a.date BETWEEN p_date_from AND p_date_to
    AND (p_class_id IS NULL OR s.class_id::text = p_class_id)
  GROUP BY s.class_id;
$$;

CREATE OR REPLACE FUNCTION public.get_finance_pnl_summary(
  p_date_from date,
  p_date_to date
)
RETURNS TABLE (
  total_collected numeric,
  total_pending numeric,
  total_expenses numeric,
  net_surplus numeric
)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  WITH col AS (
    SELECT COALESCE(SUM(amount), 0) AS amt
    FROM public.fee_payments
    WHERE public.current_user_role() IN ('super_admin', 'accountant', 'principal')
      AND paid_at::date BETWEEN p_date_from AND p_date_to
  ),
  pend AS (
    SELECT COALESCE(SUM(amount_due - amount_paid), 0) AS amt
    FROM public.student_fee_assignments
    WHERE public.current_user_role() IN ('super_admin', 'accountant', 'principal')
      AND due_date BETWEEN p_date_from AND p_date_to
      AND (amount_due - amount_paid) > 0
  ),
  exp AS (
    SELECT COALESCE(SUM(amount), 0) AS amt
    FROM public.expenses
    WHERE public.current_user_role() IN ('super_admin', 'accountant', 'principal')
      AND expense_date BETWEEN p_date_from AND p_date_to
      AND status = 'Approved'
  )
  SELECT
    col.amt AS total_collected,
    pend.amt AS total_pending,
    exp.amt AS total_expenses,
    (col.amt - exp.amt) AS net_surplus
  FROM col, pend, exp;
$$;

CREATE OR REPLACE FUNCTION public.get_exam_subject_stats(p_exam_id text)
RETURNS TABLE (
  subject_id text,
  appeared bigint,
  avg_marks numeric,
  highest_marks numeric,
  lowest_marks numeric
)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    m.subject_id::text,
    COUNT(*)::bigint AS appeared,
    ROUND(AVG(m.marks_obtained)::numeric, 2) AS avg_marks,
    MAX(m.marks_obtained)::numeric AS highest_marks,
    MIN(m.marks_obtained)::numeric AS lowest_marks
  FROM public.marks m
  WHERE public.current_user_role() IN ('super_admin', 'admin', 'principal', 'teacher')
    AND m.exam_id::text = p_exam_id
  GROUP BY m.subject_id;
$$;

-- 9. COMPOSITE INDEXES FOR 1,500+ STUDENTS & HIGH CONCURRENCY
CREATE INDEX IF NOT EXISTS idx_students_class_section_status ON public.students (class_id, section_id, status);
CREATE INDEX IF NOT EXISTS idx_attendance_student_date ON public.attendance (student_id, date DESC);
CREATE INDEX IF NOT EXISTS idx_attendance_date_status ON public.attendance (date DESC, status);
CREATE INDEX IF NOT EXISTS idx_period_att_class_section_date ON public.period_attendance (class_id, section_id, date DESC);
CREATE INDEX IF NOT EXISTS idx_marks_exam_student_subject ON public.marks (exam_id, student_id, subject_id);
CREATE INDEX IF NOT EXISTS idx_fee_assignments_student_due ON public.student_fee_assignments (student_id, due_date, status);
CREATE INDEX IF NOT EXISTS idx_payment_submissions_status_created ON public.payment_submissions (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_rfid_events_card_ts ON public.rfid_events (card_uid, event_timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_rfid_events_device_ts ON public.rfid_events (device_id, event_timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_library_issues_member_status ON public.library_issues (member_id, status);
CREATE INDEX IF NOT EXISTS idx_expenses_dept_status_date ON public.expenses (department, status, expense_date DESC);
CREATE INDEX IF NOT EXISTS idx_notif_attempts_status_retry ON public.notification_delivery_attempts (status, next_retry_at);
CREATE INDEX IF NOT EXISTS idx_security_login_created ON public.security_login_attempts (created_at DESC, status);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON public.audit_logs (created_at DESC);
