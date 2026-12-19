# Royal International School ERP — Production Hardening & Honest Readiness Report

Date: 2026-12-19

This report categorizes every hardening workstream honestly—without claiming live production compliance where external credentials, physical hardware, or staging load tests are still pending.

## 1. Fully Implemented and Verified Locally
- **Authentication & `linkedEntityId` Fix**: Shared `resolveAuthenticatedPortalUser()` helper in `src/context/AuthContext.tsx` now verifies `profiles.is_active`, resolves `linkedEntityId` from `teachers`/`parents`/`students`/`employees`, verifies active entity status, and blocks unlinked accounts during both initial session load and interactive sign-in.
- **Session Expiry, Revocation & Recovery UI**: PKCE Supabase auth config, role-tiered idle session timeout (30 min sensitive roles / 2 hr standard), global session revocation (`scope: 'global'`), `PASSWORD_RECOVERY` password reset screen, and `AccountSecurityPanel` modal mounted in `PortalLayout`.
- **Database Module Refactoring & Explicit Error Reporting**: Replaced the monolithic 69-query `Promise.all` with module-scoped loaders (`academic`, `finance`, `hr`, `library`, `inventory`, `operations`, `governance`), bounded history limits, `fetchPaginatedRecords` server-side pagination helper, and explicit Production Mode error banners (zero silent fallback to stale/demo records).
- **Performance & Code Splitting**: Converted all secondary public routes and all 9 ERP portals in `src/App.tsx` to `React.lazy()` + `<Suspense>`, added `manualChunks` in `vite.config.ts`, and tightened PWA `NetworkOnly` rules for `/functions/v1/` and `/storage/v1/object/sign/`.
- **PWA UX Upgrades**: Added Android install prompt, iOS Safari step-by-step guide modal, `PWAUpdateToast` (`registerType: 'prompt'`), reconnecting status banner, and `PushSubscriptionControl`.
- **Pure Security & Workflow Helpers**: Replay/nonce/timestamp skew validation, RFID reader heartbeat evaluator, straight-line asset depreciation, payroll period lock check, notification retry backoff, preference filtering, and attendance drill-down aggregations.

## 2. Implemented in Demo Mode (Simulated Data / Local Persistence)
- Interactive **Hardened ERP Workflows** (`ErpHardeningPanel`): Exam re-evaluation approvals, library reservations/waivers/lost books, payroll period locks & salary revisions, inventory depreciation & maintenance history, 2-level expense approvals, document versions, calendar reminders, interactive analytics drill-down, and substitute approvals.
- **Super Admin System Health & Operations Center** (`SystemOperationsMonitor`): Displays clearly labeled **DEMO SIMULATION** badges in Demo Mode, plus interactive job retry, incident resolution, and active session revocation.
- **RFID & Notification Simulators**: Clearly labeled simulated RFID scans and simulated email/WhatsApp/push delivery statuses.

## 3. Awaiting External Credentials
Configure in deployment / Supabase Edge Function Secrets (never in `VITE_*` browser variables):
- `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (Production Auth/DB)
- `RESEND_API_KEY`, `EMAIL_FROM_ADDRESS` (Live Email delivery)
- `WHATSAPP_CLOUD_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` (Meta WhatsApp Cloud API)
- `VITE_VAPID_PUBLIC_KEY`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` (Live Web Push notifications)
- Real TOTP MFA verification against a live Supabase Auth project (UI & SDK calls are implemented)

## 4. Awaiting Physical Hardware
- Physical RFID gate & bus readers transmitting HMAC-SHA256 signed requests using per-device secrets (`RFID_SECRET_GATE_MAIN`, `RFID_SECRET_GATE_BUS`).
- Live reader heartbeat verification and offline hardware buffer sync tests against `supabase/functions/rfid-gateway/index.ts`.

## 5. Awaiting Production Deployment & Verification
- Apply `supabase/migrations/20261219_production_hardening.sql` to live Supabase PostgreSQL and verify all 9-role RLS policies with real test accounts.
- Deploy Edge Functions: `rfid-gateway`, `dispatch-notifications`, and `security-health`.
- Execute `loadtest/k6_ris_erp.js` against a live staging environment seeded with 1,500+ students to verify 300–500 simultaneous user SLOs before claiming concurrency readiness.
- Confirm automated daily backups, PITR restoration drill, and production Vercel headers/domain routing.
