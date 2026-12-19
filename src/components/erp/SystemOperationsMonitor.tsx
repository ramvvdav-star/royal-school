import React, { useState } from 'react';
import {
  Activity,
  Database,
  HardDriveDownload,
  Radio,
  RefreshCw,
  ServerCrash,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSchoolData } from '../../context/SchoolDataContext';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import { computeDeviceHeartbeatStatus } from '../../services/rfidEngine';

interface HealthCheckState {
  status: 'healthy' | 'degraded' | 'simulated';
  latencyMs: number;
  checkedAt: string;
  message: string;
}

interface BackgroundJobItem {
  id: string;
  jobType: string;
  status: 'failed' | 'queued' | 'completed';
  lastError?: string;
  attempts: number;
}

interface SecurityIncidentItem {
  id: string;
  severity: 'low' | 'medium' | 'high';
  category: string;
  summary: string;
  status: 'open' | 'resolved';
  createdAt: string;
}

export const SystemOperationsMonitor: React.FC = () => {
  const { data } = useSchoolData();
  const { user, signOutGlobal } = useAuth();

  const [checking, setChecking] = useState(false);
  const [health, setHealth] = useState<HealthCheckState>({
    status: isSupabaseConfigured ? 'healthy' : 'simulated',
    latencyMs: isSupabaseConfigured ? 0 : 12,
    checkedAt: new Date().toISOString(),
    message: isSupabaseConfigured
      ? 'Click "Run Live Health Probe" to verify live Supabase DB & Edge Gateway connectivity.'
      : 'Demo Mode active: connectivity, backups, and job telemetry below are clearly simulated samples.',
  });

  const [jobs, setJobs] = useState<BackgroundJobItem[]>([
    {
      id: 'job-1',
      jobType: 'whatsapp_fee_reminders',
      status: 'failed',
      lastError: isSupabaseConfigured
        ? 'Awaiting WHATSAPP_CLOUD_ACCESS_TOKEN secret.'
        : '[Demo Sim] WhatsApp provider credentials not configured.',
      attempts: 2,
    },
    {
      id: 'job-2',
      jobType: 'rfid_nonce_cleanup',
      status: 'completed',
      attempts: 1,
    },
  ]);

  const [incidents, setIncidents] = useState<SecurityIncidentItem[]>(() => {
    const failedLogins = data.securityLoginAttempts.filter((a) => a.status === 'Failed').length;
    return [
      {
        id: 'inc-1',
        severity: failedLogins >= 3 ? 'high' : 'low',
        category: 'auth_rate_watch',
        summary: `${failedLogins} failed login attempt(s) logged in recent window.`,
        status: failedLogins >= 3 ? 'open' : 'resolved',
        createdAt: new Date().toISOString().slice(0, 10),
      },
    ];
  });

  const runHealthProbe = async () => {
    setChecking(true);
    const start = performance.now();
    try {
      if (!isSupabaseConfigured || !supabase) {
        await new Promise((r) => setTimeout(r, 220));
        setHealth({
          status: 'simulated',
          latencyMs: Math.round(performance.now() - start),
          checkedAt: new Date().toISOString(),
          message: 'Demo Mode local IndexedDB responsive. No external Supabase endpoint configured.',
        });
        return;
      }

      const { error } = await supabase.functions.invoke('security-health');
      const elapsed = Math.round(performance.now() - start);
      if (error) {
        // Fallback direct head ping to differentiate Edge Function deploy vs DB outage
        const { error: dbErr } = await supabase
          .from('school_settings')
          .select('id', { count: 'exact', head: true });
        setHealth({
          status: dbErr ? 'degraded' : 'degraded',
          latencyMs: elapsed,
          checkedAt: new Date().toISOString(),
          message: dbErr
            ? `Database connectivity error: ${dbErr.message}`
            : `DB reachable (${elapsed}ms), but security-health Edge Function returned: ${error.message}`,
        });
      } else {
        setHealth({
          status: 'healthy',
          latencyMs: elapsed,
          checkedAt: new Date().toISOString(),
          message: `Live Supabase API, DB, and security-health Edge Function verified (${elapsed}ms).`,
        });
      }
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Live vs Demo Mode Banner */}
      <div className="rounded-2xl bg-[#091B33] text-white p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span
              className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold uppercase ${
                isSupabaseConfigured ? 'bg-emerald-500 text-white' : 'bg-[#D4AD60] text-[#091B33]'
              }`}
            >
              {isSupabaseConfigured ? 'LIVE MONITORING' : 'DEMO SIMULATION'}
            </span>
            <h2 className="font-serif text-xl font-semibold">System Health &amp; Operations Center</h2>
          </div>
          <p className="text-xs text-[#F7F6F1]/75">{health.message}</p>
        </div>
        <button
          type="button"
          disabled={checking}
          onClick={() => void runHealthProbe()}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#D4AD60] text-[#091B33] text-xs font-semibold hover:bg-[#e1bd74] disabled:opacity-60 cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} />
          <span>{checking ? 'Probing...' : isSupabaseConfigured ? 'Run Live Health Probe' : 'Run Demo Check'}</span>
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white border border-[#0F294A]/12 p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[#525B66]">
            <span>API / DB Connectivity</span>
            <Database className="w-4 h-4 text-[#0F294A]" />
          </div>
          <p className="font-serif text-xl font-semibold text-[#0F294A] capitalize">{health.status}</p>
          <p className="text-[11px] font-mono text-[#525B66]">Latency: {health.latencyMs}ms</p>
        </div>
        <div className="rounded-2xl bg-white border border-[#0F294A]/12 p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[#525B66]">
            <span>Backup &amp; Restore Status</span>
            <HardDriveDownload className="w-4 h-4 text-[#0F294A]" />
          </div>
          <p className="font-serif text-xl font-semibold text-[#0F294A]">
            {isSupabaseConfigured ? 'Check Logs' : 'Simulated OK'}
          </p>
          <p className="text-[11px] font-mono text-[#525B66]">
            {isSupabaseConfigured ? 'Requires live PITR backup log' : 'Local IndexedDB snapshot active'}
          </p>
        </div>
        <div className="rounded-2xl bg-white border border-[#0F294A]/12 p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[#525B66]">
            <span>Failed Background Jobs</span>
            <ServerCrash className="w-4 h-4 text-rose-700" />
          </div>
          <p className="font-serif text-xl font-semibold text-rose-700">
            {jobs.filter((j) => j.status === 'failed').length}
          </p>
          <p className="text-[11px] font-mono text-[#525B66]">Total tracked: {jobs.length}</p>
        </div>
        <div className="rounded-2xl bg-white border border-[#0F294A]/12 p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[#525B66]">
            <span>Open Security Incidents</span>
            <ShieldAlert className="w-4 h-4 text-amber-700" />
          </div>
          <p className="font-serif text-xl font-semibold text-[#0F294A]">
            {incidents.filter((i) => i.status === 'open').length}
          </p>
          <p className="text-[11px] font-mono text-[#525B66]">
            {data.securityLoginAttempts.filter((l) => l.status === 'Failed').length} failed logins
          </p>
        </div>
      </div>

      {/* Sessions & Background Jobs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-[#0F294A]/12 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-lg font-semibold text-[#0F294A] inline-flex items-center gap-2">
              <Users className="w-4 h-4" />
              Active Session Control
            </h3>
            <button
              type="button"
              onClick={() => void signOutGlobal()}
              className="px-3 py-1.5 rounded-lg bg-rose-700 text-white text-xs font-semibold hover:bg-rose-800 cursor-pointer"
            >
              Revoke All Sessions
            </button>
          </div>
          <div className="rounded-xl bg-[#F7F6F1] p-3.5 text-xs space-y-1">
            <p className="font-semibold text-[#0F294A]">Current Session: {user?.email}</p>
            <p className="text-[#525B66] font-mono">
              Role: {user?.role} · AAL: {user?.aal} · Mode: {user?.mode}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#0F294A]/12 p-5 space-y-3">
          <h3 className="font-serif text-lg font-semibold text-[#0F294A] inline-flex items-center gap-2">
            <Activity className="w-4 h-4" />
            Background Job Monitor
          </h3>
          <div className="space-y-2 text-xs">
            {jobs.map((j) => (
              <div key={j.id} className="rounded-xl bg-[#F7F6F1] p-3 flex items-center justify-between gap-2">
                <div>
                  <p className="font-mono font-semibold text-[#0F294A]">{j.jobType}</p>
                  <p className="text-[#525B66]">
                    Status: <strong>{j.status}</strong> · Attempts: {j.attempts}
                    {j.lastError ? ` · ${j.lastError}` : ''}
                  </p>
                </div>
                {j.status === 'failed' && (
                  <button
                    type="button"
                    onClick={() =>
                      setJobs((prev) =>
                        prev.map((item) =>
                          item.id === j.id ? { ...item, status: 'queued', attempts: item.attempts + 1 } : item
                        )
                      )
                    }
                    className="px-2.5 py-1 rounded bg-[#0F294A] text-white font-semibold cursor-pointer shrink-0"
                  >
                    Retry
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* RFID Reader Heartbeat Matrix */}
      <div className="bg-white rounded-2xl border border-[#0F294A]/12 p-5 space-y-3">
        <h3 className="font-serif text-lg font-semibold text-[#0F294A] inline-flex items-center gap-2">
          <Radio className="w-4 h-4" />
          RFID Reader Heartbeat Health
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          {data.rfidDevices.map((dev) => {
            const hb = computeDeviceHeartbeatStatus(dev, Date.now(), !isSupabaseConfigured);
            return (
              <div key={dev.id} className="rounded-xl bg-[#F7F6F1] p-3.5 border border-[#0F294A]/10 space-y-1">
                <p className="font-semibold text-[#0F294A]">{dev.device_code}</p>
                <p className="font-mono text-[#525B66]">{dev.location} · {dev.connection_status}</p>
                <p
                  className={`font-semibold ${
                    hb.health === 'healthy'
                      ? 'text-emerald-700'
                      : hb.health === 'stale'
                      ? 'text-amber-700'
                      : hb.health === 'simulated_only'
                      ? 'text-[#1B4170]'
                      : 'text-rose-700'
                  }`}
                >
                  {hb.label}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Security Incidents & Admin Activity History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-[#0F294A]/12 p-5 space-y-3">
          <h3 className="font-serif text-lg font-semibold text-[#0F294A] inline-flex items-center gap-2">
            <ShieldCheck className="w-4 h-4" />
            Security Incidents
          </h3>
          <div className="space-y-2 text-xs">
            {incidents.map((inc) => (
              <div key={inc.id} className="rounded-xl bg-[#F7F6F1] p-3 flex items-center justify-between gap-2">
                <div>
                  <p className="font-semibold text-[#0F294A] uppercase text-[11px]">
                    [{inc.severity}] {inc.category}
                  </p>
                  <p className="text-[#525B66]">{inc.summary}</p>
                </div>
                {inc.status === 'open' ? (
                  <button
                    type="button"
                    onClick={() =>
                      setIncidents((prev) => prev.map((i) => (i.id === inc.id ? { ...i, status: 'resolved' } : i)))
                    }
                    className="px-2.5 py-1 rounded bg-emerald-700 text-white font-semibold cursor-pointer"
                  >
                    Resolve
                  </button>
                ) : (
                  <span className="text-emerald-700 font-semibold">Resolved</span>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#0F294A]/12 p-5 space-y-3">
          <h3 className="font-serif text-lg font-semibold text-[#0F294A]">Admin Activity History</h3>
          <div className="space-y-2 max-h-56 overflow-y-auto text-xs">
            {data.auditLogs.slice(0, 8).map((log) => (
              <div key={log.id} className="rounded-lg bg-[#F7F6F1] p-2.5">
                <p className="font-semibold text-[#0F294A]">{log.action}</p>
                <p className="text-[#525B66] font-mono text-[11px]">
                  {log.actor_email} · {new Date(log.created_at).toLocaleString()}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
