import { useEffect, useState } from 'react';
import { authFetch } from '../../lib/firebase';
import { CollegeAttendanceRegister, type RegisterEditAction } from '../CollegeAttendanceRegister';
import type { DigitalRegisterData, MetaBundle, RegisterCellCode, StudentRecord } from '../../types';

interface AdminRegisterLookupProps {
  meta: MetaBundle;
  canEdit?: boolean;
  onDataChanged?: () => void;
}

export function AdminRegisterLookup({
  meta,
  canEdit = false,
  onDataChanged,
}: AdminRegisterLookupProps) {
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [selectedYear, setSelectedYear] = useState(
    meta.academicYears.find((y) => y.isCurrent)?.label ?? '2026',
  );
  const [selectedSessionId, setSelectedSessionId] = useState('ALL');
  const [register, setRegister] = useState<DigitalRegisterData | null>(null);
  const [loading, setLoading] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  useEffect(() => {
    const loadList = async () => {
      const res = await authFetch('/api/admin/students');
      if (res.ok) {
        const json = (await res.json()) as { students: StudentRecord[] };
        setStudents(json.students);
        if (json.students[0]) {
          setSelectedStudentId(json.students[0].id);
        }
      }
    };
    void loadList();
  }, []);

  const loadRegister = async (sid: string, yr: string, sessId: string) => {
    if (!sid) return;
    setLoading(true);
    try {
      const params = new URLSearchParams({ year: yr });
      if (sessId !== 'ALL') params.set('sessionId', sessId);
      const res = await authFetch(`/api/admin/students/${sid}/register?${params.toString()}`);
      if (res.ok) {
        const json = (await res.json()) as { register: DigitalRegisterData };
        setRegister(json.register);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedStudentId) {
      setEditError(null);
      void loadRegister(selectedStudentId, selectedYear, selectedSessionId);
    }
  }, [selectedStudentId, selectedYear, selectedSessionId]);

  const handleToggleCell = async (
    dateStr: string,
    _currentCode: RegisterCellCode,
    nextAction: RegisterEditAction,
  ) => {
    if (!selectedStudentId) return;
    setEditError(null);
    const defaultSessionId =
      meta.sessions.find((s) => s.isDefault)?.id ?? meta.sessions[0]?.id;
    const targetSessionId =
      selectedSessionId !== 'ALL' ? selectedSessionId : defaultSessionId;

    if (nextAction === 'CLEAR') {
      const res = await authFetch('/api/admin/attendance/clear', {
        method: 'DELETE',
        body: JSON.stringify({
          studentId: selectedStudentId,
          attendanceDate: dateStr,
          sessionId: selectedSessionId !== 'ALL' ? selectedSessionId : undefined,
          clearAllSessions: selectedSessionId === 'ALL',
          reason: 'Cleared from Digital Attendance Register',
        }),
      });
      if (!res.ok) {
        const json = (await res.json().catch(() => ({}))) as { error?: string };
        setEditError(json.error ?? 'Failed to clear attendance mark.');
        return;
      }
    } else {
      if (!targetSessionId) {
        setEditError('No active attendance session is configured.');
        return;
      }
      const res = await authFetch('/api/admin/attendance/manual', {
        method: 'POST',
        body: JSON.stringify({
          studentId: selectedStudentId,
          attendanceDate: dateStr,
          sessionId: targetSessionId,
          status: nextAction,
          reason: 'Updated from Digital Attendance Register',
        }),
      });
      if (!res.ok) {
        const json = (await res.json().catch(() => ({}))) as { error?: string };
        setEditError(json.error ?? 'Failed to update attendance mark.');
        return;
      }
    }

    await loadRegister(selectedStudentId, selectedYear, selectedSessionId);
    onDataChanged?.();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Student Attendance Register</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {canEdit
              ? 'Click any date cell to mark Present (P) or Absent (A), print, or export'
              : "Inspect, print, or export any student's annual digital attendance sheet"}
          </p>
        </div>
        {students.length > 0 && (
          <select
            value={selectedStudentId}
            onChange={(e) => setSelectedStudentId(e.target.value)}
            aria-label="Select Student"
            className="px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-md min-w-[240px]"
          >
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.fullName} — {s.rollNumber} ({s.departmentCode})
              </option>
            ))}
          </select>
        )}
      </div>

      {editError && (
        <div className="px-4 py-2.5 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-md no-print">
          {editError}
        </div>
      )}

      {students.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-lg p-10 text-center text-sm text-slate-600">
          Register a student first to view their Digital College Attendance Register.
        </div>
      ) : register ? (
        <CollegeAttendanceRegister
          register={register}
          settings={meta.settings}
          academicYears={meta.academicYears}
          sessions={meta.sessions}
          selectedYear={selectedYear}
          selectedSessionId={selectedSessionId}
          loading={loading}
          editable={canEdit}
          onToggleCell={canEdit ? handleToggleCell : undefined}
          onYearChange={setSelectedYear}
          onSessionChange={setSelectedSessionId}
        />
      ) : (
        <div className="h-72 bg-white border border-slate-200 rounded-lg animate-pulse" />
      )}
    </div>
  );
}
