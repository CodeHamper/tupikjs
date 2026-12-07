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
