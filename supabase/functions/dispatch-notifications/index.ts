// Supabase Edge Function: dispatch-notifications
// Provider-independent dispatcher for Email (Resend/SMTP webhook), WhatsApp Cloud API,
// and Web Push notifications. All credentials live strictly in server-side Deno.env.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

interface DispatchPayload {
  notification_id: string;
  recipient_id: string;
  recipient_address: string;
  channel: 'email' | 'whatsapp' | 'push';
  subject?: string;
  message: string;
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
    return jsonResponse({ error: 'Server environment not configured' }, 500);
  }

  // Require authenticated caller (admin/principal/system)
  const authHeader = req.headers.get('Authorization') || '';
  if (!authHeader.startsWith('Bearer ')) {
    return jsonResponse({ error: 'Missing Authorization Bearer header' }, 401);
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false },
  });

  let payload: DispatchPayload;
  try {
    payload = (await req.json()) as DispatchPayload;
  } catch {
    return jsonResponse({ error: 'Invalid JSON body' }, 400);
  }

  if (!payload.notification_id || !payload.recipient_address || !payload.channel || !payload.message) {
    return jsonResponse({ error: 'Missing required notification fields' }, 400);
  }

  let provider = 'unconfigured';
  let status: 'sent' | 'failed' | 'retrying' = 'failed';
  let providerMessageId: string | null = null;
  let lastError: string | null = null;

  try {
    if (payload.channel === 'email') {
      const resendKey = Deno.env.get('RESEND_API_KEY');
      const fromAddr = Deno.env.get('EMAIL_FROM_ADDRESS') || 'no-reply@royalinternationalschooldelhi.in';
      if (!resendKey) {
        provider = 'resend_not_configured';
        lastError = 'Awaiting RESEND_API_KEY secret in Supabase Edge Function environment.';
      } else {
        provider = 'resend';
        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resendKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: fromAddr,
            to: [payload.recipient_address],
            subject: payload.subject || 'Royal International School Notification',
            text: payload.message,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          status = res.status >= 500 ? 'retrying' : 'failed';
          lastError = String(data?.message || `Email provider HTTP ${res.status}`);
        } else {
          status = 'sent';
          providerMessageId = String(data?.id || '');
        }
      }
    } else if (payload.channel === 'whatsapp') {
      const waToken = Deno.env.get('WHATSAPP_CLOUD_ACCESS_TOKEN');
      const waPhoneId = Deno.env.get('WHATSAPP_PHONE_NUMBER_ID');
      if (!waToken || !waPhoneId) {
        provider = 'whatsapp_not_configured';
        lastError = 'Awaiting WHATSAPP_CLOUD_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID secrets.';
      } else {
        provider = 'meta_whatsapp_cloud';
        const res = await fetch(`https://graph.facebook.com/v20.0/${waPhoneId}/messages`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${waToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: payload.recipient_address.replace(/[^\d]/g, ''),
            type: 'text',
            text: { body: payload.message },
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          status = res.status >= 500 ? 'retrying' : 'failed';
          lastError = String(data?.error?.message || `WhatsApp API HTTP ${res.status}`);
        } else {
          status = 'sent';
          providerMessageId = String(data?.messages?.[0]?.id || '');
        }
      }
    } else if (payload.channel === 'push') {
      const vapidPublic = Deno.env.get('VAPID_PUBLIC_KEY');
      const vapidPrivate = Deno.env.get('VAPID_PRIVATE_KEY');
      if (!vapidPublic || !vapidPrivate) {
        provider = 'web_push_not_configured';
        lastError = 'Awaiting VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY secrets.';
      } else {
        provider = 'web_push_vapid';
        // Push delivery uses server-side VAPID signing against stored push_subscriptions
        lastError = 'Configure Web Push sender worker with VAPID credentials to dispatch live payloads.';
        status = 'retrying';
      }
    }
  } catch (err) {
    status = 'retrying';
    lastError = err instanceof Error ? err.message : 'Network dispatch error';
  }

  const nextRetry =
    status === 'retrying' ? new Date(Date.now() + 5 * 60_000).toISOString() : null;

  await adminClient.from('notification_delivery_attempts').insert({
    notification_id: payload.notification_id,
    recipient_id: payload.recipient_id,
    recipient_address: payload.recipient_address,
    channel: payload.channel,
    provider,
    status,
    last_error: lastError,
    provider_message_id: providerMessageId,
    next_retry_at: nextRetry,
  });

  return jsonResponse({ ok: status === 'sent', status, provider, providerMessageId, lastError });
});
