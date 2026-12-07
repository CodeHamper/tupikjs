import { l } from '@site-data/i18n';
import type { Localized } from '@site-data/i18n';
import { packageFamilies, publicPackages } from '@site-data/packages';
import type { PackageFamily, PublicPackage } from '@site-data/packages';
import type { DayPoint, DownloadsData, PackageDownloads } from './downloads.js';

export interface DownloadsRow {
  readonly name: string;
  readonly last: number;
  readonly week: number;
  readonly month: number;
  readonly total: number;
  readonly sparkPoints: string;
}

export interface DownloadsGroup {
  readonly family: PackageFamily;
  readonly version: string;
  readonly rows: readonly DownloadsRow[];
  readonly pending: readonly PublicPackage[];
}

export interface DownloadsWindow {
  readonly key: 'last' | 'week' | 'month';
  readonly label: Localized;
}

export interface MetricStat {
  readonly value: number;
  readonly label: Localized;
  readonly condition: Localized | { readonly code: string };
}

export interface MetricsSummary {
  readonly stats: readonly MetricStat[];
  readonly dailyList: readonly DayPoint[];
  readonly dailyMax: number;
  readonly groups: readonly DownloadsGroup[];
  readonly visibleWindows: readonly DownloadsWindow[];
  readonly showSpark: boolean;
  readonly updated: string;
  readonly historySince: string;
  readonly through: string;
  readonly historyDays: number;
  readonly coveredDays: number;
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

/** Points for the 88x22 sparkline, proportional to the largest day in the last 30. */
function sparkPoints(pkg: PackageDownloads): string {
  const spark = pkg.daily.slice(-30);
  const max = Math.max(1, ...spark.map((point) => point.downloads));
  const width = 88;
  const height = 22;
  const pad = 2;
  return spark
    .map((point, index) => {
      const x = spark.length === 1 ? pad + (width - pad * 2) / 2 : pad + (index / (spark.length - 1)) * (width - pad * 2);
      const y = height - pad - (point.downloads / max) * (height - pad * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

/** Sums, windows, families and rows for the metrics page, computed from the validated downloads data. */
export function buildMetrics(data: DownloadsData): MetricsSummary {
  const siteByDay = new Map<string, number>();
  for (const pkg of data.packages) {
    for (const point of pkg.daily) siteByDay.set(point.day, (siteByDay.get(point.day) ?? 0) + point.downloads);
  }
  const siteDays = [...siteByDay.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, downloads]) => ({ day, downloads }));

  // The earliest package creation date is where all-time totals start; `historyDays` is the collector retention.
  const historySince = data.packages.map((pkg) => pkg.created).sort()[0] ?? data.through;
  // Windows larger than the collected history would just repeat the all-time total.
  const coveredDays = siteDays.length;

  const totalAll = data.packages.reduce((sum, pkg) => sum + pkg.total, 0);
  const total30 = data.packages.reduce((sum, pkg) => sum + sumWindow(pkg, data.through, 30), 0);
  const lastDay = data.packages.reduce((sum, pkg) => sum + sumWindow(pkg, data.through, 1), 0);

  const rows = data.packages
    .map((pkg) => ({
      name: pkg.name,
      last: sumWindow(pkg, data.through, 1),
      week: sumWindow(pkg, data.through, 7),
      month: sumWindow(pkg, data.through, 30),
      total: pkg.total,
      sparkPoints: sparkPoints(pkg),
    }))
    .sort((a, b) => b.total - a.total);

  const updated = `${data.updatedAt.replace('T', ' ').slice(0, 16)} UTC`;

  const stats: MetricStat[] = [
    {
      value: totalAll,
      label: l('All-time downloads', 'Downloads históricos'),
      condition: l('Sum across every package', 'Soma de todos os pacotes'),
    },
    {
      value: lastDay,
      label: l('Last day', 'Último dia'),
      condition: { code: data.through },
    },
  ];
  if (coveredDays >= 30) {
    stats.splice(1, 0, {
      value: total30,
      label: l('Last 30 days', 'Últimos 30 dias'),
      condition: l('Rolling window', 'Janela móvel'),
    });
  }

  /** Window columns: only the ones the collected history already covers. */
  const visibleWindows: readonly DownloadsWindow[] = (
    [
      { key: 'last', days: 1, label: l('Last day', 'Último dia') },
      { key: 'week', days: 7, label: l('7 days', '7 dias') },
      { key: 'month', days: 30, label: l('30 days', '30 dias') },
    ] as const
  )
    .filter((window) => coveredDays >= window.days)
    .map((window) => ({ key: window.key, label: window.label }));

  // Families keep packages with data together with public ones the collector has not recorded yet.
  const withData = new Set(rows.map((row) => row.name));
  const groups: DownloadsGroup[] = packageFamilies
    .map((family) => ({
      family,
      version: publicPackages.find((pkg) => family.match(pkg.name))?.version ?? '',
      rows: rows.filter((row) => family.match(row.name)),
      pending: publicPackages.filter((pkg) => family.match(pkg.name) && !withData.has(pkg.name)),
    }))
    .filter((group) => group.rows.length + group.pending.length > 0);

  // With fewer than 7 points the line is misleading (3 points already look like a trend).
  const showSpark = coveredDays >= 7;

  const dailyList = [...siteDays.slice(-14)].reverse();
  const dailyMax = Math.max(1, ...dailyList.map((point) => point.downloads));

  return {
    stats,
    dailyList,
    dailyMax,
    groups,
    visibleWindows,
    showSpark,
    updated,
    historySince,
    through: data.through,
    historyDays: data.historyDays,
    coveredDays,
  };
}
