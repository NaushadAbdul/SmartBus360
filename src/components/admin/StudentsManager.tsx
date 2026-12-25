import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ClipboardList,
  Edit3,
  Plus,
  RefreshCw,
  Search,
  Upload,
  UserCheck,
  UserX,
} from 'lucide-react';
import { authFetch } from '../../lib/firebase';
import { AvatarBox } from '../AvatarBox';
import { BarcodeDisplay } from '../BarcodeDisplay';
import { StudentIdCard } from '../StudentIdCard';
import { CollegeAttendanceRegister, type RegisterEditAction } from '../CollegeAttendanceRegister';
import type {
  AttendanceRecordItem,
  DigitalRegisterData,
  MetaBundle,
  RegisterCellCode,
  StudentRecord,
} from '../../types';

interface StudentsManagerProps {
  meta: MetaBundle;
  mode: 'list' | 'add' | 'profile';
  selectedStudentId?: string | null;
  onModeChange: (mode: 'list' | 'add' | 'profile', studentId?: string) => void;
  onDataChanged: () => void;
  canEdit: boolean;
}

const YEAR_OPTIONS = ['1st Year', '2nd Year', '3rd Year', '4th Year'];
const SEMESTER_OPTIONS = [
  'Semester 1',
  'Semester 2',
  'Semester 3',
  'Semester 4',
  'Semester 5',
  'Semester 6',
  'Semester 7',
  'Semester 8',
];

async function resizeImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 420;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => reject(new Error('Invalid image file'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Unable to read image file'));
    reader.readAsDataURL(file);
  });
}

export function StudentsManager({
  meta,
  mode,
  selectedStudentId,
  onModeChange,
  onDataChanged,
  canEdit,
}: StudentsManagerProps) {
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [yearFilter, setYearFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Profile View State
  const [profileStudent, setProfileStudent] = useState<StudentRecord | null>(null);
  const [profileAttendance, setProfileAttendance] = useState<AttendanceRecordItem[]>([]);
  const [profileRegister, setProfileRegister] = useState<DigitalRegisterData | null>(null);
  const [profileTab, setProfileTab] = useState<'overview' | 'idcard' | 'register'>('overview');
  const [regYear, setRegYear] = useState(meta.academicYears.find((y) => y.isCurrent)?.label ?? '2026');
  const [regSessionId, setRegSessionId] = useState('ALL');
  const [editingStudent, setEditingStudent] = useState<StudentRecord | null>(null);

  // Registration Form State
  const defaultYearId = meta.academicYears.find((y) => y.isCurrent)?.id ?? meta.academicYears[0]?.id ?? '';
  const defaultDeptId = meta.departments[0]?.id ?? '';
  const [form, setForm] = useState({
    fullName: '',
    studentId: '',
    rollNumber: '',
    email: '',
    phone: '',
    departmentId: defaultDeptId,
    academicYearId: defaultYearId,
    year: '1st Year',
    semester: 'Semester 1',
    section: 'A',
    dateOfBirth: '',
    admissionYear: new Date().getFullYear(),
    status: 'ACTIVE' as 'ACTIVE' | 'INACTIVE',
    photoUrl: '' as string,
  });
  const [submitting, setSubmitting] = useState(false);

  const loadStudents = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('q', search.trim());
      if (deptFilter) params.set('departmentId', deptFilter);
      if (yearFilter) params.set('year', yearFilter);
      if (statusFilter) params.set('status', statusFilter);
      const res = await authFetch(`/api/admin/students?${params.toString()}`);
      if (!res.ok) throw new Error('Failed to load students.');
      const json = (await res.json()) as { students: StudentRecord[] };
      setStudents(json.students);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load students.');
    } finally {
      setLoading(false);
    }
  };

  const loadStudentProfile = async (id: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await authFetch(`/api/admin/students/${id}`);
      if (!res.ok) throw new Error('Student profile not found.');
      const json = (await res.json()) as {
        student: StudentRecord;
        recentAttendance: AttendanceRecordItem[];
        register: DigitalRegisterData;
      };
      setProfileStudent(json.student);
      setProfileAttendance(json.recentAttendance);
      setProfileRegister(json.register);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load profile.');
    } finally {
      setLoading(false);
    }
  };

  const reloadProfileRegister = async (id: string, yr: string, sessId: string) => {
    try {
      const params = new URLSearchParams({ year: yr });
      if (sessId !== 'ALL') params.set('sessionId', sessId);
      const res = await authFetch(`/api/admin/students/${id}/register?${params.toString()}`);
      if (res.ok) {
        const json = (await res.json()) as { register: DigitalRegisterData };
        setProfileRegister(json.register);
      }
    } catch {
      // ignore
    }
  };

  const handleProfileRegisterToggle = async (
    dateStr: string,
    _currentCode: RegisterCellCode,
    nextAction: RegisterEditAction,
  ) => {
    if (!profileStudent) return;
    setError(null);
    const defaultSessionId =
      meta.sessions.find((s) => s.isDefault)?.id ?? meta.sessions[0]?.id;
    const targetSessionId =
      regSessionId !== 'ALL' ? regSessionId : defaultSessionId;

    if (nextAction === 'CLEAR') {
      const res = await authFetch('/api/admin/attendance/clear', {
        method: 'DELETE',
        body: JSON.stringify({
          studentId: profileStudent.id,
          attendanceDate: dateStr,
          sessionId: regSessionId !== 'ALL' ? regSessionId : undefined,
          clearAllSessions: regSessionId === 'ALL',
          reason: 'Cleared from Student Profile Register',
        }),
      });
      if (!res.ok) {
        const json = (await res.json().catch(() => ({}))) as { error?: string };
        setError(json.error ?? 'Failed to clear attendance mark.');
        return;
      }
    } else {
      if (!targetSessionId) {
        setError('No active attendance session is configured.');
        return;
      }
      const res = await authFetch('/api/admin/attendance/manual', {
        method: 'POST',
        body: JSON.stringify({
          studentId: profileStudent.id,
          attendanceDate: dateStr,
          sessionId: targetSessionId,
          status: nextAction,
          reason: 'Updated from Student Profile Register',
        }),
      });
      if (!res.ok) {
        const json = (await res.json().catch(() => ({}))) as { error?: string };
        setError(json.error ?? 'Failed to update attendance mark.');
        return;
      }
    }

    await reloadProfileRegister(profileStudent.id, regYear, regSessionId);
    onDataChanged();
  };

  useEffect(() => {
    if (mode === 'list') {
      void loadStudents();
    } else if (mode === 'profile' && selectedStudentId) {
      setProfileTab('overview');
      void loadStudentProfile(selectedStudentId);
    } else if (mode === 'add' && !editingStudent) {
      setForm({
        fullName: '',
        studentId: '',
        rollNumber: '',
        email: '',
        phone: '',
        departmentId: meta.departments[0]?.id ?? '',
        academicYearId: meta.academicYears.find((y) => y.isCurrent)?.id ?? meta.academicYears[0]?.id ?? '',
        year: '1st Year',
        semester: 'Semester 1',
        section: 'A',
        dateOfBirth: '',
        admissionYear: new Date().getFullYear(),
        status: 'ACTIVE',
        photoUrl: '',
      });
    }
  }, [mode, selectedStudentId]);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please upload a JPG, PNG, or WebP photograph.');
      return;
    }
    try {
      const resized = await resizeImageToDataUrl(file);
      setForm((prev) => ({ ...prev, photoUrl: resized }));
      setError(null);
    } catch {
      setError('Could not process photograph. Please try another image.');
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      const payload = {
        ...form,
        photoUrl: form.photoUrl || null,
        dateOfBirth: form.dateOfBirth || null,
        admissionYear: Number(form.admissionYear),
      };
      if (editingStudent) {
        const res = await authFetch(`/api/admin/students/${editingStudent.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Update failed.');
        setNotice(`Updated profile for ${form.fullName}.`);
        setEditingStudent(null);
        onDataChanged();
        onModeChange('profile', editingStudent.id);
      } else {
        const res = await authFetch('/api/admin/students', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Registration failed.');
        setNotice(
          `Registered ${data.student.fullName}. Code 128 barcode ${data.barcode.barcodeValue} generated automatically.`,
        );
        onDataChanged();
        onModeChange('profile', data.student.id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save student.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (s: StudentRecord) => {
    const nextStatus = s.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      const res = await authFetch(`/api/admin/students/${s.id}`, {
        method: 'PUT',
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!res.ok) throw new Error('Failed to update status.');
      setNotice(`${s.fullName} is now ${nextStatus}.`);
      onDataChanged();
      if (mode === 'profile' && selectedStudentId) {
        void loadStudentProfile(selectedStudentId);
      } else {
        void loadStudents();
      }
    } catch {
      setError('Failed to update enrollment status.');
    }
  };

  const handleRegenerateBarcode = async (studentId: string) => {
    try {
      const res = await authFetch(`/api/admin/barcodes/${studentId}/regenerate`, {
        method: 'POST',
      });
      if (!res.ok) throw new Error('Failed to regenerate barcode.');
      setNotice('New unique Code 128 barcode generated. Previous barcode revoked.');
      void loadStudentProfile(studentId);
    } catch {
      setError('Unable to regenerate barcode.');
    }
  };

  const startEdit = (s: StudentRecord) => {
    setEditingStudent(s);
    setForm({
      fullName: s.fullName,
      studentId: s.studentId,
      rollNumber: s.rollNumber,
      email: s.email,
      phone: s.phone,
      departmentId: s.departmentId ?? meta.departments[0]?.id ?? '',
      academicYearId: s.academicYearId ?? meta.academicYears[0]?.id ?? '',
      year: s.year,
      semester: s.semester,
      section: s.section,
      dateOfBirth: s.dateOfBirth ?? '',
      admissionYear: s.admissionYear,
      status: s.status,
      photoUrl: s.photoUrl ?? '',
    });
    onModeChange('add');
  };

  // =====================================
  // VIEW 1: REGISTRATION / EDIT FORM
  // =====================================
  if (mode === 'add') {
    return (
      <div className="space-y-5 max-w-4xl">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              setEditingStudent(null);
              onModeChange('list');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Directory
          </button>
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              {editingStudent ? 'Edit Student Profile' : 'Register New Student'}
            </h2>
            <p className="text-xs text-slate-500">
              {editingStudent
                ? 'Update student details while preserving their linked barcode identifier.'
                : 'Submitting automatically saves to PostgreSQL and generates a unique Code 128 barcode.'}
            </p>
          </div>
        </div>

        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-800">
            {error}
          </div>
        )}

        <form onSubmit={handleFormSubmit} className="bg-white border border-slate-200 rounded-lg p-6 space-y-6">
          {/* Photo upload row */}
          <div className="flex flex-wrap items-center gap-5 pb-5 border-b border-slate-100">
            <AvatarBox name={form.fullName || 'New Student'} photoUrl={form.photoUrl || null} size="xl" />
            <div className="space-y-2">
              <p className="text-sm font-semibold text-slate-900">Profile Photograph</p>
              <p className="text-xs text-slate-500">
                Displayed on the student ID card and scanner verification screen.
              </p>
              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  Upload Photo
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => void handlePhotoUpload(e)}
                    className="hidden"
                  />
                </label>
                {form.photoUrl && (
                  <button
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, photoUrl: '' }))}
                    className="text-xs text-red-700 hover:underline cursor-pointer"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name *</label>
              <input
                type="text"
                required
                value={form.fullName}
                onChange={(e) => setForm((p) => ({ ...p, fullName: e.target.value }))}
                placeholder="e.g. Rahul Kumar"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F2342]/20"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Unique Student ID *</label>
              <input
                type="text"
                required
                value={form.studentId}
                onChange={(e) => setForm((p) => ({ ...p, studentId: e.target.value }))}
                placeholder="e.g. STU-2026-001"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F2342]/20"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Roll Number *</label>
              <input
                type="text"
                required
                value={form.rollNumber}
                onChange={(e) => setForm((p) => ({ ...p, rollNumber: e.target.value }))}
                placeholder="e.g. 26CSE001"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F2342]/20"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                College Email (@amritasai.org.in) *
              </label>
              <input
                type="email"
                required
                pattern=".+@amritasai\.org\.in$"
                title="Student email must end with @amritasai.org.in"
                value={form.email}
                onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                placeholder="24aj1a4231@amritasai.org.in"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F2342]/20"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                Only official @amritasai.org.in email addresses are allowed for student accounts. Personal emails are blocked.
              </p>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phone Number *</label>
              <input
                type="tel"
                required
                value={form.phone}
                onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                placeholder="+91 98765 43210"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F2342]/20"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Date of Birth</label>
              <input
                type="date"
                value={form.dateOfBirth}
                onChange={(e) => setForm((p) => ({ ...p, dateOfBirth: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F2342]/20"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Department / Branch *</label>
              <select
                required
                value={form.departmentId}
                onChange={(e) => setForm((p) => ({ ...p, departmentId: e.target.value }))}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F2342]/20"
              >
                {meta.departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.code})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Academic Year *</label>
              <select
                required
                value={form.academicYearId}
                onChange={(e) => setForm((p) => ({ ...p, academicYearId: e.target.value }))}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F2342]/20"
              >
                {meta.academicYears.map((ay) => (
                  <option key={ay.id} value={ay.id}>
                    {ay.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Year *</label>
              <select
                value={form.year}
                onChange={(e) => setForm((p) => ({ ...p, year: e.target.value }))}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F2342]/20"
              >
                {YEAR_OPTIONS.map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Semester *</label>
              <select
                value={form.semester}
                onChange={(e) => setForm((p) => ({ ...p, semester: e.target.value }))}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F2342]/20"
              >
                {SEMESTER_OPTIONS.map((sem) => (
                  <option key={sem} value={sem}>{sem}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Section *</label>
              <input
                type="text"
                required
                value={form.section}
                onChange={(e) => setForm((p) => ({ ...p, section: e.target.value.toUpperCase() }))}
                placeholder="A"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F2342]/20"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Admission Year *</label>
              <input
                type="number"
                required
                min={2000}
                max={2100}
                value={form.admissionYear}
                onChange={(e) => setForm((p) => ({ ...p, admissionYear: Number(e.target.value) }))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F2342]/20"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-500">
              {editingStudent
                ? 'Changes update the database immediately.'
                : 'Barcode encodes only a random non-guessable ID — never personal student details.'}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditingStudent(null);
                  onModeChange('list');
                }}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2 text-sm font-semibold text-white bg-[#0F2342] rounded-md hover:bg-[#17345E] transition-colors disabled:opacity-60 cursor-pointer"
              >
                {submitting
                  ? 'Saving...'
                  : editingStudent
                  ? 'Save Changes'
                  : 'Register & Generate Barcode'}
              </button>
            </div>
          </div>
        </form>
      </div>
    );
  }

  // =====================================
  // VIEW 2: STUDENT PROFILE + BARCODE
  // =====================================
  if (mode === 'profile') {
    if (loading && !profileStudent) {
      return <div className="h-64 bg-white border border-slate-200 rounded-lg animate-pulse" />;
    }
    if (!profileStudent) {
      return (
        <div className="p-6 bg-white border border-slate-200 rounded-lg text-sm text-slate-600">
          {error || 'Student record not found.'}
        </div>
      );
    }

    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onModeChange('list')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              All Students
            </button>
            <div>
              <h2 className="text-xl font-bold text-slate-900">{profileStudent.fullName}</h2>
              <p className="text-xs text-slate-500">
                {profileStudent.rollNumber} · {profileStudent.departmentCode} · {profileStudent.year} · Section {profileStudent.section}
              </p>
            </div>
          </div>
          {canEdit && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => startEdit(profileStudent)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Edit Profile
              </button>
              <button
                type="button"
                onClick={() => void handleToggleStatus(profileStudent)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 cursor-pointer"
              >
                {profileStudent.status === 'ACTIVE' ? (
                  <>
                    <UserX className="w-3.5 h-3.5 text-red-700" />
                    Deactivate
                  </>
                ) : (
                  <>
                    <UserCheck className="w-3.5 h-3.5 text-emerald-700" />
                    Activate
                  </>
                )}
              </button>
            </div>
          )}
        </div>

        {notice && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-md text-xs text-emerald-800 no-print">
            {notice}
          </div>
        )}
        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-800 no-print">
            {error}
          </div>
        )}

        {/* Sub-view Tabs */}
        <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg border border-slate-200 no-print">
          {(
            [
              ['overview', 'Profile & Barcode'],
              ['idcard', 'Printable ID Card'],
              ['register', 'Annual Attendance Register'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setProfileTab(id)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                profileTab === id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {profileTab === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Student Details */}
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6 space-y-5">
              <div className="flex items-start gap-4">
                <AvatarBox
                  name={profileStudent.fullName}
                  photoUrl={profileStudent.photoUrl}
                  size="xl"
                />
                <div className="min-w-0 flex-1">
                  <h3 className="text-lg font-bold text-slate-900">{profileStudent.fullName}</h3>
                  <p className="text-sm text-slate-600 mt-0.5">{profileStudent.departmentName}</p>
                  <p className="text-xs mt-1.5 text-slate-500">
                    Enrollment Status:{' '}
                    <span
                      className={`font-semibold ${
                        profileStudent.status === 'ACTIVE' ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {profileStudent.status}
                    </span>
                  </p>
                </div>
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100 text-sm">
                <div>
                  <dt className="text-xs text-slate-500">Student ID</dt>
                  <dd className="font-mono font-semibold text-slate-900 mt-0.5">
                    {profileStudent.studentId}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Roll Number</dt>
                  <dd className="font-mono font-semibold text-slate-900 mt-0.5">
                    {profileStudent.rollNumber}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Email Address</dt>
                  <dd className="text-slate-800 mt-0.5 break-all">{profileStudent.email}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Phone Number</dt>
                  <dd className="font-mono text-slate-800 mt-0.5">{profileStudent.phone}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Academic Year / Semester</dt>
                  <dd className="text-slate-800 mt-0.5">
                    {profileStudent.year} · {profileStudent.semester}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Section / Admission Year</dt>
                  <dd className="text-slate-800 mt-0.5">
                    Section {profileStudent.section} · Admitted {profileStudent.admissionYear}
                  </dd>
                </div>
              </dl>

              {profileRegister && (
                <div className="pt-4 border-t border-slate-100 grid grid-cols-3 gap-4 text-center">
                  <div>
                    <p className="text-xs text-slate-500">Annual Present</p>
                    <p className="text-xl font-bold font-mono text-emerald-700 tabular-nums mt-0.5">
                      {profileRegister.annualSummary.totalP}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Annual Absent</p>
                    <p className="text-xl font-bold font-mono text-red-700 tabular-nums mt-0.5">
                      {profileRegister.annualSummary.totalA}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Attendance %</p>
                    <p className="text-xl font-bold font-mono text-[#0F2342] tabular-nums mt-0.5">
                      {profileRegister.annualSummary.percentage.toFixed(1)}%
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Auto-Generated Code 128 Barcode Panel */}
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Personal Code 128 Barcode</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Encodes only the unique opaque identifier
                  </p>
                </div>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => void handleRegenerateBarcode(profileStudent.id)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                    title="Regenerate barcode identifier"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Regenerate
                  </button>
                )}
              </div>

              {profileStudent.barcodeValue ? (
                <BarcodeDisplay
                  value={profileStudent.barcodeValue}
                  filenameBase={profileStudent.rollNumber}
                  label={`Linked to ${profileStudent.fullName} · ${profileStudent.rollNumber}`}
                />
              ) : (
                <p className="text-xs text-slate-500 py-8 text-center">No barcode assigned.</p>
              )}

              <div className="pt-3 border-t border-slate-100 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setProfileTab('idcard')}
                  className="flex-1 px-3 py-2 text-xs font-semibold text-white bg-[#0F2342] rounded-md hover:bg-[#17345E] cursor-pointer whitespace-nowrap"
                >
                  Open Student ID Card
                </button>
                <button
                  type="button"
                  onClick={() => setProfileTab('register')}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                >
                  <ClipboardList className="w-3.5 h-3.5" />
                  View Register
                </button>
              </div>
            </div>

            {/* Recent Attendance History */}
            <div className="lg:col-span-12 bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-5 py-3 border-b border-slate-200">
                <h3 className="text-sm font-semibold text-slate-900">Recent Attendance History</h3>
              </div>
              {profileAttendance.length === 0 ? (
                <p className="px-5 py-8 text-xs text-slate-500 text-center">
                  No attendance recorded for this student yet. Scan their barcode to record Present.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <tr>
                        <th className="px-5 py-2.5 font-semibold">Date</th>
                        <th className="px-5 py-2.5 font-semibold">Session</th>
                        <th className="px-5 py-2.5 font-semibold">Source</th>
                        <th className="px-5 py-2.5 font-semibold">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {profileAttendance.map((r) => (
                        <tr key={r.id}>
                          <td className="px-5 py-2.5 font-mono tabular-nums text-slate-900">
                            {r.attendanceDate}
                          </td>
                          <td className="px-5 py-2.5 text-slate-700">{r.sessionName}</td>
                          <td className="px-5 py-2.5 text-slate-500">{r.source}</td>
                          <td
                            className={`px-5 py-2.5 font-semibold ${
                              r.status === 'PRESENT' ? 'text-emerald-700' : 'text-red-700'
                            }`}
                          >
                            {r.status}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {profileTab === 'idcard' && (
          <StudentIdCard student={profileStudent} settings={meta.settings} />
        )}

        {profileTab === 'register' && profileRegister && (
          <CollegeAttendanceRegister
            register={profileRegister}
            settings={meta.settings}
            academicYears={meta.academicYears}
            sessions={meta.sessions}
            selectedYear={regYear}
            selectedSessionId={regSessionId}
            editable={canEdit}
            onToggleCell={canEdit ? handleProfileRegisterToggle : undefined}
            onYearChange={(yr) => {
              setRegYear(yr);
              void reloadProfileRegister(profileStudent.id, yr, regSessionId);
            }}
            onSessionChange={(sid) => {
              setRegSessionId(sid);
              void reloadProfileRegister(profileStudent.id, regYear, sid);
            }}
          />
        )}
      </div>
    );
  }

  // =====================================
  // VIEW 3: DIRECTORY LIST
  // =====================================
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Student Management</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {students.length} student record{students.length === 1 ? '' : 's'} shown
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => {
              setEditingStudent(null);
              onModeChange('add');
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F2342] rounded-md hover:bg-[#17345E] cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Student
          </button>
        )}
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

      {/* Search & Filters */}
      <div className="bg-white border border-slate-200 rounded-lg p-3.5 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void loadStudents();
            }}
            placeholder="Search name, ID, roll no, email, or barcode..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F2342]/20"
          />
        </div>
        <select
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          className="px-2.5 py-2 text-xs bg-white border border-slate-200 rounded-md"
        >
          <option value="">All Departments</option>
          {meta.departments.map((d) => (
            <option key={d.id} value={d.id}>{d.code}</option>
          ))}
        </select>
        <select
          value={yearFilter}
          onChange={(e) => setYearFilter(e.target.value)}
          className="px-2.5 py-2 text-xs bg-white border border-slate-200 rounded-md"
        >
          <option value="">All Years</option>
          {YEAR_OPTIONS.map((y) => (
            <option key={y} value={y}>{y}</option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-2.5 py-2 text-xs bg-white border border-slate-200 rounded-md"
        >
          <option value="">All Status</option>
          <option value="ACTIVE">Active</option>
          <option value="INACTIVE">Inactive</option>
        </select>
        <button
          type="button"
          onClick={() => void loadStudents()}
          className="px-3.5 py-2 text-xs font-semibold text-white bg-[#0F2342] rounded-md hover:bg-[#17345E] cursor-pointer"
        >
          Filter
        </button>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-xs text-slate-500">Loading student directory...</div>
        ) : students.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm font-semibold text-slate-800">No students registered yet</p>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Add your first student to generate their unique Code 128 barcode and enable mobile attendance scanning.
            </p>
            {canEdit && (
              <button
                type="button"
                onClick={() => onModeChange('add')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F2342] rounded-md hover:bg-[#17345E] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Register First Student
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">Student</th>
                  <th className="px-4 py-3 font-semibold">Roll No / ID</th>
                  <th className="px-4 py-3 font-semibold">Department</th>
                  <th className="px-4 py-3 font-semibold">Year / Sec</th>
                  <th className="px-4 py-3 font-semibold">Barcode ID</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {students.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => onModeChange('profile', s.id)}
                        className="flex items-center gap-3 text-left cursor-pointer"
                      >
                        <AvatarBox name={s.fullName} photoUrl={s.photoUrl} size="sm" />
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900 hover:text-[#0F2342] truncate">
                            {s.fullName}
                          </p>
                          <p className="text-[11px] text-slate-500 truncate">{s.email}</p>
                        </div>
                      </button>
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-slate-800 whitespace-nowrap">
                      <div>{s.rollNumber}</div>
                      <div className="text-[11px] text-slate-500">{s.studentId}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-700 whitespace-nowrap">{s.departmentCode}</td>
                    <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                      {s.year} · Sec {s.section}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-700 tabular-nums whitespace-nowrap">
                      {s.barcodeValue || '—'}
                    </td>
                    <td
                      className={`px-4 py-3 font-semibold whitespace-nowrap ${
                        s.status === 'ACTIVE' ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {s.status}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onModeChange('profile', s.id)}
                        className="px-2.5 py-1 text-xs font-medium text-[#0F2342] border border-slate-200 rounded hover:bg-slate-100 cursor-pointer"
                      >
                        Profile &amp; Barcode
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
  );
}
