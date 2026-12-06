-- ============================================================================
-- ROYAL INTERNATIONAL SCHOOL — COMPLETE WEBSITE + SCHOOL ERP POSTGRESQL SCHEMA
-- Location: Kotla Vihar Phase II, Baprola, Tilangpur Kotla, New Delhi - 110043
-- CBSE Affiliation No: 2730806 | Delhi DOE School ID: 1617241
-- ============================================================================

create extension if not exists "pgcrypto";

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 1. PROFILES (Unified RBAC across admin, teacher, parent, student)
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null default '',
  role text not null default 'student' check (role in ('admin', 'teacher', 'parent', 'student')),
  is_active boolean not null default true,
  avatar_url text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_profiles_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid() and is_active = true limit 1;
$$;

create or replace function public.is_school_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_user_role() = 'admin', false);
$$;

-- ----------------------------------------------------------------------------
-- 2. PUBLIC WEBSITE & CMS TABLES
-- ----------------------------------------------------------------------------
create table if not exists public.school_settings (
  id uuid primary key default gen_random_uuid(),
  school_name text not null default 'Royal International School',
  short_name text not null default 'RIS New Delhi',
  tagline text not null default 'Building Knowledge. Inspiring Excellence.',
  alt_headline text not null default 'Where Learning Shapes Tomorrow.',
  supporting_message text not null default '',
  established_year integer not null default 2006,
  opening_date text not null default '12 January 2006',
  board text not null default 'Central Board of Secondary Education (CBSE)',
  affiliation_number text not null default '2730806',
  school_code text not null default 'Pending Management Confirmation',
  doe_school_id text not null default '1617241',
  school_level text not null default 'Senior Secondary (CBSE Affiliation Record)',
  managing_society text not null default 'Sant Ram Chawla Charitable Society',
  address_line text not null default 'Kotla Vihar Phase II, Baprola, Tilangpur Kotla',
  city text not null default 'New Delhi',
  state text not null default 'Delhi',
  postal_code text not null default '110043',
  phone text not null default '9899108506',
  email text not null default 'rylintlschool@gmail.com',
  official_website text not null default 'royalinternationalschooldelhi.in',
  office_hours text not null default 'Pending Management Confirmation',
  logo_url text not null default '',
  social_links jsonb not null default '{}'::jsonb,
  home_content jsonb not null default '{}'::jsonb,
  vision_mission jsonb not null default '{}'::jsonb,
  admissions_config jsonb not null default '{}'::jsonb,
  seo_title text not null default 'Royal International School | CBSE School in Kotla Vihar, Delhi',
  seo_description text not null default '',
  updated_at timestamptz not null default now()
);

create table if not exists public.principal_messages (
  id uuid primary key default gen_random_uuid(),
  principal_name text not null default 'Shalini Chhibber',
  record_note text not null default '',
  designation text not null default 'Principal',
  portrait_url text not null default '',
  welcome_heading text not null default 'From the Principal''s Desk',
  message_body text not null,
  educational_philosophy text not null,
  expectations_from_students text not null,
  parent_partnership text not null,
  future_direction text not null,
  status text not null default 'published' check (status in ('published', 'draft')),
  updated_at timestamptz not null default now()
);

create table if not exists public.academic_programmes (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  stage_name text not null,
  class_range text not null,
  age_range text not null default '',
  is_confirmed boolean not null default false,
  summary text not null,
  description text not null,
  learning_objectives text[] not null default '{}',
  curriculum_focus text[] not null default '{}',
  streams jsonb not null default '[]'::jsonb,
  image_url text not null default '',
  display_order integer not null default 0,
  status text not null default 'published' check (status in ('published', 'draft')),
  updated_at timestamptz not null default now()
);

create table if not exists public.facilities (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  category text not null,
  is_confirmed boolean not null default false,
  description text not null,
  purpose text not null,
  student_benefits text[] not null default '{}',
  image_url text not null default '',
  display_order integer not null default 0,
  status text not null default 'published' check (status in ('published', 'draft')),
  updated_at timestamptz not null default now()
);

create table if not exists public.faculty_profiles (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  designation text not null,
  department text not null,
  qualification text not null default '',
  bio text not null default '',
  photo_url text not null default '',
  is_sample boolean not null default false,
  display_order integer not null default 0,
  status text not null default 'published' check (status in ('published', 'draft'))
);

create table if not exists public.testimonials (
  id uuid primary key default gen_random_uuid(),
  author_name text not null,
  role_label text not null,
  quote text not null,
  is_sample boolean not null default false,
  status text not null default 'published' check (status in ('published', 'draft'))
);

create table if not exists public.achievements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null,
  year text not null,
  description text not null,
  is_sample boolean not null default false,
  status text not null default 'published' check (status in ('published', 'draft'))
);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null,
  event_date date,
  summary text not null,
  description text not null,
  image_url text not null default '',
  is_featured boolean not null default false,
  status text not null default 'published' check (status in ('published', 'draft')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.gallery_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  description text not null default '',
  display_order integer not null default 0
);

create table if not exists public.gallery (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references public.gallery_categories(id) on delete set null,
  category_name text not null,
  title text not null,
  caption text not null,
  alt_text text not null,
  image_url text not null,
  consent_verified boolean not null default true,
  display_order integer not null default 0,
  status text not null default 'published' check (status in ('published', 'draft')),
  created_at timestamptz not null default now()
);

create table if not exists public.disclosure_documents (
  id uuid primary key default gen_random_uuid(),
  section text not null check (section in ('A', 'B', 'C', 'D')),
  title text not null,
  document_code text not null default '',
  summary_value text not null default '',
  pdf_url text not null default '',
  verification_status text not null default 'Pending Management Upload' check (verification_status in ('Verified Record', 'Pending Management Upload')),
  display_order integer not null default 0,
  status text not null default 'published' check (status in ('published', 'draft')),
  updated_at timestamptz not null default now()
);

create table if not exists public.academic_calendar (
  id uuid primary key default gen_random_uuid(),
  academic_year text not null default '2026-2027',
  title text not null,
  category text not null,
  event_date date not null,
  end_date date,
  description text not null default '',
  status text not null default 'published' check (status in ('published', 'draft')),
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 3. CORE ACADEMIC STRUCTURE & ERP PROFILES
-- ----------------------------------------------------------------------------
create table if not exists public.classes (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  academic_year text not null default '2026-2027',
  display_order integer not null default 0
);

create table if not exists public.teachers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references public.profiles(id) on delete set null,
  employee_id text not null unique,
  full_name text not null,
  email text not null unique,
  phone text not null default '',
  designation text not null default 'Teacher',
  qualification text not null default '',
  subjects text[] not null default '{}',
  can_edit_attendance boolean not null default true,
  can_message_parents boolean not null default true,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.sections (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  name text not null,
  class_teacher_id uuid references public.teachers(id) on delete set null,
  room_number text not null default '',
  unique (class_id, name)
);

create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code text not null,
  class_id uuid not null references public.classes(id) on delete cascade
);

create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references public.profiles(id) on delete set null,
  admission_number text not null unique,
  full_name text not null,
  date_of_birth date not null,
  gender text not null default '',
  class_id uuid not null references public.classes(id),
  section_id uuid not null references public.sections(id),
  roll_number text not null default '',
  guardian_name text not null default '',
  phone text not null default '',
  email text not null default '',
  address text not null default '',
  blood_group text not null default '',
  photo_url text not null default '',
  documents jsonb not null default '[]'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_students_class_sec on public.students(class_id, section_id);

create table if not exists public.parents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references public.profiles(id) on delete set null,
  full_name text not null,
  email text not null unique,
  phone text not null,
  occupation text not null default '',
  address text not null default '',
  can_message_teachers boolean not null default true,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.student_parents (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  parent_id uuid not null references public.parents(id) on delete cascade,
  relationship text not null default 'Parent',
  unique (student_id, parent_id)
);

create table if not exists public.teacher_assignments (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.teachers(id) on delete cascade,
  class_id uuid not null references public.classes(id) on delete cascade,
  section_id uuid not null references public.sections(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  is_class_teacher boolean not null default false,
  unique (teacher_id, section_id, subject_id)
);

create table if not exists public.timetable (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  section_id uuid not null references public.sections(id) on delete cascade,
  day_of_week text not null check (day_of_week in ('Monday','Tuesday','Wednesday','Thursday','Friday','Saturday')),
  period_number integer not null,
  time_range text not null,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  teacher_id uuid not null references public.teachers(id) on delete cascade,
  room text not null default ''
);

-- ----------------------------------------------------------------------------
-- 4. ATTENDANCE, HOMEWORK, MATERIALS, EXAMS, FEES, NOTIFICATIONS & AUDIT
-- ----------------------------------------------------------------------------
create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  class_id uuid not null references public.classes(id) on delete cascade,
  section_id uuid not null references public.sections(id) on delete cascade,
  date date not null,
  status text not null check (status in ('Present', 'Absent', 'Late')),
  remarks text not null default '',
  marked_by_teacher_id uuid references public.teachers(id) on delete set null,
  unique (student_id, date)
);

create index if not exists idx_attendance_date_class on public.attendance(date, class_id, section_id);

create table if not exists public.homework (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  section_id uuid not null references public.sections(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  teacher_id uuid not null references public.teachers(id) on delete cascade,
  title text not null,
  instructions text not null,
  due_date date not null,
  attachment_url text not null default '',
  attachment_name text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.homework_submissions (
  id uuid primary key default gen_random_uuid(),
  homework_id uuid not null references public.homework(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  submission_text text not null default '',
  attachment_url text not null default '',
  submitted_at timestamptz not null default now(),
  marks_obtained numeric(5,2),
  max_marks numeric(5,2) not null default 10,
  teacher_feedback text not null default '',
  status text not null default 'Submitted' check (status in ('Submitted', 'Graded')),
  unique (homework_id, student_id)
);

create table if not exists public.study_materials (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  section_id uuid references public.sections(id) on delete set null,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  teacher_id uuid not null references public.teachers(id) on delete cascade,
  title text not null,
  description text not null default '',
  material_type text not null default 'Notes' check (material_type in ('Notes','PDF','Worksheet','Reference')),
  file_url text not null default '',
  file_name text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.examinations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  academic_year text not null default '2026-2027',
  start_date date not null,
  end_date date not null,
  is_published boolean not null default false
);

create table if not exists public.exam_subjects (
  id uuid primary key default gen_random_uuid(),
  examination_id uuid not null references public.examinations(id) on delete cascade,
  class_id uuid not null references public.classes(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  exam_date date not null,
  time_slot text not null,
  max_marks integer not null default 100,
  room text not null default '',
  invigilator_teacher_id uuid references public.teachers(id) on delete set null
);

create table if not exists public.marks (
  id uuid primary key default gen_random_uuid(),
  examination_id uuid not null references public.examinations(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  marks_obtained numeric(6,2) not null,
  max_marks numeric(6,2) not null default 100,
  remarks text not null default '',
  unique (examination_id, student_id, subject_id)
);

create table if not exists public.report_cards (
  id uuid primary key default gen_random_uuid(),
  examination_id uuid not null references public.examinations(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  total_obtained numeric(7,2) not null,
  total_max numeric(7,2) not null,
  percentage numeric(5,2) not null,
  grade text not null,
  teacher_remarks text not null default '',
  published_at timestamptz not null default now(),
  unique (examination_id, student_id)
);

create table if not exists public.fee_structures (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  title text not null,
  tuition_fee numeric(10,2) not null default 0,
  transport_fee numeric(10,2) not null default 0,
  other_charges numeric(10,2) not null default 0,
  frequency text not null default 'Quarterly' check (frequency in ('Quarterly','Monthly','Annual')),
  due_day text not null default '10th of Term'
);

create table if not exists public.fee_records (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  fee_structure_id uuid not null references public.fee_structures(id) on delete cascade,
  term_label text not null,
  amount_due numeric(10,2) not null,
  discount_amount numeric(10,2) not null default 0,
  amount_paid numeric(10,2) not null default 0,
  due_date date not null,
  status text not null default 'Pending' check (status in ('Paid','Pending','Partial','Overdue'))
);

create table if not exists public.fee_payments (
  id uuid primary key default gen_random_uuid(),
  fee_record_id uuid not null references public.fee_records(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  receipt_number text not null unique,
  amount numeric(10,2) not null,
  payment_method text not null check (payment_method in ('Online','Bank Transfer','Cheque','Cash Office')),
  paid_at timestamptz not null default now()
);

create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null,
  published_at date not null default current_date,
  expiry_date date,
  summary text not null,
  description text not null,
  pdf_url text not null default '',
  pdf_label text not null default '',
  is_pinned boolean not null default false,
  is_emergency boolean not null default false,
  target_role text not null default 'all' check (target_role in ('all','admin','teacher','parent','student')),
  target_class_id uuid references public.classes(id) on delete set null,
  status text not null default 'published' check (status in ('published', 'draft')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid references public.profiles(id) on delete set null,
  sender_name text not null,
  sender_role text not null,
  recipient_role text not null check (recipient_role in ('all','admin','teacher','parent','student')),
  recipient_id uuid,
  student_id uuid references public.students(id) on delete set null,
  subject text not null,
  body text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  target_role text not null check (target_role in ('all','admin','teacher','parent','student')),
  target_user_id uuid references public.profiles(id) on delete cascade,
  category text not null,
  title text not null,
  body text not null,
  link text not null default '/',
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.admission_enquiries (
  id uuid primary key default gen_random_uuid(),
  student_name text not null check (char_length(trim(student_name)) between 2 and 120),
  date_of_birth date not null,
  class_applying_for text not null,
  parent_name text not null,
  phone text not null,
  email text not null,
  previous_school text not null default '',
  message text not null default '',
  status text not null default 'New' check (status in ('New', 'Contacted', 'In progress', 'Closed')),
  internal_notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.contact_enquiries (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text not null,
  email text not null,
  subject text not null default 'General Enquiry',
  message text not null,
  status text not null default 'New' check (status in ('New', 'Contacted', 'In progress', 'Closed')),
  internal_notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  actor_email text not null,
  actor_role text not null,
  action text not null,
  entity_type text not null,
  details text not null default '',
  created_at timestamptz not null default now()
);

-- ============================================================================
-- HELPER FUNCTIONS FOR ROLE-SCOPED RLS
-- ============================================================================
create or replace function public.is_teacher_for_section(sec_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.teachers t
    join public.teacher_assignments ta on ta.teacher_id = t.id
    where t.user_id = auth.uid()
      and ta.section_id = sec_id
  );
$$;

create or replace function public.is_parent_of_student(stu_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.parents p
    join public.student_parents sp on sp.parent_id = p.id
    where p.user_id = auth.uid()
      and sp.student_id = stu_id
  );
$$;

create or replace function public.is_student_self(stu_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.students s where s.id = stu_id and s.user_id = auth.uid()
  );
$$;

-- ============================================================================
-- ENABLE RLS & STRICT ACCESS POLICIES
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.school_settings enable row level security;
alter table public.principal_messages enable row level security;
alter table public.academic_programmes enable row level security;
alter table public.facilities enable row level security;
alter table public.faculty_profiles enable row level security;
alter table public.testimonials enable row level security;
alter table public.achievements enable row level security;
alter table public.events enable row level security;
alter table public.gallery_categories enable row level security;
alter table public.gallery enable row level security;
alter table public.disclosure_documents enable row level security;
alter table public.academic_calendar enable row level security;
alter table public.classes enable row level security;
alter table public.sections enable row level security;
alter table public.subjects enable row level security;
alter table public.students enable row level security;
alter table public.teachers enable row level security;
alter table public.parents enable row level security;
alter table public.student_parents enable row level security;
alter table public.teacher_assignments enable row level security;
alter table public.timetable enable row level security;
alter table public.attendance enable row level security;
alter table public.homework enable row level security;
alter table public.homework_submissions enable row level security;
alter table public.study_materials enable row level security;
alter table public.examinations enable row level security;
alter table public.exam_subjects enable row level security;
alter table public.marks enable row level security;
alter table public.report_cards enable row level security;
alter table public.fee_structures enable row level security;
alter table public.fee_records enable row level security;
alter table public.fee_payments enable row level security;
alter table public.announcements enable row level security;
alter table public.messages enable row level security;
alter table public.notifications enable row level security;
alter table public.admission_enquiries enable row level security;
alter table public.contact_enquiries enable row level security;
alter table public.audit_logs enable row level security;

-- Public Read Policies (Published Website Content Only)
create policy "Public read settings" on public.school_settings for select using (true);
create policy "Admins write settings" on public.school_settings for all using (public.is_school_admin()) with check (public.is_school_admin());

create policy "Public read principal" on public.principal_messages for select using (status = 'published' or public.is_school_admin());
create policy "Admins write principal" on public.principal_messages for all using (public.is_school_admin()) with check (public.is_school_admin());

create policy "Public read programmes" on public.academic_programmes for select using (status = 'published' or public.is_school_admin());
create policy "Admins write programmes" on public.academic_programmes for all using (public.is_school_admin()) with check (public.is_school_admin());

create policy "Public read facilities" on public.facilities for select using (status = 'published' or public.is_school_admin());
create policy "Admins write facilities" on public.facilities for all using (public.is_school_admin()) with check (public.is_school_admin());

create policy "Public read faculty" on public.faculty_profiles for select using (status = 'published' or public.is_school_admin());
create policy "Admins write faculty" on public.faculty_profiles for all using (public.is_school_admin()) with check (public.is_school_admin());

create policy "Public read testimonials" on public.testimonials for select using (status = 'published' or public.is_school_admin());
create policy "Admins write testimonials" on public.testimonials for all using (public.is_school_admin()) with check (public.is_school_admin());

create policy "Public read achievements" on public.achievements for select using (status = 'published' or public.is_school_admin());
create policy "Admins write achievements" on public.achievements for all using (public.is_school_admin()) with check (public.is_school_admin());

create policy "Public read events" on public.events for select using (status = 'published' or public.is_school_admin());
create policy "Admins write events" on public.events for all using (public.is_school_admin()) with check (public.is_school_admin());

create policy "Public read gallery cats" on public.gallery_categories for select using (true);
create policy "Admins write gallery cats" on public.gallery_categories for all using (public.is_school_admin()) with check (public.is_school_admin());

create policy "Public read gallery" on public.gallery for select using ((status = 'published' and consent_verified = true) or public.is_school_admin());
create policy "Admins write gallery" on public.gallery for all using (public.is_school_admin()) with check (public.is_school_admin());

create policy "Public read disclosures" on public.disclosure_documents for select using (status = 'published' or public.is_school_admin());
create policy "Admins write disclosures" on public.disclosure_documents for all using (public.is_school_admin()) with check (public.is_school_admin());

create policy "Public read calendar" on public.academic_calendar for select using (status = 'published' or public.is_school_admin());
create policy "Admins write calendar" on public.academic_calendar for all using (public.is_school_admin()) with check (public.is_school_admin());

create policy "Public read announcements" on public.announcements for select using ((status = 'published' and target_role = 'all') or auth.uid() is not null);
create policy "Admins write announcements" on public.announcements for all using (public.is_school_admin()) with check (public.is_school_admin());

-- Profiles & Enquiries
create policy "Read own profile or admin" on public.profiles for select using (auth.uid() = id or public.is_school_admin());
create policy "Admins manage profiles" on public.profiles for all using (public.is_school_admin()) with check (public.is_school_admin());

create policy "Public insert admission enquiry" on public.admission_enquiries for insert with check (status = 'New');
create policy "Admin manage admission enquiry" on public.admission_enquiries for all using (public.is_school_admin()) with check (public.is_school_admin());

create policy "Public insert contact enquiry" on public.contact_enquiries for insert with check (status = 'New');
create policy "Admin manage contact enquiry" on public.contact_enquiries for all using (public.is_school_admin()) with check (public.is_school_admin());

-- ERP Scoped Policies
create policy "Authenticated read classes/sections/subjects" on public.classes for select using (auth.uid() is not null);
create policy "Admins manage classes" on public.classes for all using (public.is_school_admin()) with check (public.is_school_admin());

create policy "Authenticated read sections" on public.sections for select using (auth.uid() is not null);
create policy "Admins manage sections" on public.sections for all using (public.is_school_admin()) with check (public.is_school_admin());

create policy "Authenticated read subjects" on public.subjects for select using (auth.uid() is not null);
create policy "Admins manage subjects" on public.subjects for all using (public.is_school_admin()) with check (public.is_school_admin());

create policy "Role-scoped student read" on public.students for select using (
  public.is_school_admin()
  or public.is_student_self(id)
  or public.is_parent_of_student(id)
  or public.is_teacher_for_section(section_id)
);
create policy "Admins manage students" on public.students for all using (public.is_school_admin()) with check (public.is_school_admin());

create policy "Role-scoped teacher read" on public.teachers for select using (auth.uid() is not null);
create policy "Admins manage teachers" on public.teachers for all using (public.is_school_admin()) with check (public.is_school_admin());

create policy "Role-scoped parent read" on public.parents for select using (public.is_school_admin() or user_id = auth.uid());
create policy "Admins manage parents" on public.parents for all using (public.is_school_admin()) with check (public.is_school_admin());

create policy "Role-scoped attendance" on public.attendance for select using (
  public.is_school_admin()
  or public.is_student_self(student_id)
  or public.is_parent_of_student(student_id)
  or public.is_teacher_for_section(section_id)
);
create policy "Teachers & Admins write attendance" on public.attendance for all using (
  public.is_school_admin() or public.is_teacher_for_section(section_id)
) with check (
  public.is_school_admin() or public.is_teacher_for_section(section_id)
);

create policy "Role-scoped homework read" on public.homework for select using (auth.uid() is not null);
create policy "Teachers & Admins write homework" on public.homework for all using (
  public.is_school_admin() or public.is_teacher_for_section(section_id)
) with check (
  public.is_school_admin() or public.is_teacher_for_section(section_id)
);

create policy "Role-scoped homework submissions" on public.homework_submissions for select using (
  public.is_school_admin()
  or public.is_student_self(student_id)
  or public.is_parent_of_student(student_id)
  or public.current_user_role() = 'teacher'
);
create policy "Student submit own homework" on public.homework_submissions for insert with check (public.is_student_self(student_id));
create policy "Teacher/Admin grade homework" on public.homework_submissions for update using (
  public.is_school_admin() or public.current_user_role() = 'teacher'
);

create policy "Role-scoped marks" on public.marks for select using (
  public.is_school_admin()
  or public.current_user_role() = 'teacher'
  or public.is_student_self(student_id)
  or public.is_parent_of_student(student_id)
);
create policy "Teacher/Admin write marks" on public.marks for all using (
  public.is_school_admin() or public.current_user_role() = 'teacher'
) with check (
  public.is_school_admin() or public.current_user_role() = 'teacher'
);

create policy "Role-scoped fee records" on public.fee_records for select using (
  public.is_school_admin() or public.is_parent_of_student(student_id)
);
create policy "Admins manage fees" on public.fee_records for all using (public.is_school_admin()) with check (public.is_school_admin());

create policy "Role-scoped fee payments" on public.fee_payments for select using (
  public.is_school_admin() or public.is_parent_of_student(student_id)
);
create policy "Admins manage fee payments" on public.fee_payments for all using (public.is_school_admin()) with check (public.is_school_admin());

create policy "Role-scoped notifications" on public.notifications for select using (
  public.is_school_admin() or target_user_id = auth.uid() or target_role = public.current_user_role() or target_role = 'all'
);
create policy "Update own notifications" on public.notifications for update using (
  public.is_school_admin() or target_user_id = auth.uid() or target_role = public.current_user_role()
);
create policy "Admins/Teachers insert notifications" on public.notifications for insert with check (
  public.is_school_admin() or public.current_user_role() = 'teacher'
);

create policy "Admins read audit logs" on public.audit_logs for select using (public.is_school_admin());
create policy "Admins insert audit logs" on public.audit_logs for insert with check (auth.uid() is not null);

-- Storage Buckets
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('school-media', 'school-media', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('disclosure-docs', 'disclosure-docs', true, 10485760, array['application/pdf']),
  ('academic-materials', 'academic-materials', false, 15728640, array['application/pdf', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;

create policy "Public read school media & disclosures"
  on storage.objects for select
  using (bucket_id in ('school-media', 'disclosure-docs'));

create policy "Authenticated read academic materials"
  on storage.objects for select
  using (bucket_id = 'academic-materials' and auth.uid() is not null);

create policy "Admins upload public media & disclosures"
  on storage.objects for insert
  with check (bucket_id in ('school-media', 'disclosure-docs') and public.is_school_admin());

create policy "Teachers & Admins upload academic materials"
  on storage.objects for insert
  with check (bucket_id = 'academic-materials' and public.current_user_role() in ('admin','teacher'));
