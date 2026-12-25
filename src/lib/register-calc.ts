import { MONTH_NAMES, getDaysInMonth, getISTDateString, getWeekdayUTC, pad2 } from './timezone.ts';

export type RegisterCellCode = 'P' | 'A' | '' | 'NA';

export interface RegisterMonthRow {
  monthIndex: number; // 0..11
  monthName: string;
  days: RegisterCellCode[]; // length 31
  dayTitles: string[]; // tooltip labels per day
  totalP: number;
  totalA: number;
  workingDays: number;
  percentage: number;
}

export interface DigitalRegisterData {
  academicYearLabel: string;
  yearNumber: number;
  sessionLabel: string;
  student: {
    id: string;
    studentId: string;
    fullName: string;
    rollNumber: string;
    branch: string;
    branchCode: string;
    year: string;
    semester: string;
    section: string;
    email: string;
    photoUrl: string | null;
    status: string;
  };
  months: RegisterMonthRow[];
  annualSummary: {
    totalP: number;
    totalA: number;
    workingDays: number;
    percentage: number;
  };
  generatedAtDate: string;
}

interface CalendarOverride {
  calendarDate: string;
  dayType: string;
  title: string;
  isFinalized: boolean;
}

interface AttendanceEntry {
  attendanceDate: string;
  status: 'PRESENT' | 'ABSENT';
}

export function buildDigitalRegister(params: {
  academicYearLabel: string;
  startDate: string;
  endDate: string;
  weeklyHolidayDays: number[];
  calendarEntries: CalendarOverride[];
  attendanceEntries: AttendanceEntry[];
  sessionLabel: string;
  enrolledDateIST?: string;
  student: DigitalRegisterData['student'];
}): DigitalRegisterData {
  const {
    academicYearLabel,
    startDate,
    endDate,
    weeklyHolidayDays,
    calendarEntries,
    attendanceEntries,
    sessionLabel,
    enrolledDateIST,
    student,
  } = params;

  const yearMatch = academicYearLabel.match(/\d{4}/);
  const yearNumber = yearMatch ? Number(yearMatch[0]) : Number(startDate.slice(0, 4)) || 2026;
  const todayIST = getISTDateString();

  const calendarMap = new Map<string, CalendarOverride>();
  for (const entry of calendarEntries) {
    calendarMap.set(entry.calendarDate, entry);
  }

  // Group attendance per date (if multiple sessions combined: PRESENT wins if any session present)
  const attendanceMap = new Map<string, 'PRESENT' | 'ABSENT'>();
  for (const row of attendanceEntries) {
    const existing = attendanceMap.get(row.attendanceDate);
    if (!existing || row.status === 'PRESENT') {
      attendanceMap.set(row.attendanceDate, row.status);
    }
  }

  let annualP = 0;
  let annualA = 0;
  let annualWorking = 0;

  const months: RegisterMonthRow[] = MONTH_NAMES.map((monthName, monthIndex) => {
    const dim = getDaysInMonth(yearNumber, monthIndex);
    const days: RegisterCellCode[] = [];
    const dayTitles: string[] = [];
    let totalP = 0;
    let totalA = 0;
    let workingDays = 0;

    for (let day = 1; day <= 31; day++) {
      if (day > dim) {
        days.push('NA');
        dayTitles.push('Not applicable');
        continue;
      }

      const dateStr = `${yearNumber}-${pad2(monthIndex + 1)}-${pad2(day)}`;
      const cal = calendarMap.get(dateStr);
      const weekday = getWeekdayUTC(dateStr);
      const isOutsideYear = dateStr < startDate || dateStr > endDate;
      const isWeeklyHoliday = weeklyHolidayDays.includes(weekday);
      const isExplicitHoliday =
        cal?.dayType === 'HOLIDAY' || cal?.dayType === 'PUBLIC_HOLIDAY';
      const isSpecialWorking = cal?.dayType === 'SPECIAL_WORKING';
      const isHoliday = isExplicitHoliday || (isWeeklyHoliday && !isSpecialWorking);

      if (isOutsideYear) {
        days.push('NA');
        dayTitles.push(`${dateStr} · Outside academic year`);
        continue;
      }

      // 1 & 2. Explicit records (barcode scan or admin control) always take priority
      const status = attendanceMap.get(dateStr);
      if (status === 'PRESENT') {
        days.push('P');
        dayTitles.push(`${dateStr} · Present`);
        totalP++;
        workingDays++;
        continue;
      }

      if (status === 'ABSENT') {
        days.push('A');
        dayTitles.push(`${dateStr} · Absent`);
        totalA++;
        workingDays++;
        continue;
      }

      // 3. Future dates stay blank
      if (dateStr > todayIST) {
        days.push('');
        dayTitles.push(`${dateStr}`);
        continue;
      }

      // 4. Holidays stay blank (never render H and never count as A)
      if (isHoliday) {
        days.push('');
        dayTitles.push(`${dateStr}`);
        continue;
      }

      // 5. Working dates from student enrollment through today (or finalized days) auto-show A
      if (cal?.isFinalized || (enrolledDateIST && dateStr >= enrolledDateIST)) {
        days.push('A');
        dayTitles.push(`${dateStr} · Absent (No scan recorded)`);
        totalA++;
        workingDays++;
        continue;
      }

      // 6. Dates before student enrolled stay blank unless explicitly marked by admin
      days.push('');
      dayTitles.push(`${dateStr}`);
    }

    const denom = totalP + totalA;
    const percentage = denom > 0 ? Math.round((totalP / denom) * 1000) / 10 : 0;
    annualP += totalP;
    annualA += totalA;
    annualWorking += workingDays;

    return {
      monthIndex,
      monthName,
      days,
      dayTitles,
      totalP,
      totalA,
      workingDays,
      percentage,
    };
  });

  const annualDenom = annualP + annualA;
  const annualPct = annualDenom > 0 ? Math.round((annualP / annualDenom) * 1000) / 10 : 0;

  return {
    academicYearLabel,
    yearNumber,
    sessionLabel,
    student,
    months,
    annualSummary: {
      totalP: annualP,
      totalA: annualA,
      workingDays: annualWorking,
      percentage: annualPct,
    },
    generatedAtDate: todayIST,
  };
}
