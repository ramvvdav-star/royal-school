-- ============================================================================
-- MIGRATION: ROYAL INTERNATIONAL SCHOOL — ADVANCED ERP & GOVERNANCE MODULES
-- Builds incrementally on schema.sql + 20261213 + 20261217 migrations.
-- Adds: Librarian role, Exam Workflows, Library, Substitutions, Period Attendance,
-- Inventory, Expenses & Budgets, Payroll, Document Vault, Priority Notifications,
-- and Super Admin Security Governance with strict Row Level Security (RLS).
-- ============================================================================

-- 1. Expand roles cleanly to include 'librarian'
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check
  check (role in ('super_admin', 'admin', 'accountant', 'principal', 'teacher', 'parent', 'student', 'librarian', 'employee'));

alter table public.announcements drop constraint if exists announcements_target_role_check;
alter table public.announcements
  add constraint announcements_target_role_check
  check (target_role in ('all', 'super_admin', 'admin', 'accountant', 'principal', 'teacher', 'parent', 'student', 'librarian', 'employee'));

alter table public.notifications drop constraint if exists notifications_target_role_check;
alter table public.notifications
  add constraint notifications_target_role_check
  check (target_role in ('all', 'super_admin', 'admin', 'accountant', 'principal', 'teacher', 'parent', 'student', 'librarian', 'employee'));

-- 2. Strict Role Helper Functions (Separate Super Admin from Operational Admin)
create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_user_role() = 'super_admin', false);
$$;

create or replace function public.is_librarian_or_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_user_role() in ('super_admin', 'admin', 'librarian', 'principal'), false);
$$;

create or replace function public.is_executive_finance_viewer()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  -- Notice: Ordinary 'admin' does NOT automatically inherit Super Admin P&L / payroll governance
  select coalesce(public.current_user_role() in ('super_admin', 'accountant'), false);
$$;

-- 3. Extend Examinations, Schedules, Marks & Notifications
alter table public.examinations
  add column if not exists exam_type text default 'Mid-Term',
  add column if not exists passing_percentage numeric(5,2) default 33.0,
  add column if not exists status text default 'Scheduled',
  add column if not exists published_at timestamptz;

alter table public.exam_schedules
  add column if not exists passing_marks integer default 33;

alter table public.marks
  add column if not exists workflow_status text default 'Draft' check (workflow_status in ('Draft', 'Submitted', 'Approved', 'Locked')),
  add column if not exists entered_by_teacher_id uuid references public.teachers(id) on delete set null,
  add column if not exists updated_at timestamptz default now();

create table if not exists public.exam_report_comments (
  id text primary key,
  examination_id uuid not null references public.examinations(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  class_teacher_remarks text not null default '',
  principal_remarks text not null default '',
  updated_at timestamptz not null default now(),
  unique (examination_id, student_id)
);

alter table public.notifications
  add column if not exists priority text default 'Normal' check (priority in ('Normal', 'Important', 'Urgent')),
  add column if not exists target_class_id uuid references public.classes(id) on delete set null,
  add column if not exists target_section_id uuid references public.sections(id) on delete set null,
  add column if not exists channels jsonb default '["Portal"]'::jsonb,
  add column if not exists sender_name text default 'School Office';

create table if not exists public.notification_delivery_logs (
  id text primary key,
  notification_id uuid references public.notifications(id) on delete cascade,
  channel text not null check (channel in ('Portal', 'Push', 'Email', 'WhatsApp')),
  recipient_count integer not null default 0,
  delivery_status text not null,
  provider_note text not null default '',
  created_at timestamptz not null default now()
);

-- 4. Library Management Tables
create table if not exists public.library_books (
  id text primary key,
  isbn text not null unique,
  barcode text not null unique,
  title text not null,
  author text not null,
  publisher text not null default '',
  category text not null,
  shelf_location text not null default '',
  total_copies integer not null check (total_copies >= 0),
  available_copies integer not null check (available_copies >= 0 and available_copies <= total_copies),
  publication_year integer not null default 2024,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists idx_library_books_cat on public.library_books(category);

create table if not exists public.library_issues (
  id text primary key,
  book_id text not null references public.library_books(id) on delete restrict,
  member_type text not null check (member_type in ('student', 'teacher', 'employee')),
  member_id text not null,
  member_name text not null,
  member_code text not null,
  issue_date date not null,
  due_date date not null,
  return_date date,
  status text not null default 'Issued' check (status in ('Issued', 'Returned', 'Overdue', 'Lost')),
  fine_per_day numeric(10,2) not null default 5,
  fine_amount numeric(10,2) not null default 0,
  fine_paid boolean not null default false,
  issued_by text not null,
  notes text not null default ''
);
create index if not exists idx_library_issues_member on public.library_issues(member_type, member_id);
create index if not exists idx_library_issues_status on public.library_issues(status, due_date);

-- 5. Advanced Timetable Substitutions & Period Attendance
create table if not exists public.teacher_substitutions (
  id text primary key,
  date date not null,
  timetable_slot_id text not null,
  class_id uuid not null references public.classes(id) on delete cascade,
  section_id uuid not null references public.sections(id) on delete cascade,
  period_number integer not null,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  absent_teacher_id uuid not null references public.teachers(id) on delete cascade,
  substitute_teacher_id uuid not null references public.teachers(id) on delete cascade,
  room text not null,
  reason text not null default '',
  is_manual_override boolean not null default false,
  status text not null default 'Assigned' check (status in ('Assigned', 'Completed', 'Cancelled')),
  assigned_by text not null,
  created_at timestamptz not null default now(),
  unique (date, period_number, substitute_teacher_id)
);
create index if not exists idx_substitutions_date on public.teacher_substitutions(date);

create table if not exists public.period_attendance (
  id text primary key,
  date date not null,
  timetable_slot_id text not null,
  class_id uuid not null references public.classes(id) on delete cascade,
  section_id uuid not null references public.sections(id) on delete cascade,
  period_number integer not null,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  teacher_id uuid not null references public.teachers(id) on delete cascade,
  present_student_ids jsonb not null default '[]'::jsonb,
  absent_student_ids jsonb not null default '[]'::jsonb,
  late_student_ids jsonb not null default '[]'::jsonb,
  topic_covered text not null default '',
  marked_at timestamptz not null default now(),
  unique (date, timetable_slot_id)
);

-- 6. Inventory Management
create table if not exists public.inventory_assets (
  id text primary key,
  asset_code text not null unique,
  barcode text not null unique,
  name text not null,
  category text not null,
  quantity integer not null check (quantity >= 0),
  min_stock_threshold integer not null default 2,
  unit_price numeric(12,2) not null default 0,
  purchase_date date not null,
  supplier_name text not null default '',
  assigned_location text not null,
  assigned_department_id text references public.departments(id) on delete set null,
  condition text not null default 'Good' check (condition in ('Excellent', 'Good', 'Fair', 'Needs Repair', 'Condemned')),
  warranty_expiry date,
  last_maintenance_date date,
  notes text not null default '',
  is_active boolean not null default true,
  updated_at timestamptz not null default now()
);

create table if not exists public.inventory_transactions (
  id text primary key,
  asset_id text not null references public.inventory_assets(id) on delete cascade,
  transaction_type text not null check (transaction_type in ('Maintenance', 'Transfer', 'Disposal', 'Stock Adjustment')),
  quantity_delta integer not null default 0,
  from_location text not null default '',
  to_location text not null default '',
  performed_by text not null,
  cost numeric(12,2) not null default 0,
  notes text not null default '',
  transaction_date date not null default current_date
);

-- 7. Expenses & Departmental Budgets
create table if not exists public.expenses (
  id text primary key,
  expense_number text not null unique,
  category text not null,
  department_id text references public.departments(id) on delete set null,
  title text not null,
  vendor_name text not null default '',
  amount numeric(12,2) not null check (amount > 0),
  expense_date date not null,
  payment_method text not null check (payment_method in ('Bank Transfer', 'UPI', 'Cheque', 'Cash Office')),
  reference_number text not null default '',
  bill_attachment_name text not null default '',
  bill_attachment_url text not null default '',
  approval_status text not null default 'Pending Approval' check (approval_status in ('Pending Approval', 'Approved', 'Rejected', 'Paid')),
  recorded_by text not null,
  approved_by text not null default '',
  rejection_reason text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists idx_expenses_date_cat on public.expenses(expense_date, category);

create table if not exists public.department_budgets (
  id text primary key,
  academic_session_id text not null,
  category text not null,
  department_id text references public.departments(id) on delete set null,
  allocated_amount numeric(12,2) not null check (allocated_amount >= 0),
  notes text not null default ''
);

-- 8. Payroll Management
create table if not exists public.employee_salary_structures (
  id text primary key,
  staff_type text not null check (staff_type in ('teacher', 'employee')),
  staff_id text not null,
  staff_name text not null,
  staff_code text not null,
  department_id text not null,
  designation text not null,
  basic_salary numeric(12,2) not null check (basic_salary >= 0),
  hra_allowance numeric(12,2) not null default 0,
  transport_allowance numeric(12,2) not null default 0,
  special_allowance numeric(12,2) not null default 0,
  pf_deduction numeric(12,2) not null default 0,
  tax_deduction numeric(12,2) not null default 0,
  hourly_overtime_rate numeric(10,2) not null default 0,
  per_day_leave_deduction numeric(10,2) not null default 0,
  bank_account_masked text not null default '',
  is_active boolean not null default true,
  updated_at timestamptz not null default now(),
  unique (staff_type, staff_id)
);

create table if not exists public.payroll_runs (
  id text primary key,
  payslip_number text not null unique,
  month_key text not null,
  month_label text not null,
  staff_type text not null check (staff_type in ('teacher', 'employee')),
  staff_id text not null,
  staff_name text not null,
  staff_code text not null,
  department_id text not null,
  designation text not null,
  working_days integer not null,
  present_days integer not null,
  unpaid_leave_days integer not null default 0,
  overtime_hours numeric(6,2) not null default 0,
  basic_salary numeric(12,2) not null,
  allowances_total numeric(12,2) not null,
  bonus_amount numeric(12,2) not null default 0,
  overtime_pay numeric(12,2) not null default 0,
  gross_salary numeric(12,2) not null,
  standard_deductions numeric(12,2) not null,
  leave_deduction numeric(12,2) not null default 0,
  net_salary numeric(12,2) not null,
  approval_status text not null default 'Draft' check (approval_status in ('Draft', 'Approved', 'Disbursed (Live)', 'Simulated Demo Run')),
  approved_by text not null default '',
  paid_at timestamptz,
  notes text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists idx_payroll_month_staff on public.payroll_runs(month_key, staff_type, staff_id);

-- 9. Document Management Vault
create table if not exists public.managed_documents (
  id text primary key,
  owner_type text not null check (owner_type in ('student', 'employee', 'teacher', 'institution')),
  owner_id text not null,
  owner_name text not null,
  category text not null,
  title text not null,
  file_name text not null,
  file_url text not null default '',
  file_size_label text not null default '',
  verification_status text not null default 'Pending Verification' check (verification_status in ('Pending Verification', 'Verified', 'Rejected', 'Expired')),
  expiry_date date,
  allowed_roles jsonb not null default '["super_admin", "admin", "principal"]'::jsonb,
  uploaded_by text not null,
  verified_by text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_managed_docs_owner on public.managed_documents(owner_type, owner_id);

create table if not exists public.document_activity_logs (
  id text primary key,
  document_id text not null references public.managed_documents(id) on delete cascade,
  actor_name text not null,
  actor_role text not null,
  action text not null,
  details text not null default '',
  created_at timestamptz not null default now()
);

-- 10. Super Admin Security & Governance
create table if not exists public.security_login_attempts (
  id text primary key,
  email text not null,
  attempted_role text not null,
  status text not null check (status in ('Success', 'Failed', 'Rate Limited')),
  ip_hint text not null default '',
  user_agent_hint text not null default '',
  reason text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists idx_security_login_ts on public.security_login_attempts(created_at desc);

create table if not exists public.role_permission_rules (
  role text primary key,
  label text not null,
  can_view_analytics boolean not null default false,
  can_view_financial_pnl boolean not null default false,
  can_manage_expenses boolean not null default false,
  can_manage_payroll boolean not null default false,
  can_manage_library boolean not null default false,
  can_manage_inventory boolean not null default false,
  can_manage_exams boolean not null default false,
  can_manage_documents boolean not null default false,
  can_manage_security boolean not null default false
);

-- ============================================================================
-- STRICT ROW LEVEL SECURITY (RLS) POLICIES
-- Enforces separation between Super Admin, Accountant, Librarian, Admin, Staff, Parents, Students
-- ============================================================================
alter table public.exam_report_comments enable row level security;
alter table public.notification_delivery_logs enable row level security;
alter table public.library_books enable row level security;
alter table public.library_issues enable row level security;
alter table public.teacher_substitutions enable row level security;
alter table public.period_attendance enable row level security;
alter table public.inventory_assets enable row level security;
alter table public.inventory_transactions enable row level security;
alter table public.expenses enable row level security;
alter table public.department_budgets enable row level security;
alter table public.employee_salary_structures enable row level security;
alter table public.payroll_runs enable row level security;
alter table public.managed_documents enable row level security;
alter table public.document_activity_logs enable row level security;
alter table public.security_login_attempts enable row level security;
alter table public.role_permission_rules enable row level security;

-- Library policies: Authenticated users can browse books; Librarian/Admin/Principal manage catalog & issues
create policy "Authenticated users read library books" on public.library_books for select using (auth.uid() is not null);
create policy "Librarian and admin manage books" on public.library_books for all using (public.is_librarian_or_admin()) with check (public.is_librarian_or_admin());

create policy "Librarian and admin manage library issues" on public.library_issues for all using (public.is_librarian_or_admin()) with check (public.is_librarian_or_admin());

-- Expenses, Budgets & Payroll: Strictly Super Admin and Accountant (ordinary admin excluded from owner P&L & payroll)
create policy "Finance executives manage expenses" on public.expenses for all using (public.is_executive_finance_viewer()) with check (public.is_executive_finance_viewer());
create policy "Finance executives manage budgets" on public.department_budgets for all using (public.is_executive_finance_viewer()) with check (public.is_executive_finance_viewer());
create policy "Finance executives manage salary structures" on public.employee_salary_structures for all using (public.is_executive_finance_viewer()) with check (public.is_executive_finance_viewer());
create policy "Finance executives manage payroll runs" on public.payroll_runs for all using (public.is_executive_finance_viewer()) with check (public.is_executive_finance_viewer());

-- Security logs & Role permission rules: Strictly Super Admin ONLY
create policy "Super admin manages security logs" on public.security_login_attempts for all using (public.is_super_admin()) with check (public.is_super_admin());
create policy "Super admin manages role permissions" on public.role_permission_rules for all using (public.is_super_admin()) with check (public.is_super_admin());

-- Operational ERP tables (Substitutions, Period Attendance, Inventory, Documents, Report Comments)
create policy "Teachers and staff read substitutions" on public.teacher_substitutions for select using (auth.uid() is not null);
create policy "Admin and principal manage substitutions" on public.teacher_substitutions for all using (public.is_school_admin() or public.current_user_role() = 'principal') with check (public.is_school_admin() or public.current_user_role() = 'principal');

create policy "Staff manage period attendance" on public.period_attendance for all using (public.current_user_role() in ('super_admin', 'admin', 'principal', 'teacher')) with check (public.current_user_role() in ('super_admin', 'admin', 'principal', 'teacher'));

create policy "Admin and staff manage inventory" on public.inventory_assets for all using (public.current_user_role() in ('super_admin', 'admin', 'principal', 'accountant', 'employee', 'librarian')) with check (public.current_user_role() in ('super_admin', 'admin', 'principal'));
create policy "Admin manages inventory transactions" on public.inventory_transactions for all using (public.current_user_role() in ('super_admin', 'admin', 'principal', 'employee')) with check (public.current_user_role() in ('super_admin', 'admin', 'principal'));

create policy "Authorized staff manage documents" on public.managed_documents for all using (public.current_user_role() in ('super_admin', 'admin', 'principal', 'accountant')) with check (public.current_user_role() in ('super_admin', 'admin', 'principal'));
create policy "Authorized staff view document activity" on public.document_activity_logs for all using (public.current_user_role() in ('super_admin', 'admin', 'principal')) with check (public.current_user_role() in ('super_admin', 'admin', 'principal'));

create policy "Staff read report comments" on public.exam_report_comments for select using (auth.uid() is not null);
create policy "Admin principal teacher manage report comments" on public.exam_report_comments for all using (public.current_user_role() in ('super_admin', 'admin', 'principal', 'teacher')) with check (public.current_user_role() in ('super_admin', 'admin', 'principal', 'teacher'));

create policy "Admin views notification delivery logs" on public.notification_delivery_logs for all using (public.is_school_admin() or public.current_user_role() = 'principal') with check (public.is_school_admin() or public.current_user_role() = 'principal');
