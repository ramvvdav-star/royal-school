import http from 'k6/http';
import { check, group, sleep } from 'k6';

/**
 * Royal International School ERP — Staging Load Test Suite (k6)
 * Target capacity profile: 1,500+ students, 300–500 simultaneous users.
 *
 * IMPORTANT:
 * - Run ONLY against a dedicated staging environment (never production).
 * - Do NOT claim concurrency targets are achieved until this script passes
 *   against a live Supabase staging deployment seeded with 1,500+ student records.
 *
 * Usage:
 *   BASE_URL=https://staging.example.com \
 *   SUPABASE_URL=https://YOUR_STAGING_REF.supabase.co \
 *   SUPABASE_ANON_KEY=YOUR_STAGING_ANON_KEY \
 *   TEST_EMAIL=loadtest.teacher@example.com \
 *   TEST_PASSWORD=... \
 *   k6 run loadtest/k6_ris_erp.js
 */

export const options = {
  stages: [
    { duration: '1m', target: 100 }, // Warm-up: 100 VUs
    { duration: '3m', target: 300 }, // Normal peak: 300 VUs
    { duration: '2m', target: 500 }, // Stress peak: 500 VUs
    { duration: '1m', target: 0 },   // Cool-down
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'],     // < 1% errors
    http_req_duration: ['p(95)<600'],   // 95% under 600ms
    'http_req_duration{group:::auth}': ['p(95)<800'],
    'http_req_duration{group:::attendance}': ['p(95)<500'],
    'http_req_duration{group:::accounting}': ['p(95)<550'],
    'http_req_duration{group:::examinations}': ['p(95)<550'],
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';
const SUPABASE_URL = __ENV.SUPABASE_URL || '';
const ANON_KEY = __ENV.SUPABASE_ANON_KEY || '';
const TEST_EMAIL = __ENV.TEST_EMAIL || '';
const TEST_PASSWORD = __ENV.TEST_PASSWORD || '';

export default function () {
  // Public school site shell check
  const homeRes = http.get(`${BASE_URL}/`);
  check(homeRes, { 'public home 200': (r) => r.status === 200 });

  if (!SUPABASE_URL || !ANON_KEY || !TEST_EMAIL || !TEST_PASSWORD) {
    sleep(1);
    return;
  }

  let token = '';

  group('auth', () => {
    const res = http.post(
      `${SUPABASE_URL}/auth/v1/token?grant_type=password`,
      JSON.stringify({ email: TEST_EMAIL, password: TEST_PASSWORD }),
      { headers: { apikey: ANON_KEY, 'Content-Type': 'application/json' } }
    );
    check(res, { 'auth login 200': (r) => r.status === 200 });
    if (res.status === 200) {
      token = res.json('access_token') || '';
    }
  });

  if (!token) {
    sleep(1);
    return;
  }

  const headers = {
    apikey: ANON_KEY,
    Authorization: `Bearer ${token}`,
    Accept: 'application/json',
  };

  group('attendance', () => {
    const res = http.get(
      `${SUPABASE_URL}/rest/v1/attendance?select=id,student_id,date,status&order=date.desc&limit=50`,
      { headers }
    );
    check(res, { 'attendance page 200': (r) => r.status === 200 });
  });

  group('accounting', () => {
    const res = http.get(
      `${SUPABASE_URL}/rest/v1/student_fee_assignments?select=id,student_id,amount_due,amount_paid,status&limit=50`,
      { headers }
    );
    check(res, { 'accounting ledger 200': (r) => r.status === 200 });
  });

  group('examinations', () => {
    const res = http.get(
      `${SUPABASE_URL}/rest/v1/marks?select=id,exam_id,student_id,subject_id,marks_obtained&limit=100`,
      { headers }
    );
    check(res, { 'exam marks 200': (r) => r.status === 200 });
  });

  sleep(1);
}
