-- ============================================================================
-- ROYAL INTERNATIONAL SCHOOL — SUPABASE POSTGRESQL SCHEMA, RLS & STORAGE
-- Location: Kotla Vihar Phase II, Baprola, Tilangpur Kotla, New Delhi - 110043
-- CBSE Affiliation No: 2730806 | Delhi DOE School ID: 1617241
-- ============================================================================

create extension if not exists "pgcrypto";

-- Helper trigger function for updated_at timestamps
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
-- 1. PROFILES (Admin / Staff Roles linked to auth.users)
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null default '',
  role text not null default 'staff' check (role in ('admin', 'editor', 'staff')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_profiles_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

-- Helper function to verify authorised admin/editor access inside RLS policies
create or replace function public.is_school_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role in ('admin', 'editor')
  );
$$;

-- ----------------------------------------------------------------------------
-- 2. SCHOOL SETTINGS (Institutional Identity, CMS Homepage, Vision, SEO)
-- ----------------------------------------------------------------------------
create table if not exists public.school_settings (
  id uuid primary key default gen_random_uuid(),
  school_name text not null default 'Royal International School',
  short_name text not null default 'RIS New Delhi',
  tagline text not null default 'Building Knowledge. Inspiring Excellence.',
  alt_headline text not null default 'Where Learning Shapes Tomorrow.',
  supporting_message text not null default 'At Royal International School, we believe education is about more than academic achievement. It is about developing confident, capable and responsible individuals equipped to explore opportunities and shape their future.',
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
  social_links jsonb not null default '{"facebook":"","instagram":"","youtube":"","linkedin":""}'::jsonb,
  home_content jsonb not null default '{}'::jsonb,
  vision_mission jsonb not null default '{}'::jsonb,
  admissions_config jsonb not null default '{}'::jsonb,
  seo_title text not null default 'Royal International School | CBSE School in Kotla Vihar, Delhi',
  seo_description text not null default 'Royal International School, Kotla Vihar, New Delhi, is an established CBSE-affiliated educational institution focused on learning, development and academic growth.',
  updated_at timestamptz not null default now()
);

create trigger trg_school_settings_updated_at
before update on public.school_settings
for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. ACADEMIC PROGRAMMES
-- ----------------------------------------------------------------------------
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

create index if not exists idx_academic_programmes_status_order
  on public.academic_programmes(status, display_order);

create trigger trg_academic_programmes_updated_at
before update on public.academic_programmes
for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 4. FACILITIES
-- ----------------------------------------------------------------------------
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

create index if not exists idx_facilities_status_order
  on public.facilities(status, display_order);

create trigger trg_facilities_updated_at
before update on public.facilities
for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 5. EVENTS & ACTIVITIES
-- ----------------------------------------------------------------------------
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

create index if not exists idx_events_status_date
  on public.events(status, event_date desc);

create trigger trg_events_updated_at
before update on public.events
for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 6. ANNOUNCEMENTS & NOTICES
-- ----------------------------------------------------------------------------
create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null check (category in (
    'School Notice',
    'Admission Update',
    'Examination Schedule',
    'Event Notice',
    'Holiday Notice',
    'Important Circular',
    'Competition Update'
  )),
  published_at date not null default current_date,
  expiry_date date,
  summary text not null,
  description text not null,
  pdf_url text not null default '',
  pdf_label text not null default '',
  is_pinned boolean not null default false,
  status text not null default 'published' check (status in ('published', 'draft')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_announcements_status_pinned_date
  on public.announcements(status, is_pinned desc, published_at desc);

create trigger trg_announcements_updated_at
before update on public.announcements
for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 7. GALLERY CATEGORIES
-- ----------------------------------------------------------------------------
create table if not exists public.gallery_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  description text not null default '',
  display_order integer not null default 0
);

-- ----------------------------------------------------------------------------
-- 8. GALLERY IMAGES
-- ----------------------------------------------------------------------------
create table if not exists public.gallery_images (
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

create index if not exists idx_gallery_images_status_cat
  on public.gallery_images(status, category_name, display_order);

-- ----------------------------------------------------------------------------
-- 9. ADMISSION ENQUIRIES (Private PII — Admin Read Only)
-- ----------------------------------------------------------------------------
create table if not exists public.admission_enquiries (
  id uuid primary key default gen_random_uuid(),
  student_name text not null check (char_length(trim(student_name)) between 2 and 120),
  date_of_birth date not null,
  class_applying_for text not null check (char_length(trim(class_applying_for)) between 1 and 80),
  parent_name text not null check (char_length(trim(parent_name)) between 2 and 120),
  phone text not null check (char_length(trim(phone)) between 7 and 20),
  email text not null check (position('@' in email) > 1),
  previous_school text not null default '',
  message text not null default '',
  status text not null default 'New' check (status in ('New', 'Contacted', 'In progress', 'Closed')),
  internal_notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_admission_enquiries_status_created
  on public.admission_enquiries(status, created_at desc);

create trigger trg_admission_enquiries_updated_at
before update on public.admission_enquiries
for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 10. CONTACT ENQUIRIES (Private PII — Admin Read Only)
-- ----------------------------------------------------------------------------
create table if not exists public.contact_enquiries (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(trim(full_name)) between 2 and 120),
  phone text not null check (char_length(trim(phone)) between 7 and 20),
  email text not null check (position('@' in email) > 1),
  subject text not null default 'General Enquiry',
  message text not null check (char_length(trim(message)) between 5 and 2000),
  status text not null default 'New' check (status in ('New', 'Contacted', 'In progress', 'Closed')),
  internal_notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_contact_enquiries_status_created
  on public.contact_enquiries(status, created_at desc);

create trigger trg_contact_enquiries_updated_at
before update on public.contact_enquiries
for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 11. DISCLOSURE DOCUMENTS (CBSE Mandatory Public Disclosure)
-- ----------------------------------------------------------------------------
create table if not exists public.disclosure_documents (
  id uuid primary key default gen_random_uuid(),
  section text not null check (section in ('A', 'B', 'C', 'D')),
  title text not null,
  document_code text not null default '',
  summary_value text not null default '',
  pdf_url text not null default '',
  verification_status text not null default 'Pending Management Upload' check (
    verification_status in ('Verified Record', 'Pending Management Upload')
  ),
  display_order integer not null default 0,
  status text not null default 'published' check (status in ('published', 'draft')),
  updated_at timestamptz not null default now()
);

create index if not exists idx_disclosure_documents_section_order
  on public.disclosure_documents(section, display_order);

create trigger trg_disclosure_documents_updated_at
before update on public.disclosure_documents
for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 12. PRINCIPAL MESSAGES
-- ----------------------------------------------------------------------------
create table if not exists public.principal_messages (
  id uuid primary key default gen_random_uuid(),
  principal_name text not null default 'Shalini Chhibber',
  record_note text not null default 'As listed in CBSE Affiliation Record (editable by school management)',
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

create trigger trg_principal_messages_updated_at
before update on public.principal_messages
for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 13. ACADEMIC CALENDAR
-- ----------------------------------------------------------------------------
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

create index if not exists idx_academic_calendar_year_date
  on public.academic_calendar(academic_year, event_date asc);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================

alter table public.profiles enable row level security;
alter table public.school_settings enable row level security;
alter table public.academic_programmes enable row level security;
alter table public.facilities enable row level security;
alter table public.events enable row level security;
alter table public.announcements enable row level security;
alter table public.gallery_categories enable row level security;
alter table public.gallery_images enable row level security;
alter table public.admission_enquiries enable row level security;
alter table public.contact_enquiries enable row level security;
alter table public.disclosure_documents enable row level security;
alter table public.principal_messages enable row level security;
alter table public.academic_calendar enable row level security;

-- Profiles: users can view own profile; admins can manage all profiles
create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id or public.is_school_admin());

create policy "Admins manage profiles"
  on public.profiles for all
  using (public.is_school_admin())
  with check (public.is_school_admin());

-- Public read on published website content; Admins full access
create policy "Public read school_settings"
  on public.school_settings for select using (true);
create policy "Admins manage school_settings"
  on public.school_settings for all
  using (public.is_school_admin()) with check (public.is_school_admin());

create policy "Public read published programmes"
  on public.academic_programmes for select
  using (status = 'published' or public.is_school_admin());
create policy "Admins manage programmes"
  on public.academic_programmes for all
  using (public.is_school_admin()) with check (public.is_school_admin());

create policy "Public read published facilities"
  on public.facilities for select
  using (status = 'published' or public.is_school_admin());
create policy "Admins manage facilities"
  on public.facilities for all
  using (public.is_school_admin()) with check (public.is_school_admin());

create policy "Public read published events"
  on public.events for select
  using (status = 'published' or public.is_school_admin());
create policy "Admins manage events"
  on public.events for all
  using (public.is_school_admin()) with check (public.is_school_admin());

create policy "Public read published announcements"
  on public.announcements for select
  using (
    (status = 'published' and (expiry_date is null or expiry_date >= current_date))
    or public.is_school_admin()
  );
create policy "Admins manage announcements"
  on public.announcements for all
  using (public.is_school_admin()) with check (public.is_school_admin());

create policy "Public read gallery categories"
  on public.gallery_categories for select using (true);
create policy "Admins manage gallery categories"
  on public.gallery_categories for all
  using (public.is_school_admin()) with check (public.is_school_admin());

create policy "Public read published gallery images"
  on public.gallery_images for select
  using ((status = 'published' and consent_verified = true) or public.is_school_admin());
create policy "Admins manage gallery images"
  on public.gallery_images for all
  using (public.is_school_admin()) with check (public.is_school_admin());

create policy "Public read published disclosure docs"
  on public.disclosure_documents for select
  using (status = 'published' or public.is_school_admin());
create policy "Admins manage disclosure docs"
  on public.disclosure_documents for all
  using (public.is_school_admin()) with check (public.is_school_admin());

create policy "Public read published principal messages"
  on public.principal_messages for select
  using (status = 'published' or public.is_school_admin());
create policy "Admins manage principal messages"
  on public.principal_messages for all
  using (public.is_school_admin()) with check (public.is_school_admin());

create policy "Public read published calendar"
  on public.academic_calendar for select
  using (status = 'published' or public.is_school_admin());
create policy "Admins manage calendar"
  on public.academic_calendar for all
  using (public.is_school_admin()) with check (public.is_school_admin());

-- Enquiries: unauthenticated visitors can INSERT validated 'New' rows, NEVER SELECT/UPDATE/DELETE
create policy "Public insert admission enquiries"
  on public.admission_enquiries for insert
  with check (status = 'New');

create policy "Admins read and manage admission enquiries"
  on public.admission_enquiries for select
  using (public.is_school_admin());

create policy "Admins update admission enquiries"
  on public.admission_enquiries for update
  using (public.is_school_admin()) with check (public.is_school_admin());

create policy "Admins delete admission enquiries"
  on public.admission_enquiries for delete
  using (public.is_school_admin());

create policy "Public insert contact enquiries"
  on public.contact_enquiries for insert
  with check (status = 'New');

create policy "Admins read and manage contact enquiries"
  on public.contact_enquiries for select
  using (public.is_school_admin());

create policy "Admins update contact enquiries"
  on public.contact_enquiries for update
  using (public.is_school_admin()) with check (public.is_school_admin());

create policy "Admins delete contact enquiries"
  on public.contact_enquiries for delete
  using (public.is_school_admin());

-- ============================================================================
-- STORAGE BUCKETS & POLICIES
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('school-media', 'school-media', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('disclosure-docs', 'disclosure-docs', true, 10485760, array['application/pdf'])
on conflict (id) do nothing;

create policy "Public read school media"
  on storage.objects for select
  using (bucket_id in ('school-media', 'disclosure-docs'));

create policy "Admins upload school media and disclosures"
  on storage.objects for insert
  with check (
    bucket_id in ('school-media', 'disclosure-docs')
    and public.is_school_admin()
  );

create policy "Admins update school media and disclosures"
  on storage.objects for update
  using (
    bucket_id in ('school-media', 'disclosure-docs')
    and public.is_school_admin()
  );

create policy "Admins delete school media and disclosures"
  on storage.objects for delete
  using (
    bucket_id in ('school-media', 'disclosure-docs')
    and public.is_school_admin()
  );
