# Royal International School — Website, Complete School ERP & Accounting Platform

Dual-mode (**Demo Mode** offline-capable preview + **Production Mode** Supabase) institutional website, **9-role School Management System (ERP)**, **Installable PWA**, and **Component Accounting & Finance Platform** for **Royal International School**, Kotla Vihar Phase II, Baprola, Tilangpur Kotla, New Delhi – 110043, India (CBSE Affiliation No. `2730806`, Delhi DOE School ID `1617241`).

Built with **React**, **TypeScript**, **Vite (`vite-plugin-pwa`)**, **Tailwind CSS**, **Framer Motion (`motion/react`)**, **React Router**, and **Supabase** (PostgreSQL, Auth, Row Level Security, Private Storage), configured for **Vercel** deployment.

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

### Demo Mode Quickstart (Zero Setup Required)
When `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are omitted, the application automatically runs in **Demo Mode**, persisting edits locally in browser **IndexedDB** (`ris_demo_erp_v1`, with `localStorage` fallback):
- Visit **`/demo-accounts`** to inspect and enter any of the **9 Role Portals** (`super_admin`, `admin`, `principal`, `accountant`, `librarian`, `teacher`, `parent`, `student`, `employee`) with one click.
- Visit **`/config`** to check Demo vs Production environment status, SQL migration checklist, PWA cache policy, hardware integration status, and run the interactive **1,500-Student Scale Benchmark**.

---

## 2. Supabase Database & Storage Setup (Production Mode)

1. Create a project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** in your Supabase dashboard and run the scripts in exact sequential order:
   1. `supabase/schema.sql` — Public CMS, core academic ERP, initial RLS
   2. `supabase/migrations/20261213_accounting_fee_system.sql` — Component fees, UPI verification queue, FIFO receipts, reconciliation, duplicate TXN/UTR unique indexes
   3. `supabase/migrations/20261217_erp_rfid_hr_transport_certs.sql` — Admissions pipeline, HR, RFID gate & offline sync tables, Timetable constraints, Transport, Certificates, and composite indexes
   4. `supabase/migrations/20261218_advanced_erp_modules.sql` — 9-role RBAC (`librarian` + isolated `super_admin` owner governance), dynamic analytics views, exam locks, library catalog/circulation, substitute assignments, period attendance, inventory, expenses/budgets, payroll, document vault, calendar, and security audit logs
3. Configure Storage buckets:
   - Public CMS buckets: `school-media`, `disclosure-docs`, `academic-materials`
   - Private bucket (short-lived signed URLs): `payment-screenshots`
4. Copy `Project URL` and `anon public key` from **Project Settings -> API** into `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.

Never expose the Supabase `service_role` key in client-side code or `VITE_*` variables.

---

## 3. Provisioning All 9 Portal Roles

1. In Supabase Dashboard -> **Authentication -> Users -> Add user**, create user accounts for staff, parents, and students.
2. Link each Auth UUID in `public.profiles` and the matching ERP table (`teachers`, `parents`, `students`, `employees`):

```sql
-- 1. Super Admin
insert into public.profiles (id, email, full_name, role)
values ('<SUPER_ADMIN_UUID>', 'superadmin@royalinternationalschooldelhi.in', 'Super Administrator', 'super_admin');

-- 2. Administrator
insert into public.profiles (id, email, full_name, role)
values ('<ADMIN_UUID>', 'admin@royalinternationalschooldelhi.in', 'School Administrator', 'admin');

-- 3. Accountant
insert into public.profiles (id, email, full_name, role)
values ('<ACCOUNTANT_UUID>', 'accounts@royalinternationalschooldelhi.in', 'Accounts Officer', 'accountant');

-- 4. Principal (Permissions governed by public.principal_permissions)
insert into public.profiles (id, email, full_name, role)
values ('<PRINCIPAL_UUID>', 'principal@royalinternationalschooldelhi.in', 'Shalini Chhibber', 'principal');

-- 5. Teacher (finance access off by default)
insert into public.profiles (id, email, full_name, role)
values ('<TEACHER_UUID>', 'teacher@royalinternationalschooldelhi.in', 'Ananya Sharma', 'teacher');
update public.teachers set user_id = '<TEACHER_UUID>' where email = 'teacher@royalinternationalschooldelhi.in';

-- 6. Parent
insert into public.profiles (id, email, full_name, role)
values ('<PARENT_UUID>', 'parent@royalinternationalschooldelhi.in', 'Sunita Kapoor', 'parent');
update public.parents set user_id = '<PARENT_UUID>' where email = 'parent@royalinternationalschooldelhi.in';

-- 7. Student
insert into public.profiles (id, email, full_name, role)
values ('<STUDENT_UUID>', 'student@royalinternationalschooldelhi.in', 'Aryan Kapoor', 'student');
update public.students set user_id = '<STUDENT_UUID>' where email = 'student@royalinternationalschooldelhi.in';

-- 8. Non-Teaching Staff / Employee
insert into public.profiles (id, email, full_name, role)
values ('<EMPLOYEE_UUID>', 'employee@royalinternationalschooldelhi.in', 'Vikram Singh', 'employee');
update public.employees set user_id = '<EMPLOYEE_UUID>' where email = 'employee@royalinternationalschooldelhi.in';

-- 9. School Librarian
insert into public.profiles (id, email, full_name, role)
values ('<LIBRARIAN_UUID>', 'library@royalinternationalschooldelhi.in', 'Kavita Verma', 'librarian');
```

In Production Mode (`VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` configured), 1-click Demo Mode logins are automatically disabled across `/login` and `/demo-accounts`.

---

## 4. Environment Variables

Set these in `.env.local` locally and in **Vercel -> Project Settings -> Environment Variables**:

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-public-key
VITE_SITE_URL=https://royalinternationalschooldelhi.in
```

---

## 5. Architecture, Hardware, Security & Deployment Documentation

See **`docs/IMPLEMENTATION_AND_SECURITY_REPORT.md`** for:
- Modular RFID hardware integration protocol (`RfidHardwareAdapter`) & HMAC Edge Function flow
- 1,500-user scaling strategy & load-testing plan
- 9-role RBAC permission matrix, Super Admin isolation & security checklist
- Backup/recovery plan & honest Production Readiness status matrix

---

## 6. Vercel Deployment Checklist Before Launch

1. Push to GitHub (`main` branch) and import in [vercel.com](https://vercel.com) (`npm run build`, output `dist`).
2. Configure `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and `VITE_SITE_URL` in Vercel.
3. Replace sample profiles/records in `/portal/super-admin` and upload the verified school UPI QR code in `/portal/accountant`.
4. Confirm phone (`9899108506`), email (`rylintlschool@gmail.com`), fee structures, and office timings with school management.
5. Verify RLS isolation by signing into separate accounts across all 9 roles on `/login`.
