# ESP32 + PN532 RFID Integration Guide — Royal International School ERP

This document defines the hardware, firmware signing, and offline reliability contract between physical gate readers and `supabase/functions/rfid-gateway/index.ts`.

## 1. End-to-End Architecture

```
Student RFID Card Tap
  → ESP32 + PN532 (I2C / HSPI)
  → Local duplicate cooldown check (180 s per UID)
  → HTTPS POST (HMAC-SHA256 signed envelope)
  → Supabase Edge Function: rfid-gateway
  → PostgreSQL attendance & rfid_events (idempotent by event_id)
  → Admin / Principal / Teacher / Parent Portals
  → Optional Google Sheets Queue → sync-google-sheets Edge Function
```

## 2. Recommended Wiring (PN532 over I2C to ESP32)

| PN532 Pin | ESP32 Pin | Note |
| :--- | :--- | :--- |
| VCC | 3.3V | Do not feed 5V logic directly into ESP32 GPIO |
| GND | GND | Common ground |
| SDA | GPIO 21 | Default ESP32 I2C SDA |
| SCL | GPIO 22 | Default ESP32 I2C SCL |
| DIP Switches | I2C Mode | Set SEL0=1, SEL1=0 (check board silkscreen) |

## 3. Request Signing Contract (`rfid-gateway`)

Every POST to `https://<PROJECT_REF>.supabase.co/functions/v1/rfid-gateway` must carry:

```json
{
  "action": "tap",
  "device_id": "RIS-GATE-01-MAIN",
  "nonce": "<unique-uuid-or-random-hex>",
  "timestamp": "2026-12-21T03:00:00.000Z",
  "payload": {
    "event_id": "<device-id>-<epoch-ms>-<card-uid>",
    "device_id": "RIS-GATE-01-MAIN",
    "card_uid": "A1B2C3D4",
    "event_timestamp": "2026-12-21T03:00:00.000Z",
    "direction": "IN",
    "offline_queued": false
  },
  "signature": "<lowercase-hex-hmac-sha256>"
}
```

Canonical signing string:

```
${device_id}.${timestamp}.${nonce}.${JSON.stringify(payload)}
```

- Timestamp must be within **±5 minutes** of server UTC time (sync ESP32 clock via NTP on boot).
- Every `nonce` is rejected if replayed within 15 minutes.
- Server enforces a **3-minute duplicate tap cooldown** per card + reader.

## 4. Security Rules (Zero Secrets in Git / Frontend)

- **Never** embed Supabase `service_role` keys, Google service-account credentials, or production Wi-Fi/HMAC secrets in frontend source files or public firmware repositories.
- Provision a **unique HMAC secret per reader device** in Supabase Edge Function secrets (matching `rfid_device_credentials.secret_env_key`), and load it on the ESP32 via secure NVS provisioning during campus installation.
- All manual attendance corrections remain audit-logged under the acting Admin/Teacher account.

## 5. Offline Queue & Retry Behavior

- Store failed taps (Wi-Fi / WAN outage) in ESP32 SPIFFS / LittleFS as newline-delimited JSON with their original `event_id` and `event_timestamp`.
- On reconnect, submit batches with `"action": "batch"` (up to 50 events per request) and mark `offline_queued: true`.
- Send `"action": "heartbeat"` every 60 seconds with `{ "firmware_version": "...", "queue_depth": N }` so the Admin RFID Monitor reflects live connectivity.
