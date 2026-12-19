import React, { useState } from 'react';
import { BellRing, CheckCircle2, Mail, MessageSquare, Send, ShieldAlert } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSchoolData } from '../../context/SchoolDataContext';
import type { NotificationItem, UserRole } from '../../types/school';

const NOTIFICATION_CATEGORIES: NotificationItem['category'][] = [
  'Attendance Alerts',
  'Late & Absence',
  'Fee Approval/Rejection',
  'Payment Reminders',
  'Homework',
  'Exam Announcements',
  'Exam Results',
  'Holidays',
  'Emergency',
  'General',
];

export const NotificationManagerModule: React.FC = () => {
  const { user, isSupabaseMode } = useAuth();
  const { data, dispatchNotificationBroadcast } = useSchoolData();

  const [targetRole, setTargetRole] = useState<UserRole | 'all'>('parent');
  const [targetClassId, setTargetClassId] = useState<string>('');
  const [targetSectionId, setTargetSectionId] = useState<string>('');
  const [category, setCategory] = useState<NotificationItem['category']>('General');
  const [priority, setPriority] = useState<'Normal' | 'Important' | 'Urgent'>('Important');
  const [channels, setChannels] = useState<Array<'Portal' | 'Push' | 'Email' | 'WhatsApp'>>([
    'Portal',
    'Push',
  ]);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const toggleChannel = (ch: 'Portal' | 'Push' | 'Email' | 'WhatsApp') => {
    setChannels((prev) =>
      prev.includes(ch) ? (prev.length > 1 ? prev.filter((c) => c !== ch) : prev) : [...prev, ch]
    );
  };

  const handleDispatch = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    try {
      const { notification, logs } = await dispatchNotificationBroadcast({
        targetRole,
        targetClassId: targetClassId || null,
        targetSectionId: targetSectionId || null,
        category,
        priority,
        channels,
        title,
        body,
        senderName: user?.fullName || 'School Administration',
        actorEmail: user?.email || 'admin@royalinternationalschooldelhi.in',
        actorRole: user?.role || 'admin',
      });
      setTitle('');
      setBody('');
      setFeedback(
        `Broadcast "${notification.title}" dispatched across ${logs.map((l) => l.channel).join(', ')}.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send notification.');
    }
  };

  const availableSections = targetClassId
    ? data.sections.filter((s) => s.class_id === targetClassId)
    : data.sections;

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#B68F43]">
              Real-Time Communication &amp; Delivery Audit
            </p>
            <h2 className="font-serif text-2xl font-semibold text-[#0F294A] mt-1 flex items-center gap-2">
              <BellRing className="w-6 h-6 text-[#D4AD60]" />
              <span>Compose &amp; Broadcast Notification</span>
            </h2>
          </div>
          <div className="px-3 py-2 rounded-lg bg-[#F7F6F1] border border-[#0F294A]/12 text-[11px] text-[#525B66] max-w-sm">
            {isSupabaseMode
              ? 'Production Mode: Portal alerts deliver live; Push/Email/WhatsApp enqueue to server-side Edge Webhooks.'
              : 'Demo Mode: Portal alerts appear live in target role trays; Push/Email/WhatsApp deliveries are safely simulated in delivery logs without client API keys.'}
          </div>
        </div>

        {feedback && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{feedback}</span>
          </div>
        )}
        {error && (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleDispatch} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <label className="block text-xs">
              <span className="font-semibold text-[#0F294A]">Target Role</span>
              <select
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value as UserRole | 'all')}
                className="mt-1 w-full px-3 py-2 rounded-lg border border-[#0F294A]/15 bg-[#F7F6F1]"
              >
                <option value="all">All Campus Roles</option>
                <option value="parent">Parents / Guardians</option>
                <option value="student">Students</option>
                <option value="teacher">Teachers</option>
                <option value="employee">Employees / Staff</option>
                <option value="librarian">Librarian</option>
                <option value="accountant">Accountant</option>
              </select>
            </label>

            <label className="block text-xs">
              <span className="font-semibold text-[#0F294A]">Class Filter (Optional)</span>
              <select
                value={targetClassId}
                onChange={(e) => {
                  setTargetClassId(e.target.value);
                  setTargetSectionId('');
                }}
                className="mt-1 w-full px-3 py-2 rounded-lg border border-[#0F294A]/15 bg-[#F7F6F1]"
              >
                <option value="">All Classes</option>
                {data.classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs">
              <span className="font-semibold text-[#0F294A]">Section Filter (Optional)</span>
              <select
                value={targetSectionId}
                onChange={(e) => setTargetSectionId(e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-lg border border-[#0F294A]/15 bg-[#F7F6F1]"
              >
                <option value="">All Sections</option>
                {availableSections.map((s) => (
                  <option key={s.id} value={s.id}>
                    Section {s.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs">
              <span className="font-semibold text-[#0F294A]">Category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as NotificationItem['category'])}
                className="mt-1 w-full px-3 py-2 rounded-lg border border-[#0F294A]/15 bg-[#F7F6F1]"
              >
                {NOTIFICATION_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs">
              <span className="font-semibold text-[#0F294A]">Priority Level</span>
              <select
                value={priority}
                onChange={(e) =>
                  setPriority(e.target.value as 'Normal' | 'Important' | 'Urgent')
                }
                className="mt-1 w-full px-3 py-2 rounded-lg border border-[#0F294A]/15 bg-[#F7F6F1]"
              >
                <option value="Normal">Normal</option>
                <option value="Important">Important</option>
                <option value="Urgent">Urgent</option>
              </select>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-semibold text-[#0F294A]">Delivery Channels:</span>
            {(['Portal', 'Push', 'Email', 'WhatsApp'] as const).map((ch) => {
              const active = channels.includes(ch);
              return (
                <button
                  key={ch}
                  type="button"
                  onClick={() => toggleChannel(ch)}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#0F294A] text-white border-[#0F294A]'
                      : 'bg-white text-[#525B66] border-[#0F294A]/15 hover:border-[#0F294A]/40'
                  }`}
                >
                  {ch}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-3">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Notification headline (e.g., Winter PTM Schedule Released for Class X)"
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#0F294A]/15 text-sm"
            />
            <textarea
              required
              rows={3}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Clear institutional message with timings, instructions, or action deadlines..."
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#0F294A]/15 text-sm"
            />
          </div>

          <button
            type="submit"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0F294A] text-white text-xs font-semibold hover:bg-[#1B4170] cursor-pointer whitespace-nowrap shrink-0"
          >
            <Send className="w-3.5 h-3.5 text-[#D4AD60]" />
            <span>Dispatch Notification</span>
          </button>
        </form>
      </div>

      {/* History & Delivery Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-3">
          <h3 className="font-serif text-lg font-semibold text-[#0F294A] flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-[#D4AD60]" />
            <span>Recent Broadcast History ({data.notifications.length})</span>
          </h3>
          <div className="max-h-96 overflow-y-auto divide-y divide-[#0F294A]/10">
            {data.notifications.slice(0, 15).map((n) => (
              <div key={n.id} className="py-3 text-xs space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#0F294A]">{n.title}</span>
                  <span className="font-mono text-[11px] text-[#525B66]">
                    {n.target_role.toUpperCase()}
                  </span>
                </div>
                <p className="text-[#525B66]">{n.body}</p>
                <p className="text-[10px] font-mono text-[#B68F43]">
                  {n.category} · {n.priority || 'Normal'} ·{' '}
                  {(n.channels || ['Portal']).join(', ')}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-3">
          <h3 className="font-serif text-lg font-semibold text-[#0F294A] flex items-center gap-2">
            <Mail className="w-4 h-4 text-[#D4AD60]" />
            <span>Channel Delivery &amp; Gateway Logs</span>
          </h3>
          <div className="max-h-96 overflow-y-auto divide-y divide-[#0F294A]/10">
            {data.notificationDeliveryLogs.slice(0, 20).map((log) => (
              <div key={log.id} className="py-3 text-xs space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#0F294A]">
                    {log.channel} · {log.recipient_count} recipient(s)
                  </span>
                  <span className="px-2 py-0.5 rounded bg-[#F7F6F1] font-mono text-[10px] text-[#0F294A]">
                    {log.delivery_status}
                  </span>
                </div>
                <p className="text-[#525B66]">{log.provider_note}</p>
                <p className="text-[10px] font-mono text-[#525B66]">
                  {log.created_at.slice(0, 19).replace('T', ' ')}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
