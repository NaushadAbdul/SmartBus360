export const COLLEGE_TIMEZONE = 'Asia/Kolkata';

/**
 * Returns official YYYY-MM-DD date in Asia/Kolkata timezone.
 */
export function getISTDateString(date: Date = new Date()): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: COLLEGE_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(date);
}

/**
 * Returns formatted HH:mm:ss time in Asia/Kolkata timezone.
 */
export function getISTTimeString(date: Date = new Date()): string {
  const formatter = new Intl.DateTimeFormat('en-IN', {
    timeZone: COLLEGE_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
  return formatter.format(date);
}

/**
 * Returns current year number in Asia/Kolkata timezone.
 */
export function getISTYear(date: Date = new Date()): number {
  return Number(getISTDateString(date).slice(0, 4));
}

export function getDaysInMonth(year: number, monthIndex0: number): number {
  return new Date(Date.UTC(year, monthIndex0 + 1, 0)).getUTCDate();
}

export function getWeekdayUTC(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatReadableDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  return `${pad2(d)} ${MONTH_NAMES[m - 1]?.slice(0, 3) ?? ''} ${y}`;
}
