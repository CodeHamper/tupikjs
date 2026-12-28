// Dates are always YYYY-MM-DD texts, with the arithmetic in UTC: a change to daylight saving time skips and repeats no day.
// The same rules as the date field of @tupik/ui/js, which publishes only the script.

const utc = (iso: string): Date => new Date(`${iso}T00:00:00Z`);
const isoOf = (date: Date): string => date.toISOString().slice(0, 10);

/** Today where the person is. */
export function today(): string {
  const now = new Date();
  return isoOf(new Date(now.getTime() - now.getTimezoneOffset() * 60_000));
}

export function addDays(iso: string, days: number): string {
  const date = utc(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return isoOf(date);
}

/** A day the other month does not have becomes its last one: January 31 and a month is February 28. */
export function addMonths(iso: string, months: number): string {
  const date = utc(iso);
  const day = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + months + 1, 0);
  date.setUTCDate(Math.min(day, date.getUTCDate()));
  return isoOf(date);
}

/** 0 is Sunday. */
export const weekday = (iso: string): number => utc(iso).getUTCDay();

/** The weeks of the month of `iso`, with seven places each; the ones outside the month are empty. */
export function monthGrid(iso: string, weekStart: number): readonly (readonly string[])[] {
  const month = iso.slice(0, 7);
  const first = `${month}-01`;
  const weeks: string[][] = [];
  for (let day = addDays(first, -((weekday(first) - weekStart + 7) % 7)); day < first || day.startsWith(month); day = addDays(day, 7)) {
    weeks.push(Array.from({ length: 7 }, (_, i) => addDays(day, i)).map((date) => (date.startsWith(month) ? date : '')));
  }
  return weeks;
}

/** An empty limit does not limit. */
export const clampDate = (iso: string, min: string, max: string): string => (min && iso < min ? min : max && iso > max ? max : iso);

const formats = new Map<string, Intl.DateTimeFormat>();
/** A calendar writes some 45 texts in each render, and a formatter is slow to create. */
export function formatDate(iso: string, lang: string, options: Intl.DateTimeFormatOptions): string {
  const key = `${lang} ${JSON.stringify(options)}`;
  let format = formats.get(key);
  if (!format) formats.set(key, (format = new Intl.DateTimeFormat(lang, { timeZone: 'UTC', ...options })));
  return format.format(utc(iso));
}
