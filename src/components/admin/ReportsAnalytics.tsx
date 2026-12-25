import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, FileSpreadsheet } from 'lucide-react';
import { authFetch } from '../../lib/firebase';
import { exportStudentsReportExcel, exportStudentsReportPDF } from '../../lib/exports';
import type { MetaBundle } from '../../types';

interface ReportData {
  yearLabel: string;
  minAttendancePct: number;
  departmentReport: Array<{
    code: string;
    name: string;
    students: number;
    present: number;
    absent: number;
    percentage: number;
  }>;
  yearReport: Array<{
    year: string;
    students: number;
    present: number;
    absent: number;
    percentage: number;
  }>;
  sectionReport: Array<{
    key: string;
    departmentCode: string;
    year: string;
    section: string;
    students: number;
    present: number;
    absent: number;
    percentage: number;
  }>;
  monthlySummary: Array<{
    month: string;
    shortMonth: string;
    present: number;
    absent: number;
    percentage: number;
  }>;
  lowAttendanceStudents: Array<{
    id: string;
    studentId: string;
    fullName: string;
    rollNumber: string;
    departmentCode: string;
    year: string;
    section: string;
    totalPresent: number;
    totalAbsent: number;
    percentage: number;
  }>;
  studentSummaries: Array<{
    id: string;
    studentId: string;
    fullName: string;
    rollNumber: string;
    departmentCode: string;
    year: string;
    section: string;
    totalPresent: number;
    totalAbsent: number;
    percentage: number;
  }>;
}

interface ReportsAnalyticsProps {
  meta: MetaBundle;
}

export function ReportsAnalytics({ meta }: ReportsAnalyticsProps) {
  const [yearLabel, setYearLabel] = useState(
    meta.academicYears.find((y) => y.isCurrent)?.label ?? '2026',
  );
  const [report, setReport] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const res = await authFetch(`/api/admin/reports?year=${encodeURIComponent(yearLabel)}`);
        if (res.ok) {
          const json = (await res.json()) as ReportData;
          setReport(json);
        }
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [yearLabel]);

  if (loading || !report) {
    return <div className="h-72 bg-white border border-slate-200 rounded-lg animate-pulse" />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Reports &amp; Analytics</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Department, year, section, and low-attendance summaries (threshold: {report.minAttendancePct}%)
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={yearLabel}
            onChange={(e) => setYearLabel(e.target.value)}
            className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-md"
          >
            {meta.academicYears.map((ay) => (
              <option key={ay.id} value={ay.label}>Year {ay.label}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={() =>
              exportStudentsReportPDF(
                `${meta.settings.collegeName} — Attendance Report (${report.yearLabel})`,
                report.studentSummaries,
                `College_Attendance_Report_${report.yearLabel}`,
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#0F2342] rounded-md cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export PDF
          </button>
          <button
            type="button"
            onClick={() =>
              void exportStudentsReportExcel(
                `${meta.settings.collegeName} — Attendance Report (${report.yearLabel})`,
                report.studentSummaries,
                `College_Attendance_Report_${report.yearLabel}`,
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
            Export Excel
          </button>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">Department Attendance %</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={report.departmentReport} margin={{ top: 5, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="code" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip />
                <Bar dataKey="percentage" name="Attendance %" fill="#0F2342" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">Monthly Present vs Absent</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={report.monthlySummary} margin={{ top: 5, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="shortMonth" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip />
                <Bar dataKey="present" name="Present" fill="#15803D" radius={[3, 3, 0, 0]} />
                <Bar dataKey="absent" name="Absent" fill="#DC2626" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Low Attendance Alert List */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">
            Low Attendance Students (&lt; {report.minAttendancePct}%)
          </h3>
          <span className="text-xs font-mono text-slate-500 tabular-nums">
            {report.lowAttendanceStudents.length} flagged
          </span>
        </div>
        {report.lowAttendanceStudents.length === 0 ? (
          <p className="p-8 text-center text-xs text-slate-500">
            No active students currently fall below the {report.minAttendancePct}% threshold.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Student</th>
                  <th className="px-4 py-2.5 font-semibold">Roll No</th>
                  <th className="px-4 py-2.5 font-semibold">Dept / Year / Sec</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Present</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Absent</th>
                  <th className="px-4 py-2.5 font-semibold text-right">%</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.lowAttendanceStudents.map((s) => (
                  <tr key={s.id}>
                    <td className="px-4 py-2.5 font-semibold text-slate-900">{s.fullName}</td>
                    <td className="px-4 py-2.5 font-mono tabular-nums text-slate-700">{s.rollNumber}</td>
                    <td className="px-4 py-2.5 text-slate-600">
                      {s.departmentCode} · {s.year} · Sec {s.section}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-emerald-700">{s.totalPresent}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-red-700">{s.totalAbsent}</td>
                    <td className="px-4 py-2.5 text-right font-mono font-bold tabular-nums text-red-700">
                      {s.percentage.toFixed(1)}%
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
