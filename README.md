# Royal International School — Web Platform

Production-ready institutional web platform and Content Management System for **Royal International School**, Kotla Vihar Phase II, Baprola, Tilangpur Kotla, New Delhi – 110043, India (CBSE Affiliation No. `2730806`, Delhi DOE School ID `1617241`).

Built with **React**, **TypeScript**, **Vite**, **Tailwind CSS**, **React Router**, and **Supabase** (PostgreSQL, Auth, Storage), engineered for **Vercel** deployment.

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
2. Open the **SQL Editor** in your Supabase dashboard.
3. Copy the entire contents of `supabase/schema.sql` and run it. This creates:
   - All 13 tables (`profiles`, `school_settings`, `academic_programmes`, `facilities`, `events`, `announcements`, `gallery_categories`, `gallery_images`, `admission_enquiries`, `contact_enquiries`, `disclosure_documents`, `principal_messages`, `academic_calendar`)
   - Row Level Security (RLS) policies ensuring public visitors can read published content and submit enquiries without reading private student/parent data
   - Storage buckets `school-media` (images up to 5 MB) and `disclosure-docs` (PDFs up to 10 MB)
4. Navigate to **Project Settings -> API** and copy:
   - `Project URL` -> `VITE_SUPABASE_URL`
   - `anon public key` -> `VITE_SUPABASE_ANON_KEY`

Never expose the Supabase `service_role` key in frontend code or `VITE_*` variables.

---

## 3. Admin Account Creation

1. In Supabase Dashboard, go to **Authentication -> Users -> Add user** and create the school administrator account (email + strong password).
2. Copy the created user's UUID from `auth.users`, then run in the SQL Editor:

```sql
insert into public.profiles (id, email, full_name, role)
values (
  '<AUTH_USER_UUID>',
  'admin@royalinternationalschooldelhi.in',
  'School Administrator',
  'admin'
);
```

3. Visit `/admin` on your deployed site and sign in with that administrator email and password.

---

## 4. Environment Variables

Create `.env.local` for local development (or set these in **Vercel -> Project Settings -> Environment Variables**):

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-public-key
VITE_SITE_URL=https://royalinternationalschooldelhi.in
```

---

## 5. GitHub & Vercel Deployment

1. Push your repository to GitHub:
   ```bash
   git add .
   git commit -m "Initial Royal International School production platform"
   git push origin main
   ```
2. Log in to [vercel.com](https://vercel.com) and click **Add New -> Project**.
3. Import your GitHub repository.
4. Vercel automatically detects Vite (`npm run build`, output directory `dist`). `vercel.json` handles SPA client-side routing rewrites and security headers.
5. Add `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and `VITE_SITE_URL` in Vercel Environment Variables.
6. Click **Deploy**.

---

## 6. Production Verification Checklist

- [ ] Verify `school_settings`, `principal_messages`, `academic_programmes`, and `facilities` confirmation toggles in `/admin` before publishing unconfirmed items.
- [ ] Upload official CBSE certificates and safety documents (PDF) under `/admin` -> Mandatory Public Disclosures.
- [ ] Submit a test Admissions Enquiry and verify it appears under `/admin` -> Enquiries and is inaccessible to unauthenticated users.
- [ ] Confirm phone (`9899108506`), email (`rylintlschool@gmail.com`), and office hours with school management prior to public launch.
