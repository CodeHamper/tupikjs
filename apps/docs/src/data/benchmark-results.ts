// Build benchmark published on /benchmarks/: the same 52-page site built by three tools.
// Source: benchmarks/pages-bench/results.json, written by benchmarks/pages-bench/run.mjs. The values are
// copied here, not imported, so the site builds without reaching outside apps/docs. When the benchmark is
// run again, update this file from the new results.json.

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

/** One tool's result: build time of each run, in run order, and the size of what it wrote. */
export interface BenchmarkResult {
  readonly id: 'tupik' | 'astro' | 'next';
  readonly label: string;
  readonly command: string;
  readonly versions: readonly BenchmarkVersion[];
  /** Wall time of each build in milliseconds, in the order the runs happened. */
  readonly buildMs: readonly number[];
  readonly pages: number;
  readonly bytes: BenchmarkBytes;
}

/** Where and when the numbers were measured. */
export const BENCHMARK = {
  date: '2026-12-14',
  node: 'v24.21.0',
  platform: 'linux x64',
  runs: 2,
  pages: 52,
  posts: 50,
} as const;

export const BENCHMARK_RESULTS: readonly BenchmarkResult[] = [
  {
    id: 'tupik',
    label: 'Tupik Pages',
    command: 'vite build',
    versions: [{ name: '@tupik/pages', version: '0.7.0' }],
    buildMs: [706, 538],
    pages: 52,
    bytes: { html: 129679, css: 771, js: 0, other: 194, total: 130644 },
  },
  {
    id: 'astro',
    label: 'Astro',
    command: 'astro build',
    versions: [{ name: 'astro', version: '7.5.1' }],
    buildMs: [1895, 1972],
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
    buildMs: [7194, 3843],
    pages: 52,
    bytes: { html: 604207, css: 771, js: 572316, other: 672680, total: 1849974 },
  },
];
