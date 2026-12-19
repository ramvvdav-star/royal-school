-- ============================================================================
-- MIGRATION: ROYAL INTERNATIONAL SCHOOL — COMPLETE ERP, RFID, HR, TRANSPORT & CERTIFICATES
-- Builds incrementally on schema.sql + 20261213_accounting_fee_system.sql
-- Designed for 1,500+ students with strict role-based RLS and indexing.
-- ============================================================================

-- 1. Expand role checks for super_admin & employee
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check
  check (role in ('super_admin', 'admin', 'accountant', 'principal', 'teacher', 'parent', 'student', 'employee'));

alter table public.announcements drop constraint if exists announcements_target_role_check;
alter table public.announcements
  add constraint announcements_target_role_check
  check (target_role in ('all', 'super_admin', 'admin', 'accountant', 'principal', 'teacher', 'parent', 'student', 'employee'));

alter table public.notifications drop constraint if exists notifications_target_role_check;
alter table public.notifications
  add constraint notifications_target_role_check
  check (target_role in ('all', 'super_admin', 'admin', 'accountant', 'principal', 'teacher', 'parent', 'student', 'employee'));

create or replace function public.is_school_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_user_role() in ('super_admin', 'admin'), false);
$$;

create or replace function public.is_finance_operator()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_user_role() in ('super_admin', 'admin', 'accountant'), false);
$$;

-- 2. Configurable Principal Permissions
create table if not exists public.principal_permissions (
  id text primary key default 'default',
  can_view_detailed_ledgers boolean not null default false,
  can_approve_fee_waivers_and_refunds boolean not null default true,
  can_approve_leave_requests boolean not null default true,
  can_approve_certificates boolean not null default true,
  can_publish_results boolean not null default true,
  can_edit_settings boolean not null default false,
  updated_at timestamptz not null default now()
);

-- 3. Admission Applications Pipeline
create table if not exists public.admission_applications (
  id text primary key,
  application_number text not null unique,
  student_name text not null,
  date_of_birth date not null,
  gender text not null default '',
  class_applying_for text not null,
  target_class_id uuid references public.classes(id) on delete set null,
  parent_name text not null,
  phone text not null,
  email text not null,
  previous_school text not null default '',
  address text not null default '',
  documents jsonb not null default '[]'::jsonb,
  status text not null default 'Submitted' check (status in ('Submitted', 'Under Review', 'Documents Verified', 'Approved', 'Rejected')),
  reviewer_notes text not null default '',
  registered_student_id uuid references public.students(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_adm_app_status on public.admission_applications(status);

-- 4. HR & Employee Management
create table if not exists public.departments (
  id text primary key,
  name text not null unique,
  head_name text not null default '',
  description text not null default ''
);

create table if not exists public.employees (
  id text primary key,
  user_id uuid unique references public.profiles(id) on delete set null,
  employee_code text not null unique,
  full_name text not null,
  email text not null unique,
  phone text not null default '',
  department_id text not null references public.departments(id),
  designation text not null,
  employment_type text not null default 'Full-Time' check (employment_type in ('Full-Time', 'Part-Time', 'Contract')),
  join_date date not null default current_date,
  leave_balance_casual integer not null default 8,
  leave_balance_earned integer not null default 15,
  leave_balance_sick integer not null default 6,
  documents jsonb not null default '[]'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists idx_employees_dept on public.employees(department_id);

create table if not exists public.employee_attendance (
  id text primary key,
  employee_id text not null references public.employees(id) on delete cascade,
  date date not null,
  check_in_time text not null default '',
  check_out_time text not null default '',
  status text not null check (status in ('Present', 'Late', 'Half-Day', 'Absent', 'On Leave')),
  remarks text not null default '',
  unique (employee_id, date)
);
create index if not exists idx_emp_att_date on public.employee_attendance(date);

create table if not exists public.leave_applications (
  id text primary key,
  applicant_id text not null,
  applicant_name text not null,
  applicant_role text not null check (applicant_role in ('teacher', 'employee')),
  leave_type text not null check (leave_type in ('Casual', 'Sick', 'Earned', 'Unpaid')),
  start_date date not null,
  end_date date not null,
  days_count integer not null check (days_count > 0),
  reason text not null,
  status text not null default 'Pending' check (status in ('Pending', 'Approved', 'Rejected')),
  reviewed_by text not null default '',
  reviewer_notes text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.employee_tasks (
  id text primary key,
  title text not null,
  description text not null default '',
  assigned_to_employee_id text references public.employees(id) on delete cascade,
  department_id text references public.departments(id) on delete set null,
  assigned_by text not null,
  due_date date not null,
  priority text not null default 'Medium' check (priority in ('Low', 'Medium', 'High', 'Urgent')),
  status text not null default 'Pending' check (status in ('Pending', 'In Progress', 'Completed', 'Overdue')),
  attachment_name text not null default '',
  completion_notes text not null default '',
  completed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists idx_emp_tasks_status_due on public.employee_tasks(status, due_date);

-- 5. RFID Attendance & Reader Hardware Integration Tables
create table if not exists public.rfid_devices (
  id text primary key,
  device_code text not null unique,
  location text not null,
  direction text not null check (direction in ('Entry', 'Exit', 'Bidirectional')),
  firmware_version text not null default 'Awaiting Physical Hardware Spec',
  connection_status text not null default 'Pending Provisioning' check (connection_status in ('Online', 'Offline', 'Revoked', 'Pending Provisioning')),
  auth_mode text not null default 'HMAC-SHA256 Signed Webhook',
  secret_fingerprint text not null default '',
  last_heartbeat_at timestamptz,
  last_sync_at timestamptz,
  pending_offline_count integer not null default 0,
  is_active boolean not null default true
);

create table if not exists public.rfid_cards (
  id text primary key,
  card_uid text not null unique,
  student_id uuid not null references public.students(id) on delete cascade,
  status text not null default 'Active' check (status in ('Active', 'Lost', 'Replaced', 'Deactivated')),
  issued_at timestamptz not null default now(),
  deactivated_at timestamptz,
  replaced_by_card_id text references public.rfid_cards(id) on delete set null,
  notes text not null default ''
);
-- Prevent duplicate active RFID card assignments per student
create unique index if not exists uniq_active_rfid_card_per_student
  on public.rfid_cards (student_id)
  where status = 'Active';

create table if not exists public.rfid_attendance_events (
  id text primary key,
  device_id text not null references public.rfid_devices(id),
  card_id text not null references public.rfid_cards(id),
  card_uid text not null,
  student_id uuid not null references public.students(id) on delete cascade,
  direction text not null check (direction in ('Entry', 'Exit')),
  event_timestamp timestamptz not null,
  synced_at timestamptz not null default now(),
  sync_status text not null default 'Synced' check (sync_status in ('Synced', 'Offline Queued', 'Duplicate Blocked', 'Rejected')),
  is_simulated boolean not null default false,
  hardware_authenticated boolean not null default false,
  verification_note text not null default ''
);
-- Replay & duplicate offline sync protection index
create unique index if not exists uniq_rfid_device_card_ts
  on public.rfid_attendance_events (device_id, card_uid, event_timestamp);
create index if not exists idx_rfid_events_student_ts on public.rfid_attendance_events(student_id, event_timestamp desc);

create table if not exists public.rfid_device_logs (
  id text primary key,
  device_id text not null references public.rfid_devices(id) on delete cascade,
  level text not null check (level in ('Info', 'Warning', 'Error', 'Security')),
  event_type text not null,
  message text not null,
  created_at timestamptz not null default now()
);

-- 6. Automated Timetable Constraints
create table if not exists public.timetable_constraints (
  id text primary key default 'default',
  config jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- 7. Transport Management
create table if not exists public.transport_vehicles (
  id text primary key,
  vehicle_number text not null unique,
  vehicle_type text not null check (vehicle_type in ('School Bus', 'Van', 'Minibus')),
  capacity integer not null check (capacity > 0),
  insurance_expiry date not null,
  fitness_expiry date not null,
  permit_expiry date not null,
  gps_device_id text,
  is_active boolean not null default true
);

create table if not exists public.transport_drivers (
  id text primary key,
  full_name text not null,
  phone text not null,
  license_number text not null unique,
  license_expiry date not null,
  assigned_vehicle_id text references public.transport_vehicles(id) on delete set null,
  is_active boolean not null default true
);

create table if not exists public.transport_routes (
  id text primary key,
  route_code text not null unique,
  route_name text not null,
  vehicle_id text references public.transport_vehicles(id) on delete set null,
  driver_id text references public.transport_drivers(id) on delete set null,
  morning_start_time text not null,
  afternoon_departure_time text not null,
  is_active boolean not null default true
);

create table if not exists public.transport_stops (
  id text primary key,
  route_id text not null references public.transport_routes(id) on delete cascade,
  stop_order integer not null,
  stop_name text not null,
  pickup_time text not null,
  drop_time text not null,
  monthly_fee numeric(10,2) not null default 0 check (monthly_fee >= 0)
);

create table if not exists public.student_transport_assignments (
  id text primary key,
  student_id uuid not null references public.students(id) on delete cascade,
  route_id text not null references public.transport_routes(id) on delete cascade,
  stop_id text not null references public.transport_stops(id) on delete cascade,
  active_from date not null default current_date,
  is_active boolean not null default true
);
create unique index if not exists uniq_active_student_transport
  on public.student_transport_assignments (student_id)
  where is_active = true;

-- 8. Document Templates & Certificates
create table if not exists public.document_templates (
  id text primary key,
  certificate_type text not null unique check (certificate_type in ('Bonafide', 'Transfer', 'Character', 'Identity', 'Employee Service')),
  title text not null,
  body_template text not null,
  footer_note text not null default '',
  is_active boolean not null default true
);

create table if not exists public.issued_certificates (
  id text primary key,
  certificate_number text not null unique,
  certificate_type text not null check (certificate_type in ('Bonafide', 'Transfer', 'Character', 'Identity', 'Employee Service')),
  target_kind text not null check (target_kind in ('student', 'employee')),
  target_id text not null,
  target_name text not null,
  class_or_dept text not null default '',
  purpose text not null default '',
  issue_date date not null default current_date,
  status text not null default 'Pending Approval' check (status in ('Pending Approval', 'Approved', 'Issued', 'Revoked')),
  approved_by text not null default '',
  rendered_body text not null,
  created_at timestamptz not null default now()
);
create index if not exists idx_certificates_target on public.issued_certificates(target_kind, target_id);

-- 9. Performance Indexes for 1,500+ Student Scale on Existing Core Tables
create index if not exists idx_students_name_adm on public.students(full_name, admission_number);
create index if not exists idx_marks_exam_student on public.marks(examination_id, student_id);
create index if not exists idx_sfa_student_session on public.student_fee_assignments(student_id, academic_session_id);
create index if not exists idx_receipts_student_date on public.fee_receipts(student_id, payment_date desc);

-- ============================================================================
-- STRICT ROW LEVEL SECURITY POLICIES FOR NEW MODULES
-- ============================================================================
alter table public.principal_permissions enable row level security;
alter table public.admission_applications enable row level security;
alter table public.departments enable row level security;
alter table public.employees enable row level security;
alter table public.employee_attendance enable row level security;
alter table public.leave_applications enable row level security;
alter table public.employee_tasks enable row level security;
alter table public.rfid_devices enable row level security;
alter table public.rfid_cards enable row level security;
alter table public.rfid_attendance_events enable row level security;
alter table public.rfid_device_logs enable row level security;
alter table public.timetable_constraints enable row level security;
alter table public.transport_vehicles enable row level security;
alter table public.transport_drivers enable row level security;
alter table public.transport_routes enable row level security;
alter table public.transport_stops enable row level security;
alter table public.student_transport_assignments enable row level security;
alter table public.document_templates enable row level security;
alter table public.issued_certificates enable row level security;

create policy "Authenticated read principal permissions" on public.principal_permissions for select using (auth.uid() is not null);
create policy "Admin manage principal permissions" on public.principal_permissions for all using (public.is_school_admin()) with check (public.is_school_admin());

create policy "Admin & Principal read admission apps" on public.admission_applications for select using (public.current_user_role() in ('super_admin', 'admin', 'principal'));
create policy "Admin manage admission apps" on public.admission_applications for all using (public.is_school_admin()) with check (public.is_school_admin());

create policy "Authenticated read departments" on public.departments for select using (auth.uid() is not null);
create policy "Admin manage departments" on public.departments for all using (public.is_school_admin()) with check (public.is_school_admin());

create policy "Employee read self or Admin/Principal" on public.employees for select using (
  public.current_user_role() in ('super_admin', 'admin', 'principal') or user_id = auth.uid()
);
create policy "Admin manage employees" on public.employees for all using (public.is_school_admin()) with check (public.is_school_admin());

create policy "Employee attendance scoped read" on public.employee_attendance for select using (
  public.current_user_role() in ('super_admin', 'admin', 'principal')
  or exists (select 1 from public.employees e where e.id = employee_id and e.user_id = auth.uid())
);
create policy "Admin manage employee attendance" on public.employee_attendance for all using (public.is_school_admin()) with check (public.is_school_admin());

create policy "Leave scoped read" on public.leave_applications for select using (
  public.current_user_role() in ('super_admin', 'admin', 'principal')
  or exists (select 1 from public.employees e where e.id = applicant_id and e.user_id = auth.uid())
  or exists (select 1 from public.teachers t where t.id = applicant_id and t.user_id = auth.uid())
);
create policy "Staff apply leave" on public.leave_applications for insert with check (
  public.current_user_role() in ('super_admin', 'admin', 'teacher', 'employee')
);
create policy "Admin & Principal review leave" on public.leave_applications for update using (
  public.current_user_role() in ('super_admin', 'admin', 'principal')
);

create policy "Task scoped read" on public.employee_tasks for select using (
  public.current_user_role() in ('super_admin', 'admin', 'principal')
  or exists (select 1 from public.employees e where e.id = assigned_to_employee_id and e.user_id = auth.uid())
);
create policy "Admin manage tasks" on public.employee_tasks for all using (public.is_school_admin()) with check (public.is_school_admin());
create policy "Employee update own task status" on public.employee_tasks for update using (
  exists (select 1 from public.employees e where e.id = assigned_to_employee_id and e.user_id = auth.uid())
);

create policy "Admin & Principal read RFID devices" on public.rfid_devices for select using (public.current_user_role() in ('super_admin', 'admin', 'principal'));
create policy "Admin manage RFID devices" on public.rfid_devices for all using (public.is_school_admin()) with check (public.is_school_admin());

create policy "Scoped read RFID cards" on public.rfid_cards for select using (
  public.current_user_role() in ('super_admin', 'admin', 'principal')
  or public.is_parent_of_student(student_id)
  or public.is_student_self(student_id)
);
create policy "Admin manage RFID cards" on public.rfid_cards for all using (public.is_school_admin()) with check (public.is_school_admin());

create policy "Scoped read RFID events" on public.rfid_attendance_events for select using (
  public.current_user_role() in ('super_admin', 'admin', 'principal')
  or public.is_parent_of_student(student_id)
  or public.is_student_self(student_id)
);
create policy "Admin insert RFID events" on public.rfid_attendance_events for insert with check (public.is_school_admin());

create policy "Admin read RFID device logs" on public.rfid_device_logs for select using (public.current_user_role() in ('super_admin', 'admin', 'principal'));
create policy "Admin write RFID device logs" on public.rfid_device_logs for insert with check (public.is_school_admin());

create policy "Admin manage timetable constraints" on public.timetable_constraints for all using (public.is_school_admin()) with check (public.is_school_admin());

create policy "Authenticated read transport" on public.transport_vehicles for select using (auth.uid() is not null);
create policy "Admin manage transport vehicles" on public.transport_vehicles for all using (public.is_school_admin()) with check (public.is_school_admin());

create policy "Authenticated read drivers" on public.transport_drivers for select using (auth.uid() is not null);
create policy "Admin manage drivers" on public.transport_drivers for all using (public.is_school_admin()) with check (public.is_school_admin());

create policy "Authenticated read routes" on public.transport_routes for select using (auth.uid() is not null);
create policy "Admin manage routes" on public.transport_routes for all using (public.is_school_admin()) with check (public.is_school_admin());

create policy "Authenticated read stops" on public.transport_stops for select using (auth.uid() is not null);
create policy "Admin manage stops" on public.transport_stops for all using (public.is_school_admin()) with check (public.is_school_admin());

create policy "Scoped student transport read" on public.student_transport_assignments for select using (
  public.current_user_role() in ('super_admin', 'admin', 'principal', 'accountant')
  or public.is_parent_of_student(student_id)
  or public.is_student_self(student_id)
);
create policy "Admin manage student transport" on public.student_transport_assignments for all using (public.is_school_admin()) with check (public.is_school_admin());

create policy "Authenticated read doc templates" on public.document_templates for select using (auth.uid() is not null);
create policy "Admin manage doc templates" on public.document_templates for all using (public.is_school_admin()) with check (public.is_school_admin());

create policy "Scoped read certificates" on public.issued_certificates for select using (
  public.current_user_role() in ('super_admin', 'admin', 'principal')
  or (target_kind = 'student' and (public.is_parent_of_student(target_id::uuid) or public.is_student_self(target_id::uuid)))
  or (target_kind = 'employee' and exists (select 1 from public.employees e where e.id = target_id and e.user_id = auth.uid()))
);
create policy "Admin & Principal manage certificates" on public.issued_certificates for all using (
  public.current_user_role() in ('super_admin', 'admin', 'principal')
) with check (
  public.current_user_role() in ('super_admin', 'admin', 'principal')
);
