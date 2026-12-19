import React, { useEffect, useRef, useState } from 'react';
import { Bell, CheckCheck, MailCheck, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useSchoolData } from '../context/SchoolDataContext';
import type { UserRole } from '../types/school';

export const NotificationCentre: React.FC<{
  role: UserRole;
  onNavigateTab?: (link: string) => void;
}> = ({ role, onNavigateTab }) => {
  const { data, markNotificationRead, markAllNotificationsRead } = useSchoolData();
  const [open, setOpen] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const containerRef = useRef<HTMLDivElement>(null);

  const priorityWeight = (p?: string) => (p === 'Urgent' ? 3 : p === 'Important' ? 2 : 1);
  const visibleNotes = data.notifications
    .filter((n) => n.target_role === 'all' || n.target_role === role)
    .sort((a, b) => {
      if (a.is_read !== b.is_read) return a.is_read ? 1 : -1;
      const pw = priorityWeight(b.priority) - priorityWeight(a.priority);
      if (pw !== 0) return pw;
      return b.created_at.localeCompare(a.created_at);
    });
  const unreadCount = visibleNotes.filter((n) => !n.is_read).length;

  const categories = ['All', ...Array.from(new Set(visibleNotes.map((n) => n.category)))];
  const filtered =
    categoryFilter === 'All'
      ? visibleNotes
      : visibleNotes.filter((n) => n.category === categoryFilter);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={`Notifications (${unreadCount} unread)`}
        aria-expanded={open}
        className="relative inline-flex items-center justify-center w-10 h-10 rounded-lg border border-[#0F294A]/15 bg-white text-[#0F294A] hover:bg-[#F7F6F1] transition-colors cursor-pointer"
      >
        <Bell className="w-4 h-4" aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-[#D4AD60] text-[#091B33] text-[11px] font-mono font-bold flex items-center justify-center shadow-sm">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.98 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="absolute right-0 mt-2 w-[340px] sm:w-[420px] bg-white rounded-2xl border border-[#0F294A]/15 shadow-2xl z-50 overflow-hidden"
          >
            <div className="px-4 py-3 bg-[#0F294A] text-white flex items-center justify-between gap-3">
              <div>
                <h3 className="font-serif text-base font-semibold">Notification Centre</h3>
                <p className="text-[11px] text-[#D4AD60] font-mono">
                  {unreadCount} unread · Portal &amp; Alert History
                </p>
              </div>
              <div className="flex items-center gap-2">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={() => void markAllNotificationsRead(role)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-white/10 hover:bg-white/20 text-white cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Mark all read</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close notifications"
                  className="p-1 text-white/75 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="px-3 py-2 border-b border-[#0F294A]/10 bg-[#F7F6F1] flex items-center gap-1.5 overflow-x-auto">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                    categoryFilter === cat
                      ? 'bg-[#0F294A] text-white'
                      : 'bg-white text-[#525B66] hover:text-[#0F294A]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="max-h-80 overflow-y-auto divide-y divide-[#0F294A]/10">
              {filtered.length === 0 ? (
                <p className="p-6 text-center text-xs text-[#525B66]">
                  No notifications in this category.
                </p>
              ) : (
                filtered.slice(0, 30).map((note) => (
                  <div
                    key={note.id}
                    className={`p-3.5 transition-colors ${
                      note.is_read ? 'bg-white' : 'bg-[#F7F6F1]/80'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#B68F43]">
                          {note.category}
                        </span>
                        {note.priority && note.priority !== 'Normal' && (
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                              note.priority === 'Urgent'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {note.priority}
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] font-mono tabular-nums text-[#525B66]">
                        {note.created_at.slice(0, 10)}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-semibold text-[#0F294A]">{note.title}</p>
                    <p className="mt-0.5 text-xs text-[#525B66] leading-relaxed">{note.body}</p>
                    {(note.sender_name || (note.channels && note.channels.length > 0)) && (
                      <p className="mt-1 text-[10px] font-mono text-[#525B66]">
                        {note.sender_name ? `From: ${note.sender_name}` : ''}
                        {note.sender_name && note.channels?.length ? ' · ' : ''}
                        {note.channels?.length ? `Channels: ${note.channels.join(', ')}` : ''}
                      </p>
                    )}
                    <div className="mt-2 flex items-center justify-between gap-3 text-[11px]">
                      {!note.is_read ? (
                        <button
                          type="button"
                          onClick={() => void markNotificationRead(note.id)}
                          className="font-semibold text-[#0F294A] hover:underline cursor-pointer"
                        >
                          Mark as read
                        </button>
                      ) : (
                        <span className="text-[#525B66]">Read</span>
                      )}
                      {onNavigateTab && note.link && (
                        <button
                          type="button"
                          onClick={() => {
                            void markNotificationRead(note.id);
                            onNavigateTab(note.link);
                            setOpen(false);
                          }}
                          className="font-semibold text-[#1B4170] hover:underline cursor-pointer"
                        >
                          Open →
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="px-4 py-2.5 bg-[#F7F6F1] border-t border-[#0F294A]/10 flex items-center gap-2 text-[11px] text-[#525B66]">
              <MailCheck className="w-3.5 h-3.5 text-[#0F294A] shrink-0" aria-hidden="true" />
              <span>Push, Email &amp; WhatsApp routed server-side in Production (simulated in Demo Mode).</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
