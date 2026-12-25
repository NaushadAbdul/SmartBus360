import { useState } from 'react';
import { ClipboardCheck, Download, FileSpreadsheet, Printer, X } from 'lucide-react';
import { exportRegisterExcel, exportRegisterPDF } from '../lib/exports';
import type {
  AcademicYear,
  AttendanceSession,
  CollegeSettings,
  DigitalRegisterData,
  RegisterCellCode,
} from '../types';

export type RegisterEditAction = 'PRESENT' | 'ABSENT' | 'CLEAR';

interface CollegeAttendanceRegisterProps {
  register: DigitalRegisterData;
  settings: CollegeSettings;
  academicYears?: AcademicYear[];
  sessions?: AttendanceSession[];
  selectedYear?: string;
  selectedSessionId?: string;
  onYearChange?: (year: string) => void;
  onSessionChange?: (sessionId: string) => void;
  loading?: boolean;
  editable?: boolean;
  onToggleCell?: (
    dateStr: string,
    currentCode: RegisterCellCode,
    nextAction: RegisterEditAction,
  ) => Promise<void>;
}

const DAY_NUMBERS = Array.from({ length: 31 }, (_, i) => i + 1);

function getCellClass(code: RegisterCellCode): string {
  switch (code) {
    case 'P':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200 font-bold';
    case 'A':
      return 'bg-red-50 text-red-700 border-red-200 font-bold';
    case 'NA':
      return 'bg-slate-50/60 text-transparent border-slate-100';
    default:
      return 'bg-white text-slate-400 border-slate-200/90';
  }
}

function formatDateKey(year: number, monthIndex: number, dayIndex: number): string {
  const mm = String(monthIndex + 1).padStart(2, '0');
  const dd = String(dayIndex + 1).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

export function CollegeAttendanceRegister({
  register,
  settings,
  academicYears = [],
  sessions = [],
  selectedYear,
  selectedSessionId,
  onYearChange,
  onSessionChange,
  loading = false,
  editable = false,
  onToggleCell,
}: CollegeAttendanceRegisterProps) {
  const [viewMode, setViewMode] = useState<'ANNUAL' | 'MONTHLY'>('ANNUAL');
  const [focusMonthIdx, setFocusMonthIdx] = useState<number>(() => {
    const m = Number(register.generatedAtDate.slice(5, 7)) - 1;
    return m >= 0 && m < 12 ? m : 0;
  });
  const [exporting, setExporting] = useState<'pdf' | 'xlsx' | null>(null);
  const [activeCell, setActiveCell] = useState<{
    dateStr: string;
    label: string;
    code: RegisterCellCode;
  } | null>(null);
  const [savingCell, setSavingCell] = useState(false);

  const canEditCells = editable && Boolean(onToggleCell);

  const applyCellAction = async (nextAction: RegisterEditAction) => {
    if (!activeCell || !onToggleCell || savingCell) return;
    setSavingCell(true);
    try {
      await onToggleCell(activeCell.dateStr, activeCell.code, nextAction);
      setActiveCell(null);
    } finally {
      setSavingCell(false);
    }
  };

  const handlePDF = async () => {
    setExporting('pdf');
    try {
      await exportRegisterPDF(register, settings);
    } finally {
      setExporting(null);
    }
  };

  const handleExcel = async () => {
    setExporting('xlsx');
    try {
      await exportRegisterExcel(register, settings);
    } finally {
      setExporting(null);
    }
  };

  const displayedMonths =
    viewMode === 'ANNUAL' ? register.months : [register.months[focusMonthIdx]].filter(Boolean);

  return (
    <div className="space-y-4">
      {/* Interactive Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex flex-wrap items-center gap-2">
          {/* View Mode Segmented Control */}
          <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg border border-slate-200">
            <button
              type="button"
              onClick={() => setViewMode('ANNUAL')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                viewMode === 'ANNUAL'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Annual View
            </button>
            <button
              type="button"
              onClick={() => setViewMode('MONTHLY')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                viewMode === 'MONTHLY'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Monthly Focus
            </button>
          </div>

          {viewMode === 'MONTHLY' && (
            <select
              value={focusMonthIdx}
              onChange={(e) => setFocusMonthIdx(Number(e.target.value))}
              aria-label="Select Month"
              className="px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F2342]/20"
            >
              {register.months.map((m) => (
                <option key={m.monthIndex} value={m.monthIndex}>
                  {m.monthName}
                </option>
              ))}
            </select>
          )}

          {academicYears.length > 0 && onYearChange && (
            <select
              value={selectedYear ?? register.academicYearLabel}
              onChange={(e) => onYearChange(e.target.value)}
              aria-label="Academic Year"
              className="px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F2342]/20"
            >
              {academicYears.map((ay) => (
                <option key={ay.id} value={ay.label}>
                  Academic Year {ay.label}
                </option>
              ))}
            </select>
          )}

          {sessions.length > 0 && onSessionChange && (
            <select
              value={selectedSessionId ?? 'ALL'}
              onChange={(e) => onSessionChange(e.target.value)}
              aria-label="Attendance Session"
              className="px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F2342]/20"
            >
              <option value="ALL">All Active Sessions</option>
              {sessions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Export Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handlePDF}
            disabled={exporting !== null}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0F2342] rounded-md hover:bg-[#17345E] transition-colors disabled:opacity-60 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            {exporting === 'pdf' ? 'Generating...' : 'Download PDF'}
          </button>
          <button
            type="button"
            onClick={handleExcel}
            disabled={exporting !== null}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors disabled:opacity-60 whitespace-nowrap cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
            {exporting === 'xlsx' ? 'Exporting...' : 'Download Excel'}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Print
          </button>
        </div>
      </div>

      {/* Main Register Sheet — Recreates Reference Layout */}
      <div
        className={`bg-white border border-slate-300 rounded-lg overflow-hidden shadow-xs print-only-full transition-opacity ${
          loading ? 'opacity-60' : 'opacity-100'
        }`}
      >
        {/* Dark Blue Title Header */}
        <div className="bg-[#0F2342] px-6 py-5 text-white flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs text-blue-100 tracking-wide">
              College Record &amp; Planner · {settings.collegeName}
            </p>
            <h2 className="mt-1 text-xl sm:text-2xl font-bold tracking-tight leading-tight">
              COLLEGE ATTENDANCE REGISTER
            </h2>
            <p className="mt-1 text-xs text-blue-200">
              Academic Year {register.academicYearLabel} · {register.sessionLabel}
            </p>
          </div>
          <div className="hidden sm:flex items-center justify-center w-14 h-14 rounded-lg bg-white/10 border border-white/20 shrink-0">
            <ClipboardCheck className="w-8 h-8 text-blue-100" strokeWidth={1.75} />
          </div>
        </div>

        {/* Student Information Section */}
        <div className="px-6 py-4 border-b border-slate-200 bg-slate-50/70">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-3 text-sm">
            <div className="flex items-baseline gap-2.5 border-b border-slate-300 pb-1">
              <span className="text-xs font-bold text-[#0F2342] tracking-wide whitespace-nowrap shrink-0">
                STUDENT NAME:
              </span>
              <span className="font-semibold text-slate-900 truncate">
                {register.student.fullName}
              </span>
            </div>
            <div className="flex items-baseline gap-2.5 border-b border-slate-300 pb-1">
              <span className="text-xs font-bold text-[#0F2342] tracking-wide whitespace-nowrap shrink-0">
                BRANCH:
              </span>
              <span className="font-semibold text-slate-900 truncate">
                {register.student.branch} ({register.student.branchCode})
              </span>
            </div>
            <div className="flex items-baseline gap-2.5 border-b border-slate-300 pb-1">
              <span className="text-xs font-bold text-[#0F2342] tracking-wide whitespace-nowrap shrink-0">
                YEAR:
              </span>
              <span className="font-semibold text-slate-900 truncate">
                {register.student.year} · Section {register.student.section}
              </span>
            </div>
            <div className="flex items-baseline gap-2.5 border-b border-slate-300 pb-1">
              <span className="text-xs font-bold text-[#0F2342] tracking-wide whitespace-nowrap shrink-0">
                ROLL NUMBER:
              </span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums truncate">
                {register.student.rollNumber}
              </span>
            </div>
          </div>
        </div>

        {/* Admin Quick-Edit Control Bar */}
        {canEditCells && activeCell && (
          <div className="px-6 py-2.5 border-b border-slate-200 bg-blue-50/70 flex flex-wrap items-center justify-between gap-3 no-print">
            <div className="text-xs text-slate-800">
              <span className="font-semibold text-[#0F2342]">Update Attendance</span>
              <span className="mx-2 text-slate-400">·</span>
              <span className="font-mono font-semibold tabular-nums">{activeCell.dateStr}</span>
              <span className="ml-2 text-slate-600">({activeCell.label})</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={savingCell}
                onClick={() => void applyCellAction('PRESENT')}
                className={`px-3 py-1.5 text-xs font-bold rounded-md border transition-colors cursor-pointer disabled:opacity-50 ${
                  activeCell.code === 'P'
                    ? 'bg-emerald-600 text-white border-emerald-700'
                    : 'bg-emerald-50 text-emerald-700 border-emerald-300 hover:bg-emerald-100'
                }`}
              >
                P · Present
              </button>
              <button
                type="button"
                disabled={savingCell}
                onClick={() => void applyCellAction('ABSENT')}
                className={`px-3 py-1.5 text-xs font-bold rounded-md border transition-colors cursor-pointer disabled:opacity-50 ${
                  activeCell.code === 'A'
                    ? 'bg-red-600 text-white border-red-700'
                    : 'bg-red-50 text-red-700 border-red-300 hover:bg-red-100'
                }`}
              >
                A · Absent
              </button>
              <button
                type="button"
                disabled={savingCell}
                onClick={() => void applyCellAction('CLEAR')}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50"
              >
                Clear
              </button>
              <button
                type="button"
                aria-label="Close editor"
                disabled={savingCell}
                onClick={() => setActiveCell(null)}
                className="p-1 text-slate-500 hover:text-slate-800 rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Horizontal 12-Month × 31-Day Attendance Table */}
        <div className="p-3 sm:p-4 overflow-x-auto">
          <table className="w-full border-collapse min-w-[980px] text-xs">
            <thead>
              <tr className="bg-slate-200/80 text-[#0F2342]">
                <th
                  rowSpan={2}
                  className="sticky left-0 z-10 bg-slate-200 border border-slate-300 px-3 py-2 text-left font-bold tracking-wide w-[128px] min-w-[128px]"
                >
                  MONTH
                </th>
                <th
                  colSpan={31}
                  className="border border-slate-300 px-1 py-1 text-center font-bold tracking-wider"
                >
                  DAYS
                </th>
                <th
                  rowSpan={2}
                  className="border border-slate-300 px-2 py-2 text-center font-bold w-[60px] min-w-[60px] whitespace-nowrap"
                >
                  TOTAL P
                </th>
                <th
                  rowSpan={2}
                  className="border border-slate-300 px-2 py-2 text-center font-bold w-[60px] min-w-[60px] whitespace-nowrap"
                >
                  TOTAL A
                </th>
                <th
                  rowSpan={2}
                  className="border border-slate-300 px-2 py-2 text-center font-bold w-[60px] min-w-[60px] whitespace-nowrap"
                >
                  %
                </th>
              </tr>
              <tr className="bg-slate-100 text-slate-700">
                {DAY_NUMBERS.map((d) => (
                  <th
                    key={d}
                    className="border border-slate-300 py-1 text-center font-mono text-[10px] font-semibold tabular-nums w-[26px] min-w-[26px]"
                  >
                    {d}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {displayedMonths.map((m) => (
                <tr key={m.monthName} className="hover:bg-slate-50/60 transition-colors">
                  <td className="sticky left-0 z-10 bg-slate-50 border border-slate-300 px-3 py-1.5 font-semibold text-slate-800 whitespace-nowrap">
                    {m.monthName}
                  </td>
                  {m.days.map((cell, dayIdx) => {
                    const dateStr = formatDateKey(register.yearNumber, m.monthIndex, dayIdx);
                    const isEditableCell = canEditCells && cell !== 'NA';
                    const isSelected = activeCell?.dateStr === dateStr;
                    return (
                      <td
                        key={dayIdx}
                        title={
                          isEditableCell
                            ? `${m.dayTitles[dayIdx]} · Click to edit`
                            : m.dayTitles[dayIdx]
                        }
                        className="border border-slate-200 p-[2px] text-center align-middle"
                      >
                        {isEditableCell ? (
                          <button
                            type="button"
                            onClick={() =>
                              setActiveCell({
                                dateStr,
                                label: `${m.monthName} ${dayIdx + 1}, ${register.yearNumber}`,
                                code: cell,
                              })
                            }
                            aria-label={`${dateStr}: ${cell || 'Blank'}`}
                            className={`w-[22px] h-[22px] mx-auto rounded-[3px] border flex items-center justify-center text-[10px] leading-none select-none cursor-pointer transition-all hover:ring-1 hover:ring-[#0F2342]/60 ${
                              isSelected ? 'ring-2 ring-[#0F2342] ring-offset-1' : ''
                            } ${getCellClass(cell)}`}
                          >
                            {cell}
                          </button>
                        ) : (
                          <div
                            className={`w-[22px] h-[22px] mx-auto rounded-[3px] border flex items-center justify-center text-[10px] leading-none select-none ${getCellClass(
                              cell,
                            )}`}
                          >
                            {cell === 'NA' ? '' : cell}
                          </div>
                        )}
                      </td>
                    );
                  })}
                  <td className="border border-slate-300 px-2 py-1.5 text-center font-mono font-semibold text-emerald-700 tabular-nums bg-emerald-50/30">
                    {m.totalP}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 text-center font-mono font-semibold text-red-700 tabular-nums bg-red-50/30">
                    {m.totalA}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 text-center font-mono font-semibold text-slate-900 tabular-nums">
                    {m.percentage.toFixed(1)}%
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-slate-100 text-[#0F2342] font-bold">
                <td
                  colSpan={32}
                  className="sticky left-0 z-10 bg-slate-100 border border-slate-300 px-3 py-2.5 text-left text-xs tracking-wide"
                >
                  Total / Annual Summary
                  <span className="ml-3 font-normal text-slate-600">
                    Working Days Counted: <span className="font-mono font-semibold text-slate-900 tabular-nums">{register.annualSummary.workingDays}</span>
                  </span>
                </td>
                <td className="border border-slate-300 px-2 py-2.5 text-center font-mono text-emerald-800 tabular-nums bg-emerald-50">
                  {register.annualSummary.totalP}
                </td>
                <td className="border border-slate-300 px-2 py-2.5 text-center font-mono text-red-800 tabular-nums bg-red-50">
                  {register.annualSummary.totalA}
                </td>
                <td className="border border-slate-300 px-2 py-2.5 text-center font-mono text-[#0F2342] tabular-nums bg-blue-50">
                  {register.annualSummary.percentage.toFixed(1)}%
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Footer Legend */}
        <div className="px-6 py-3 border-t border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
          <span>
            {canEditCells ? (
              <span>Click any date cell to update P / A</span>
            ) : (
              <span>
                As of <span className="font-mono tabular-nums">{register.generatedAtDate}</span>
              </span>
            )}
          </span>
          <div className="flex flex-wrap items-center gap-4 font-medium">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 h-4 rounded-[3px] bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold text-[10px] inline-flex items-center justify-center">
                P
              </span>
              Present
            </span>
            <span className="text-slate-300">|</span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 h-4 rounded-[3px] bg-red-50 border border-red-200 text-red-700 font-bold text-[10px] inline-flex items-center justify-center">
                A
              </span>
              Absent
            </span>
          </div>
        </div>
      </div>

      {/* Monthly Focus Daily Detail Breakdown */}
      {viewMode === 'MONTHLY' && displayedMonths[0] && (
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <h3 className="text-sm font-semibold text-slate-900">
            {displayedMonths[0].monthName} {register.yearNumber} Summary
          </h3>
          <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
            <div>
              <p className="text-xs text-slate-500">Present Days</p>
              <p className="text-xl font-bold font-mono text-emerald-700 tabular-nums mt-0.5">
                {displayedMonths[0].totalP}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Absent Days</p>
              <p className="text-xl font-bold font-mono text-red-700 tabular-nums mt-0.5">
                {displayedMonths[0].totalA}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Working Days</p>
              <p className="text-xl font-bold font-mono text-slate-900 tabular-nums mt-0.5">
                {displayedMonths[0].workingDays}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Attendance %</p>
              <p className="text-xl font-bold font-mono text-[#0F2342] tabular-nums mt-0.5">
                {displayedMonths[0].percentage.toFixed(1)}%
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
