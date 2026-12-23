// Build benchmark published on /benchmarks/: the same 52-page site built by three tools.
// Source: benchmarks/pages-bench/results.json, written by benchmarks/pages-bench/run.mjs. The values are
// copied here, not imported, so the site builds without reaching outside apps/docs. When the benchmark is
// run again, update this file and the reference results of benchmarks/pages-bench/README.md from the same
// results.json (test/benchmarks.test.ts compares the two).

import { l } from './i18n';

/** A package and the version installed in the fixture when the benchmark ran. */
export interface BenchmarkVersion {
  readonly name: string;
  readonly version: string;
}

/** Bytes of the build output, by file type. `other` is everything that is not HTML, CSS or JS. */
export interface BenchmarkBytes {
  readonly html: number;
  readonly css: number;
  readonly js: number;
  readonly other: number;
  readonly total: number;
}

/** Lowest and highest value of the repetitions. */
export interface BenchmarkRange {
  readonly min: number;
  readonly max: number;
}

/** One tool's result: build time of each run, in run order, and the size of what it wrote. */
export interface BenchmarkResult {
  readonly id: 'tupik' | 'astro' | 'next';
  readonly label: string;
  readonly command: string;
  readonly versions: readonly BenchmarkVersion[];
  /** Wall time of each build in milliseconds, in the order the runs happened. */
  readonly buildMs: readonly number[];
  /** Lowest and highest time of each build over `BENCHMARK.executions` runs of the benchmark, in the same order. */
  readonly buildRangeMs: readonly BenchmarkRange[];
  readonly pages: number;
  readonly bytes: BenchmarkBytes;
}

/** The Tupik packages the fixture was built with: `tupik` in results.json. */
const TUPIK_TESTED: readonly BenchmarkVersion[] = [
  { name: '@tupik/pages', version: '0.12.0' },
  { name: '@tupik/core', version: '1.15.0' },
  { name: '@tupik/schema', version: '1.15.0' },
];

/** Which Tupik was measured, where and when. `commit` is the state of `packages/` in this repository. */
export const BENCHMARK = {
  tupik: TUPIK_TESTED,
  commit: '7a0ed57',
  date: '2026-12-23',
  node: 'v24.21.0',
  platform: 'linux x64',
  cpu: 'Intel Core i7-6700, 8 threads',
  disk: 'NVMe',
  /** Load average (1 minute) of the machine around the runs: it was not idle. */
  load: l('load average 4.4 to 9.4 on 8 threads', 'load average de 4,4 a 9,4 em 8 threads'),
  /** Builds of each tool in one run of the benchmark: cold, then cached. */
  runs: 2,
  /** Times the whole benchmark ran in a row. The last one is published; the others give the range. */
  executions: 3,
  pages: 52,
  posts: 50,
} as const;

export const BENCHMARK_RESULTS: readonly BenchmarkResult[] = [
  {
    id: 'tupik',
    label: 'Tupik Pages',
    command: 'vite build',
    versions: TUPIK_TESTED,
    buildMs: [783, 747],
    buildRangeMs: [{ min: 667, max: 1326 }, { min: 681, max: 875 }],
    pages: 52,
    bytes: { html: 129679, css: 771, js: 0, other: 194, total: 130644 },
  },
  {
    id: 'astro',
    label: 'Astro',
    command: 'astro build',
    versions: [{ name: 'astro', version: '7.5.1' }],
    buildMs: [2849, 2607],
    buildRangeMs: [{ min: 2839, max: 3620 }, { min: 2403, max: 3140 }],
    pages: 52,
    bytes: { html: 165247, css: 0, js: 0, other: 0, total: 165247 },
  },
  {
    id: 'next',
    label: 'Next.js',
    command: 'next build',
    versions: [
      { name: 'next', version: '16.5.1' },
      { name: 'react', version: '19.3.1' },
    ],
    buildMs: [6819, 4984],
    buildRangeMs: [{ min: 6819, max: 7814 }, { min: 4523, max: 5286 }],
    pages: 52,
    bytes: { html: 604207, css: 771, js: 572316, other: 672680, total: 1849974 },
  },
];
