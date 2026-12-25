import { useEffect, useState } from 'react';
import {
  BarChart3,
  CalendarCheck2,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Menu,
  QrCode,
  RefreshCw,
  User,
  X,
} from 'lucide-react';
import { authFetch, logOut } from '../../lib/firebase';
import { COLLEGE_CREST_URL } from '../../lib/exports';
import { AvatarBox } from '../AvatarBox';
import { BarcodeDisplay } from '../BarcodeDisplay';
import { StudentIdCard } from '../StudentIdCard';
import { CollegeAttendanceRegister } from '../CollegeAttendanceRegister';
import type {
  AttendanceRecordItem,
  CollegeSettings,
  DigitalRegisterData,
  MetaBundle,
  StudentRecord,
} from '../../types';

interface StudentPortalProps {
  meta: MetaBundle;
  initialSection?: 'dashboard' | 'profile' | 'barcode' | 'attendance' | 'register' | 'reports';
  onNavigate?: (path: string) => void;
}

export function StudentPortal({ meta, initialSection = 'dashboard', onNavigate }: StudentPortalProps) {
  const [section, setSection] = useState(initialSection);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [student, setStudent] = useState<StudentRecord | null>(null);
  const [recentAttendance, setRecentAttendance] = useState<AttendanceRecordItem[]>([]);
  const [register, setRegister] = useState<DigitalRegisterData | null>(null);
  const [settings, setSettings] = useState<CollegeSettings>(meta.settings);
  const [selectedYear, setSelectedYear] = useState(
    meta.academicYears.find((y) => y.isCurrent)?.label ?? '2026',
  );
  const [selectedSessionId, setSelectedSessionId] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [regLoading, setRegLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadSelf = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await authFetch('/api/student/me');
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json.error || 'Unable to load student portal.');
      }
      const json = (await res.json()) as {
        student: StudentRecord;
        recentAttendance: AttendanceRecordItem[];
        register: DigitalRegisterData;
        settings: CollegeSettings;
      };
      setStudent(json.student);
      setRecentAttendance(json.recentAttendance);
      setRegister(json.register);
      if (json.settings) setSettings(json.settings);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load portal.');
    } finally {
      setLoading(false);
    }
  };

  const reloadRegister = async (yr: string, sessId: string) => {
    setRegLoading(true);
    try {
      const params = new URLSearchParams({ year: yr });
      if (sessId !== 'ALL') params.set('sessionId', sessId);
      const res = await authFetch(`/api/student/register?${params.toString()}`);
      if (res.ok) {
        const json = (await res.json()) as { register: DigitalRegisterData };
        setRegister(json.register);
      }
    } finally {
      setRegLoading(false);
    }
  };

  useEffect(() => {
    void loadSelf();
  }, []);

  const navItems: Array<{
    id: typeof section;
    label: string;
    path: string;
    icon: typeof LayoutDashboard;
  }> = [
    { id: 'dashboard', label: 'Dashboard', path: '/student/dashboard', icon: LayoutDashboard },
    { id: 'profile', label: 'My Profile', path: '/student/profile', icon: User },
    { id: 'barcode', label: 'My Barcode', path: '/student/my-barcode', icon: QrCode },
    { id: 'attendance', label: 'My Attendance', path: '/student/attendance', icon: CalendarCheck2 },
    { id: 'register', label: 'Attendance Register', path: '/student/attendance/register', icon: ClipboardList },
    { id: 'reports', label: 'Reports', path: '/student/reports', icon: BarChart3 },
  ];

  const handleNav = (id: typeof section, path: string) => {
    setSection(id);
    setMobileMenuOpen(false);
    onNavigate?.(path);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#0F2342] text-white">
      <div className="px-5 py-5 border-b border-white/10 flex items-center gap-3">
        <div className="w-9 h-9 rounded-md bg-white p-1 shrink-0 flex items-center justify-center">
          <img
            src={COLLEGE_CREST_URL}
            alt="Crest"
            referrerPolicy="no-referrer"
            className="w-full h-full object-contain"
          />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-bold leading-tight truncate">CampusRoll</p>
          <p className="text-[11px] text-blue-200 truncate">Student Portal</p>
        </div>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNav(item.id, item.path)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors cursor-pointer ${
                active
                  ? 'bg-white/15 text-white'
                  : 'text-blue-100/80 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-white/10">
        <button
          type="button"
          onClick={() => void logOut()}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium text-blue-100/85 hover:bg-white/10 hover:text-white cursor-pointer"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          Logout
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 no-print sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div className="w-64 h-full shadow-xl">{sidebarContent}</div>
          <div className="flex-1 bg-slate-950/60" onClick={() => setMobileMenuOpen(false)}>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="m-4 p-2 rounded-md bg-white text-slate-900"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="bg-white border-b border-slate-200 px-4 sm:px-6 h-14 flex items-center justify-between gap-4 no-print sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-700 hover:bg-slate-100 rounded-md"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-sm font-semibold text-slate-900 truncate">
              {settings.collegeName}
            </h1>
          </div>
          <button
            type="button"
            onClick={() => void loadSelf()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 cursor-pointer shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1400px] w-full mx-auto">
          {loading && !student ? (
            <div className="space-y-4">
              <div className="h-32 bg-white border border-slate-200 rounded-lg animate-pulse" />
              <div className="h-72 bg-white border border-slate-200 rounded-lg animate-pulse" />
            </div>
          ) : error || !student || !register ? (
            <div className="bg-red-50 border border-red-200 rounded-lg p-6 text-sm text-red-800">
              {error || 'Unable to load your student profile.'}
            </div>
          ) : (
            <>
              {section === 'dashboard' && (
                <div className="space-y-6">
                  {/* Identity Banner */}
                  <div className="bg-white border border-slate-200 rounded-lg p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <div className="flex items-center gap-4">
                      <AvatarBox name={student.fullName} photoUrl={student.photoUrl} size="xl" />
                      <div>
                        <p className="text-xs font-medium text-slate-500">Welcome back</p>
                        <h2 className="text-2xl font-bold text-slate-900">{student.fullName}</h2>
                        <p className="text-xs text-slate-600 mt-1">
                          {student.rollNumber} · {student.departmentCode} · {student.year} · Section {student.section}
                        </p>
                        <p className="text-xs font-mono text-slate-500 mt-0.5 tabular-nums">
                          Student ID: {student.studentId}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleNav('barcode', '/student/my-barcode')}
                        className="px-4 py-2 text-xs font-semibold text-white bg-[#0F2342] rounded-md hover:bg-[#17345E] cursor-pointer whitespace-nowrap"
                      >
                        Show My Barcode
                      </button>
                      <button
                        type="button"
                        onClick={() => handleNav('register', '/student/attendance/register')}
                        className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                      >
                        Open Register
                      </button>
                    </div>
                  </div>

                  {/* Summary KPI Strip */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-slate-200 overflow-hidden">
                    <div className="p-5">
                      <p className="text-xs text-slate-500 font-medium">Total Working Days</p>
                      <p className="mt-1 text-2xl font-bold font-mono text-slate-900 tabular-nums">
                        {register.annualSummary.workingDays}
                      </p>
                    </div>
                    <div className="p-5">
                      <p className="text-xs text-slate-500 font-medium">Total Present Days</p>
                      <p className="mt-1 text-2xl font-bold font-mono text-emerald-700 tabular-nums">
                        {register.annualSummary.totalP}
                      </p>
                    </div>
                    <div className="p-5">
                      <p className="text-xs text-slate-500 font-medium">Total Absent Days</p>
                      <p className="mt-1 text-2xl font-bold font-mono text-red-700 tabular-nums">
                        {register.annualSummary.totalA}
                      </p>
                    </div>
                    <div className="p-5">
                      <p className="text-xs text-slate-500 font-medium">Attendance Percentage</p>
                      <p className="mt-1 text-2xl font-bold font-mono text-[#0F2342] tabular-nums">
                        {register.annualSummary.percentage.toFixed(1)}%
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    {/* Personal Barcode Preview */}
                    <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-3">
                      <h3 className="text-sm font-bold text-slate-900">Personal Attendance Barcode</h3>
                      <p className="text-xs text-slate-500">
                        Present this Code 128 barcode during attendance scanning.
                      </p>
                      {student.barcodeValue ? (
                        <BarcodeDisplay
                          value={student.barcodeValue}
                          filenameBase={student.rollNumber}
                          height={60}
                        />
                      ) : (
                        <p className="text-xs text-slate-500 py-6 text-center">No barcode assigned yet.</p>
                      )}
                    </div>

                    {/* Recent History */}
                    <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg overflow-hidden">
                      <div className="px-5 py-3 border-b border-slate-200">
                        <h3 className="text-sm font-bold text-slate-900">Recent Attendance History</h3>
                      </div>
                      {recentAttendance.length === 0 ? (
                        <p className="p-8 text-center text-xs text-slate-500">
                          No attendance scans recorded yet.
                        </p>
                      ) : (
                        <ul className="divide-y divide-slate-100 text-xs">
                          {recentAttendance.slice(0, 8).map((r) => (
                            <li key={r.id} className="px-5 py-3 flex items-center justify-between gap-2">
                              <div>
                                <p className="font-mono font-semibold text-slate-900 tabular-nums">
                                  {r.attendanceDate}
                                </p>
                                <p className="text-slate-500">{r.sessionName}</p>
                              </div>
                              <span
                                className={`font-semibold ${
                                  r.status === 'PRESENT' ? 'text-emerald-700' : 'text-red-700'
                                }`}
                              >
                                {r.status}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {section === 'profile' && (
                <div className="bg-white border border-slate-200 rounded-lg p-6 max-w-2xl space-y-5">
                  <div className="flex items-center gap-4">
                    <AvatarBox name={student.fullName} photoUrl={student.photoUrl} size="xl" />
                    <div>
                      <h2 className="text-xl font-bold text-slate-900">{student.fullName}</h2>
                      <p className="text-sm text-slate-600">{student.departmentName}</p>
                    </div>
                  </div>
                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100 text-sm">
                    <div>
                      <dt className="text-xs text-slate-500">Student ID</dt>
                      <dd className="font-mono font-semibold text-slate-900">{student.studentId}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Roll Number</dt>
                      <dd className="font-mono font-semibold text-slate-900">{student.rollNumber}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Email</dt>
                      <dd className="text-slate-800">{student.email}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Phone</dt>
                      <dd className="font-mono text-slate-800">{student.phone}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Academic Year &amp; Semester</dt>
                      <dd className="text-slate-800">{student.year} · {student.semester}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Section</dt>
                      <dd className="text-slate-800">Section {student.section}</dd>
                    </div>
                  </dl>
                </div>
              )}

              {section === 'barcode' && (
                <div className="space-y-6">
                  <div>
                    <h2 className="text-xl font-bold text-slate-900">My Barcode &amp; Digital ID Card</h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Show this Code 128 barcode to an authorized scanner. Barcode identifiers are assigned securely by the college.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                    <div className="bg-white border border-slate-200 rounded-lg p-6">
                      <h3 className="text-sm font-bold text-slate-900 mb-3">High-Contrast Scan Barcode</h3>
                      {student.barcodeValue ? (
                        <BarcodeDisplay
                          value={student.barcodeValue}
                          filenameBase={student.rollNumber}
                          height={84}
                          width={2.4}
                          label={`${student.fullName} · ${student.rollNumber}`}
                        />
                      ) : (
                        <p className="text-xs text-slate-500 py-8 text-center">No barcode assigned.</p>
                      )}
                    </div>
                    <StudentIdCard student={student} settings={settings} />
                  </div>
                </div>
              )}

              {section === 'attendance' && (
                <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-200">
                    <h2 className="text-base font-bold text-slate-900">My Attendance History</h2>
                  </div>
                  {recentAttendance.length === 0 ? (
                    <p className="p-10 text-center text-xs text-slate-500">No records yet.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                          <tr>
                            <th className="px-5 py-3 font-semibold">Date</th>
                            <th className="px-5 py-3 font-semibold">Session</th>
                            <th className="px-5 py-3 font-semibold">Method</th>
                            <th className="px-5 py-3 font-semibold">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {recentAttendance.map((r) => (
                            <tr key={r.id}>
                              <td className="px-5 py-3 font-mono tabular-nums text-slate-900">{r.attendanceDate}</td>
                              <td className="px-5 py-3 text-slate-700">{r.sessionName}</td>
                              <td className="px-5 py-3 text-slate-500">{r.source}</td>
                              <td
                                className={`px-5 py-3 font-semibold ${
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
              )}

              {(section === 'register' || section === 'reports') && (
                <div className="space-y-4">
                  <div>
                    <h2 className="text-xl font-bold text-slate-900">
                      {section === 'reports' ? 'My Attendance Reports & Register' : 'Digital College Attendance Register'}
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Official annual register synchronized live with college attendance records
                    </p>
                  </div>
                  <CollegeAttendanceRegister
                    register={register}
                    settings={settings}
                    academicYears={meta.academicYears}
                    sessions={meta.sessions}
                    selectedYear={selectedYear}
                    selectedSessionId={selectedSessionId}
                    loading={regLoading}
                    onYearChange={(yr) => {
                      setSelectedYear(yr);
                      void reloadRegister(yr, selectedSessionId);
                    }}
                    onSessionChange={(sid) => {
                      setSelectedSessionId(sid);
                      void reloadRegister(selectedYear, sid);
                    }}
                  />
                </div>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
