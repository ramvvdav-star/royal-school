import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Cpu,
  CreditCard,
  Download,
  Plus,
  RefreshCw,
  Radio,
  Search,
  ShieldAlert,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSchoolData } from '../../context/SchoolDataContext';
import { isSupabaseConfigured } from '../../lib/supabase';
import { exportCsvReport } from '../../services/repository';
import { defaultModularRfidAdapter } from '../../services/rfidEngine';
import type { RfidDevice } from '../../types/school';
import { PaginationBar } from './PaginationBar';

export const RfidManagementModule: React.FC<{ readOnly?: boolean }> = ({ readOnly = false }) => {
  const { user } = useAuth();
  const {
    data,
    upsertRfidDevice,
    assignStudentRfidCard,
    replaceOrDeactivateStudentRfidCard,
    processRfidScan,
    syncOfflineRfidBatch,
  } = useSchoolData();

  const [subTab, setSubTab] = useState<'simulator' | 'cards' | 'devices' | 'logs'>('simulator');
  const [statusBanner, setStatusBanner] = useState<{ ok: boolean; text: string } | null>(null);

  // Simulator controls
  const [simDeviceCode, setSimDeviceCode] = useState(
    data.rfidDevices[0]?.device_code || 'RIS-GATE-01-MAIN'
  );
  const [simCardUid, setSimCardUid] = useState(
    data.rfidCards.find((c) => c.status === 'Active')?.card_uid || ''
  );
  const [simDirection, setSimDirection] = useState<'Entry' | 'Exit'>('Entry');

  // Card assignment form
  const [assignStudentId, setAssignStudentId] = useState(data.students[0]?.id || '');
  const [assignUid, setAssignUid] = useState('');
  const [assignNotes, setAssignNotes] = useState('');
  const [replaceTargetCardId, setReplaceTargetCardId] = useState<string | null>(null);
  const [replacementUid, setReplacementUid] = useState('');
  const [cardSearch, setCardSearch] = useState('');
  const [cardPage, setCardPage] = useState(1);

  // New Device form
  const [newDevCode, setNewDevCode] = useState('');
  const [newDevLocation, setNewDevLocation] = useState('');
  const [newDevDir, setNewDevDir] = useState<RfidDevice['direction']>('Bidirectional');

  // Event log filters
  const [eventSearch, setEventSearch] = useState('');
  const [eventPage, setEventPage] = useState(1);

  const actorEmail = user?.email || 'admin@royalinternationalschooldelhi.in';
  const actorRole = user?.role || 'admin';

  const studentMap = useMemo(
    () => new Map(data.students.map((s) => [s.id, s])),
    [data.students]
  );
  const deviceMap = useMemo(
    () => new Map(data.rfidDevices.map((d) => [d.id, d])),
    [data.rfidDevices]
  );

  const filteredCards = useMemo(() => {
    const q = cardSearch.trim().toLowerCase();
    return data.rfidCards.filter((card) => {
      if (!q) return true;
      const stu = studentMap.get(card.student_id);
      return (
        card.card_uid.toLowerCase().includes(q) ||
        (stu?.full_name.toLowerCase().includes(q) ?? false) ||
        (stu?.admission_number.toLowerCase().includes(q) ?? false) ||
        card.status.toLowerCase().includes(q)
      );
    });
  }, [data.rfidCards, cardSearch, studentMap]);

  const cardPageSize = 10;
  const pagedCards = useMemo(() => {
    const start = (cardPage - 1) * cardPageSize;
    return filteredCards.slice(start, start + cardPageSize);
  }, [filteredCards, cardPage]);

  const filteredEvents = useMemo(() => {
    const q = eventSearch.trim().toLowerCase();
    return data.rfidEvents.filter((evt) => {
      if (!q) return true;
      const stu = studentMap.get(evt.student_id);
      return (
        evt.card_uid.toLowerCase().includes(q) ||
        (stu?.full_name.toLowerCase().includes(q) ?? false) ||
        evt.sync_status.toLowerCase().includes(q) ||
        evt.direction.toLowerCase().includes(q)
      );
    });
  }, [data.rfidEvents, eventSearch, studentMap]);

  const eventPageSize = 10;
  const pagedEvents = useMemo(() => {
    const start = (eventPage - 1) * eventPageSize;
    return filteredEvents.slice(start, start + eventPageSize);
  }, [filteredEvents, eventPage]);

  const handleSimulatedTap = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await processRfidScan({
        deviceCode: simDeviceCode,
        cardUid: simCardUid,
        direction: simDirection,
        isSimulated: !isSupabaseConfigured,
      });
      setStatusBanner({ ok: res.accepted, text: res.reason });
    } catch (err) {
      setStatusBanner({
        ok: false,
        text: err instanceof Error ? err.message : 'Unable to process RFID scan.',
      });
    }
  };

  const handleAssignCard = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const card = await assignStudentRfidCard({
        studentId: assignStudentId,
        cardUid: assignUid,
        notes: assignNotes,
        actorEmail,
        actorRole,
      });
      setAssignUid('');
      setAssignNotes('');
      setSimCardUid(card.card_uid);
      setStatusBanner({ ok: true, text: `Issued RFID card ${card.card_uid}.` });
    } catch (err) {
      setStatusBanner({
        ok: false,
        text: err instanceof Error ? err.message : 'Could not issue RFID card.',
      });
    }
  };

  const handleCardReplacement = async (
    cardId: string,
    mode: 'Lost' | 'Deactivated' | 'Replaced'
  ) => {
    try {
      const next = await replaceOrDeactivateStudentRfidCard({
        cardId,
        mode,
        replacementUid: mode === 'Replaced' ? replacementUid : undefined,
        actorEmail,
        actorRole,
      });
      setReplaceTargetCardId(null);
      setReplacementUid('');
      setStatusBanner({
        ok: true,
        text: next
          ? `Card replaced successfully. New active UID: ${next.card_uid}`
          : `Card status updated to ${mode}.`,
      });
    } catch (err) {
      setStatusBanner({
        ok: false,
        text: err instanceof Error ? err.message : 'Failed to update card.',
      });
    }
  };

  const handleOfflineBatchDemoSync = async (device: RfidDevice) => {
    const activeCards = data.rfidCards.filter((c) => c.status === 'Active').slice(0, 2);
    if (activeCards.length === 0) {
      setStatusBanner({ ok: false, text: 'No active student cards available for offline sync.' });
      return;
    }
    const baseMs = Date.now() - 45 * 60 * 1000;
    const batch = activeCards.map((c, idx) => ({
      cardUid: c.card_uid,
      direction: 'Entry' as const,
      eventTimestamp: new Date(baseMs + idx * 180000).toISOString(),
    }));
    const result = await syncOfflineRfidBatch({
      deviceId: device.id,
      records: batch,
      isSimulated: !isSupabaseConfigured,
      actorEmail,
      actorRole,
    });
    setStatusBanner({
      ok: true,
      text: `Offline batch sync finished for ${device.device_code}: ${result.synced} synced, ${result.blocked} deduplicated/blocked.`,
    });
  };

  const handleAddDevice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDevCode.trim() || !newDevLocation.trim()) return;
    const device: RfidDevice = {
      id: `rfid-dev-${Date.now()}`,
      device_code: newDevCode.trim().toUpperCase(),
      location: newDevLocation.trim(),
      direction: newDevDir,
      firmware_version: 'v1.4-adapter-spec',
      connection_status: isSupabaseConfigured ? 'Pending Provisioning' : 'Online',
      auth_mode: isSupabaseConfigured ? 'HMAC-SHA256 Signed Webhook' : 'Demo Simulator',
      secret_fingerprint: `fp-${Math.random().toString(36).slice(2, 10)}`,
      last_heartbeat_at: new Date().toISOString(),
      last_sync_at: new Date().toISOString(),
      pending_offline_count: 0,
      is_active: true,
    };
    await upsertRfidDevice(device, actorEmail, actorRole);
    setNewDevCode('');
    setNewDevLocation('');
    setStatusBanner({ ok: true, text: `Registered RFID reader ${device.device_code}.` });
  };

  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-amber-200 bg-amber-50/90 p-4 text-xs text-amber-950">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <Cpu className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <div>
              <p className="font-semibold">
                RFID Hardware Architecture & Verification Status:{' '}
                <span className="font-mono">{defaultModularRfidAdapter.adapterName}</span>
              </p>
              <p className="mt-1 text-amber-900">
                Production deployments ingest signed webhook/bridge payloads verified with per-device
                HMAC-SHA256 secrets and replay nonces.{' '}
                <strong>Physical reader firmware requires on-campus gate testing</strong>; in Demo
                Mode all taps triggered below are transparently marked{' '}
                <span className="font-mono font-semibold">SIMULATED DEMO EVENT</span>.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              exportCsvReport(
                'ris-rfid-attendance-events.csv',
                ['Timestamp', 'Card UID', 'Student', 'Direction', 'Sync Status', 'Simulated', 'Note'],
                data.rfidEvents.map((ev) => [
                  ev.event_timestamp,
                  ev.card_uid,
                  studentMap.get(ev.student_id)?.full_name || 'Unknown',
                  ev.direction,
                  ev.sync_status,
                  ev.is_simulated ? 'YES (SIMULATED DEMO)' : 'NO (HARDWARE)',
                  ev.verification_note,
                ])
              )
            }
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md border border-amber-300 bg-white px-3 py-1.5 font-semibold text-amber-900 hover:bg-amber-100"
          >
            <Download className="h-3.5 w-3.5" />
            Export Events CSV
          </button>
        </div>
      </div>

      {statusBanner && (
        <div
          className={`flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-sm ${
            statusBanner.ok
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-rose-200 bg-rose-50 text-rose-900'
          }`}
        >
          <span>{statusBanner.text}</span>
          <button
            type="button"
            onClick={() => setStatusBanner(null)}
            className="text-xs font-semibold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        {[
          { id: 'simulator', label: isSupabaseConfigured ? 'Live Scan Monitor' : 'Simulated RFID Reader (Demo)', icon: Radio },
          { id: 'cards', label: `Card Registry (${data.rfidCards.length})`, icon: CreditCard },
          { id: 'devices', label: `Gate Readers (${data.rfidDevices.length})`, icon: Wifi },
          { id: 'logs', label: `Events & Device Logs (${data.rfidEvents.length})`, icon: Activity },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id as typeof subTab)}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md px-3 py-2 text-xs font-semibold transition ${
                active
                  ? 'bg-[#0F294A] text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {subTab === 'simulator' && (
        <div className="grid gap-6 lg:grid-cols-12">
          {!readOnly && (
            <form
              onSubmit={handleSimulatedTap}
              className="space-y-4 rounded-lg border border-slate-200 bg-white p-5 lg:col-span-5"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-serif text-lg font-bold text-[#0F294A]">
                  {isSupabaseConfigured ? 'Test Bridge Payload' : 'Demo Mode RFID Tap Simulator'}
                </h3>
                <span className="rounded bg-amber-100 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-900">
                  SIMULATED DEMO
                </span>
              </div>
              <p className="text-xs text-slate-600">
                Simulates a gate reader tap. Enforces active card validation, revoked device
                blocking, 120-second duplicate tap cooldown, and updates today&apos;s student
                attendance + parent notifications.
              </p>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Gate Reader Device
                </label>
                <select
                  value={simDeviceCode}
                  onChange={(e) => setSimDeviceCode(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                >
                  {data.rfidDevices.map((dev) => (
                    <option key={dev.id} value={dev.device_code}>
                      {dev.device_code} — {dev.location} ({dev.connection_status})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Student Card UID
                </label>
                <select
                  value={simCardUid}
                  onChange={(e) => setSimCardUid(e.target.value)}
                  className="mb-2 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="">-- Select Registered Card --</option>
                  {data.rfidCards.map((c) => {
                    const stu = studentMap.get(c.student_id);
                    return (
                      <option key={c.id} value={c.card_uid}>
                        {c.card_uid} — {stu?.full_name || 'Student'} ({c.status})
                      </option>
                    );
                  })}
                </select>
                <input
                  type="text"
                  value={simCardUid}
                  onChange={(e) => setSimCardUid(e.target.value)}
                  placeholder="Or type UID e.g. RIS-UID-001A"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm uppercase"
                  required
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Direction</label>
                <div className="grid grid-cols-2 gap-2">
                  {(['Entry', 'Exit'] as const).map((dir) => (
                    <button
                      key={dir}
                      type="button"
                      onClick={() => setSimDirection(dir)}
                      className={`rounded-md border py-2 text-xs font-semibold ${
                        simDirection === dir
                          ? 'border-[#0F294A] bg-[#0F294A] text-white'
                          : 'border-slate-300 bg-white text-slate-700'
                      }`}
                    >
                      Gate {dir}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                className="w-full rounded-md bg-[#0F294A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#173b69]"
              >
                Trigger Simulated Gate Scan
              </button>
            </form>
          )}

          <div
            className={`rounded-lg border border-slate-200 bg-white ${
              readOnly ? 'lg:col-span-12' : 'lg:col-span-7'
            }`}
          >
            <div className="border-b border-slate-200 px-5 py-3.5">
              <h3 className="font-serif text-lg font-bold text-[#0F294A]">
                Recent Gate Entry / Exit Activity
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Timestamp</th>
                    <th className="px-4 py-2.5 font-semibold">Student & UID</th>
                    <th className="px-4 py-2.5 font-semibold">Gate</th>
                    <th className="px-4 py-2.5 font-semibold">Direction</th>
                    <th className="px-4 py-2.5 font-semibold">Status & Authenticity</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.rfidEvents.slice(0, 8).map((evt) => {
                    const stu = studentMap.get(evt.student_id);
                    const dev = deviceMap.get(evt.device_id);
                    return (
                      <tr key={evt.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-2.5 font-mono tabular-nums text-slate-600">
                          {new Date(evt.event_timestamp).toLocaleString('en-IN', {
                            dateStyle: 'short',
                            timeStyle: 'short',
                          })}
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="font-semibold text-[#0F294A]">
                            {stu?.full_name || 'Unassigned'}
                          </div>
                          <div className="font-mono text-[11px] text-slate-500">{evt.card_uid}</div>
                        </td>
                        <td className="px-4 py-2.5 font-mono text-slate-700">
                          {dev?.device_code || evt.device_id}
                        </td>
                        <td className="px-4 py-2.5 font-semibold text-slate-700">{evt.direction}</td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`font-semibold ${
                              evt.sync_status === 'Synced' || evt.sync_status === 'Offline Queued'
                                ? 'text-emerald-700'
                                : 'text-rose-700'
                            }`}
                          >
                            {evt.sync_status}
                          </span>
                          <div className="font-mono text-[10px] text-amber-800">
                            {evt.is_simulated ? 'SIMULATED DEMO EVENT' : 'HARDWARE VERIFIED'}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {subTab === 'cards' && (
        <div className="grid gap-6 lg:grid-cols-12">
          {!readOnly && (
            <form
              onSubmit={handleAssignCard}
              className="space-y-3 rounded-lg border border-slate-200 bg-white p-5 lg:col-span-4"
            >
              <h3 className="font-serif text-lg font-bold text-[#0F294A]">Issue RFID Card</h3>
              <p className="text-xs text-slate-500">
                Blocks duplicate UID assignment and ensures each student holds at most one active
                card.
              </p>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Student</label>
                <select
                  value={assignStudentId}
                  onChange={(e) => setAssignStudentId(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  required
                >
                  {data.students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.admission_number} — {s.full_name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Card UID (Hex / Serial)
                </label>
                <input
                  type="text"
                  value={assignUid}
                  onChange={(e) => setAssignUid(e.target.value)}
                  placeholder="e.g. RIS-UID-009K"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm uppercase"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Notes</label>
                <input
                  type="text"
                  value={assignNotes}
                  onChange={(e) => setAssignNotes(e.target.value)}
                  placeholder="Optional card issuance note"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-[#0F294A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#173b69]"
              >
                <Plus className="h-4 w-4" />
                Assign Active Card
              </button>
            </form>
          )}

          <div
            className={`rounded-lg border border-slate-200 bg-white ${
              readOnly ? 'lg:col-span-12' : 'lg:col-span-8'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
              <h3 className="font-serif text-lg font-bold text-[#0F294A]">
                Registered RFID Cards
              </h3>
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={cardSearch}
                  onChange={(e) => {
                    setCardSearch(e.target.value);
                    setCardPage(1);
                  }}
                  placeholder="Search UID or student..."
                  className="rounded-md border border-slate-300 py-1.5 pl-8 pr-3 text-xs"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Card UID</th>
                    <th className="px-4 py-2.5 font-semibold">Student</th>
                    <th className="px-4 py-2.5 font-semibold">Status</th>
                    <th className="px-4 py-2.5 font-semibold">Issued</th>
                    {!readOnly && <th className="px-4 py-2.5 font-semibold">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pagedCards.map((card) => {
                    const stu = studentMap.get(card.student_id);
                    const isReplacing = replaceTargetCardId === card.id;
                    return (
                      <tr key={card.id}>
                        <td className="px-4 py-2.5 font-mono font-semibold text-[#0F294A]">
                          {card.card_uid}
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="font-semibold text-slate-900">
                            {stu?.full_name || card.student_id}
                          </div>
                          <div className="font-mono text-[11px] text-slate-500">
                            {stu?.admission_number}
                          </div>
                        </td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`font-semibold ${
                              card.status === 'Active'
                                ? 'text-emerald-700'
                                : card.status === 'Lost'
                                ? 'text-rose-700'
                                : 'text-slate-600'
                            }`}
                          >
                            {card.status}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 font-mono tabular-nums text-slate-600">
                          {card.issued_at.slice(0, 10)}
                        </td>
                        {!readOnly && (
                          <td className="px-4 py-2.5">
                            {card.status === 'Active' ? (
                              isReplacing ? (
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <input
                                    type="text"
                                    value={replacementUid}
                                    onChange={(e) => setReplacementUid(e.target.value)}
                                    placeholder="New UID"
                                    className="w-28 rounded border border-slate-300 px-2 py-1 font-mono text-[11px] uppercase"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => handleCardReplacement(card.id, 'Replaced')}
                                    className="rounded bg-[#0F294A] px-2 py-1 text-[11px] font-semibold text-white"
                                  >
                                    Confirm
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setReplaceTargetCardId(null)}
                                    className="text-[11px] text-slate-500 underline"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              ) : (
                                <div className="flex flex-wrap gap-2">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setReplaceTargetCardId(card.id);
                                      setReplacementUid('');
                                    }}
                                    className="font-semibold text-[#0F294A] hover:underline"
                                  >
                                    Replace
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleCardReplacement(card.id, 'Lost')}
                                    className="font-semibold text-rose-700 hover:underline"
                                  >
                                    Mark Lost
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleCardReplacement(card.id, 'Deactivated')}
                                    className="font-semibold text-slate-600 hover:underline"
                                  >
                                    Deactivate
                                  </button>
                                </div>
                              )
                            ) : (
                              <span className="text-[11px] text-slate-400">{card.notes}</span>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <PaginationBar
              totalItems={filteredCards.length}
              pageSize={cardPageSize}
              currentPage={cardPage}
              onPageChange={setCardPage}
              label="cards"
            />
          </div>
        </div>
      )}

      {subTab === 'devices' && (
        <div className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2">
            {data.rfidDevices.map((dev) => (
              <div
                key={dev.id}
                className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-sm font-bold text-[#0F294A]">
                      {dev.device_code}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-semibold ${
                        dev.connection_status === 'Online'
                          ? 'text-emerald-700'
                          : dev.connection_status === 'Revoked'
                          ? 'text-rose-700'
                          : 'text-amber-700'
                      }`}
                    >
                      {dev.connection_status === 'Online' ? (
                        <Wifi className="h-3.5 w-3.5" />
                      ) : (
                        <WifiOff className="h-3.5 w-3.5" />
                      )}
                      {dev.connection_status}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-medium text-slate-800">{dev.location}</p>
                  <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
                    <div>
                      Mode: <strong className="text-slate-900">{dev.direction}</strong>
                    </div>
                    <div>
                      Auth: <strong className="text-slate-900">{dev.auth_mode}</strong>
                    </div>
                    <div className="font-mono">
                      Firmware: <span className="text-slate-800">{dev.firmware_version}</span>
                    </div>
                    <div className="font-mono tabular-nums">
                      Pending Queue: <span className="text-slate-800">{dev.pending_offline_count}</span>
                    </div>
                  </div>
                </div>

                {!readOnly && (
                  <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      onClick={() => handleOfflineBatchDemoSync(dev)}
                      className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0F294A] hover:bg-slate-50"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Sync Offline Queue
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        upsertRfidDevice(
                          {
                            ...dev,
                            is_active: dev.connection_status === 'Revoked',
                            connection_status:
                              dev.connection_status === 'Revoked' ? 'Online' : 'Revoked',
                          },
                          actorEmail,
                          actorRole
                        )
                      }
                      className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md border px-3 py-1.5 text-xs font-semibold ${
                        dev.connection_status === 'Revoked'
                          ? 'border-emerald-300 text-emerald-700 hover:bg-emerald-50'
                          : 'border-rose-300 text-rose-700 hover:bg-rose-50'
                      }`}
                    >
                      <ShieldAlert className="h-3.5 w-3.5" />
                      {dev.connection_status === 'Revoked' ? 'Restore Device' : 'Revoke Access'}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>

          {!readOnly && (
            <form
              onSubmit={handleAddDevice}
              className="grid gap-3 rounded-lg border border-slate-200 bg-white p-5 md:grid-cols-4 md:items-end"
            >
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Device Code
                </label>
                <input
                  type="text"
                  value={newDevCode}
                  onChange={(e) => setNewDevCode(e.target.value)}
                  placeholder="RIS-GATE-03-BUS"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm uppercase"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Location</label>
                <input
                  type="text"
                  value={newDevLocation}
                  onChange={(e) => setNewDevLocation(e.target.value)}
                  placeholder="Transport Bay Gate"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Direction</label>
                <select
                  value={newDevDir}
                  onChange={(e) => setNewDevDir(e.target.value as RfidDevice['direction'])}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="Bidirectional">Bidirectional</option>
                  <option value="Entry">Entry Only</option>
                  <option value="Exit">Exit Only</option>
                </select>
              </div>
              <button
                type="submit"
                className="rounded-md bg-[#0F294A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#173b69]"
              >
                Register Reader
              </button>
            </form>
          )}
        </div>
      )}

      {subTab === 'logs' && (
        <div className="space-y-6">
          <div className="rounded-lg border border-slate-200 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
              <h3 className="font-serif text-lg font-bold text-[#0F294A]">
                All RFID Gate Events ({filteredEvents.length})
              </h3>
              <input
                type="text"
                value={eventSearch}
                onChange={(e) => {
                  setEventSearch(e.target.value);
                  setEventPage(1);
                }}
                placeholder="Filter by student, UID, or status..."
                className="rounded-md border border-slate-300 px-3 py-1.5 text-xs"
              />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Event Time</th>
                    <th className="px-4 py-2.5 font-semibold">Student / UID</th>
                    <th className="px-4 py-2.5 font-semibold">Direction</th>
                    <th className="px-4 py-2.5 font-semibold">Sync Status</th>
                    <th className="px-4 py-2.5 font-semibold">Verification Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pagedEvents.map((ev) => (
                    <tr key={ev.id}>
                      <td className="px-4 py-2.5 font-mono tabular-nums text-slate-600">
                        {new Date(ev.event_timestamp).toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-2.5">
                        <span className="font-semibold text-[#0F294A]">
                          {studentMap.get(ev.student_id)?.full_name || 'Unknown'}
                        </span>
                        <span className="ml-2 font-mono text-slate-500">{ev.card_uid}</span>
                      </td>
                      <td className="px-4 py-2.5 font-semibold">{ev.direction}</td>
                      <td className="px-4 py-2.5">
                        <span
                          className={`font-semibold ${
                            ev.sync_status === 'Synced' || ev.sync_status === 'Offline Queued'
                              ? 'text-emerald-700'
                              : 'text-rose-700'
                          }`}
                        >
                          {ev.sync_status}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-slate-600">{ev.verification_note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <PaginationBar
              totalItems={filteredEvents.length}
              pageSize={eventPageSize}
              currentPage={eventPage}
              onPageChange={setEventPage}
              label="events"
            />
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <h4 className="mb-3 flex items-center gap-2 font-serif text-base font-bold text-[#0F294A]">
              <AlertTriangle className="h-4 w-4 text-amber-600" />
              Reader Security & Sync Logs
            </h4>
            <div className="space-y-2 text-xs">
              {data.rfidDeviceLogs.slice(0, 12).map((log) => (
                <div
                  key={log.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-100 bg-slate-50 px-3 py-2"
                >
                  <div>
                    <span
                      className={`mr-2 font-mono font-bold ${
                        log.level === 'Security' || log.level === 'Error'
                          ? 'text-rose-700'
                          : log.level === 'Warning'
                          ? 'text-amber-700'
                          : 'text-[#0F294A]'
                      }`}
                    >
                      [{log.event_type}]
                    </span>
                    <span className="text-slate-700">{log.message}</span>
                  </div>
                  <span className="font-mono tabular-nums text-[11px] text-slate-500">
                    {new Date(log.created_at).toLocaleString('en-IN')}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="rounded-xl border border-[#0F294A]/15 bg-[#FBF9F4] p-4 text-xs">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="font-serif text-sm font-bold text-[#0F294A]">
              ESP32 + PN532 Hardware Flow &amp; Google Sheets Sync
            </p>
            <p className="text-slate-700">
              Verified pipeline:{' '}
              <span className="font-mono font-semibold text-[#0F294A]">
                Card Tap → ESP32 + PN532 → Signed rfid-gateway Edge Function → Attendance DB → Live Dashboards
              </span>
              . Duplicate taps within 3 minutes are blocked automatically, and offline queued scans
              sync in batches without creating duplicate entries.
            </p>
            <p className="text-[11px] text-slate-600">
              Security rule: Reader HMAC secrets and Google Sheets service-account tokens live
              exclusively in Supabase Edge Function environment secrets — never in browser code or
              shared firmware repositories.
            </p>
          </div>
          <div className="flex flex-col gap-1 text-[11px] font-mono text-slate-700">
            <span className="rounded border border-slate-300 bg-white px-2.5 py-1">
              Gateway: {isSupabaseConfigured ? 'Edge Function Connected' : 'Demo Simulator Active'}
            </span>
            <span className="rounded border border-amber-300 bg-amber-50 px-2.5 py-1 text-amber-900">
              Sheets Sync: Awaiting Server Credentials
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
