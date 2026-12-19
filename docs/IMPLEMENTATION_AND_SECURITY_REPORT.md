# Royal International School ERP — Implementation, Security, Scale & Hardware Architecture Report

**Institution:** Royal International School, Kotla Vihar Phase II, Baprola, New Delhi – 110043  
**Affiliation:** CBSE Affiliation No. `2730806` · Delhi DOE School ID `1617241`  
**Platform Mode:** Dual-Mode (**Demo Mode** offline-capable via browser IndexedDB + **Production Mode** via Supabase PostgreSQL/Auth/RLS/Storage + Vercel)

---

## 1. Hardware Integration Architecture & Modular RFID Protocol Spec

### 1.1 Hardware-Independent Adapter Contract
Implemented in `src/services/rfidEngine.ts` via the `RfidHardwareAdapter` interface so any physical reader/writer can connect without modifying portal UI components or accounting/attendance logic:

- **Supported Transports:**
  - `USB_HID` (USB keyboard-emulation or WebHID desktop enrollment reader)
  - `SERIAL_WIEGAND` (Local Node/Serial bridge converting Wiegand-26 / Wiegand-34 pulses to HTTPS POST)
  - `TCP_IP` (Ethernet gate controller polling/push bridge)
  - `HTTP_WEBHOOK` (Direct smart RFID terminal posting signed JSON payloads to Supabase Edge Function)
  - `DEMO_SIMULATOR` (Built-in browser simulator strictly tagged `is_simulated: true`)

### 1.2 Production Edge Webhook Flow (Awaiting Physical Hardware Provisioning)
1. Gate terminal scans card UID (`RFID-XXXXXX`) and transmits `{ device_code, card_uid, event_type, timestamp, offline_queued }` signed with `X-RFID-Signature: HMAC-SHA256(secret, body)`.
2. Supabase Edge Function (server-side `service_role`, never exposed to browser):
   - Verifies device registration in `public.rfid_devices` and checks `is_revoked = false`.
   - Validates `HMAC-SHA256` signature against `hmac_key_hint` / secret store.
   - Rejects unknown or inactive/lost/replaced cards (`public.rfid_cards.status != 'Active'`).
   - Enforces unique constraint `uniq_rfid_device_card_ts` (`device_id, card_uid, event_timestamp`) so offline reader queue replays are idempotent.
   - Enforces 120-second duplicate tap cooldown (`DUPLICATE_COOLDOWN_SECONDS = 120`) to block double check-ins/check-outs.
   - Upserts today's `public.attendance` (`Present` / `Late`) and logs parent arrival alert in `public.notifications`.

### 1.3 Card Lifecycle Guarantees
- **One Active Card Per Student:** Enforced in TypeScript (`assignRfidCard`) and in PostgreSQL (`uniq_active_rfid_card_per_student` partial unique index).
- **Unique Card UID:** Enforced across active & inactive cards (`rfid_cards.card_uid` unique).
- **Lost / Replaced Cards:** `replaceOrDeactivateRfidCard` deactivates the old UID immediately so lost cards cannot trigger attendance taps.

---

## 2. 1,500-User Performance, Scale & Load-Testing Procedure

### 2.1 Implemented Architectural Optimizations
- **Database Composite & Partial Indexes:**
  - `supabase/migrations/20261217_erp_rfid_hr_transport_certs.sql`: `idx_students_class_section_active`, `idx_attendance_student_date_desc`, `idx_rfid_events_student_ts_desc`, `idx_student_fee_assignments_student_status`, `idx_employees_dept_active`, `idx_issued_certs_status_created`.
  - `supabase/migrations/20261218_advanced_erp_modules.sql`: Composite indexes for `notifications_priority_role`, `library_issues_member_status`, `substitute_assignments_date_teacher`, `period_attendance_date_section`, `inventory_assets_category_status`, `expenses_category_date`, `payroll_runs_month_emp`, `managed_documents_owner_expiry`, `academic_calendar_date_cat`, and `security_login_attempts_ts`.
- **UI Pagination & Aggregation (`src/components/erp/PaginationBar.tsx`, `src/services/analyticsEngine.ts`):**
  - Default `25` rows per page (`10 / 25 / 50 / 100`) on heavy directories so 1,500+ students never bloat the DOM.
  - Client analytics engine (`computeSchoolAnalytics`) computes all metrics dynamically from source records without static hardcoded chart arrays.
- **Local 1,500-Student Benchmark (Verified Locally via `tsx` & `/config`):**
  - Verified locally in-memory with 1,500 synthetic `StudentRecord` + 1,500 `RfidCard` + fee/attendance rows: dynamic analytics aggregation, search filtering, class grouping, and 25-row page slicing execute well under 500ms.

### 2.2 Staged Production Load-Testing Procedure (k6 / Artillery — Pending Live Supabase + Vercel)
When live Supabase (with Supavisor transaction pooling) and Vercel are provisioned, execute progressive load tests (never run against shared demo instances):

```bash
# Example k6 stage script (target: live Vercel + Supabase REST/RPC)
# k6 run --env BASE_URL=https://your-staging.vercel.app --env ANON_KEY=... loadtest.js
# Stages:
#   Stage 1 (0–3m): 100 VUs  (portal login + student directory + fee ledger)   SLO: p95 < 400ms, 0% 5xx
#   Stage 2 (3–7m): 500 VUs  (07:45 IST RFID tap bursts + alerts feed)         SLO: p95 < 650ms, 0 duplicate rows
#   Stage 3 (7–12m): 1000 VUs (published report cards + receipt PDF + library)  SLO: p95 < 900ms
#   Stage 4 (12–18m): 1500 VUs (mixed peak institutional traffic + Edge hooks)  SLO: p95 < 1200ms, pool <= 80%
```

| Stage | Concurrent Users | Target Operations | Acceptance SLO | Status |
|---|---|---|---|---|
| Stage 1 | 100 users | Portal sign-ins, attendance marking, fee ledger reads | p95 < 400ms, 0% 5xx | Pending live deployment |
| Stage 2 | 500 users | Morning RFID gate burst (07:45–08:15 IST) + parent notifications | p95 < 650ms, 0 duplicate attendance rows | Pending live deployment |
| Stage 3 | 1,000 users | Simultaneous exam result checks, library scans & receipt PDF prints | p95 < 900ms, 0% connection pool exhaustion | Pending live deployment |
| Stage 4 | 1,500 users | Peak institutional load (students + parents + staff + Edge webhooks) | p95 < 1200ms, Supavisor transaction pooler enabled | Pending live deployment |

---

## 3. Security Architecture, PWA Cache Boundary & 9-Role RBAC Matrix

### 3.1 Security & PWA Controls Implemented
- **Dual-Mode Auth Separation:** Demo Mode 1-click personas (`enterSamplePortal`) and passphrase sessions throw an error if `isSupabaseConfigured === true`, preventing demo bypass in Production Mode. Security login attempts (successes, failed credentials, demo triggers) are logged to `securityLoginAttempts` and audited in `/portal/super-admin`.
- **Super Admin vs Admin Separation:** Operational school `admin` users route to `/portal/admin` and do **not** receive access to owner-level P&L analytics, Expenses & Budget governance, Payroll runs, RBAC rule overrides, Security Login Logs, or Demo Workspace Reset — those are strictly isolated to `/portal/super-admin` (`super_admin`) and financial operations in `/portal/accountant` (`accountant`).
- **PWA Offline & Cache Security (`vite-plugin-pwa`):** Service worker precaches ONLY public static app-shell assets (`js`, `css`, `html`, `svg`, `png`, `/offline.html`). All Supabase REST/Auth/Storage/RPC endpoints and `/api/*` routes are strictly configured as **`NetworkOnly`** so sensitive student, payroll, expense, fee, or auth payloads are never cached in browser CacheStorage on shared campus devices.
- **Zero Client Secrets:** Only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are used in browser code; `SUPABASE_SERVICE_ROLE_KEY`, SMTP passwords, and WhatsApp tokens are excluded from frontend bundles.
- **Private Payment Screenshots & Document Vault:** `payment-screenshots` bucket uses short-lived signed URLs; document records enforce owner/category role boundaries and maintain a full `DocumentActivityLog`.
- **Double-Credit & Duplicate Borrowing Prevention:** Deterministic FIFO fee allocation + normalized TXN/UTR checks; deterministic Library circulation guard blocking 0-stock issues and duplicate simultaneous same-book checkouts per member.
- **XSS & Link Hygiene:** Zero `innerHTML` / `dangerouslySetInnerHTML`; all external links pass `sanitizeUrl()`.

### 3.2 9-Role RBAC Matrix
| Module / Capability | `super_admin` | `admin` | `principal` | `accountant` | `librarian` | `teacher` | `parent` | `student` | `employee` |
|---|---|---|---|---|---|---|---|---|---|
| Super Admin Command Center, RBAC Editor & Security Logs | Full | Denied | Denied | Denied | Denied | Denied | Denied | Denied | Denied |
| Financial P&L, Expenses & Staff Payroll | Full | Denied | Conditional Ledger Read | Full | Denied | Denied | Denied | Denied | Denied |
| School Analytics Dashboard | Full (with P&L) | Ops Only (No P&L) | Ops Only (No P&L) | Full (Finance & P&L) | Denied | Denied | Denied | Denied | Denied |
| Accounting, UPI Verify & Receipts | Full | Fee Ops | Conditional (`principalPermissions`) | Full | Denied | Denied | Own Children Read + UPI | Denied | Denied |
| Examinations (Schedules, Locks, Rankings, Publish) | Full (Controller) | Full (Controller) | Full (Controller) | Denied | Denied | Draft/Submit Own Class (Locked After Submit) | Published Child Report Card Only | Published Own Report Card Only | Denied |
| Library Catalog, Code128 Barcodes, Issue/Return & Fines | Full | Full | Denied | Denied | Full | Member View | Denied | Member View | Member View |
| Timetable Solver, Substitutes & Period Attendance | Full | Full | Full | Denied | Denied | Own Schedule & Cover Duties | Child Schedule | Own Schedule | Denied |
| Inventory & Assets + SVG Barcodes | Full | Full | Full | Denied | Denied | Denied | Denied | Denied | Denied |
| Document Management & Verification | Full (Verify) | Full (Verify) | Full (Verify) | Denied | Vault View | Own Docs | Child Docs | Own Docs | Own Docs |
| Centralized School Calendar | Full (Edit) | Full (Edit) | Full (Edit) | Read Only | Read Only | Read Only | Read Only | Read Only | Read Only |
| Notification Broadcasts & Priority Alerts | Full | Full | Full | Alerts View | Alerts View | Alerts View | Alerts View | Alerts View | Alerts View |
| Website CMS, Admissions, HR, Transport, RFID, Certificates | Full | Full | Approvals / View | Denied | Notices View | Self Leave | Child View | Own View | Self HR / Tasks / Certs |

---

## 4. Deployment Guide, Migration Order & Backup/Recovery Strategy

1. **Provision Supabase Project** and run SQL files in exact sequential order:
   1. `supabase/schema.sql`
   2. `supabase/migrations/20261213_accounting_fee_system.sql`
   3. `supabase/migrations/20261217_erp_rfid_hr_transport_certs.sql`
   4. `supabase/migrations/20261218_advanced_erp_modules.sql`
2. **Create Storage Buckets:** `school-media` (public), `disclosure-docs` (public), `academic-materials` (public), `payment-screenshots` (private).
3. **Configure Vercel Environment Variables:** `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_SITE_URL`. Deploy (`npm run build`, output `dist`).
4. **Backup & Recovery:** Enable Supabase daily automated backups + Point-in-Time Recovery (PITR); export CSV ledgers, payroll sheets, inventory valuations, and library catalogs weekly; in Demo Mode, `super_admin` can use **Reset Demo Workspace** inside `/portal/super-admin`.

---

## 5. Honest Implementation Status Matrix

| Category | Modules & Capabilities |
|---|---|
| **Implemented Fully (Frontend + Engines + Schema/RLS Ready)** | Public Institutional Website & CMS; 9-Role RBAC with dedicated Super Admin Command Center & Librarian Portal; Component Accounting, UPI Verification, FIFO Receipts & Bank Reconciliation; Dynamic Multi-Filter School Analytics; Notification Center + Priority Broadcasts; Full Examination Lifecycle (Controller schedule -> Teacher draft/submit/lock -> Merit Rankings -> CBSE PDF Report Cards -> Published-Only Visibility); Library Management + Deterministic Code128 SVG Barcodes + Auto Overdue Fines; Smart Conflict-Free Substitute Teacher Allocator & Period Attendance; Inventory & Asset Ledger; Expense & Budget P&L; Payroll Engine & Printable Payslips; Document Vault & Verification/Expiry Workflow; Centralized School Calendar; Installable PWA Shell (`NetworkOnly` on private APIs) |
| **Implemented in Demo Mode / Software Simulation** | Offline-capable Demo Mode IndexedDB persistence (`ris_demo_erp_v1`) + `localStorage` fallback; `/demo-accounts` 1-click 9-role switcher; Payroll `"Simulated Demo Run"` safety tagging; Simulated Notification Email/WhatsApp/Push delivery log (`is_simulated: true`); Simulated RFID Gate scans (`is_simulated: true`) |
| **Awaiting Physical RFID / Barcode / GPS Hardware** | Live USB/Wiegand/TCP physical RFID reader bridge posting HMAC-signed payloads; physical USB barcode scanner hardware hookup beyond keyboard-emulation input focus; live bus GPS telemetry |
| **Awaiting External SMS / Email / WhatsApp Credentials** | Live outbound SMS / WhatsApp Cloud API / SMTP delivery via Supabase Edge Functions |
| **Awaiting Live Supabase + Vercel Production Environment** | Live remote PostgreSQL execution, Auth email delivery, signed Storage URLs in cloud, and multi-user k6/Artillery load tests (Stages 1–4) |

