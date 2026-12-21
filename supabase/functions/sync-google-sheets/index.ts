// Supabase Edge Function: sync-google-sheets
// Synchronizes queued attendance / RFID / fee summary rows to Google Sheets
// using server-side credentials stored strictly in Deno environment secrets.
// Never place Google OAuth tokens or Service Account JSON in browser code or ESP32 firmware.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const ALLOWED_ROLES = new Set(['admin', 'super_admin', 'accountant']);
const ALLOWED_RANGES = /^[A-Za-z0-9_ ]{1,40}![A-Z]{1,3}[0-9]*:[A-Z]{1,3}[0-9]*$/;

interface SyncRequest {
  queue_ids?: string[];
  sheet_range?: string;
  dry_run?: boolean;
}

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return jsonResponse({ error: 'Supabase runtime environment is not configured.' }, 500);
  }

  const authHeader = req.headers.get('Authorization') || '';
  if (!authHeader.startsWith('Bearer ')) {
    return jsonResponse({ error: 'Missing Authorization bearer token.' }, 401);
  }

  // 1. Verify caller session and role using anon client with caller JWT
  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false },
  });
  const { data: userData, error: userErr } = await userClient.auth.getUser();
  if (userErr || !userData?.user) {
    return jsonResponse({ error: 'Invalid or expired authentication session.' }, 401);
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false },
  });

  const { data: profile, error: profileErr } = await adminClient
    .from('profiles')
    .select('role')
    .eq('id', userData.user.id)
    .maybeSingle();

  if (profileErr || !profile || !ALLOWED_ROLES.has(String(profile.role))) {
    return jsonResponse(
      { error: 'Forbidden: Only Admin, Super Admin, or Accountant may trigger Google Sheets sync.' },
      403
    );
  }

  // 2. Validate request body
  let payload: SyncRequest = {};
  try {
    payload = (await req.json()) as SyncRequest;
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  const sheetRange = (payload.sheet_range || 'Attendance!A1:F1').trim();
  if (!ALLOWED_RANGES.test(sheetRange)) {
    return jsonResponse({ error: 'Invalid Google Sheets range format.' }, 400);
  }

  // 3. Check required server-side Google Sheets credentials
  const spreadsheetId = Deno.env.get('GOOGLE_SHEETS_SPREADSHEET_ID');
  const accessToken = Deno.env.get('GOOGLE_OAUTH_ACCESS_TOKEN');

  if (!spreadsheetId || !accessToken) {
    return jsonResponse(
      {
        status: 'awaiting_credentials',
        message:
          'Google Sheets sync is ready but awaiting server-side secrets (GOOGLE_SHEETS_SPREADSHEET_ID and GOOGLE_OAUTH_ACCESS_TOKEN).',
      },
      503
    );
  }

  // 4. Load pending rows from google_sheets_sync_queue
  let query = adminClient
    .from('google_sheets_sync_queue')
    .select('id, event_type, row_values, created_at')
    .eq('status', 'pending')
    .order('created_at', { ascending: true })
    .limit(200);

  if (Array.isArray(payload.queue_ids) && payload.queue_ids.length > 0) {
    query = query.in('id', payload.queue_ids.slice(0, 200));
  }

  const { data: pendingRows, error: queueErr } = await query;
  if (queueErr) {
    return jsonResponse({ error: `Failed to read sync queue: ${queueErr.message}` }, 500);
  }

  if (!pendingRows || pendingRows.length === 0) {
    return jsonResponse({ status: 'ok', synced: 0, message: 'No pending rows to synchronize.' });
  }

  if (payload.dry_run) {
    return jsonResponse({
      status: 'dry_run',
      pendingCount: pendingRows.length,
      sheetRange,
    });
  }

  // 5. Append rows to Google Sheets API v4 (strictly allowlisted Google host)
  const values = pendingRows.map((row) =>
    Array.isArray(row.row_values) ? row.row_values : [String(row.event_type), String(row.created_at)]
  );

  const sheetsUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}/values/${encodeURIComponent(sheetRange)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`;

  const googleRes = await fetch(sheetsUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ values }),
  });

  if (!googleRes.ok) {
    const errText = await googleRes.text();
    const ids = pendingRows.map((r) => r.id);
    await adminClient
      .from('google_sheets_sync_queue')
      .update({
        status: 'failed',
        last_error: errText.slice(0, 500),
        updated_at: new Date().toISOString(),
      })
      .in('id', ids);

    return jsonResponse(
      { error: 'Google Sheets API rejected append request.', statusCode: googleRes.status },
      502
    );
  }

  const syncedIds = pendingRows.map((r) => r.id);
  await adminClient
    .from('google_sheets_sync_queue')
    .update({
      status: 'synced',
      synced_at: new Date().toISOString(),
      last_error: null,
      updated_at: new Date().toISOString(),
    })
    .in('id', syncedIds);

  return jsonResponse({
    status: 'ok',
    synced: syncedIds.length,
    sheetRange,
  });
});
