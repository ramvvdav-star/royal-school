-- ============================================================================
-- MIGRATION: ROYAL INTERNATIONAL SCHOOL — ACCOUNTING & FEE MANAGEMENT SYSTEM
-- Preserves all existing tables, profiles, students, parents, and CMS data.
-- Adds relational accounting, UPI verification, receipts, reconciliation,
-- refunds, academic-year carry-forward, reminders, and immutable audit logs.
-- ============================================================================

-- 1. Expand role check on public.profiles to support 'accountant' & 'principal'
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check
  check (role in ('admin', 'accountant', 'principal', 'teacher', 'parent', 'student'));

-- Optional finance permission flag on teachers (default false)
alter table public.teachers
  add column if not exists can_access_finance boolean not null default false;

-- Role helper functions
create or replace function public.is_finance_operator()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_user_role() in ('admin', 'accountant'), false);
$$;

create or replace function public.is_finance_viewer()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_user_role() in ('admin', 'accountant', 'principal'), false)
    or exists (
      select 1 from public.teachers t
      where t.user_id = auth.uid() and t.can_access_finance = true and t.is_active = true
    );
$$;

-- 2. Academic Sessions
create table if not exists public.academic_sessions (
  id text primary key,
  name text not null unique,
  start_date date not null,
  end_date date not null,
  is_current boolean not null default false,
  status text not null default 'Active' check (status in ('Active', 'Closed', 'Upcoming')),
  created_at timestamptz not null default now()
);

-- 3. UPI QR & Payment Link Configurations
create table if not exists public.upi_payment_configs (
  id text primary key,
  label text not null,
  upi_id text not null,
  merchant_name text not null default 'Royal International School',
  qr_image_url text not null default '',
  payment_link text not null default '',
  is_active boolean not null default true,
  notes text not null default '',
  updated_at timestamptz not null default now()
);

-- 4. Fee Component Categories
create table if not exists public.fee_categories (
  id text primary key,
  name text not null unique,
  code text not null unique,
  description text not null default '',
  default_amount numeric(10,2) not null default 0 check (default_amount >= 0),
  is_active boolean not null default true,
  display_order integer not null default 0
);

-- Enhance existing fee_structures without breaking historical rows
alter table public.fee_structures
  add column if not exists academic_session_id text references public.academic_sessions(id),
  add column if not exists is_active boolean not null default true,
  add column if not exists is_locked boolean not null default false,
  add column if not exists items jsonb not null default '[]'::jsonb;

-- 5. Component-Wise Student Fee Assignments & Installments
create table if not exists public.student_fee_assignments (
  id text primary key,
  student_id uuid not null references public.students(id) on delete cascade,
  academic_session_id text not null references public.academic_sessions(id),
  fee_structure_id uuid references public.fee_structures(id) on delete set null,
  fee_category_id text not null references public.fee_categories(id),
  component_name text not null,
  installment_label text not null,
  base_amount numeric(10,2) not null check (base_amount >= 0),
  discount_amount numeric(10,2) not null default 0 check (discount_amount >= 0),
  late_fee_amount numeric(10,2) not null default 0 check (late_fee_amount >= 0),
  amount_paid numeric(10,2) not null default 0 check (amount_paid >= 0),
  due_date date not null,
  status text not null default 'Pending' check (status in ('Paid', 'Partial', 'Pending', 'Overdue', 'Carried Forward')),
  is_carried_forward boolean not null default false,
  carried_from_session_id text references public.academic_sessions(id),
  created_at timestamptz not null default now()
);

create index if not exists idx_sfa_student_session on public.student_fee_assignments(student_id, academic_session_id);

-- 6. Discounts & Concessions
create table if not exists public.discounts_concessions (
  id text primary key,
  student_id uuid not null references public.students(id) on delete cascade,
  academic_session_id text not null references public.academic_sessions(id),
  assignment_id text not null references public.student_fee_assignments(id) on delete cascade,
  discount_type text not null check (discount_type in ('Merit', 'Sibling', 'Staff', 'Financial Aid', 'Custom')),
  amount numeric(10,2) not null check (amount >= 0),
  percentage numeric(5,2) not null default 0,
  reason text not null,
  approved_by_name text not null,
  approved_by_role text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 7. Parent UPI Payment Submissions (Pending Verification Queue + Duplicate Prevention)
create table if not exists public.payment_submissions (
  id text primary key,
  student_id uuid not null references public.students(id) on delete cascade,
  parent_id uuid references public.parents(id) on delete set null,
  academic_session_id text not null references public.academic_sessions(id),
  upi_config_id text references public.upi_payment_configs(id),
  amount numeric(10,2) not null check (amount > 0),
  payment_date date not null,
  transaction_id text not null,
  upi_reference_number text not null default '',
  screenshot_path text not null default '',
  screenshot_url text not null default '',
  component_allocations jsonb not null default '[]'::jsonb,
  notes text not null default '',
  status text not null default 'Pending Verification' check (status in ('Pending Verification', 'Approved', 'Rejected')),
  rejection_reason text not null default '',
  verified_by text not null default '',
  verified_by_role text not null default '',
  verified_at timestamptz,
  created_at timestamptz not null default now()
);

-- Prevent duplicate non-rejected transaction IDs or UPI reference numbers
create unique index if not exists idx_unique_active_txn_id
  on public.payment_submissions (lower(trim(transaction_id)))
  where status <> 'Rejected' and trim(transaction_id) <> '';

create unique index if not exists idx_unique_active_upi_ref
  on public.payment_submissions (lower(trim(upi_reference_number)))
  where status <> 'Rejected' and trim(upi_reference_number) <> '';

-- 8. Offline Payments (Cash, UPI at Desk, Cheque Clearance Tracking)
create table if not exists public.offline_payments (
  id text primary key,
  student_id uuid not null references public.students(id) on delete cascade,
  academic_session_id text not null references public.academic_sessions(id),
  payment_method text not null check (payment_method in ('Cash', 'UPI', 'Cheque', 'Other')),
  method_label text not null default '',
  amount numeric(10,2) not null check (amount > 0),
  payment_date date not null,
  reference_number text not null default '',
  cheque_number text not null default '',
  bank_name text not null default '',
  cheque_status text not null default 'N/A' check (cheque_status in ('N/A', 'Pending Clearance', 'Cleared', 'Bounced')),
  component_allocations jsonb not null default '[]'::jsonb,
  recorded_by text not null,
  recorded_by_role text not null,
  recorded_at timestamptz not null default now(),
  notes text not null default ''
);

-- 9. Official Verified Fee Receipts (Never issued for unverified or bounced payments)
create table if not exists public.fee_receipts (
  id text primary key,
  receipt_number text not null unique,
  student_id uuid not null references public.students(id) on delete cascade,
  academic_session_id text not null references public.academic_sessions(id),
  payment_source text not null check (payment_source in ('UPI Submission', 'Offline Payment')),
  source_id text not null,
  payment_method text not null,
  transaction_ref text not null default '',
  payment_date date not null,
  component_breakdown jsonb not null default '[]'::jsonb,
  total_paid numeric(10,2) not null check (total_paid > 0),
  previous_balance numeric(10,2) not null default 0,
  remaining_balance numeric(10,2) not null default 0,
  verified_by text not null,
  status text not null default 'Issued' check (status in ('Issued', 'Cancelled')),
  cancellation_reason text not null default '',
  cancelled_by text not null default '',
  cancelled_at timestamptz,
  created_at timestamptz not null default now()
);

-- 10. Financial Reconciliation Records
create table if not exists public.reconciliation_records (
  id text primary key,
  payment_source text not null check (payment_source in ('UPI Submission', 'Offline Payment')),
  source_id text not null,
  transaction_ref text not null,
  bank_statement_ref text not null default '',
  amount numeric(10,2) not null,
  transaction_date date not null,
  status text not null default 'Unmatched' check (status in ('Matched', 'Unmatched', 'Needs Investigation', 'Duplicate Flagged')),
  reconciled_by text not null default '',
  reconciled_at timestamptz not null default now(),
  notes text not null default ''
);

-- 11. Refund Requests & History
create table if not exists public.refund_requests (
  id text primary key,
  student_id uuid not null references public.students(id) on delete cascade,
  academic_session_id text not null references public.academic_sessions(id),
  receipt_id text references public.fee_receipts(id) on delete set null,
  amount numeric(10,2) not null check (amount > 0),
  reason text not null,
  status text not null default 'Requested' check (status in ('Requested', 'Approved', 'Rejected', 'Processed')),
  requested_by text not null,
  approved_by text not null default '',
  refund_date date not null,
  refund_method text not null check (refund_method in ('Bank Transfer', 'UPI', 'Cheque', 'Cash Office')),
  reference_number text not null default '',
  created_at timestamptz not null default now()
);

-- 12. Fee Reminders Log
create table if not exists public.fee_reminders (
  id text primary key,
  student_id uuid not null references public.students(id) on delete cascade,
  assignment_id text references public.student_fee_assignments(id) on delete set null,
  reminder_type text not null check (reminder_type in ('Upcoming', 'Overdue', 'Installment', 'Approval', 'Rejection', 'Receipt')),
  channel text not null check (channel in ('Portal', 'Email', 'WhatsApp', 'SMS')),
  delivery_status text not null,
  message text not null,
  created_at timestamptz not null default now()
);

-- 13. Immutable Accounting Audit Log
create table if not exists public.accounting_audit_logs (
  id text primary key,
  actor_id uuid references public.profiles(id) on delete set null,
  actor_email text not null,
  actor_role text not null,
  action text not null,
  entity_type text not null,
  entity_id text not null default '',
  previous_value text not null default '',
  updated_value text not null default '',
  details text not null default '',
  created_at timestamptz not null default now()
);

-- Enable RLS across all accounting tables
alter table public.academic_sessions enable row level security;
alter table public.upi_payment_configs enable row level security;
alter table public.fee_categories enable row level security;
alter table public.student_fee_assignments enable row level security;
alter table public.discounts_concessions enable row level security;
alter table public.payment_submissions enable row level security;
alter table public.offline_payments enable row level security;
alter table public.fee_receipts enable row level security;
alter table public.reconciliation_records enable row level security;
alter table public.refund_requests enable row level security;
alter table public.fee_reminders enable row level security;
alter table public.accounting_audit_logs enable row level security;

-- RLS Policies
create policy "Auth read sessions" on public.academic_sessions for select using (auth.uid() is not null);
create policy "Finance ops write sessions" on public.academic_sessions for all using (public.is_finance_operator()) with check (public.is_finance_operator());

create policy "Auth read active upi configs" on public.upi_payment_configs for select using (auth.uid() is not null and (is_active = true or public.is_finance_viewer()));
create policy "Finance ops write upi configs" on public.upi_payment_configs for all using (public.is_finance_operator()) with check (public.is_finance_operator());

create policy "Auth read fee categories" on public.fee_categories for select using (auth.uid() is not null);
create policy "Finance ops write fee categories" on public.fee_categories for all using (public.is_finance_operator()) with check (public.is_finance_operator());

create policy "Scoped read student fee assignments" on public.student_fee_assignments for select using (
  public.is_finance_viewer() or public.is_parent_of_student(student_id)
);
create policy "Finance ops write student fee assignments" on public.student_fee_assignments for all using (public.is_finance_operator()) with check (public.is_finance_operator());

create policy "Scoped read discounts" on public.discounts_concessions for select using (
  public.is_finance_viewer() or public.is_parent_of_student(student_id)
);
create policy "Finance ops write discounts" on public.discounts_concessions for all using (public.is_finance_operator()) with check (public.is_finance_operator());

create policy "Scoped read payment submissions" on public.payment_submissions for select using (
  public.is_finance_viewer() or public.is_parent_of_student(student_id)
);
create policy "Parents submit pending payments" on public.payment_submissions for insert with check (
  public.is_parent_of_student(student_id) and status = 'Pending Verification'
);
create policy "Finance ops verify payment submissions" on public.payment_submissions for update using (
  public.is_finance_operator()
);

create policy "Finance read offline payments" on public.offline_payments for select using (
  public.is_finance_viewer() or public.is_parent_of_student(student_id)
);
create policy "Finance ops write offline payments" on public.offline_payments for all using (public.is_finance_operator()) with check (public.is_finance_operator());

create policy "Scoped read fee receipts" on public.fee_receipts for select using (
  public.is_finance_viewer() or public.is_parent_of_student(student_id)
);
create policy "Finance ops insert/cancel receipts" on public.fee_receipts for all using (public.is_finance_operator()) with check (public.is_finance_operator());

create policy "Finance read reconciliation" on public.reconciliation_records for select using (public.is_finance_viewer());
create policy "Finance ops write reconciliation" on public.reconciliation_records for all using (public.is_finance_operator()) with check (public.is_finance_operator());

create policy "Finance read refunds" on public.refund_requests for select using (
  public.is_finance_viewer() or public.is_parent_of_student(student_id)
);
create policy "Finance ops write refunds" on public.refund_requests for all using (public.is_finance_operator()) with check (public.is_finance_operator());

create policy "Scoped read fee reminders" on public.fee_reminders for select using (
  public.is_finance_viewer() or public.is_parent_of_student(student_id)
);
create policy "Finance ops write fee reminders" on public.fee_reminders for insert with check (public.is_finance_operator());

-- Immutable audit logs: insert + read only (NO update/delete policy)
create policy "Finance view accounting audit logs" on public.accounting_audit_logs for select using (public.is_finance_viewer());
create policy "Authenticated append accounting audit logs" on public.accounting_audit_logs for insert with check (auth.uid() is not null);

-- Private Bucket for Parent Payment Screenshots (Signed URL access only)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('payment-screenshots', 'payment-screenshots', false, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do nothing;

create policy "Authorized read payment screenshots"
  on storage.objects for select
  using (
    bucket_id = 'payment-screenshots'
    and (public.is_finance_viewer() or owner = auth.uid())
  );

create policy "Parents & Finance upload payment screenshots"
  on storage.objects for insert
  with check (
    bucket_id = 'payment-screenshots'
    and public.current_user_role() in ('parent', 'admin', 'accountant')
  );
