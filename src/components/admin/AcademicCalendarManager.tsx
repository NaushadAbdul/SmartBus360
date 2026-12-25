import { useEffect, useState } from 'react';
import { CalendarDays, Plus, Trash2 } from 'lucide-react';
import { authFetch } from '../../lib/firebase';
import type { AcademicYear, MetaBundle } from '../../types';

interface CalendarEntry {
  id: string;
  calendarDate: string;
  dayType: string;
  title: string;
  description: string | null;
  isFinalized: boolean;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

interface AcademicCalendarManagerProps {
  meta: MetaBundle;
  onMetaChanged: () => void;
}

export function AcademicCalendarManager({ meta, onMetaChanged }: AcademicCalendarManagerProps) {
  const [selectedYearLabel, setSelectedYearLabel] = useState(
    meta.academicYears.find((y) => y.isCurrent)?.label ?? '2026',
  );
  const [academicYear, setAcademicYear] = useState<AcademicYear | null>(null);
  const [entries, setEntries] = useState<CalendarEntry[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [newEntry, setNewEntry] = useState({
    calendarDate: meta.todayIST,
    dayType: 'HOLIDAY' as 'HOLIDAY' | 'PUBLIC_HOLIDAY' | 'EXAM' | 'SPECIAL_WORKING' | 'WORKING_DAY',
    title: '',
    description: '',
  });

  const [newSession, setNewSession] = useState({
    name: '',
    code: '',
    startTime: '09:00',
    endTime: '12:30',
  });

  const loadCalendar = async (label: string) => {
    setError(null);
    try {
      const res = await authFetch(`/api/admin/calendar?year=${encodeURIComponent(label)}`);
      if (!res.ok) throw new Error('Unable to load calendar.');
      const json = (await res.json()) as {
        academicYear: AcademicYear | null;
        entries: CalendarEntry[];
      };
      setAcademicYear(json.academicYear);
      setEntries(json.entries);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load calendar.');
    }
  };

  useEffect(() => {
    void loadCalendar(selectedYearLabel);
  }, [selectedYearLabel]);

  const toggleWeeklyHoliday = async (dayIndex: number) => {
    if (!academicYear) return;
    const current = Array.isArray(academicYear.weeklyHolidayDays)
      ? academicYear.weeklyHolidayDays
      : [0];
    const next = current.includes(dayIndex)
      ? current.filter((d) => d !== dayIndex)
      : [...current, dayIndex].sort();
    try {
      const res = await authFetch(`/api/admin/academic-years/${academicYear.id}`, {
        method: 'PUT',
        body: JSON.stringify({ weeklyHolidayDays: next }),
      });
      if (!res.ok) throw new Error('Failed to update weekly holidays.');
      setNotice('Weekly holiday rule updated.');
      await loadCalendar(selectedYearLabel);
      onMetaChanged();
    } catch {
      setError('Unable to update weekly holidays.');
    }
  };

  const handleAddEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!academicYear) return;
    setNotice(null);
    setError(null);
    try {
      const res = await authFetch('/api/admin/calendar', {
        method: 'POST',
        body: JSON.stringify({
          academicYearId: academicYear.id,
          ...newEntry,
        }),
      });
      if (!res.ok) throw new Error('Failed to save calendar entry.');
      setNotice(`Saved "${newEntry.title}" on ${newEntry.calendarDate}.`);
      setNewEntry((p) => ({ ...p, title: '', description: '' }));
      await loadCalendar(selectedYearLabel);
    } catch {
      setError('Could not save calendar event.');
    }
  };

  const handleDeleteEntry = async (id: string) => {
    try {
      const res = await authFetch(`/api/admin/calendar/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to remove entry.');
      await loadCalendar(selectedYearLabel);
    } catch {
      setError('Unable to remove calendar entry.');
    }
  };

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setError(null);
    try {
      const res = await authFetch('/api/admin/sessions', {
        method: 'POST',
        body: JSON.stringify(newSession),
      });
      if (!res.ok) throw new Error('Failed to add session.');
      setNotice(`Session "${newSession.name}" added.`);
      setNewSession({ name: '', code: '', startTime: '09:00', endTime: '12:30' });
      onMetaChanged();
    } catch {
      setError('Unable to create session.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Academic Calendar &amp; Sessions</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Controls working days, holidays, and attendance percentage calculations
          </p>
        </div>
        <select
          value={selectedYearLabel}
          onChange={(e) => setSelectedYearLabel(e.target.value)}
          className="px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-md"
        >
          {meta.academicYears.map((ay) => (
            <option key={ay.id} value={ay.label}>
              Academic Year {ay.label}
            </option>
          ))}
        </select>
      </div>

      {notice && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-md text-xs text-emerald-800">
          {notice}
        </div>
      )}
      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-800">
          {error}
        </div>
      )}

      {/* Weekly Holiday Toggle */}
      {academicYear && (
        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
          <div className="flex items-center gap-2">
            <CalendarDays className="w-4 h-4 text-[#0F2342]" />
            <h3 className="text-sm font-bold text-slate-900">Weekly Non-Working Days</h3>
          </div>
          <p className="text-xs text-slate-500">
            Selected days are automatically marked as <strong className="text-slate-700">H</strong> (Holiday) on every student&apos;s annual register and excluded from absence counts.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            {WEEKDAYS.map((day, idx) => {
              const isHoliday = (academicYear.weeklyHolidayDays ?? [0]).includes(idx);
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => void toggleWeeklyHoliday(idx)}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-md border transition-colors cursor-pointer ${
                    isHoliday
                      ? 'bg-[#0F2342] text-white border-[#0F2342]'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {day} {isHoliday ? '(Off)' : ''}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Add Holiday / Exam / Special Working Day */}
        <div className="xl:col-span-5 space-y-6">
          <form onSubmit={handleAddEntry} className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">Add Calendar Event</h3>
            <div className="space-y-2.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Date</label>
                <input
                  type="date"
                  required
                  value={newEntry.calendarDate}
                  onChange={(e) => setNewEntry((p) => ({ ...p, calendarDate: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Day Type</label>
                <select
                  value={newEntry.dayType}
                  onChange={(e) =>
                    setNewEntry((p) => ({
                      ...p,
                      dayType: e.target.value as typeof newEntry.dayType,
                    }))
                  }
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-md"
                >
                  <option value="HOLIDAY">College Holiday</option>
                  <option value="PUBLIC_HOLIDAY">Public Holiday</option>
                  <option value="EXAM">Examination Day</option>
                  <option value="SPECIAL_WORKING">Special Working Day (overrides Sunday/weekend)</option>
                  <option value="WORKING_DAY">Working Day</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Title *</label>
                <input
                  type="text"
                  required
                  value={newEntry.title}
                  onChange={(e) => setNewEntry((p) => ({ ...p, title: e.target.value }))}
                  placeholder="e.g. Diwali Break, Annual Sports Day"
                  className="w-full px-3 py-2 border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Description</label>
                <input
                  type="text"
                  value={newEntry.description}
                  onChange={(e) => setNewEntry((p) => ({ ...p, description: e.target.value }))}
                  placeholder="Optional note"
                  className="w-full px-3 py-2 border border-slate-300 rounded-md"
                />
              </div>
            </div>
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F2342] rounded-md hover:bg-[#17345E] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Save Calendar Entry
            </button>
          </form>

          {/* Attendance Sessions */}
          <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">Attendance Sessions</h3>
            <ul className="divide-y divide-slate-100 text-xs">
              {meta.sessions.map((s) => (
                <li key={s.id} className="py-2 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-slate-900">{s.name}</p>
                    <p className="text-slate-500 font-mono tabular-nums">
                      {s.code} · {s.startTime}–{s.endTime}
                    </p>
                  </div>
                  {s.isDefault && (
                    <span className="font-semibold text-[#0F2342]">Default</span>
                  )}
                </li>
              ))}
            </ul>
            <form onSubmit={handleCreateSession} className="pt-3 border-t border-slate-100 space-y-2 text-xs">
              <p className="font-semibold text-slate-700">Add New Session</p>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  placeholder="Session Name"
                  value={newSession.name}
                  onChange={(e) => setNewSession((p) => ({ ...p, name: e.target.value }))}
                  className="px-2.5 py-1.5 border border-slate-300 rounded-md"
                />
                <input
                  type="text"
                  required
                  placeholder="Code (e.g. LAB1)"
                  value={newSession.code}
                  onChange={(e) => setNewSession((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
                  className="px-2.5 py-1.5 border border-slate-300 rounded-md font-mono"
                />
                <input
                  type="time"
                  required
                  value={newSession.startTime}
                  onChange={(e) => setNewSession((p) => ({ ...p, startTime: e.target.value }))}
                  className="px-2.5 py-1.5 border border-slate-300 rounded-md font-mono"
                />
                <input
                  type="time"
                  required
                  value={newSession.endTime}
                  onChange={(e) => setNewSession((p) => ({ ...p, endTime: e.target.value }))}
                  className="px-2.5 py-1.5 border border-slate-300 rounded-md font-mono"
                />
              </div>
              <button
                type="submit"
                className="w-full px-3 py-2 text-xs font-semibold text-slate-800 bg-slate-100 border border-slate-200 rounded-md hover:bg-slate-200 cursor-pointer"
              >
                Add Session
              </button>
            </form>
          </div>
        </div>

        {/* Calendar Entries Table */}
        <div className="xl:col-span-7 bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-200">
            <h3 className="text-sm font-bold text-slate-900">
              Configured Dates ({selectedYearLabel})
            </h3>
          </div>
          {entries.length === 0 ? (
            <p className="p-8 text-xs text-slate-500 text-center">No special dates configured.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Date</th>
                    <th className="px-4 py-2.5 font-semibold">Title</th>
                    <th className="px-4 py-2.5 font-semibold">Type</th>
                    <th className="px-4 py-2.5 font-semibold">State</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Remove</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {entries.map((item) => (
                    <tr key={item.id}>
                      <td className="px-4 py-2.5 font-mono tabular-nums text-slate-800 whitespace-nowrap">
                        {item.calendarDate}
                      </td>
                      <td className="px-4 py-2.5 font-semibold text-slate-900">{item.title}</td>
                      <td className="px-4 py-2.5 text-slate-600 whitespace-nowrap">
                        {item.dayType.replace(/_/g, ' ')}
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        {item.isFinalized ? (
                          <span className="font-semibold text-emerald-700">Finalized</span>
                        ) : (
                          <span className="text-slate-500">Scheduled</span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => void handleDeleteEntry(item.id)}
                          className="p-1 text-slate-400 hover:text-red-700 cursor-pointer"
                          title="Remove entry"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
