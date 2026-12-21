import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Printer,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSchoolData } from '../../context/SchoolDataContext';
import type { TimetableSlot } from '../../types/school';

const DAYS: TimetableSlot['day_of_week'][] = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

const DEFAULT_PERIOD_TIMES = [
  '08:00 – 08:40',
  '08:40 – 09:20',
  '09:20 – 10:00',
  '10:20 – 11:00',
  '11:00 – 11:40',
  '11:40 – 12:20',
  '12:20 – 01:00',
  '01:00 – 01:40',
];

interface TimetableTemplate {
  id: string;
  name: string;
  description: string;
  workingDays: TimetableSlot['day_of_week'][];
  periodsPerDay: number;
}

const BUILTIN_TEMPLATES: TimetableTemplate[] = [
  {
    id: 'tpl-primary-6',
    name: 'Primary (6 Periods · Mon–Fri)',
    description: 'Ideal for Nursery to Class V with 6 balanced periods.',
    workingDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
    periodsPerDay: 6,
  },
  {
    id: 'tpl-secondary-7',
    name: 'Secondary (7 Periods · Mon–Sat)',
    description: 'Standard CBSE schedule for Classes VI to X.',
    workingDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    periodsPerDay: 7,
  },
  {
    id: 'tpl-srsec-8',
    name: 'Senior Secondary (8 Periods · Mon–Sat)',
    description: 'Full Science/Commerce/Humanities schedule with lab blocks.',
    workingDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    periodsPerDay: 8,
  },
];

const SAVED_TEMPLATES_KEY = 'ris_timetable_templates_v1';

export const SimpleTimetableBuilder: React.FC = () => {
  const { user } = useAuth();
  const { data, publishGeneratedTimetable } = useSchoolData();

  const [sessionId, setSessionId] = useState(data.academicSessions[0]?.id || 'sess-2026');
  const [classId, setClassId] = useState(data.classes[0]?.id || 'cls-10');
  const [sectionId, setSectionId] = useState(data.sections[0]?.id || 'sec-10a');
  const [workingDays, setWorkingDays] = useState<TimetableSlot['day_of_week'][]>([
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
  ]);
  const [periodsPerDay, setPeriodsPerDay] = useState(7);

  const [draftSlots, setDraftSlots] = useState<TimetableSlot[]>(() => data.timetable);
  const [editingCell, setEditingCell] = useState<{
    day: TimetableSlot['day_of_week'];
    period: number;
  } | null>(null);
  const [cellSubjectId, setCellSubjectId] = useState(data.subjects[0]?.id || '');
  const [cellTeacherId, setCellTeacherId] = useState(data.teachers[0]?.id || '');
  const [cellRoom, setCellRoom] = useState('Room 201');
  const [templateName, setTemplateName] = useState('');
  const [savedTemplates, setSavedTemplates] = useState<TimetableTemplate[]>(() => {
    try {
      const raw = localStorage.getItem(SAVED_TEMPLATES_KEY);
      return raw ? (JSON.parse(raw) as TimetableTemplate[]) : [];
    } catch {
      return [];
    }
  });
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);

  const sectionOptions = useMemo(
    () => data.sections.filter((s) => s.class_id === classId),
    [data.sections, classId]
  );

  const classSubjects = useMemo(() => {
    const matched = data.subjects.filter((s) => s.class_id === classId);
    return matched.length > 0 ? matched : data.subjects;
  }, [data.subjects, classId]);

  const conflicts = useMemo(() => {
    const list: Array<{ key: string; message: string }> = [];
    const byTeacherSlot = new Map<string, TimetableSlot[]>();
    const byRoomSlot = new Map<string, TimetableSlot[]>();

    for (const slot of draftSlots) {
      const tKey = `${slot.day_of_week}|${slot.period_number}|${slot.teacher_id}`;
      byTeacherSlot.set(tKey, [...(byTeacherSlot.get(tKey) || []), slot]);
      if (slot.room.trim()) {
        const rKey = `${slot.day_of_week}|${slot.period_number}|${slot.room.trim().toLowerCase()}`;
        byRoomSlot.set(rKey, [...(byRoomSlot.get(rKey) || []), slot]);
      }
    }

    for (const [k, arr] of byTeacherSlot.entries()) {
      if (arr.length > 1) {
        const tch = data.teachers.find((t) => t.id === arr[0].teacher_id)?.full_name || arr[0].teacher_id;
        list.push({
          key: `t-${k}`,
          message: `Teacher clash: ${tch} assigned to ${arr.length} classes on ${arr[0].day_of_week} Period ${arr[0].period_number}.`,
        });
      }
    }
    for (const [k, arr] of byRoomSlot.entries()) {
      if (arr.length > 1) {
        list.push({
          key: `r-${k}`,
          message: `Room clash: ${arr[0].room} double-booked on ${arr[0].day_of_week} Period ${arr[0].period_number}.`,
        });
      }
    }
    return list;
  }, [draftSlots, data.teachers]);

  const getSlot = (day: TimetableSlot['day_of_week'], period: number) =>
    draftSlots.find(
      (s) =>
        s.class_id === classId &&
        s.section_id === sectionId &&
        s.day_of_week === day &&
        s.period_number === period
    );

  const openEditor = (day: TimetableSlot['day_of_week'], period: number) => {
    const existing = getSlot(day, period);
    setCellSubjectId(existing?.subject_id || classSubjects[0]?.id || '');
    setCellTeacherId(existing?.teacher_id || data.teachers[0]?.id || '');
    setCellRoom(existing?.room || 'Room 201');
    setEditingCell({ day, period });
  };

  const saveCell = () => {
    if (!editingCell || !cellSubjectId || !cellTeacherId) return;
    const id = `tt-${classId}-${sectionId}-${editingCell.day}-p${editingCell.period}`;
    const timeRange = DEFAULT_PERIOD_TIMES[editingCell.period - 1] || '08:00 – 08:40';
    const nextSlot: TimetableSlot = {
      id,
      class_id: classId,
      section_id: sectionId,
      day_of_week: editingCell.day,
      period_number: editingCell.period,
      time_range: timeRange,
      subject_id: cellSubjectId,
      teacher_id: cellTeacherId,
      room: cellRoom.trim() || 'Room 201',
    };
    setDraftSlots((prev) => [
      ...prev.filter(
        (s) =>
          !(
            s.class_id === classId &&
            s.section_id === sectionId &&
            s.day_of_week === editingCell.day &&
            s.period_number === editingCell.period
          )
      ),
      nextSlot,
    ]);
    setEditingCell(null);
    setStatus({ ok: true, text: `Updated ${editingCell.day} Period ${editingCell.period} in draft.` });
  };

  const clearCell = () => {
    if (!editingCell) return;
    setDraftSlots((prev) =>
      prev.filter(
        (s) =>
          !(
            s.class_id === classId &&
            s.section_id === sectionId &&
            s.day_of_week === editingCell.day &&
            s.period_number === editingCell.period
          )
      )
    );
    setEditingCell(null);
  };

  const applyTemplate = (tpl: TimetableTemplate) => {
    setWorkingDays(tpl.workingDays);
    setPeriodsPerDay(tpl.periodsPerDay);
    setStatus({ ok: true, text: `Applied template "${tpl.name}". Click any cell to assign subjects & teachers.` });
  };

  const saveCustomTemplate = () => {
    const clean = templateName.trim();
    if (!clean) return;
    const tpl: TimetableTemplate = {
      id: `tpl-user-${Date.now()}`,
      name: clean,
      description: `${workingDays.length} days · ${periodsPerDay} periods/day`,
      workingDays,
      periodsPerDay,
    };
    const next = [tpl, ...savedTemplates];
    setSavedTemplates(next);
    try {
      localStorage.setItem(SAVED_TEMPLATES_KEY, JSON.stringify(next));
    } catch {
      // ignore quota error
    }
    setTemplateName('');
    setStatus({ ok: true, text: `Saved reusable template "${clean}".` });
  };

  const handlePublish = async () => {
    if (conflicts.length > 0) {
      setStatus({
        ok: false,
        text: `Resolve ${conflicts.length} teacher/room conflict(s) before publishing.`,
      });
      return;
    }
    await publishGeneratedTimetable(
      draftSlots,
      user?.email || 'admin@royalinternationalschooldelhi.in',
      user?.role || 'admin'
    );
    setStatus({
      ok: true,
      text: `Published timetable cleanly (${draftSlots.length} periods live across portals).`,
    });
  };

  return (
    <div className="space-y-5">
      {/* Step 1: Select Session, Class, Section, Days & Periods */}
      <div className="bg-white rounded-2xl border border-[#0F294A]/12 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-widest text-[#B68F43]">
              Step 1 · Setup
            </p>
            <h3 className="font-serif text-lg font-semibold text-[#0F294A]">
              Easy Weekly Timetable Builder
            </h3>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#0F294A]/20 text-xs font-semibold text-[#0F294A] hover:bg-[#F7F6F1] cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Preview
            </button>
            <button
              type="button"
              onClick={() => setDraftSlots(data.timetable)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#0F294A]/20 text-xs font-semibold text-[#0F294A] hover:bg-[#F7F6F1] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Draft
            </button>
            <button
              type="button"
              onClick={() => void handlePublish()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F294A] text-white text-xs font-semibold hover:bg-[#1B4170] cursor-pointer"
            >
              <Save className="w-3.5 h-3.5 text-[#D4AD60]" />
              Publish Live
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <label className="space-y-1">
            <span className="font-semibold text-[#525B66]">Academic Session</span>
            <select
              value={sessionId}
              onChange={(e) => setSessionId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white"
            >
              {data.academicSessions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-[#525B66]">Class</span>
            <select
              value={classId}
              onChange={(e) => {
                const nextClass = e.target.value;
                setClassId(nextClass);
                const firstSec = data.sections.find((s) => s.class_id === nextClass);
                if (firstSec) setSectionId(firstSec.id);
              }}
              className="w-full px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white"
            >
              {data.classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-[#525B66]">Section</span>
            <select
              value={sectionId}
              onChange={(e) => setSectionId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white"
            >
              {(sectionOptions.length > 0 ? sectionOptions : data.sections).map((s) => (
                <option key={s.id} value={s.id}>
                  Section {s.name}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-[#525B66]">Periods per Day</span>
            <input
              type="number"
              min={4}
              max={8}
              value={periodsPerDay}
              onChange={(e) => setPeriodsPerDay(Math.max(4, Math.min(8, Number(e.target.value))))}
              className="w-full px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white font-mono"
            />
          </label>
        </div>

        {/* Working Days & Reusable Templates */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#0F294A]/10 text-xs">
          <div className="flex flex-wrap gap-1.5">
            {DAYS.map((d) => {
              const active = workingDays.includes(d);
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() =>
                    setWorkingDays((prev) =>
                      prev.includes(d)
                        ? prev.length > 1
                          ? prev.filter((x) => x !== d)
                          : prev
                        : DAYS.filter((x) => prev.includes(x) || x === d)
                    )
                  }
                  className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                    active ? 'bg-[#0F294A] text-white' : 'bg-[#F7F6F1] text-[#525B66]'
                  }`}
                >
                  {d.slice(0, 3)}
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {[...BUILTIN_TEMPLATES, ...savedTemplates].slice(0, 4).map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => applyTemplate(tpl)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#D4AD60]/60 bg-[#F7F6F1] text-[#0F294A] font-semibold cursor-pointer hover:bg-[#ECE9DF]"
                title={tpl.description}
              >
                <Copy className="w-3 h-3 text-[#B68F43]" />
                {tpl.name.split(' (')[0]}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <input
            type="text"
            value={templateName}
            onChange={(e) => setTemplateName(e.target.value)}
            placeholder="Save current layout as reusable template name..."
            className="flex-1 min-w-52 px-3 py-1.5 rounded-lg border border-[#0F294A]/20"
          />
          <button
            type="button"
            onClick={saveCustomTemplate}
            className="px-3 py-1.5 rounded-lg border border-[#0F294A]/20 font-semibold text-[#0F294A] hover:bg-[#F7F6F1] cursor-pointer"
          >
            Save Template
          </button>
        </div>
      </div>

      {/* Live Feedback & Conflict Banner */}
      {status && (
        <div
          className={`p-3 rounded-xl text-xs flex items-center gap-2 border ${
            status.ok
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          {status.ok ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
          <span>{status.text}</span>
        </div>
      )}

      {conflicts.length > 0 && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-950 space-y-1">
          <p className="font-semibold inline-flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-amber-700" />
            {conflicts.length} Conflict(s) Detected
          </p>
          {conflicts.slice(0, 4).map((c) => (
            <p key={c.key}>• {c.message}</p>
          ))}
        </div>
      )}

      {/* Interactive Weekly Grid */}
      <div className="bg-white rounded-2xl border border-[#0F294A]/12 overflow-x-auto">
        <table className="w-full text-xs border-collapse min-w-[700px]">
          <thead className="bg-[#091B33] text-white">
            <tr>
              <th className="p-3 text-left font-mono w-28">Period</th>
              {workingDays.map((day) => (
                <th key={day} className="p-3 text-left font-semibold">
                  {day}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: periodsPerDay }, (_, idx) => idx + 1).map((period) => (
              <tr key={period} className="border-t border-[#0F294A]/10">
                <td className="p-3 bg-[#F7F6F1] font-mono">
                  <p className="font-bold text-[#0F294A]">Period {period}</p>
                  <p className="text-[10px] text-[#525B66]">
                    {DEFAULT_PERIOD_TIMES[period - 1] || '08:00 – 08:40'}
                  </p>
                </td>
                {workingDays.map((day) => {
                  const slot = getSlot(day, period);
                  const subName = slot
                    ? data.subjects.find((s) => s.id === slot.subject_id)?.name || slot.subject_id
                    : null;
                  const tchName = slot
                    ? data.teachers.find((t) => t.id === slot.teacher_id)?.full_name || slot.teacher_id
                    : null;
                  return (
                    <td key={`${day}-${period}`} className="p-2 border-l border-[#0F294A]/8 align-top">
                      <button
                        type="button"
                        onClick={() => openEditor(day, period)}
                        className={`w-full text-left rounded-lg p-2.5 min-h-[60px] transition-colors cursor-pointer border ${
                          slot
                            ? 'bg-[#F7F6F1] border-[#0F294A]/12 hover:border-[#D4AD60]'
                            : 'bg-white border-dashed border-[#0F294A]/20 hover:bg-[#F7F6F1]/60 text-[#525B66]'
                        }`}
                      >
                        {slot ? (
                          <>
                            <p className="font-semibold text-[#0F294A] leading-tight">{subName}</p>
                            <p className="text-[10px] text-[#525B66] mt-0.5 truncate">{tchName}</p>
                            <p className="text-[10px] font-mono text-[#B68F43]">{slot.room}</p>
                          </>
                        ) : (
                          <span className="text-[11px]">+ Assign</span>
                        )}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Cell Assignment Modal */}
      {editingCell && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setEditingCell(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white shadow-2xl border border-[#0F294A]/15 p-5 space-y-4 text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <h4 className="font-serif text-lg font-semibold text-[#0F294A]">
              Edit {editingCell.day} — Period {editingCell.period}
            </h4>
            <label className="block space-y-1">
              <span className="font-semibold text-[#525B66]">Subject</span>
              <select
                value={cellSubjectId}
                onChange={(e) => setCellSubjectId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white"
              >
                {classSubjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="font-semibold text-[#525B66]">Teacher</span>
              <select
                value={cellTeacherId}
                onChange={(e) => setCellTeacherId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white"
              >
                {data.teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.full_name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="font-semibold text-[#525B66]">Classroom / Lab</span>
              <input
                type="text"
                value={cellRoom}
                onChange={(e) => setCellRoom(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#0F294A]/20"
              />
            </label>
            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={clearCell}
                className="inline-flex items-center gap-1 text-rose-700 font-semibold cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear Slot
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setEditingCell(null)}
                  className="px-3 py-2 rounded-lg border border-[#0F294A]/20 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={saveCell}
                  className="px-4 py-2 rounded-lg bg-[#0F294A] text-white font-semibold cursor-pointer"
                >
                  Save Slot
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
