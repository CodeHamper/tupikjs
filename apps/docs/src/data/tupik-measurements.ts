// Performance numbers of Tupik published on the site, all from one commit of `packages/` in this repository. The pages
// read them from here, so a number never shows without the version it was measured on. The values are copied, not
// imported, so the site builds without reaching outside apps/docs. To refresh them, build that commit, run the command
// written next to each group on an idle machine and update the whole group, `MEASURED` and packages/uws/README.md
// (test/tupik-measurements.test.ts compares them).
import { l, type Localized } from './i18n';
import { REPO_URL } from './site';

/** Which Tupik was measured, where and when. The packages below share one version. */
export const MEASURED = {
  version: '1.12.0',
  packages: ['@tupik/core', '@tupik/node', '@tupik/uws', '@tupik/password', '@tupik/client', '@tupik/schema'],
  commit: '6596822',
  date: '2026-12-22',
  node: '24.21.0',
  platform: 'linux x64',
  cpu: 'Intel Core i7-6700, 8 threads',
} as const;

/** `Tupik 1.12.0 · commit 6596822 · Node 24.21.0 · 2026-12-22`: the same words in both languages. */
export const measuredOn = `Tupik ${MEASURED.version} · commit ${MEASURED.commit} · Node ${MEASURED.node} · ${MEASURED.date}`;

export const commitUrl = `${REPO_URL}/commit/${MEASURED.commit}`;

/** The commit as a link, for texts rendered as HTML. */
export const commitLink = `<a href="${commitUrl}"><code>${MEASURED.commit}</code></a>`;

/** `pnpm test`, `pnpm size:core`, `gzip` of the built files. Deterministic for the commit. */
export const SIZES = {
  tests: 6216,
  testFiles: 285,
  coreGzip: 18575,
  coreGzipLimit: 18600,
  clientGzip: 5567,
  schemaGzip: 2692,
  argon2WasmGzip: 12927,
} as const;

/** Router, in ns per lookup. */
export const ROUTER = {
  /** `pnpm bench:ci`: worst route kind, best of 5 samples of 1,000,000. */
  gateWorst: 82.9,
  /** `match.bench.ts` and `router.bench.ts`: lowest and highest result of `runs` executions. */
  runs: 8,
  matchInto: { min: 49.6, max: 64.2 },
  mixed: { min: 112.6, max: 134.9 },
} as const;

/** One driver on one route: mean, lowest and highest req/s of the rounds, and the median p99 in milliseconds. */
export interface DriverResult {
  readonly reqPerSec: number;
  readonly min: number;
  readonly max: number;
  readonly p99: number;
}

/** `pnpm bench:drivers`: the same app on each driver, `GET /json` and `POST /echo` with a validated body. */
export const DRIVERS = {
  connections: 64,
  duration: 8,
  rounds: 6,
  clientThreads: 4,
  node: {
    get: { reqPerSec: 28300, min: 27106, max: 30092, p99: 4 },
    post: { reqPerSec: 15932, min: 15308, max: 16665, p99: 7 },
  },
  workers4: {
    get: { reqPerSec: 76641, min: 75614, max: 77306, p99: 3 },
    post: { reqPerSec: 44638, min: 43327, max: 46061, p99: 4 },
  },
  uws: {
    get: { reqPerSec: 53268, min: 52124, max: 54988, p99: 2 },
    post: { reqPerSec: 22236, min: 21806, max: 22698, p99: 6 },
  },
} as const;

/** How the req/s were measured, without the environment. */
export const driversMethod = l(
  `autocannon, ${DRIVERS.connections} connections, ${DRIVERS.duration} s, mean of ${DRIVERS.rounds} interleaved rounds`,
  `autocannon, ${DRIVERS.connections} conexões, ${DRIVERS.duration} s, média de ${DRIVERS.rounds} rodadas intercaladas`,
);

const decimal = (value: number, digits: number): Localized => ({
  en: value.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits }),
  pt: value.toLocaleString('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits }),
});

/** `28221` as `28.2k` and `28,2 mil`. */
export function thousands(value: number): Localized {
  const { en, pt } = decimal(value / 1000, 1);
  return { en: `${en}k`, pt: `${pt} mil` };
}

/** `18575` bytes as `18.6 kB` and `18,6 kB`. */
export function kilobytes(bytes: number): Localized {
  const { en, pt } = decimal(bytes / 1000, 1);
  return { en: `${en} kB`, pt: `${pt} kB` };
}

/** `82.9` as `82.9 ns` and `82,9 ns`. */
export function nanoseconds(value: number): Localized {
  const { en, pt } = decimal(value, 1);
  return { en: `${en} ns`, pt: `${pt} ns` };
}

/** How many more req/s `faster` answers than `slower`, as a whole percentage. */
export const percentMore = (faster: DriverResult, slower: DriverResult): number =>
  Math.round((faster.reqPerSec / slower.reqPerSec - 1) * 100);
