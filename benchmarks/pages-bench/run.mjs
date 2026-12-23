// Pages build benchmark: builds the same 52-page site with each fixture and reports build time and output size.
//
//   node benchmarks/pages-bench/run.mjs                 every fixture, two builds each
//   node benchmarks/pages-bench/run.mjs --only tupik    one fixture (comma-separated list)
//
// Method, in short (README.md has the full text): dependencies are installed and the workspace packages are built
// before anything is timed; build 1 starts with no output and no framework cache, build 2 removes only the output.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, relative, resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { benchmarkEnvironment, formatTupikLine } from '../versions.mjs';
import { POST_COUNT, TARGETS } from './corpus/gerar.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const RUNS = 2;
/** The Tupik packages of the fixture, linked from `packages/`. */
const TUPIK_PACKAGES = ['@tupik/pages', '@tupik/core', '@tupik/schema'];

/**
 * `bin` is the framework's own CLI, called straight from `node_modules/.bin` so no package manager start-up is
 * timed. `site` is the folder a static host would serve. `caches` is what the framework keeps between builds.
 */
const FIXTURES = [
  {
    name: 'tupik',
    label: 'Tupik Pages',
    bin: 'vite',
    args: ['build'],
    output: 'dist',
    site: 'dist/client',
    caches: ['node_modules/.vite'],
    versions: [...TUPIK_PACKAGES, 'vite', 'preact'],
  },
  {
    name: 'astro',
    label: 'Astro',
    bin: 'astro',
    args: ['build'],
    output: 'dist',
    site: 'dist',
    caches: ['.astro', 'node_modules/.astro', 'node_modules/.vite'],
    versions: ['astro'],
  },
  {
    name: 'next',
    label: 'Next.js',
    bin: 'next',
    args: ['build'],
    output: 'out',
    site: 'out',
    caches: ['.next'],
    versions: ['next', 'react'],
  },
];

/** The 52 pages every output must contain. */
const ROUTES = ['/', '/sobre', ...Array.from({ length: POST_COUNT }, (_, i) => `/posts/post-${String(i + 1).padStart(2, '0')}`)];

const ENV = { ...process.env, ASTRO_TELEMETRY_DISABLED: '1', NEXT_TELEMETRY_DISABLED: '1', NO_COLOR: '1' };

function fail(message) {
  console.error(`pages-bench: ${message}`);
  process.exit(1);
}

/** Runs a command to the end and returns its wall time in ms; a failure prints the output and stops the benchmark. */
function run(command, args, cwd) {
  const start = performance.now();
  const result = spawnSync(command, args, { cwd, env: ENV, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const ms = performance.now() - start;
  if (result.error !== undefined) fail(`${command} ${args.join(' ')} (in ${relative(ROOT, cwd) || '.'}): ${result.error.message}`);
  if (result.status !== 0) {
    fail(`${command} ${args.join(' ')} (in ${relative(ROOT, cwd) || '.'}) exited with ${result.status}\n${result.stdout}${result.stderr}`);
  }
  return ms;
}

function files(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...files(path));
    else if (entry.isFile()) out.push(path);
  }
  return out;
}

/** The HTML file of a route in either layout: `sobre/index.html` or `sobre.html`. */
function htmlOf(site, route) {
  if (route === '/') return join(site, 'index.html');
  const candidates = [join(site, route, 'index.html'), join(site, `${route}.html`)];
  return candidates.find((file) => existsSync(file));
}

/** The title and the body of a corpus file, as the pages must show them. */
function corpusEntry(fixtureDir, contentDir, route) {
  const file = route === '/' ? 'pages/home.md' : route === '/sobre' ? 'pages/sobre.md' : `${route.slice(1)}.md`;
  const source = readFileSync(join(fixtureDir, contentDir, file), 'utf8');
  const title = /^title: "(.*)"$/m.exec(source)?.[1];
  const paragraphs = source.split('\n---\n')[1]?.trim().split('\n\n') ?? [];
  if (title === undefined || paragraphs.length === 0) fail(`${file}: not a corpus file`);
  return { title, paragraphs };
}

/** The column a file of the output is counted in. */
export function kindOf(file) {
  const ext = extname(file).toLowerCase();
  return ext === '.html' ? 'html' : ext === '.css' ? 'css' : ext === '.js' || ext === '.mjs' ? 'js' : 'other';
}

/** Bytes by extension, the page count and the largest script of a built site. */
function measure(fixture, fixtureDir, contentDir) {
  const site = join(fixtureDir, fixture.site);
  if (!existsSync(site)) fail(`${fixture.name}: the build did not write ${fixture.site}`);
  const bytes = { html: 0, css: 0, js: 0, other: 0, total: 0 };
  let htmlFiles = 0;
  let largestJs = null;
  for (const file of files(site)) {
    const size = statSync(file).size;
    const kind = kindOf(file);
    bytes[kind] += size;
    bytes.total += size;
    if (kind === 'html') htmlFiles += 1;
    if (kind === 'js' && (largestJs === null || size > largestJs.bytes)) largestJs = { file: relative(site, file), bytes: size };
  }
  let pages = 0;
  for (const route of ROUTES) {
    const file = htmlOf(site, route);
    if (file === undefined) fail(`${fixture.name}: no HTML file for ${route}`);
    const html = readFileSync(file, 'utf8');
    const { title, paragraphs } = corpusEntry(fixtureDir, contentDir, route);
    if (!html.includes(`<h1>${title}</h1>`)) fail(`${fixture.name}: ${route} does not show the title "${title}"`);
    for (const paragraph of paragraphs) {
      if (!html.includes(paragraph)) fail(`${fixture.name}: ${route} is missing a paragraph of the corpus`);
    }
    pages += 1;
  }
  return { pages, htmlFiles, bytes, largestJs };
}

function versionOf(fixtureDir, name) {
  return JSON.parse(readFileSync(join(fixtureDir, 'node_modules', name, 'package.json'), 'utf8')).version;
}

/** Bytes as kB of 1000 bytes with one decimal. */
export const kb = (bytes) => (bytes / 1000).toFixed(1);

/** Rows as an aligned Markdown table: the first row is the header, the first column is text and the others numbers. */
export function table(rows) {
  const widths = rows[0].map((_, column) => Math.max(...rows.map((row) => row[column].length)));
  const line = (row) => `| ${row.map((cell, column) => (column === 0 ? cell.padEnd(widths[column]) : cell.padStart(widths[column]))).join(' | ')} |`;
  const rule = `| ${widths.map((width, column) => (column === 0 ? '-'.repeat(width) : `${'-'.repeat(width - 1)}:`)).join(' | ')} |`;
  return [line(rows[0]), rule, ...rows.slice(1).map(line)].join('\n');
}

/**
 * The fixtures `--only` asks for, in the order of the report; all of them without it. A name that does not exist is an
 * error: running the others would publish a comparison with a tool missing.
 */
export function selectFixtures(argv, names = FIXTURES.map((fixture) => fixture.name)) {
  const index = argv.indexOf('--only');
  if (index === -1) return names;
  const asked = (argv[index + 1] ?? '').split(',').map((name) => name.trim());
  if (asked.some((name) => !names.includes(name))) throw new Error(`--only takes one or more of: ${names.join(', ')}`);
  return names.filter((name) => asked.includes(name));
}

function main() {
  let names;
  try {
    names = selectFixtures(process.argv.slice(2));
  } catch (error) {
    fail(error.message);
  }
  const selected = FIXTURES.filter((fixture) => names.includes(fixture.name));

  // The corpus on disk must be the generated one, in every fixture, or the comparison means nothing.
  run(process.execPath, [join(HERE, 'corpus', 'gerar.mjs'), '--check'], ROOT);

  // Not timed: the workspace packages the Tupik fixture links to, then the dependencies of each fixture.
  if (selected.some((fixture) => fixture.name === 'tupik')) {
    console.error('pages-bench: building @tupik/pages and @tupik/schema from the workspace (not timed)');
    run('pnpm', ['exec', 'turbo', 'run', 'build', '--filter=@tupik/pages', '--filter=@tupik/schema'], ROOT);
  }
  for (const fixture of selected) {
    const dir = join(HERE, 'fixtures', fixture.name);
    if (existsSync(join(dir, 'node_modules'))) continue;
    console.error(`pages-bench: installing ${fixture.name} (not timed)`);
    run('pnpm', ['install', '--ignore-workspace', '--frozen-lockfile'], dir);
  }

  const environment = benchmarkEnvironment(TUPIK_PACKAGES);
  console.error(`pages-bench: ${formatTupikLine(environment)}`);
  if (selected.some((fixture) => fixture.name === 'tupik')) {
    // The version reported must be the version built: the fixture has to resolve to the workspace packages.
    for (const [name, version] of Object.entries(environment.tupik)) {
      const installed = versionOf(join(HERE, 'fixtures', 'tupik'), name);
      if (installed !== version) fail(`the Tupik fixture has ${name} ${installed}, the workspace has ${version}; remove its node_modules and run again`);
    }
  }

  const results = [];
  for (const fixture of selected) {
    const dir = join(HERE, 'fixtures', fixture.name);
    const bin = join(dir, 'node_modules', '.bin', fixture.bin);
    const buildMs = [];
    let measured;
    for (let index = 0; index < RUNS; index += 1) {
      // Build 1 is cold (no output, no framework cache); the next ones keep the cache and lose only the output.
      const remove = index === 0 ? [fixture.output, ...fixture.caches] : [fixture.output];
      for (const path of remove) rmSync(join(dir, path), { recursive: true, force: true });
      console.error(`pages-bench: ${fixture.name} build ${index + 1} of ${RUNS}`);
      buildMs.push(Math.round(run(bin, fixture.args, dir)));
      const current = measure(fixture, dir, TARGETS[fixture.name].content);
      if (measured !== undefined && current.bytes.total !== measured.bytes.total) {
        console.error(`pages-bench: ${fixture.name} wrote ${current.bytes.total} bytes in build ${index + 1} and ${measured.bytes.total} before`);
      }
      measured = current;
    }
    results.push({
      fixture: fixture.name,
      label: fixture.label,
      command: `${fixture.bin} ${fixture.args.join(' ')}`,
      versions: Object.fromEntries(fixture.versions.map((name) => [name, versionOf(dir, name)])),
      buildMs,
      ...measured,
    });
  }

  const report = {
    date: environment.date.slice(0, 10),
    node: environment.node,
    platform: environment.platform,
    tupik: environment.tupik,
    commit: environment.commit,
    runs: RUNS,
    expectedPages: ROUTES.length,
    results,
  };
  writeFileSync(join(HERE, 'results.json'), `${JSON.stringify(report, null, 2)}\n`);

  const rows = [['fixture', ...Array.from({ length: RUNS }, (_, i) => `build ${i + 1} (ms)`), 'pages', 'HTML files', 'HTML (kB)', 'CSS (kB)', 'JS (kB)', 'other (kB)', 'total (kB)', 'largest JS (kB)']];
  for (const result of results) {
    rows.push([
      `${result.label} (${Object.entries(result.versions).map(([name, version]) => `${name} ${version}`).join(', ')})`,
      ...result.buildMs.map(String),
      String(result.pages),
      String(result.htmlFiles),
      kb(result.bytes.html),
      kb(result.bytes.css),
      kb(result.bytes.js),
      kb(result.bytes.other),
      kb(result.bytes.total),
      result.largestJs === null ? '0.0' : kb(result.largestJs.bytes),
    ]);
  }
  console.log(formatTupikLine(report));
  console.log(`Node ${report.node}, ${report.platform}, ${report.date}. Build 1 is cold, build ${RUNS} keeps the framework cache. Sizes are not compressed.\n`);
  console.log(table(rows));
  console.log(`\nresults: ${relative(process.cwd(), join(HERE, 'results.json'))}`);
}

// Importing this file (its tests do) builds nothing.
if (process.argv[1] !== undefined && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) main();
