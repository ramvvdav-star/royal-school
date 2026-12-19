import { isSupabaseConfigured, supabase } from '../lib/supabase';

export type DeliveryChannel = 'in_app' | 'push' | 'email' | 'whatsapp';
export type NotificationCategory =
  | 'attendance'
  | 'fees'
  | 'exams'
  | 'timetable'
  | 'calendar'
  | 'security';

export interface NotificationPreference {
  channel: DeliveryChannel;
  category: NotificationCategory;
  is_enabled: boolean;
}

export interface RecipientDeliveryStatus {
  id: string;
  notification_id: string;
  recipient_id: string;
  recipient_name: string;
  recipient_address: string;
  channel: DeliveryChannel;
  provider: string;
  status: 'queued' | 'sent' | 'delivered' | 'failed' | 'retrying' | 'simulated';
  attempt_count: number;
  max_attempts: number;
  last_error?: string;
  next_retry_at?: string;
  created_at: string;
}

export interface NotificationDispatchRequest {
  notificationId: string;
  recipientId: string;
  recipientName: string;
  recipientAddress: string;
  channel: DeliveryChannel;
  category: NotificationCategory;
  subject?: string;
  message: string;
}

export function shouldDispatchToChannel(
  preferences: NotificationPreference[],
  channel: DeliveryChannel,
  category: NotificationCategory
): boolean {
  const match = preferences.find((p) => p.channel === channel && p.category === category);
  return match ? match.is_enabled : channel === 'in_app';
}

export function computeNextRetryTimestamp(attemptCount: number, nowMs = Date.now()): string {
  const backoffMinutes = Math.min(60, Math.pow(2, Math.max(0, attemptCount - 1)) * 5);
  return new Date(nowMs + backoffMinutes * 60_000).toISOString();
}

export async function dispatchNotificationViaProvider(
  req: NotificationDispatchRequest,
  preferences: NotificationPreference[] = []
): Promise<RecipientDeliveryStatus> {
  const nowIso = new Date().toISOString();
  const baseId = `ntf-del-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  if (!shouldDispatchToChannel(preferences, req.channel, req.category) && preferences.length > 0) {
    return {
      id: baseId,
      notification_id: req.notificationId,
      recipient_id: req.recipientId,
      recipient_name: req.recipientName,
      recipient_address: req.recipientAddress,
      channel: req.channel,
      provider: 'preference_suppressed',
      status: 'simulated',
      attempt_count: 0,
      max_attempts: 3,
      last_error: `Recipient disabled ${req.channel} alerts for ${req.category}.`,
      created_at: nowIso,
    };
  }

  // In-app notifications stay inside the school ERP database without external credentials
  if (req.channel === 'in_app') {
    return {
      id: baseId,
      notification_id: req.notificationId,
      recipient_id: req.recipientId,
      recipient_name: req.recipientName,
      recipient_address: req.recipientAddress,
      channel: 'in_app',
      provider: 'ris_internal_feed',
      status: isSupabaseConfigured ? 'delivered' : 'simulated',
      attempt_count: 1,
      max_attempts: 1,
      created_at: nowIso,
    };
  }

  // Demo Mode: clearly simulated — never claims real email/WhatsApp/push delivery
  if (!isSupabaseConfigured || !supabase) {
    return {
      id: baseId,
      notification_id: req.notificationId,
      recipient_id: req.recipientId,
      recipient_name: req.recipientName,
      recipient_address: req.recipientAddress,
      channel: req.channel,
      provider: `demo_simulator_${req.channel}`,
      status: 'simulated',
      attempt_count: 1,
      max_attempts: 3,
      created_at: nowIso,
    };
  }

  // Production Mode: invoke authenticated server-side Edge Function (credentials stay on server)
  try {
    const { data, error } = await supabase.functions.invoke('dispatch-notifications', {
      body: {
        notification_id: req.notificationId,
        recipient_id: req.recipientId,
        recipient_address: req.recipientAddress,
        channel: req.channel,
        subject: req.subject,
        message: req.message,
      },
    });
    if (error) {
      return {
        id: baseId,
        notification_id: req.notificationId,
        recipient_id: req.recipientId,
        recipient_name: req.recipientName,
        recipient_address: req.recipientAddress,
        channel: req.channel,
        provider: 'edge_function_error',
        status: 'retrying',
        attempt_count: 1,
        max_attempts: 3,
        last_error: error.message,
        next_retry_at: computeNextRetryTimestamp(1),
        created_at: nowIso,
      };
    }

    const result = data as {
      ok?: boolean;
      status?: RecipientDeliveryStatus['status'];
      provider?: string;
      lastError?: string | null;
    };
    return {
      id: baseId,
      notification_id: req.notificationId,
      recipient_id: req.recipientId,
      recipient_name: req.recipientName,
      recipient_address: req.recipientAddress,
      channel: req.channel,
      provider: result.provider || req.channel,
      status: result.status || (result.ok ? 'sent' : 'failed'),
      attempt_count: 1,
      max_attempts: 3,
      last_error: result.lastError || undefined,
      next_retry_at: result.status === 'retrying' ? computeNextRetryTimestamp(1) : undefined,
      created_at: nowIso,
    };
  } catch (err) {
    return {
      id: baseId,
      notification_id: req.notificationId,
      recipient_id: req.recipientId,
      recipient_name: req.recipientName,
      recipient_address: req.recipientAddress,
      channel: req.channel,
      provider: 'network_error',
      status: 'retrying',
      attempt_count: 1,
      max_attempts: 3,
      last_error: err instanceof Error ? err.message : 'Unable to reach notification gateway.',
      next_retry_at: computeNextRetryTimestamp(1),
      created_at: nowIso,
    };
  }
}

export function retryFailedDeliveryEntry(
  entry: RecipientDeliveryStatus
): RecipientDeliveryStatus {
  const nextAttempt = entry.attempt_count + 1;
  if (nextAttempt > entry.max_attempts) {
    return {
      ...entry,
      status: 'failed',
      last_error: entry.last_error || 'Maximum retry attempts reached.',
    };
  }
  return {
    ...entry,
    attempt_count: nextAttempt,
    status: isSupabaseConfigured ? 'queued' : 'simulated',
    next_retry_at: computeNextRetryTimestamp(nextAttempt),
    last_error: isSupabaseConfigured
      ? undefined
      : 'Simulated retry executed in Demo Mode (live provider awaits server credentials).',
  };
}
