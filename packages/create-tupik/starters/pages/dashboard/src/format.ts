// Formatting shared by server and islands. UTC dates keep server and browser output identical (no hydration drift).
const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const day = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const shortDay = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

export function formatMoney(amount: number): string {
  return money.format(amount);
}

/** "Mar 5, 2026" from an ISO date (YYYY-MM-DD). */
export function formatDate(iso: string): string {
  return day.format(new Date(iso + 'T00:00:00Z'));
}

/** "Mar 5" from an ISO date. */
export function formatShortDate(iso: string): string {
  return shortDay.format(new Date(iso + 'T00:00:00Z'));
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter((part) => part !== '')
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
}
