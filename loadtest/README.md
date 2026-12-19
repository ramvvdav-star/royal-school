# Royal International School ERP — Load Testing Guide

This suite validates throughput and tail latency for a **1,500+ student** dataset under progressive concurrency (**100 → 300 → 500 VUs**).

> **Important Status:** These scripts have **not yet been executed against a live Supabase staging deployment**. Do not claim 300–500 concurrent user SLO compliance until live staging runs pass all thresholds.

## Running Against Staging
1. Provision a dedicated staging Supabase project and apply all migrations in `supabase/migrations/`.
2. Seed 1,500+ synthetic students, attendance rows, fee assignments, and exam marks.
3. Run:
   ```bash
   BASE_URL=https://staging.your-domain.in \
   SUPABASE_URL=https://YOUR_STAGING_REF.supabase.co \
   SUPABASE_ANON_KEY=YOUR_STAGING_ANON_KEY \
   TEST_EMAIL=loadtest.teacher@example.com \
   TEST_PASSWORD=YOUR_STAGING_PASSWORD \
   k6 run loadtest/k6_ris_erp.js
   ```
4. Review `http_req_failed` (< 1%) and `p(95)` durations (< 600ms overall).
