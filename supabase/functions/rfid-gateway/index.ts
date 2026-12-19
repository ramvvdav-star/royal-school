// Supabase Edge Function: rfid-gateway
// Handles authenticated physical RFID reader events, offline batch sync, and heartbeats.
// Secrets are strictly read from Deno.env (never exposed to browser clients).

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const MAX_TIMESTAMP_SKEW_MS = 5 * 60 * 1000; // ±5 minutes
const DUPLICATE_COOLDOWN_MS = 3 * 60 * 1000; // 3 minutes per card+reader
const NONCE_TTL_MINUTES = 15;

interface RfidTapPayload {
  event_id: string;
  device_id: string;
  card_uid: string;
  event_timestamp: string;
  direction?: 'IN' | 'OUT';
  offline_queued?: boolean;
}

interface SignedGatewayRequest {
  action: 'tap' | 'batch' | 'heartbeat';
  device_id: string;
  nonce: string;
  timestamp: string; // ISO-8601
  payload: RfidTapPayload | RfidTapPayload[] | { firmware_version?: string; queue_depth?: number };
  signature: string; // hex HMAC-SHA256 of `${device_id}.${timestamp}.${nonce}.${JSON.stringify(payload)}`
}

function timingSafeEqualHex(a: string, b: string): boolean {
  const normA = a.trim().toLowerCase();
  const normB = b.trim().toLowerCase();
  if (normA.length !== normB.length) return false;
  let diff = 0;
  for (let i = 0; i < normA.length; i++) {
    diff |= normA.charCodeAt(i) ^ normB.charCodeAt(i);
  }
  return diff === 0;
}

async function computeHmacSha256Hex(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sigBuf = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return Array.from(new Uint8Array(sigBuf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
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
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse({ error: 'Gateway environment not configured' }, 500);
  }

  let body: SignedGatewayRequest;
  try {
    body = (await req.json()) as SignedGatewayRequest;
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body' }, 400);
  }

  if (!body.device_id || !body.nonce || !body.timestamp || !body.signature || !body.action) {
    return jsonResponse({ error: 'Missing required signature envelope fields' }, 400);
  }

  const tsMs = Date.parse(body.timestamp);
  if (Number.isNaN(tsMs) || Math.abs(Date.now() - tsMs) > MAX_TIMESTAMP_SKEW_MS) {
    return jsonResponse({ error: 'Timestamp outside allowed ±5 minute replay window' }, 401);
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false },
  });

  // 1. Lookup device-specific HMAC credential reference
  const { data: cred, error: credErr } = await adminClient
    .from('rfid_device_credentials')
    .select('device_id, secret_env_key, is_active')
    .eq('device_id', body.device_id)
    .maybeSingle();

  if (credErr || !cred || !cred.is_active) {
    return jsonResponse({ error: 'Unknown or deactivated RFID reader device' }, 403);
  }

  const deviceSecret = Deno.env.get(cred.secret_env_key);
  if (!deviceSecret) {
    return jsonResponse(
      { error: `Device secret env var (${cred.secret_env_key}) not configured on server` },
      500
    );
  }

  // 2. Verify HMAC-SHA256 signature with constant-time compare
  const canonical = `${body.device_id}.${body.timestamp}.${body.nonce}.${JSON.stringify(body.payload)}`;
  const expectedSig = await computeHmacSha256Hex(deviceSecret, canonical);
  if (!timingSafeEqualHex(expectedSig, body.signature)) {
    await adminClient.from('security_incidents').insert({
      severity: 'high',
      category: 'rfid_signature_failure',
      summary: `Invalid HMAC signature rejected for reader ${body.device_id}`,
      status: 'open',
    });
    return jsonResponse({ error: 'Invalid HMAC signature' }, 401);
  }

  // 3. Enforce single-use nonce replay protection
  const expiresAt = new Date(Date.now() + NONCE_TTL_MINUTES * 60_000).toISOString();
  const { error: nonceErr } = await adminClient.from('rfid_nonces').insert({
    nonce: body.nonce,
    device_id: body.device_id,
    expires_at: expiresAt,
  });
  if (nonceErr) {
    return jsonResponse({ error: 'Duplicate nonce detected (replay rejected)' }, 409);
  }

  // 4. Update device heartbeat timestamp
  const clientIp = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
  await adminClient
    .from('rfid_device_credentials')
    .update({
      last_heartbeat_at: new Date().toISOString(),
      last_ip: clientIp,
      ...(body.action === 'heartbeat' &&
      typeof body.payload === 'object' &&
      body.payload &&
      'firmware_version' in body.payload
        ? { firmware_version: String(body.payload.firmware_version || '') }
        : {}),
    })
    .eq('device_id', body.device_id);

  if (body.action === 'heartbeat') {
    return jsonResponse({
      ok: true,
      mode: 'hardware_gateway',
      device_id: body.device_id,
      server_time: new Date().toISOString(),
    });
  }

  // 5. Process single tap or offline batch sync with duplicate cooldown check
  const events: RfidTapPayload[] =
    body.action === 'batch' && Array.isArray(body.payload)
      ? body.payload
      : [body.payload as RfidTapPayload];

  const results: Array<{ event_id: string; status: string; reason?: string }> = [];

  for (const ev of events.slice(0, 200)) {
    if (!ev?.event_id || !ev?.card_uid || !ev?.event_timestamp) {
      results.push({ event_id: ev?.event_id || 'unknown', status: 'rejected', reason: 'Malformed event' });
      continue;
    }

    const evTime = Date.parse(ev.event_timestamp);
    const cooldownFloor = new Date((Number.isNaN(evTime) ? Date.now() : evTime) - DUPLICATE_COOLDOWN_MS).toISOString();

    const { data: recentDup } = await adminClient
      .from('rfid_events')
      .select('id')
      .eq('card_uid', ev.card_uid)
      .eq('device_id', body.device_id)
      .gte('event_timestamp', cooldownFloor)
      .limit(1);

    if (recentDup && recentDup.length > 0) {
      results.push({ event_id: ev.event_id, status: 'duplicate_suppressed', reason: 'Within cooldown window' });
      continue;
    }

    const { error: insertErr } = await adminClient.from('rfid_events').insert({
      id: ev.event_id,
      device_id: body.device_id,
      card_uid: ev.card_uid,
      event_timestamp: ev.event_timestamp,
      direction: ev.direction ?? 'IN',
      source: ev.offline_queued ? 'offline_sync' : 'hardware_live',
      verified: true,
    });

    if (insertErr) {
      results.push({ event_id: ev.event_id, status: 'error', reason: insertErr.message });
    } else {
      results.push({ event_id: ev.event_id, status: 'accepted' });
    }
  }

  return jsonResponse({ ok: true, processed: results.length, results });
});
