# Royal International School — Website & Unified 4-Portal ERP Platform

Production-ready institutional website and integrated 4-portal School Management System (Administrator, Teacher, Parent, Student) for **Royal International School**, Kotla Vihar Phase II, Baprola, Tilangpur Kotla, New Delhi – 110043, India (CBSE Affiliation No. `2730806`, Delhi DOE School ID `1617241`).

Built with **React**, **TypeScript**, **Vite**, **Tailwind CSS**, **Framer Motion (`motion/react`)**, **React Router**, and **Supabase** (PostgreSQL, Auth, Row Level Security, Storage), configured for **Vercel** deployment.

---

## 1. Local Installation & Development

```bash
git clone <your-github-repo-url>
cd royal-international-school
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`.

---

## 2. Supabase Database & Storage Setup

1. Create a new project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** in your Supabase dashboard and run the complete `supabase/schema.sql` file. This creates:
   - **Public Website CMS tables**: `school_settings`, `principal_messages`, `academic_programmes`, `facilities`, `events`, `announcements`, `gallery_categories`, `gallery_images`, `faculty_profiles`, `testimonials`, `achievements`, `disclosure_documents`, `academic_calendar`, `admission_enquiries`, `contact_enquiries`
   - **Central School ERP tables**: `profiles`, `classes`, `sections`, `subjects`, `students`, `teachers`, `parents`, `student_parents`, `teacher_assignments`, `timetable`, `attendance`, `homework`, `homework_submissions`, `study_materials`, `examinations`, `exam_subjects`, `marks`, `fee_structures`, `fee_records`, `fee_payments`, `messages`, `notifications`, `audit_logs`
   - **Strict Role-Based Row Level Security (RLS)** helper functions (`current_user_role()`, `is_teacher_for_section()`, `is_parent_of_student()`, `is_student_self()`) and policies across all tables
   - **Storage Buckets**: `school-media` (public images, 5 MB), `disclosure-docs` (public PDFs, 10 MB), and `academic-materials` (authenticated study materials & assignments, 15 MB)
3. Copy `Project URL` and `anon public key` from **Project Settings -> API** into `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.

Never expose the Supabase `service_role` key in client-side code or `VITE_*` variables.

---

## 3. Provisioning Admin, Teacher, Parent & Student Accounts

1. In Supabase Dashboard -> **Authentication -> Users -> Add user**, create user accounts for school staff, parents, and students.
2. Link each Auth UUID in `public.profiles` and the corresponding ERP profile table:

```sql
-- 1. Administrator
insert into public.profiles (id, email, full_name, role)
values ('<ADMIN_UUID>', 'admin@royalinternationalschooldelhi.in', 'School Administrator', 'admin');

-- 2. Teacher
insert into public.profiles (id, email, full_name, role)
values ('<TEACHER_UUID>', 'teacher@royalinternationalschooldelhi.in', 'Ananya Sharma', 'teacher');
update public.teachers set user_id = '<TEACHER_UUID>' where email = 'teacher@royalinternationalschooldelhi.in';

-- 3. Parent
insert into public.profiles (id, email, full_name, role)
values ('<PARENT_UUID>', 'parent@royalinternationalschooldelhi.in', 'Sunita Kapoor', 'parent');
update public.parents set user_id = '<PARENT_UUID>' where email = 'parent@royalinternationalschooldelhi.in';

-- 4. Student
insert into public.profiles (id, email, full_name, role)
values ('<STUDENT_UUID>', 'student@royalinternationalschooldelhi.in', 'Aryan Kapoor', 'student');
update public.students set user_id = '<STUDENT_UUID>' where email = 'student@royalinternationalschooldelhi.in';
```

3. Visit `/login` and choose the corresponding portal (`admin`, `teacher`, `parent`, or `student`).

---

## 4. Environment Variables

Set these in `.env.local` locally and in **Vercel -> Project Settings -> Environment Variables**:

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-public-key
VITE_SITE_URL=https://royalinternationalschooldelhi.in
```

When `VITE_SUPABASE_URL` is omitted during preview/testing, the platform enters **Sample Data — Preview Mode**, allowing interactive testing of live synchronization across all 4 portals.

---

## 5. Vercel Deployment

1. Push to GitHub (`main` branch).
2. Import the repository in [vercel.com](https://vercel.com) (`npm run build`, output directory `dist`).
3. Configure the environment variables above and deploy. `vercel.json` handles SPA rewrites and security headers (`nosniff`, strict referrer policy, permissions policy).

---

## 6. Verification Checklist Before Launch

- [ ] Replace all records labeled **Sample Profile** / **Sample Record** / **Configurable Placeholder** with verified school management records in `/portal/admin`.
- [ ] Confirm phone (`9899108506`), email (`rylintlschool@gmail.com`), fee structures, and office timings with school management.
- [ ] Upload official CBSE & safety PDFs under Mandatory Public Disclosures.
- [ ] Verify RLS isolation by signing into separate `teacher`, `parent`, and `student` accounts on `/login`.
