import React, { useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Plus,
  Trash2,
} from 'lucide-react';
import { useSchoolData } from '../../context/SchoolDataContext';
import type { AcademicCalendarItem, UserRole } from '../../types/school';

interface SchoolCalendarModuleProps {
  role: UserRole;
  canEdit?: boolean;
}

const CATEGORIES = [
  'Holiday',
  'Examination',
  'Parent Meeting',
  'Academic',
  'Fee Deadline',
  'Staff Meeting',
  'Event',
];

function getCategoryStyle(category: string): string {
  const c = category.toLowerCase();
  if (c.includes('holiday')) return 'border-rose-200 bg-rose-50 text-rose-800';
  if (c.includes('exam')) return 'border-indigo-200 bg-indigo-50 text-indigo-800';
  if (c.includes('fee')) return 'border-amber-200 bg-amber-50 text-amber-900';
  if (c.includes('staff')) return 'border-slate-300 bg-slate-100 text-slate-800';
  if (c.includes('parent') || c.includes('ptm')) return 'border-teal-200 bg-teal-50 text-teal-800';
  return 'border-[#D4AD60] bg-[#F7F6F1] text-[#0F294A]';
}

function canRoleSeeEvent(item: AcademicCalendarItem, role: UserRole): boolean {
  if (item.allowed_roles && item.allowed_roles.length > 0) {
    if (role === 'super_admin' || role === 'admin' || role === 'principal') return true;
    return item.allowed_roles.includes(role);
  }
  const vis = item.visibility || 'all';
  if (vis === 'all') return true;
  if (vis === 'management') {
    return role === 'super_admin' || role === 'admin' || role === 'principal' || role === 'accountant';
  }
  if (vis === 'staff') {
    return role !== 'parent' && role !== 'student';
  }
  if (vis === 'parents_students') {
    return (
      role === 'parent' ||
      role === 'student' ||
      role === 'teacher' ||
      role === 'admin' ||
      role === 'principal' ||
      role === 'super_admin'
    );
  }
  return true;
}

export const SchoolCalendarModule: React.FC<SchoolCalendarModuleProps> = ({
  role,
  canEdit = false,
}) => {
  const { data, saveCalendarItem, removeCalendarItem } = useSchoolData();

  const [viewMode, setViewMode] = useState<'month' | 'week' | 'agenda'>('month');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [cursorDate, setCursorDate] = useState(() => {
    const firstUpcoming = data.calendar[0]?.event_date;
    return firstUpcoming ? new Date(`${firstUpcoming.slice(0, 10)}T00:00:00`) : new Date();
  });

  // Add / Edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Academic');
  const [eventDate, setEventDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState('');
  const [eventTime, setEventTime] = useState('09:00 AM');
  const [location, setLocation] = useState('Campus Auditorium');
  const [visibility, setVisibility] =
    useState<NonNullable<AcademicCalendarItem['visibility']>>('all');
  const [description, setDescription] = useState('');
  const [banner, setBanner] = useState<string | null>(null);

  const visibleEvents = useMemo(() => {
    return data.calendar
      .filter((item) => item.status === 'published' || canEdit)
      .filter((item) => canRoleSeeEvent(item, role))
      .filter((item) => categoryFilter === 'all' || item.category === categoryFilter)
      .sort((a, b) => a.event_date.localeCompare(b.event_date));
  }, [data.calendar, role, categoryFilter, canEdit]);

  const year = cursorDate.getFullYear();
  const month = cursorDate.getMonth();
  const monthName = cursorDate.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

  const monthGrid = useMemo(() => {
    const firstDay = new Date(year, month, 1);
    const startOffset = firstDay.getDay(); // 0=Sun
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ dateStr: string; dayNum: number; inMonth: boolean }> = [];

    for (let i = 0; i < startOffset; i += 1) {
      const d = new Date(year, month, 1 - (startOffset - i));
      cells.push({
        dateStr: d.toISOString().slice(0, 10),
        dayNum: d.getDate(),
        inMonth: false,
      });
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      const d = new Date(year, month, day);
      cells.push({
        dateStr: `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
        dayNum: day,
        inMonth: true,
      });
    }
    while (cells.length % 7 !== 0) {
      const nextIdx = cells.length - (startOffset + daysInMonth) + 1;
      const d = new Date(year, month + 1, nextIdx);
      cells.push({
        dateStr: d.toISOString().slice(0, 10),
        dayNum: d.getDate(),
        inMonth: false,
      });
    }
    return cells;
  }, [year, month]);

  const weekDates = useMemo(() => {
    const start = new Date(cursorDate);
    const day = start.getDay();
    start.setDate(start.getDate() - day);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      return {
        dateStr: `${y}-${m}-${dd}`,
        label: d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }),
      };
    });
  }, [cursorDate]);

  const eventsOnDate = (dateStr: string) =>
    visibleEvents.filter((ev) => {
      const start = ev.event_date.slice(0, 10);
      const end = (ev.end_date || ev.event_date).slice(0, 10);
      return dateStr >= start && dateStr <= end;
    });

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const item: AcademicCalendarItem = {
      id: editingId || `cal-${Date.now()}`,
      academic_year: `${year}-${String((year + 1) % 100).padStart(2, '0')}`,
      title: title.trim(),
      category,
      event_date: eventDate,
      end_date: endDate.trim() || null,
      description: description.trim(),
      location: location.trim() || 'Campus',
      event_time: eventTime.trim() || 'All Day',
      visibility,
      status: 'published',
      created_at: new Date().toISOString(),
    };
    await saveCalendarItem(item);
    setBanner(`${editingId ? 'Updated' : 'Published'} "${item.title}" on ${item.event_date}.`);
    setEditingId(null);
    setTitle('');
    setDescription('');
    setEndDate('');
  };

  const shiftCursor = (direction: -1 | 1) => {
    const next = new Date(cursorDate);
    if (viewMode === 'week') next.setDate(next.getDate() + direction * 7);
    else next.setMonth(next.getMonth() + direction);
    setCursorDate(next);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-5">
        <div>
          <h2 className="flex items-center gap-2 font-serif text-xl font-bold text-[#0F294A]">
            <CalendarIcon className="h-5 w-5 text-[#D4AD60]" />
            School Academic Calendar & Events
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Centralized schedule for holidays, CBSE examinations, parent-teacher meetings, fee
            deadlines, and staff circulars.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(['month', 'week', 'agenda'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setViewMode(m)}
              className={`shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold capitalize ${
                viewMode === m
                  ? 'bg-[#0F294A] text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {m} View
            </button>
          ))}
        </div>
      </div>

      {banner && (
        <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900">
          <span>{banner}</span>
          <button type="button" onClick={() => setBanner(null)} className="underline">
            Dismiss
          </button>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className={`space-y-4 ${canEdit ? 'lg:col-span-8' : 'lg:col-span-12'}`}>
          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => shiftCursor(-1)}
                className="rounded border border-slate-300 p-1.5 text-slate-700 hover:bg-slate-50"
                aria-label="Previous"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="min-w-[140px] text-center font-serif text-sm font-bold text-[#0F294A]">
                {viewMode === 'week'
                  ? `${weekDates[0]?.label} – ${weekDates[6]?.label}`
                  : monthName}
              </span>
              <button
                type="button"
                onClick={() => shiftCursor(1)}
                className="rounded border border-slate-300 p-1.5 text-slate-700 hover:bg-slate-50"
                aria-label="Next"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
            >
              <option value="all">All Categories ({visibleEvents.length})</option>
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {/* Monthly Grid View */}
          {viewMode === 'month' && (
            <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
              <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-center text-[11px] font-bold uppercase tracking-wider text-slate-600">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                  <div key={d} className="py-2">
                    {d}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 divide-x divide-y divide-slate-100">
                {monthGrid.map((cell) => {
                  const dayEvents = eventsOnDate(cell.dateStr);
                  return (
                    <div
                      key={cell.dateStr}
                      className={`min-h-[88px] p-1.5 ${
                        cell.inMonth ? 'bg-white' : 'bg-slate-50/60 text-slate-400'
                      }`}
                    >
                      <div className="mb-1 flex items-center justify-between text-[11px] font-mono">
                        <span
                          className={`font-semibold ${
                            cell.inMonth ? 'text-[#0F294A]' : 'text-slate-400'
                          }`}
                        >
                          {cell.dayNum}
                        </span>
                      </div>
                      <div className="space-y-1">
                        {dayEvents.slice(0, 2).map((ev) => (
                          <div
                            key={`${cell.dateStr}-${ev.id}`}
                            title={`${ev.title} (${ev.category})`}
                            className={`truncate rounded border px-1.5 py-0.5 text-[10px] font-semibold ${getCategoryStyle(
                              ev.category
                            )}`}
                          >
                            {ev.title}
                          </div>
                        ))}
                        {dayEvents.length > 2 && (
                          <div className="text-[10px] font-semibold text-slate-500">
                            +{dayEvents.length - 2} more
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Weekly View */}
          {viewMode === 'week' && (
            <div className="grid gap-3 md:grid-cols-7">
              {weekDates.map((wd) => {
                const dayEvents = eventsOnDate(wd.dateStr);
                return (
                  <div
                    key={wd.dateStr}
                    className="rounded-lg border border-slate-200 bg-white p-3"
                  >
                    <div className="border-b border-slate-100 pb-2 text-xs font-bold text-[#0F294A]">
                      {wd.label}
                    </div>
                    <div className="mt-2 space-y-2">
                      {dayEvents.map((ev) => (
                        <div
                          key={ev.id}
                          className={`rounded border p-2 text-[11px] ${getCategoryStyle(ev.category)}`}
                        >
                          <div className="font-bold">{ev.title}</div>
                          <div className="mt-0.5 text-[10px] opacity-80">{ev.category}</div>
                          {ev.event_time && (
                            <div className="mt-1 flex items-center gap-1 text-[10px]">
                              <Clock className="h-3 w-3" />
                              {ev.event_time}
                            </div>
                          )}
                        </div>
                      ))}
                      {dayEvents.length === 0 && (
                        <p className="text-[11px] text-slate-400">No events</p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Agenda List View (also shown below grid for quick details) */}
          <div className="rounded-lg border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-4 py-3">
              <h3 className="font-serif text-base font-bold text-[#0F294A]">
                {viewMode === 'agenda' ? 'Full Event Agenda' : 'Scheduled Events & Circulars'}
              </h3>
            </div>
            <div className="divide-y divide-slate-100">
              {visibleEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="flex flex-wrap items-start justify-between gap-3 px-4 py-3.5"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded border px-2 py-0.5 text-[10px] font-bold uppercase ${getCategoryStyle(
                          ev.category
                        )}`}
                      >
                        {ev.category}
                      </span>
                      <span className="font-mono text-xs font-semibold text-slate-600">
                        {ev.event_date}
                        {ev.end_date && ev.end_date !== ev.event_date ? ` → ${ev.end_date}` : ''}
                      </span>
                      {ev.visibility && ev.visibility !== 'all' && (
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-600">
                          {ev.visibility.replace('_', ' & ')}
                        </span>
                      )}
                    </div>
                    <h4 className="text-sm font-bold text-[#0F294A]">{ev.title}</h4>
                    <p className="text-xs text-slate-600">{ev.description}</p>
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                      {ev.event_time && (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {ev.event_time}
                        </span>
                      )}
                      {ev.location && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3" />
                          {ev.location}
                        </span>
                      )}
                    </div>
                  </div>

                  {canEdit && (
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(ev.id);
                          setTitle(ev.title);
                          setCategory(ev.category);
                          setEventDate(ev.event_date);
                          setEndDate(ev.end_date || '');
                          setEventTime(ev.event_time || '09:00 AM');
                          setLocation(ev.location || 'Campus');
                          setVisibility(ev.visibility || 'all');
                          setDescription(ev.description);
                        }}
                        className="rounded border border-slate-300 px-2.5 py-1 text-xs font-semibold text-[#0F294A] hover:bg-slate-50"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => removeCalendarItem(ev.id)}
                        className="inline-flex items-center gap-1 rounded border border-rose-200 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3 w-3" />
                        Remove
                      </button>
                    </div>
                  )}
                </div>
              ))}
              {visibleEvents.length === 0 && (
                <div className="px-4 py-8 text-center text-xs text-slate-500">
                  No calendar events available for your role and selected category.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Admin / Principal Event Composer */}
        {canEdit && (
          <form
            onSubmit={handleSave}
            className="space-y-3 self-start rounded-lg border border-slate-200 bg-white p-5 lg:col-span-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 font-serif text-base font-bold text-[#0F294A]">
                <Plus className="h-4 w-4 text-[#D4AD60]" />
                {editingId ? 'Edit Calendar Event' : 'Add Calendar Event'}
              </h3>
              {editingId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(null);
                    setTitle('');
                    setDescription('');
                  }}
                  className="text-xs text-slate-500 underline"
                >
                  Cancel
                </button>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Event Title *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Winter Break / PTM / CBSE Practicals"
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Role Visibility
                </label>
                <select
                  value={visibility}
                  onChange={(e) =>
                    setVisibility(
                      e.target.value as NonNullable<AcademicCalendarItem['visibility']>
                    )
                  }
                  className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
                >
                  <option value="all">All Roles & Public</option>
                  <option value="parents_students">Parents, Students & Faculty</option>
                  <option value="staff">Staff & Teachers Only</option>
                  <option value="management">Management Only</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Start Date *
                </label>
                <input
                  type="date"
                  required
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  End Date (optional)
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Time</label>
                <input
                  type="text"
                  value={eventTime}
                  onChange={(e) => setEventTime(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Location</label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Description
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Instructions, timings, or circular notes..."
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs"
              />
            </div>

            <button
              type="submit"
              className="w-full rounded-md bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#193b68]"
            >
              {editingId ? 'Save Calendar Changes' : 'Publish Calendar Event'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
