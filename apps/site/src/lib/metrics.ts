import { l } from '@site-data/i18n';
import type { Localized } from '@site-data/i18n';

export interface DayPoint {
  readonly day: string;
  readonly downloads: number;
}

export interface PackageDownloads {
  readonly name: string;
  readonly created: string;
  readonly total: number;
  readonly daily: readonly DayPoint[];
}

export interface DownloadsData {
  readonly updatedAt: string;
  readonly through: string;
  readonly source: string;
  readonly historyDays: number;
  readonly packages: readonly PackageDownloads[];
}

export interface MetricStat {
  readonly value: number;
  readonly label: Localized;
  readonly condition: Localized;
}

export interface PackageRow {
  readonly name: string;
  readonly total: number;
  readonly last: number;
  readonly month: number;
}

export interface MetricsSummary {
  readonly stats: readonly MetricStat[];
  readonly dailyList: readonly DayPoint[];
  readonly dailyMax: number;
  readonly rows: readonly PackageRow[];
  readonly updated: string;
  readonly historySince: string;
  readonly through: string;
  readonly historyDays: number;
}

function fail(field: string, expected: string): never {
  throw new Error(`Invalid downloads data: ${field} must be ${expected}`);
}

function recordOf(value: unknown, field: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) fail(field, 'an object');
  return value as Record<string, unknown>;
}

function stringField(source: Record<string, unknown>, key: string, field: string): string {
  const value = source[key];
  if (typeof value !== 'string') fail(field, 'a string');
  return value;
}

function numberField(source: Record<string, unknown>, key: string, field: string): number {
  const value = source[key];
  if (typeof value !== 'number' || !Number.isFinite(value)) fail(field, 'a finite number');
  return value;
}

function parseDayPoint(value: unknown, field: string): DayPoint {
  const point = recordOf(value, field);
  return {
    day: stringField(point, 'day', `${field}.day`),
    downloads: numberField(point, 'downloads', `${field}.downloads`),
  };
}

function parsePackage(value: unknown, field: string): PackageDownloads {
  const pkg = recordOf(value, field);
  const daily = pkg['daily'];
  if (!Array.isArray(daily)) fail(`${field}.daily`, 'an array');
  return {
    name: stringField(pkg, 'name', `${field}.name`),
    created: stringField(pkg, 'created', `${field}.created`),
    total: numberField(pkg, 'total', `${field}.total`),
    daily: daily.map((point, index) => parseDayPoint(point, `${field}.daily[${index}]`)),
  };
}

/** Validate the versioned downloads JSON field by field; a shape change fails here with the offending field. */
export function parseDownloadsData(value: unknown): DownloadsData {
  const data = recordOf(value, 'downloads');
  const packages = data['packages'];
  if (!Array.isArray(packages)) fail('packages', 'an array');
  return {
    updatedAt: stringField(data, 'updatedAt', 'updatedAt'),
    through: stringField(data, 'through', 'through'),
    source: stringField(data, 'source', 'source'),
    historyDays: numberField(data, 'historyDays', 'historyDays'),
    packages: packages.map((pkg, index) => parsePackage(pkg, `packages[${index}]`)),
  };
}

function shiftDay(day: string, delta: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + delta);
  return date.toISOString().slice(0, 10);
}

function sumWindow(pkg: PackageDownloads, through: string, days: number): number {
  const start = shiftDay(through, -(days - 1));
  return pkg.daily.reduce((sum, point) => (point.day >= start && point.day <= through ? sum + point.downloads : sum), 0);
}

/** Sums, windows and rows for the metrics page, computed from the validated downloads data. */
export function buildMetrics(data: DownloadsData): MetricsSummary {
  const totalAll = data.packages.reduce((sum, pkg) => sum + pkg.total, 0);
  const total30 = data.packages.reduce((sum, pkg) => sum + sumWindow(pkg, data.through, 30), 0);
  const lastDay = data.packages.reduce((sum, pkg) => sum + sumWindow(pkg, data.through, 1), 0);

  const siteDays = [...data.packages.reduce((days, pkg) => {
    for (const point of pkg.daily) days.set(point.day, (days.get(point.day) ?? 0) + point.downloads);
    return days;
  }, new Map<string, number>()).entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, count]) => ({ day, downloads: count }));

  const dailyList = [...siteDays.slice(-14)].reverse();
  const dailyMax = Math.max(1, ...dailyList.map((point) => point.downloads));

  const rows = data.packages
    .map((pkg) => ({
      name: pkg.name,
      total: pkg.total,
      last: sumWindow(pkg, data.through, 1),
      month: sumWindow(pkg, data.through, 30),
    }))
    .sort((a, b) => b.total - a.total);

  return {
    stats: [
      { value: totalAll, label: l('All-time downloads', 'Downloads históricos'), condition: l('Sum across every package', 'Soma de todos os pacotes') },
      { value: total30, label: l('Last 30 days', 'Últimos 30 dias'), condition: l('Rolling window', 'Janela móvel') },
      { value: lastDay, label: l('Last day', 'Último dia'), condition: { en: data.through, pt: data.through } },
    ],
    dailyList,
    dailyMax,
    rows,
    updated: `${data.updatedAt.replace('T', ' ').slice(0, 16)} UTC`,
    historySince: data.packages.map((pkg) => pkg.created).sort()[0] ?? data.through,
    through: data.through,
    historyDays: data.historyDays,
  };
}
