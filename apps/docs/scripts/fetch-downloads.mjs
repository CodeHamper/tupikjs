#!/usr/bin/env node
/**
 * Coleta os downloads diários dos pacotes públicos no npm e grava
 * src/data/downloads.json, lido pelo build estático em /metrics/.
 * Roda no início do `vite build` de produção (downloads-plugin.mjs e prebuild-downloads.mjs); o arquivo do
 * repositório é o ponto de partida e o fallback se o npm não responder.
 *
 * O npm limita uma consulta de range a 18 meses, então a série completa
 * (desde `time.created` no registry) é buscada em janelas. O total é a soma
 * de todos os dias; o JSON guarda só os últimos HISTORY_DAYS dias, o bastante
 * para o gráfico e as janelas de 7 e 30 dias.
 */
import { readFile, readdir, rename, mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const MONOREPO_ROOT = join(HERE, '..', '..', '..');
const PACKAGES_DIR = join(MONOREPO_ROOT, 'packages');
const DEFAULT_OUT = join(HERE, '..', 'src', 'data', 'downloads.json');

export const HISTORY_DAYS = 180;
const RANGE_MONTHS = 18;
const API = 'https://api.npmjs.org/downloads';
const REGISTRY = 'https://registry.npmjs.org';

const defaultSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Data UTC de hoje no formato YYYY-MM-DD. */
export function utcToday(now = new Date()) {
  return now.toISOString().slice(0, 10);
}

/** Soma (ou subtrai) dias de uma data YYYY-MM-DD, sempre em UTC. */
export function addDays(day, delta) {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + delta);
  return date.toISOString().slice(0, 10);
}

function isIsoDay(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/**
 * Soma meses a um dia YYYY-MM-DD. O dia é limitado ao último dia do mês de destino
 * (31/08 + 6 meses = 28/02 ou 29/02), em vez de transbordar para o mês seguinte.
 */
export function addMonthsClamped(day, months) {
  const [year, month, dayOfMonth] = day.split('-').map(Number);
  const index = year * 12 + (month - 1) + months;
  const targetYear = Math.floor(index / 12);
  const targetMonth = index % 12;
  const lastDay = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  return new Date(Date.UTC(targetYear, targetMonth, Math.min(dayOfMonth, lastDay))).toISOString().slice(0, 10);
}

/**
 * Divide [start, end] em janelas de no máximo `months` meses, sem sobreposição
 * e sem buraco. O npm aceita no máximo 18 meses por consulta de range. Cada janela
 * termina no dia anterior ao mesmo dia do mês seguinte `months` depois (com o dia
 * limitado ao fim do mês), então nunca passa do limite de calendário.
 */
export function chunkRange(start, end, months = RANGE_MONTHS) {
  if (!isIsoDay(start) || !isIsoDay(end)) throw new Error(`invalid date range: ${start}:${end}`);
  if (start > end) return [];
  const chunks = [];
  let cursor = start;
  while (cursor <= end) {
    const candidate = addDays(addMonthsClamped(cursor, months), -1);
    const chunkEnd = candidate > end ? end : candidate;
    chunks.push({ start: cursor, end: chunkEnd });
    cursor = addDays(chunkEnd, 1);
  }
  return chunks;
}

/** Espera pedida pelo `Retry-After` (segundos ou data HTTP), em ms; `undefined` se ausente ou inválido. */
export function retryAfterMs(header, now = Date.now()) {
  if (!header) return undefined;
  const seconds = Number(header);
  if (Number.isFinite(seconds) && seconds >= 0) return seconds * 1000;
  const date = Date.parse(header);
  return Number.isNaN(date) ? undefined : Math.max(0, date - now);
}

const BASE_WAIT_MS = 2_000;
const MAX_WAIT_MS = 60_000;
const FETCH_TIMEOUT_MS = 20_000;

/**
 * GET JSON com tentativas para 429 e 5xx; 404 e outros 4xx falham na hora.
 * Respeita o `Retry-After` do npm e, sem ele, dobra a espera a partir de 1 s (teto de 60 s).
 */
export async function fetchJson(
  url,
  { fetchImpl = fetch, attempts = 6, sleep = defaultSleep, timeoutMs = FETCH_TIMEOUT_MS } = {},
) {
  let lastError;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    let wait;
    // Each attempt has its own deadline: a stalled connection is retried like a 5xx, not hung on. A plain
    // setTimeout (not AbortSignal.timeout, whose timer is unref'd) keeps the process alive while it waits.
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(new Error(`GET ${url} timed out after ${timeoutMs} ms`)), timeoutMs);
    try {
      const response = await fetchImpl(url, { headers: { accept: 'application/json' }, signal: controller.signal });
      if (response.ok) return await response.json();
      const error = new Error(`GET ${url} returned HTTP ${response.status}`);
      error.status = response.status;
      if (response.status !== 429 && response.status < 500) throw error;
      wait = retryAfterMs(response.headers?.get?.('retry-after'));
      lastError = error;
    } catch (error) {
      lastError = error;
      if (error && typeof error.status === 'number' && error.status !== 429 && error.status < 500) throw error;
    } finally {
      clearTimeout(timer);
    }
    // A Retry-After of 0 (npm sends it) would retry at once and burn every attempt: never wait less than the backoff.
    if (attempt < attempts - 1) await sleep(Math.min(Math.max(wait ?? 0, BASE_WAIT_MS * 2 ** attempt), MAX_WAIT_MS));
  }
  throw new Error(`GET ${url} failed: ${lastError instanceof Error ? lastError.message : String(lastError)}`);
}

/** Nomes dos pacotes públicos em packages/<name>/package.json. */
export async function listPublicPackages(dir = PACKAGES_DIR) {
  const entries = await readdir(dir, { withFileTypes: true });
  const names = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    let manifest;
    try {
      manifest = JSON.parse(await readFile(join(dir, entry.name, 'package.json'), 'utf8'));
    } catch {
      continue;
    }
    if (typeof manifest.name === 'string' && manifest.private !== true) names.push(manifest.name);
  }
  return names.sort((a, b) => a.localeCompare(b));
}

/** Série diária de um pacote, de `start` a `end`, sem dias repetidos. */
export async function fetchDaily(name, start, end, options = {}) {
  const byDay = new Map();
  for (const chunk of chunkRange(start, end)) {
    const url = `${API}/range/${chunk.start}:${chunk.end}/${name}`;
    const data = await fetchJson(url, options);
    if (!Array.isArray(data?.downloads)) throw new Error(`unexpected downloads payload for ${name} (${chunk.start}:${chunk.end})`);
    for (const entry of data.downloads) {
      if (isIsoDay(entry?.day) && Number.isFinite(entry.downloads)) byDay.set(entry.day, entry.downloads);
    }
  }
  return [...byDay.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, downloads]) => ({ day, downloads }));
}

/**
 * Busca um pacote: data de criação no registry, série completa e total.
 * Devolve `null` quando não há dado a gravar: pacote do monorepo que ainda não foi publicado
 * (404 no registry), publicado hoje, antes de existir um dia completo de downloads, ou publicado há
 * pouco e ainda sem dados na API de downloads (404 nela).
 */
export async function fetchPackage(name, { through, ...options } = {}) {
  if (!isIsoDay(through)) throw new Error(`invalid through date: ${through}`);
  let meta;
  try {
    meta = await fetchJson(`${REGISTRY}/${encodeURIComponent(name)}`, options);
  } catch (error) {
    if (error?.status === 404) return null;
    throw error;
  }
  const created = typeof meta?.time?.created === 'string' ? meta.time.created.slice(0, 10) : null;
  if (!created || !isIsoDay(created)) throw new Error(`registry has no valid time.created for ${name}`);
  // Published after the last complete day: no data yet. Skipped rather than shown as 0 with an empty sparkline.
  if (created > through) return null;
  let daily;
  try {
    daily = await fetchDaily(name, created, through, options);
  } catch (error) {
    // The downloads API answers 404 for a published package until its first day is consolidated, hours after
    // that day ends. One new package must not abort the collection of all the others.
    if (error?.status === 404) return null;
    throw error;
  }
  const total = daily.reduce((sum, entry) => sum + entry.downloads, 0);
  const keepFrom = addDays(through, -(HISTORY_DAYS - 1));
  return {
    name,
    created,
    total,
    daily: daily.filter((entry) => entry.day >= keepFrom),
  };
}

async function mapLimit(items, limit, fn) {
  const results = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, async () => {
    while (next < items.length) {
      const index = next;
      next += 1;
      results[index] = await fn(items[index], index);
    }
  });
  await Promise.all(workers);
  return results;
}

/**
 * O npm pode responder o último dia UTC já fechado com 0 para todos os pacotes enquanto
 * o consolidado do dia ainda não está pronto (e um CDN pode guardar essa resposta).
 * Dia final com soma zero em todos os pacotes, havendo dia anterior com downloads, não
 * é um zero real: descarta os dias finais zerados e recua `through` até o último com dado.
 * O próximo build refaz a consulta e captura o dia quando o valor real estiver disponível.
 */
export function trimIncompleteTrailingDays(through, packages) {
  let day = through;
  for (;;) {
    const sum = packages.reduce(
      (total, pkg) => total + (pkg.daily.find((point) => point.day === day)?.downloads ?? 0),
      0,
    );
    if (sum > 0 || packages.length === 0) break;
    const hasEarlierPositive = packages.some((pkg) =>
      pkg.daily.some((point) => point.day < day && point.downloads > 0),
    );
    if (!hasEarlierPositive) break;
    day = addDays(day, -1);
  }
  if (day === through) return { through, packages };
  return {
    through: day,
    packages: packages.map((pkg) => ({ ...pkg, daily: pkg.daily.filter((point) => point.day <= day) })),
  };
}

/** Monta o documento gravado no build: todos os pacotes + metadados. */
export async function buildDownloads({
  names,
  through,
  fetchImpl = fetch,
  sleep,
  attempts,
  timeoutMs,
  concurrency = 2,
  now = () => new Date(),
}) {
  const fetched = await mapLimit(names, concurrency, (name) =>
    fetchPackage(name, { through, fetchImpl, sleep, attempts, timeoutMs }),
  );
  const packages = fetched.filter((entry) => entry !== null);
  packages.sort((a, b) => a.name.localeCompare(b.name));
  const trimmed = trimIncompleteTrailingDays(through, packages);
  return {
    updatedAt: now().toISOString(),
    through: trimmed.through,
    source: 'https://api.npmjs.org/downloads',
    historyDays: HISTORY_DAYS,
    packages: trimmed.packages,
  };
}

/**
 * Pacotes do monorepo (`names`) que estavam no JSON anterior e não vieram na busca nova
 * (sumiram do registry ou falharam). Devolve os nomes, para o aviso e para manter os dados antigos.
 */
export function unavailablePackages(existing, next, names) {
  const fresh = new Set(next.packages.map((pkg) => pkg.name));
  return (existing?.packages ?? [])
    .map((pkg) => pkg.name)
    .filter((name) => names.includes(name) && !fresh.has(name))
    .sort((a, b) => a.localeCompare(b));
}

/** Mescla a série antiga com a nova; o valor novo vence no mesmo dia. */
export function mergeDaily(previous, next) {
  const byDay = new Map();
  for (const entry of previous ?? []) byDay.set(entry.day, entry.downloads);
  for (const entry of next ?? []) byDay.set(entry.day, entry.downloads);
  return [...byDay.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, downloads]) => ({ day, downloads }));
}

/**
 * Mantém o histórico já gravado (limitado a HISTORY_DAYS) e preserva o total
 * all-time recém-calculado. O total não pode sair da série curta: ela só tem
 * os últimos 180 dias, enquanto `total` cobre desde a publicação.
 */
export function mergeDownloads(existing, next, names = []) {
  const previous = new Map((existing?.packages ?? []).map((pkg) => [pkg.name, pkg]));
  const keepFrom = addDays(next.through, -(HISTORY_DAYS - 1));
  const packages = next.packages.map((pkg) => {
    const old = previous.get(pkg.name);
    if (!old) return pkg;
    const daily = mergeDaily(old.daily, pkg.daily).filter((entry) => entry.day >= keepFrom && entry.day <= next.through);
    return { ...pkg, daily, total: pkg.total };
  });
  // A monorepo package the registry no longer answers keeps its last known data instead of vanishing.
  for (const name of unavailablePackages(existing, next, names)) {
    packages.push(previous.get(name));
  }
  packages.sort((a, b) => a.name.localeCompare(b.name));
  return { ...next, packages };
}

/** Escreve o JSON de forma atômica (tmp + rename) para o build nunca ler um arquivo pela metade. */
export async function writeDownloads(file, data) {
  await mkdir(dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  await writeFile(tmp, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
  await rename(tmp, file);
}

async function readJson(file) {
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch (error) {
    if (error && error.code === 'ENOENT') return null;
    throw error;
  }
}

export function parseArgs(argv) {
  const options = { out: DEFAULT_OUT, today: utcToday(), concurrency: 4, help: false };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--help' || arg === '-h') {
      options.help = true;
    } else if (arg === '--out') {
      options.out = argv[++index];
    } else if (arg === '--today') {
      options.today = argv[++index];
    } else if (arg === '--concurrency') {
      options.concurrency = Number(argv[++index]);
    } else {
      throw new Error(`unknown argument: ${arg}`);
    }
  }
  if (!options.out) throw new Error('--out requires a path');
  if (!isIsoDay(options.today)) throw new Error(`--today must be YYYY-MM-DD, got ${options.today}`);
  if (!Number.isInteger(options.concurrency) || options.concurrency < 1) {
    throw new Error(`--concurrency must be a positive integer, got ${options.concurrency}`);
  }
  return options;
}

const USAGE = `Usage: node apps/docs/scripts/fetch-downloads.mjs [options]

  --out <file>          output JSON (default: apps/docs/src/data/downloads.json)
  --today <YYYY-MM-DD>  UTC day the job runs; data is collected through the day before
  --concurrency <n>     packages fetched in parallel (default: 4)
  -h, --help            show this help
`;

export async function main(argv = process.argv.slice(2)) {
  const options = parseArgs(argv);
  if (options.help) {
    process.stdout.write(USAGE);
    return 0;
  }
  const names = await listPublicPackages();
  if (names.length === 0) throw new Error('no public packages found');
  const through = addDays(options.today, -1);
  const existing = await readJson(options.out);
  const next = await buildDownloads({ names, through, concurrency: options.concurrency });
  const data = existing ? mergeDownloads(existing, next, names) : next;
  for (const name of existing ? unavailablePackages(existing, next, names) : []) {
    process.stderr.write(`warning: ${name} is not in the npm registry answer; kept its previous data\n`);
  }
  const written = new Set(data.packages.map((pkg) => pkg.name));
  for (const name of names.filter((entry) => !written.has(entry))) {
    process.stderr.write(`warning: ${name} has no npm downloads data yet; skipped\n`);
  }
  await writeDownloads(options.out, data);
  const total = data.packages.reduce((sum, pkg) => sum + pkg.total, 0);
  process.stdout.write(
    `Wrote ${data.packages.length} packages through ${data.through} (${total.toLocaleString('en-US')} downloads) to ${options.out}\n`,
  );
  return 0;
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  main().catch((error) => {
    process.stderr.write(`${error instanceof Error ? error.stack ?? error.message : String(error)}\n`);
    process.exitCode = 1;
  });
}
