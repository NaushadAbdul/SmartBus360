import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { RefreshCw, ScanBarcode, UserPlus } from 'lucide-react';
import { authFetch } from '../../lib/firebase';
import { AvatarBox } from '../AvatarBox';

interface DashboardData {
  todayIST: string;
  stats: {
    totalStudents: number;
    totalActive: number;
    todayPresent: number;
    todayAbsent: number;
    todayUnmarked: number;
    todayPercentage: number;
  };
  departmentStats: Array<{
    id: string;
    code: string;
    name: string;
    totalStudents: number;
    presentToday: number;
    attendancePct: number;
  }>;
  monthlyTrends: Array<{
    month: string;
    present: number;
    absent: number;
    percentage: number;
  }>;
  recentRegistrations: Array<{
    id: string;
    studentId: string;
    fullName: string;
    rollNumber: string;
    year: string;
    section: string;
    photoUrl: string | null;
    createdAt: string;
    departmentCode: string;
    barcodeValue: string | null;
  }>;
  recentScans: Array<{
    id: string;
    barcodeValue: string;
    result: string;
    failureReason: string | null;
    scannedAt: string;
    studentName: string | null;
    rollNumber: string | null;
  }>;
  recentAttendance: Array<{
    id: string;
    attendanceDate: string;
    status: string;
    source: string;
    markedAt: string;
    studentName: string;
    rollNumber: string;
    departmentCode: string;
    sessionName: string;
  }>;
}

interface AdminOverviewProps {
  onNavigate: (path: string) => void;
  onOpenStudent: (id: string) => void;
  refreshTick: number;
}

export function AdminOverview({ onNavigate, onOpenStudent, refreshTick }: AdminOverviewProps) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await authFetch('/api/admin/dashboard');
      if (!res.ok) throw new Error('Unable to load dashboard analytics.');
      const json = (await res.json()) as DashboardData;
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [refreshTick]);

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-24 bg-white border border-slate-200 rounded-lg animate-pulse" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-72 bg-white border border-slate-200 rounded-lg animate-pulse" />
          <div className="h-72 bg-white border border-slate-200 rounded-lg animate-pulse" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-5 text-sm text-red-800 flex items-center justify-between gap-4">
        <span>{error || 'Failed to load dashboard overview.'}</span>
        <button
          type="button"
          onClick={() => void load()}
          className="px-3 py-1.5 bg-white border border-red-300 rounded-md text-xs font-semibold hover:bg-red-100 cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  const { stats } = data;

  return (
    <div className="space-y-6">
      {/* Header Actions Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Dashboard Overview</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Live attendance figures for <span className="font-mono tabular-nums">{data.todayIST}</span> (Asia/Kolkata)
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/admin/students/add')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            <UserPlus className="w-3.5 h-3.5" />
            Add Student
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/admin/scan-attendance')}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F2342] rounded-md hover:bg-[#17345E] cursor-pointer whitespace-nowrap"
          >
            <ScanBarcode className="w-3.5 h-3.5" />
            Scan Attendance
          </button>
        </div>
      </div>

      {/* KPI Strip — Flat Hairline Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 bg-white border border-slate-200 rounded-lg divide-y md:divide-y-0 md:divide-x divide-slate-200 overflow-hidden">
        <div className="p-4">
          <p className="text-xs text-slate-500 font-medium">Registered Students</p>
          <p className="mt-1.5 text-2xl font-bold font-mono text-slate-900 tabular-nums">
            {stats.totalStudents}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">All enrollment records</p>
        </div>
        <div className="p-4">
          <p className="text-xs text-slate-500 font-medium">Active Students</p>
          <p className="mt-1.5 text-2xl font-bold font-mono text-slate-900 tabular-nums">
            {stats.totalActive}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Eligible for attendance</p>
        </div>
        <div className="p-4">
          <p className="text-xs text-slate-500 font-medium">Today&apos;s Present</p>
          <p className="mt-1.5 text-2xl font-bold font-mono text-emerald-700 tabular-nums">
            {stats.todayPresent}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Verified scans &amp; manual</p>
        </div>
        <div className="p-4">
          <p className="text-xs text-slate-500 font-medium">Today&apos;s Absent</p>
          <p className="mt-1.5 text-2xl font-bold font-mono text-red-700 tabular-nums">
            {stats.todayAbsent}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
            {stats.todayUnmarked} awaiting scan
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs text-slate-500 font-medium">Today&apos;s Attendance</p>
          <p className="mt-1.5 text-2xl font-bold font-mono text-[#0F2342] tabular-nums">
            {stats.todayPercentage.toFixed(1)}%
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Of active enrollment</p>
        </div>
      </div>

      {/* Empty Enrollment Prompt */}
      {stats.totalStudents === 0 && (
        <div className="bg-white border border-slate-200 rounded-lg p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Ready to register your first student</h3>
            <p className="text-xs text-slate-600 mt-1">
              Register a student to automatically generate their unique Code 128 barcode, digital ID card, and annual attendance register.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/admin/students/add')}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0F2342] rounded-md hover:bg-[#17345E] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5" />
            Register First Student
          </button>
        </div>
      )}

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-slate-900">Department-Wise Today</h3>
            <span className="text-xs text-slate-500">Active vs Present</span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.departmentStats} margin={{ top: 5, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="code" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip
                  contentStyle={{
                    fontSize: '12px',
                    borderRadius: '6px',
                    border: '1px solid #e2e8f0',
                  }}
                />
                <Bar dataKey="totalStudents" name="Total Active" fill="#CBD5E1" radius={[3, 3, 0, 0]} />
                <Bar dataKey="presentToday" name="Present Today" fill="#0F2342" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-slate-900">Monthly Attendance Trend</h3>
            <span className="text-xs text-slate-500">Percentage (%)</span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.monthlyTrends} margin={{ top: 5, right: 12, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip
                  contentStyle={{
                    fontSize: '12px',
                    borderRadius: '6px',
                    border: '1px solid #e2e8f0',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="percentage"
                  name="Attendance %"
                  stroke="#1D4ED8"
                  strokeWidth={2}
                  dot={{ r: 3, fill: '#0F2342' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Three Data Lists */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Recent Registrations */}
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Recent Registrations</h3>
            <button
              type="button"
              onClick={() => onNavigate('/admin/students')}
              className="text-xs font-medium text-[#0F2342] hover:underline cursor-pointer"
            >
              View all
            </button>
          </div>
          {data.recentRegistrations.length === 0 ? (
            <p className="px-4 py-8 text-xs text-slate-500 text-center">No students registered yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.recentRegistrations.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => onOpenStudent(s.id)}
                    className="w-full px-4 py-2.5 flex items-center gap-3 hover:bg-slate-50 text-left transition-colors cursor-pointer"
                  >
                    <AvatarBox name={s.fullName} photoUrl={s.photoUrl} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-slate-900 truncate">{s.fullName}</p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {s.rollNumber} · {s.departmentCode} · {s.year}
                      </p>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Recent Barcode Scans */}
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Recent Barcode Scans</h3>
            <button
              type="button"
              onClick={() => onNavigate('/admin/scan-attendance')}
              className="text-xs font-medium text-[#0F2342] hover:underline cursor-pointer"
            >
              Open scanner
            </button>
          </div>
          {data.recentScans.length === 0 ? (
            <p className="px-4 py-8 text-xs text-slate-500 text-center">No scans logged yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.recentScans.map((scan) => (
                <li key={scan.id} className="px-4 py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 truncate">
                      {scan.studentName || scan.barcodeValue}
                    </p>
                    <p className="text-[11px] text-slate-500 font-mono tabular-nums truncate">
                      {scan.rollNumber || scan.failureReason || 'Unrecognized'}
                    </p>
                  </div>
                  <span
                    className={`font-semibold whitespace-nowrap shrink-0 ${
                      scan.result === 'SUCCESS'
                        ? 'text-emerald-700'
                        : scan.result === 'DUPLICATE'
                        ? 'text-amber-700'
                        : 'text-red-700'
                    }`}
                  >
                    {scan.result === 'SUCCESS'
                      ? 'Present'
                      : scan.result === 'DUPLICATE'
                      ? 'Duplicate'
                      : 'Rejected'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Recent Attendance Records */}
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Recent Attendance</h3>
            <button
              type="button"
              onClick={() => onNavigate('/admin/attendance')}
              className="text-xs font-medium text-[#0F2342] hover:underline cursor-pointer"
            >
              Manage
            </button>
          </div>
          {data.recentAttendance.length === 0 ? (
            <p className="px-4 py-8 text-xs text-slate-500 text-center">No attendance records yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.recentAttendance.map((att) => (
                <li key={att.id} className="px-4 py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 truncate">{att.studentName}</p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {att.rollNumber} · {att.attendanceDate} · {att.sessionName}
                    </p>
                  </div>
                  <span
                    className={`font-semibold whitespace-nowrap shrink-0 ${
                      att.status === 'PRESENT' ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {att.status === 'PRESENT' ? 'Present' : 'Absent'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
