// Dates are ISO days (`2026-12-22`), with no time and no time zone: all the arithmetic is in UTC, so a day never moves.

const DAY = 86_400_000;

const toUtc = (iso: string): number => Date.parse(`${iso}T00:00:00Z`);
const toIso = (time: number): string => new Date(time).toISOString().slice(0, 10);

/** Whether a text is a real day written as `YYYY-MM-DD` (`2026-02-30` is not). */
export function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = toUtc(value);
  return !Number.isNaN(time) && toIso(time) === value;
}

/** Today in the time zone of the person. */
export function todayIso(now: Date = new Date()): string {
  return toIso(now.getTime() - now.getTimezoneOffset() * 60_000);
}

export function addDays(iso: string, days: number): string {
  return toIso(toUtc(iso) + days * DAY);
}

/** Moves whole months. A day the target month does not have becomes its last day. */
export function addMonths(iso: string, months: number): string {
  const [year = 0, month = 1, day = 1] = iso.split('-').map(Number);
  const last = new Date(Date.UTC(year, month + months, 0)).getUTCDate();
  return toIso(Date.UTC(year, month - 1 + months, Math.min(day, last)));
}

/** Day of the week, 0 (Sunday) to 6. */
export function weekday(iso: string): number {
  return new Date(toUtc(iso)).getUTCDay();
}

export function clampDate(iso: string, min?: string, max?: string): string {
  if (min !== undefined && iso < min) return min;
  if (max !== undefined && iso > max) return max;
  return iso;
}

/** The weeks of a month, 7 cells each. A cell of another month is `null`. */
export function monthGrid(iso: string, weekStart = 0): (string | null)[][] {
  const month = iso.slice(0, 7);
  const first = `${month}-01`;
  let day = addDays(first, -((weekday(first) - weekStart + 7) % 7));
  const weeks: (string | null)[][] = [];
  do {
    const week: (string | null)[] = [];
    for (let i = 0; i < 7; i++) {
      week.push(day.startsWith(month) ? day : null);
      day = addDays(day, 1);
    }
    weeks.push(week);
  } while (day.startsWith(month));
  return weeks;
}

// Building a formatter is slow in Hermes, and a calendar formats about 40 days: each one is built once.
const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterOf(locale: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = `${locale} ${JSON.stringify(options)}`;
  let formatter = formatters.get(key);
  if (formatter === undefined) {
    formatter = new Intl.DateTimeFormat(locale, { timeZone: 'UTC', ...options });
    formatters.set(key, formatter);
  }
  return formatter;
}

/** Formats a day. A JavaScript engine without `Intl`, or a locale it does not know, gets the ISO text. */
export function formatDate(iso: string, locale: string, options: Intl.DateTimeFormatOptions): string {
  try {
    return formatterOf(locale, options).format(new Date(toUtc(iso)));
  } catch {
    return iso;
  }
}
