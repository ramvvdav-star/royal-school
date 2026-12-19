import type {
  AttendanceRecord,
  NotificationItem,
  RfidAttendanceEvent,
  RfidCard,
  RfidDevice,
  RfidDeviceLog,
  StudentRecord,
} from '../types/school';

/**
 * Hardware-independent RFID reader integration specification.
 * Physical hardware readers integrate via signed HTTP webhooks or a local serial/TCP bridge
 * posting RfidSignedWebhookEnvelope payloads. Because no physical hardware reader is attached
 * in the browser sandbox, hardware authentication requires deployment with an active device secret
 * on the backend gateway.
 */
export interface RfidSignedWebhookEnvelope {
  deviceCode: string;
  cardUid: string;
  direction: 'Entry' | 'Exit';
  eventTimestamp: string;
  nonce: string;
  hmacSha256Signature: string;
  firmwareVersion?: string;
}

export interface RfidHardwareAdapter {
  readonly adapterName: string;
  readonly hardwareVerified: boolean;
  verifyDeviceEnvelope(
    envelope: RfidSignedWebhookEnvelope,
    device: RfidDevice
  ): Promise<{ valid: boolean; reason: string }>;
}

export const defaultModularRfidAdapter: RfidHardwareAdapter = {
  adapterName: 'Modular Webhook / Local Bridge Protocol v1 (Awaiting Physical Reader Verification)',
  hardwareVerified: false,
  async verifyDeviceEnvelope(envelope, device) {
    if (!device.is_active || device.connection_status === 'Revoked') {
      return { valid: false, reason: 'Reader device is inactive or revoked.' };
    }
    if (!envelope.hmacSha256Signature || !envelope.nonce) {
      return {
        valid: false,
        reason: 'Missing HMAC-SHA256 signature or replay nonce from reader bridge.',
      };
    }
    return {
      valid: true,
      reason: 'Envelope structure valid; cryptographic verification runs on server edge gateway.',
    };
  },
};

export function normalizeCardUid(uid: string): string {
  return uid
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9:-]/g, '');
}

export function assignRfidCard(params: {
  cards: RfidCard[];
  studentId: string;
  cardUid: string;
  notes?: string;
}): { nextCards: RfidCard[]; createdCard: RfidCard } {
  const cleanUid = normalizeCardUid(params.cardUid);
  if (cleanUid.length < 4) {
    throw new Error('RFID Card UID must be at least 4 alphanumeric characters.');
  }

  const uidConflict = params.cards.find(
    (c) => normalizeCardUid(c.card_uid) === cleanUid && c.status === 'Active'
  );
  if (uidConflict) {
    throw new Error(`RFID UID ${cleanUid} is already active on another card record.`);
  }

  const studentActive = params.cards.find(
    (c) => c.student_id === params.studentId && c.status === 'Active'
  );
  if (studentActive) {
    throw new Error(
      `Student already has an active RFID card (${studentActive.card_uid}). Mark it Lost or Replaced before issuing a new card.`
    );
  }

  const createdCard: RfidCard = {
    id: `rfid-card-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    card_uid: cleanUid,
    student_id: params.studentId,
    status: 'Active',
    issued_at: new Date().toISOString(),
    deactivated_at: '',
    replaced_by_card_id: null,
    notes: params.notes?.trim() || 'Issued via ERP Card Registry',
  };

  return {
    nextCards: [createdCard, ...params.cards],
    createdCard,
  };
}

export function replaceOrDeactivateRfidCard(params: {
  cards: RfidCard[];
  cardId: string;
  mode: 'Lost' | 'Deactivated' | 'Replaced';
  replacementUid?: string;
  notes?: string;
}): { nextCards: RfidCard[]; replacementCard: RfidCard | null } {
  const target = params.cards.find((c) => c.id === params.cardId);
  if (!target) throw new Error('Target RFID card not found.');
  if (target.status !== 'Active') {
    throw new Error(`Card ${target.card_uid} is already marked ${target.status}.`);
  }

  const now = new Date().toISOString();
  let replacementCard: RfidCard | null = null;

  if (params.mode === 'Replaced') {
    const cleanNewUid = normalizeCardUid(params.replacementUid || '');
    if (cleanNewUid.length < 4) {
      throw new Error('Replacement Card UID must be at least 4 characters.');
    }
    const uidConflict = params.cards.find(
      (c) => normalizeCardUid(c.card_uid) === cleanNewUid && c.status === 'Active'
    );
    if (uidConflict) {
      throw new Error(`Replacement UID ${cleanNewUid} is already active.`);
    }

    replacementCard = {
      id: `rfid-card-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      card_uid: cleanNewUid,
      student_id: target.student_id,
      status: 'Active',
      issued_at: now,
      deactivated_at: '',
      replaced_by_card_id: null,
      notes: params.notes?.trim() || `Replacement for ${target.card_uid}`,
    };
  }

  const updatedCards = params.cards.map((card) =>
    card.id === target.id
      ? {
          ...card,
          status: params.mode,
          deactivated_at: now,
          replaced_by_card_id: replacementCard ? replacementCard.id : null,
          notes: params.notes?.trim() || card.notes,
        }
      : card
  );

  return {
    nextCards: replacementCard ? [replacementCard, ...updatedCards] : updatedCards,
    replacementCard,
  };
}

export interface ProcessRfidTapInput {
  devices: RfidDevice[];
  cards: RfidCard[];
  events: RfidAttendanceEvent[];
  attendance: AttendanceRecord[];
  students: StudentRecord[];
  deviceCode: string;
  cardUid: string;
  direction?: 'Entry' | 'Exit';
  eventTimestamp?: string;
  isSimulated: boolean;
  hardwareAuthenticated?: boolean;
  offlineQueued?: boolean;
  cooldownSeconds?: number;
}

export interface ProcessRfidTapResult {
  accepted: boolean;
  reason: string;
  eventRecord: RfidAttendanceEvent;
  deviceLog: RfidDeviceLog;
  updatedAttendance: AttendanceRecord[];
  notification: NotificationItem | null;
  updatedDevice: RfidDevice | null;
}

export function processRfidScanEvent(input: ProcessRfidTapInput): ProcessRfidTapResult {
  const nowIso = new Date().toISOString();
  const eventTs = input.eventTimestamp || nowIso;
  const cleanUid = normalizeCardUid(input.cardUid);
  const cooldownMs = (input.cooldownSeconds ?? 120) * 1000;

  const device = input.devices.find(
    (d) => d.device_code.toUpperCase() === input.deviceCode.trim().toUpperCase()
  );
  if (!device) {
    throw new Error(`RFID device ${input.deviceCode} is not registered.`);
  }

  const resolvedDirection: 'Entry' | 'Exit' =
    input.direction || (device.direction === 'Exit' ? 'Exit' : 'Entry');

  if (!device.is_active || device.connection_status === 'Revoked') {
    const rejectedEvent: RfidAttendanceEvent = {
      id: `rfid-evt-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      device_id: device.id,
      card_id: '',
      card_uid: cleanUid,
      student_id: '',
      direction: resolvedDirection,
      event_timestamp: eventTs,
      synced_at: nowIso,
      sync_status: 'Rejected',
      is_simulated: input.isSimulated,
      hardware_authenticated: false,
      verification_note: 'Device revoked or inactive.',
    };
    return {
      accepted: false,
      reason: `Reader ${device.device_code} is inactive or revoked.`,
      eventRecord: rejectedEvent,
      deviceLog: {
        id: `rfid-log-${Date.now()}`,
        device_id: device.id,
        level: 'Security',
        event_type: 'REVOKED_DEVICE_SCAN',
        message: `Blocked scan on revoked/inactive device ${device.device_code} for UID ${cleanUid}.`,
        created_at: nowIso,
      },
      updatedAttendance: input.attendance,
      notification: null,
      updatedDevice: null,
    };
  }

  const card = input.cards.find((c) => normalizeCardUid(c.card_uid) === cleanUid);
  if (!card || card.status !== 'Active') {
    const reason = card
      ? `Card ${cleanUid} is marked ${card.status} and cannot mark attendance.`
      : `Unregistered RFID UID ${cleanUid}.`;
    const rejectedEvent: RfidAttendanceEvent = {
      id: `rfid-evt-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      device_id: device.id,
      card_id: card?.id || '',
      card_uid: cleanUid,
      student_id: card?.student_id || '',
      direction: resolvedDirection,
      event_timestamp: eventTs,
      synced_at: nowIso,
      sync_status: 'Rejected',
      is_simulated: input.isSimulated,
      hardware_authenticated: Boolean(!input.isSimulated && input.hardwareAuthenticated),
      verification_note: reason,
    };
    return {
      accepted: false,
      reason,
      eventRecord: rejectedEvent,
      deviceLog: {
        id: `rfid-log-${Date.now()}`,
        device_id: device.id,
        level: 'Security',
        event_type: 'INVALID_CARD_SCAN',
        message: reason,
        created_at: nowIso,
      },
      updatedAttendance: input.attendance,
      notification: null,
      updatedDevice: null,
    };
  }

  // Exact offline replay deduplication check
  const exactReplay = input.events.find(
    (e) =>
      e.device_id === device.id &&
      normalizeCardUid(e.card_uid) === cleanUid &&
      e.event_timestamp === eventTs &&
      e.sync_status !== 'Rejected'
  );
  if (exactReplay) {
    const blockedEvent: RfidAttendanceEvent = {
      id: `rfid-evt-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      device_id: device.id,
      card_id: card.id,
      card_uid: cleanUid,
      student_id: card.student_id,
      direction: resolvedDirection,
      event_timestamp: eventTs,
      synced_at: nowIso,
      sync_status: 'Duplicate Blocked',
      is_simulated: input.isSimulated,
      hardware_authenticated: Boolean(!input.isSimulated && input.hardwareAuthenticated),
      verification_note: 'Exact offline timestamp replay ignored.',
    };
    return {
      accepted: false,
      reason: 'Duplicate offline timestamp replay blocked.',
      eventRecord: blockedEvent,
      deviceLog: {
        id: `rfid-log-${Date.now()}`,
        device_id: device.id,
        level: 'Warning',
        event_type: 'DUPLICATE_OFFLINE_REPLAY',
        message: `Deduplicated offline event for ${cleanUid} at ${eventTs}.`,
        created_at: nowIso,
      },
      updatedAttendance: input.attendance,
      notification: null,
      updatedDevice: null,
    };
  }

  // Duplicate tap cooldown protection
  const tapTimeMs = new Date(eventTs).getTime();
  const recentSameDirection = input.events.find((e) => {
    if (e.student_id !== card.student_id) return false;
    if (e.direction !== resolvedDirection) return false;
    if (e.sync_status === 'Duplicate Blocked' || e.sync_status === 'Rejected') return false;
    const prevMs = new Date(e.event_timestamp).getTime();
    return Math.abs(tapTimeMs - prevMs) < cooldownMs;
  });

  if (recentSameDirection) {
    const blockedEvent: RfidAttendanceEvent = {
      id: `rfid-evt-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      device_id: device.id,
      card_id: card.id,
      card_uid: cleanUid,
      student_id: card.student_id,
      direction: resolvedDirection,
      event_timestamp: eventTs,
      synced_at: nowIso,
      sync_status: 'Duplicate Blocked',
      is_simulated: input.isSimulated,
      hardware_authenticated: Boolean(!input.isSimulated && input.hardwareAuthenticated),
      verification_note: `Duplicate ${resolvedDirection} tap within ${input.cooldownSeconds ?? 120}s cooldown window.`,
    };
    return {
      accepted: false,
      reason: `Duplicate ${resolvedDirection} tap blocked within ${input.cooldownSeconds ?? 120}s cooldown.`,
      eventRecord: blockedEvent,
      deviceLog: {
        id: `rfid-log-${Date.now()}`,
        device_id: device.id,
        level: 'Warning',
        event_type: 'COOLDOWN_DUPLICATE_BLOCKED',
        message: `Blocked rapid repeat ${resolvedDirection} tap on ${cleanUid} (${device.device_code}).`,
        created_at: nowIso,
      },
      updatedAttendance: input.attendance,
      notification: null,
      updatedDevice: null,
    };
  }

  const student = input.students.find((s) => s.id === card.student_id);
  const eventDate = eventTs.slice(0, 10);
  const timeLabel = new Date(eventTs).toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const acceptedEvent: RfidAttendanceEvent = {
    id: `rfid-evt-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    device_id: device.id,
    card_id: card.id,
    card_uid: cleanUid,
    student_id: card.student_id,
    direction: resolvedDirection,
    event_timestamp: eventTs,
    synced_at: nowIso,
    sync_status: input.offlineQueued ? 'Offline Queued' : 'Synced',
    is_simulated: input.isSimulated,
    hardware_authenticated: Boolean(!input.isSimulated && input.hardwareAuthenticated),
    verification_note: input.isSimulated
      ? 'SIMULATED DEMO EVENT — generated by software RFID simulator.'
      : 'Ingested via signed device protocol.',
  };

  let nextAttendance = input.attendance;
  if (student && resolvedDirection === 'Entry') {
    const existingAtt = input.attendance.find(
      (a) => a.student_id === student.id && a.date === eventDate
    );
    const noteText = input.isSimulated
      ? `RFID Entry (${device.device_code}) at ${timeLabel} [SIMULATED DEMO]`
      : `RFID Entry (${device.device_code}) at ${timeLabel}`;
    if (existingAtt) {
      nextAttendance = input.attendance.map((a) =>
        a.id === existingAtt.id ? { ...a, status: 'Present', remarks: noteText } : a
      );
    } else {
      nextAttendance = [
        {
          id: `att-rfid-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          student_id: student.id,
          class_id: student.class_id,
          section_id: student.section_id,
          date: eventDate,
          status: 'Present',
          remarks: noteText,
          marked_by_teacher_id: null,
        },
        ...input.attendance,
      ];
    }
  }

  const studentLabel = student ? `${student.full_name} (${student.admission_number})` : cleanUid;
  const notification: NotificationItem = {
    id: `notif-rfid-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    target_role: 'parent',
    target_user_id: null,
    category: 'RFID',
    title: `${input.isSimulated ? '[Demo Sim] ' : ''}RFID Gate ${resolvedDirection}: ${student?.full_name || cleanUid}`,
    body: `${studentLabel} recorded ${resolvedDirection.toLowerCase()} at ${device.location} (${timeLabel}).`,
    link: '/portal/parent',
    is_read: false,
    created_at: nowIso,
  };

  const updatedDevice: RfidDevice = {
    ...device,
    last_heartbeat_at: nowIso,
    last_sync_at: nowIso,
    pending_offline_count: 0,
  };

  return {
    accepted: true,
    reason: `${resolvedDirection} logged for ${studentLabel}.`,
    eventRecord: acceptedEvent,
    deviceLog: {
      id: `rfid-log-${Date.now()}`,
      device_id: device.id,
      level: 'Info',
      event_type: input.isSimulated ? 'SIMULATED_RFID_SCAN' : 'RFID_SCAN_SYNCED',
      message: `${resolvedDirection} recorded for ${studentLabel} at ${device.device_code}${
        input.isSimulated ? ' [SIMULATED DEMO EVENT]' : ''
      }.`,
      created_at: nowIso,
    },
    updatedAttendance: nextAttendance,
    notification,
    updatedDevice,
  };
}

export const RFID_MAX_CLOCK_SKEW_MS = 5 * 60 * 1000;

export type RfidHeartbeatHealth = 'healthy' | 'stale' | 'offline' | 'simulated_only';

export function computeDeviceHeartbeatStatus(
  device: Pick<RfidDevice, 'last_heartbeat_at' | 'connection_status'>,
  nowMs = Date.now(),
  isDemoMode = false
): { health: RfidHeartbeatHealth; ageMinutes: number | null; label: string } {
  if (isDemoMode) {
    return {
      health: 'simulated_only',
      ageMinutes: null,
      label: 'Demo Mode (Simulated Reader)',
    };
  }
  if (!device.last_heartbeat_at) {
    return {
      health: 'offline',
      ageMinutes: null,
      label: 'Awaiting Physical Hardware Heartbeat',
    };
  }
  const ts = Date.parse(device.last_heartbeat_at);
  if (Number.isNaN(ts)) {
    return { health: 'offline', ageMinutes: null, label: 'Invalid heartbeat timestamp' };
  }
  const ageMinutes = Math.max(0, Math.round((nowMs - ts) / 60_000));
  if (ageMinutes <= 5) {
    return { health: 'healthy', ageMinutes, label: `Healthy (${ageMinutes}m ago)` };
  }
  if (ageMinutes <= 30) {
    return { health: 'stale', ageMinutes, label: `Stale (${ageMinutes}m ago)` };
  }
  return { health: 'offline', ageMinutes, label: `Offline (${ageMinutes}m ago)` };
}

export function validateRfidReplayAndTimestamp(
  envelope: { nonce: string; timestamp: string },
  seenNonces: Set<string>,
  nowMs = Date.now()
): { valid: boolean; reason?: string } {
  if (!envelope.nonce || envelope.nonce.trim().length < 8) {
    return { valid: false, reason: 'Nonce missing or too short (minimum 8 characters).' };
  }
  if (seenNonces.has(envelope.nonce)) {
    return { valid: false, reason: 'Duplicate nonce rejected (replay attack protection).' };
  }
  const tsMs = Date.parse(envelope.timestamp);
  if (Number.isNaN(tsMs)) {
    return { valid: false, reason: 'Invalid ISO-8601 timestamp.' };
  }
  if (Math.abs(nowMs - tsMs) > RFID_MAX_CLOCK_SKEW_MS) {
    return { valid: false, reason: 'Timestamp outside allowed ±5 minute clock skew window.' };
  }
  return { valid: true };
}

export function createDemoSignedEnvelope(deviceId: string, cardUid: string) {
  const nonce = `demo-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  const timestamp = new Date().toISOString();
  return {
    action: 'tap' as const,
    device_id: deviceId,
    nonce,
    timestamp,
    payload: {
      event_id: `ev-${Date.now()}`,
      device_id: deviceId,
      card_uid: cardUid,
      event_timestamp: timestamp,
      direction: 'IN' as const,
      offline_queued: false,
    },
    signature: 'SIMULATED_ONLY_REAL_HMAC_COMPUTED_BY_HARDWARE_AND_VERIFIED_IN_EDGE_FUNCTION',
  };
}

