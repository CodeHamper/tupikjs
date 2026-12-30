import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import {
  addDays,
  addMonthsClamped,
  buildDownloads,
  chunkRange,
  fetchDaily,
  fetchJson,
  mergeDaily,
  mergeDownloads,
  parseArgs,
  retryAfterMs,
  unavailablePackages,
  writeDownloads,
} from '../scripts/fetch-downloads.mjs';

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const daysBetween = (start, end) =>
  Math.round((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86_400_000) + 1;

test('chunkRange divide uma série longa em janelas contíguas e cobre o intervalo', () => {
  const chunks = chunkRange('2024-01-01', '2026-12-03');
  assert.equal(chunks[0].start, '2024-01-01');
  assert.equal(chunks.at(-1).end, '2026-12-03');
  for (let index = 1; index < chunks.length; index += 1) {
    assert.equal(chunks[index].start, addDays(chunks[index - 1].end, 1), 'buraco entre janelas');
  }
});

test('chunkRange nunca passa de 18 meses de calendário, inclusive a partir do dia 29 a 31', () => {
  // Each full window ends the day before the same day 18 months later, so it is exactly the limit.
  for (const start of ['2024-01-01', '2024-01-31', '2025-08-31', '2024-02-29', '2025-03-30']) {
    const chunks = chunkRange(start, '2040-12-31');
    for (const chunk of chunks.slice(0, -1)) {
      assert.equal(chunk.end, addDays(addMonthsClamped(chunk.start, 18), -1), `janela de ${chunk.start} estoura 18 meses`);
    }
  }
  // Exact boundary from the day 31: 31/08/2025 + 18 meses cai em 28/02/2027, então a janela acaba em 27/02/2027.
  const [first, second] = chunkRange('2025-08-31', '2027-12-31');
  assert.deepEqual(first, { start: '2025-08-31', end: '2027-02-27' });
  assert.equal(second.start, '2027-02-28');
  // 29/02/2024 + 18 meses = 29/08/2025 (dia existe), janela termina em 28/08/2025.
  assert.deepEqual(chunkRange('2024-02-29', '2030-01-01')[0], { start: '2024-02-29', end: '2025-08-28' });
  // Mês de 31 dias para mês de 30: 31/01/2024 + 18 meses = 31/07/2025, janela termina em 30/07/2025.
  assert.equal(addMonthsClamped('2024-01-31', 18), '2025-07-31');
  assert.equal(addMonthsClamped('2024-03-31', 18), '2025-09-30');
});

test('fetchJson desiste de uma tentativa presa pelo timeout e repete', async () => {
  let calls = 0;
  const fetchImpl = (url, { signal }) => {
    calls += 1;
    return new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason)));
  };
  await assert.rejects(
    fetchJson('https://example.test', { fetchImpl, attempts: 3, timeoutMs: 5, sleep: async () => {} }),
    /failed/,
  );
  assert.equal(calls, 3);
});

test('fetchDaily junta as janelas, ordena os dias e o valor mais novo vence', async () => {
  const requested = [];
  const fetchImpl = async (url) => {
    requested.push(url);
    if (requested.length === 1) {
      return json({
        downloads: [
          { day: '2024-01-01', downloads: 2 },
          { day: '2024-01-02', downloads: 3 },
        ],
      });
    }
    return json({
      downloads: [
        { day: '2024-01-02', downloads: 30 },
        { day: '2024-01-03', downloads: 40 },
      ],
    });
  };
  const daily = await fetchDaily('@tupik/core', '2024-01-01', '2025-12-31', { fetchImpl, attempts: 1 });
  assert.equal(requested.length, 2);
  assert.deepEqual(daily, [
    { day: '2024-01-01', downloads: 2 },
    { day: '2024-01-02', downloads: 30 },
    { day: '2024-01-03', downloads: 40 },
  ]);
});

test('mergeDaily preserva dias antigos e substitui o dia recoletado', () => {
  const merged = mergeDaily(
    [
      { day: '2026-12-01', downloads: 10 },
      { day: '2026-12-02', downloads: 11 },
    ],
    [{ day: '2026-12-02', downloads: 99 }],
  );
  assert.deepEqual(merged, [
    { day: '2026-12-01', downloads: 10 },
    { day: '2026-12-02', downloads: 99 },
  ]);
});

test('mergeDownloads preserva o total all-time e limita o histórico à janela', () => {
  const merged = mergeDownloads(
    {
      packages: [
        {
          name: '@tupik/core',
          created: '2022-01-01',
          total: 300_000,
          daily: [
            { day: '2022-01-01', downloads: 200_000 },
            { day: '2026-12-01', downloads: 5 },
          ],
        },
      ],
    },
    {
      through: '2026-12-03',
      packages: [
        {
          name: '@tupik/core',
          created: '2022-01-01',
          total: 300_010,
          daily: [
            { day: '2026-12-02', downloads: 10 },
            { day: '2026-12-03', downloads: 11 },
          ],
        },
      ],
    },
  );
  assert.equal(merged.packages[0].total, 300_010);
  assert.deepEqual(merged.packages[0].daily, [
    { day: '2026-12-01', downloads: 5 },
    { day: '2026-12-02', downloads: 10 },
    { day: '2026-12-03', downloads: 11 },
  ]);
});

test('buildDownloads descarta dia final todo zero enquanto o npm não fechou o dia', async () => {
  const fetchImpl = async (url) => {
    if (new URL(url).host === 'registry.npmjs.org') return json({ time: { created: '2026-12-01T00:00:00.000Z' } });
    return json({
      downloads: [
        { day: '2026-12-01', downloads: 5 },
        { day: '2026-12-02', downloads: 10 },
        { day: '2026-12-03', downloads: 0 },
      ],
    });
  };
  const data = await buildDownloads({ names: ['@tupik/core'], through: '2026-12-03', fetchImpl, attempts: 1 });
  assert.equal(data.through, '2026-12-02');
  assert.deepEqual(data.packages[0].daily, [
    { day: '2026-12-01', downloads: 5 },
    { day: '2026-12-02', downloads: 10 },
  ]);
  assert.equal(data.packages[0].total, 15);
});

test('buildDownloads mantém o dia final zero quando não há dia anterior com downloads', async () => {
  const fetchImpl = async (url) => {
    if (new URL(url).host === 'registry.npmjs.org') return json({ time: { created: '2026-12-01T00:00:00.000Z' } });
    return json({ downloads: [{ day: '2026-12-01', downloads: 0 }, { day: '2026-12-02', downloads: 0 }] });
  };
  const data = await buildDownloads({ names: ['@tupik/core'], through: '2026-12-02', fetchImpl, attempts: 1 });
  assert.equal(data.through, '2026-12-02');
  assert.equal(data.packages[0].daily.length, 2);
});

test('mergeDownloads remove dia final todo zero que ficou gravado de um build anterior', () => {
  const existing = {
    through: '2026-12-03',
    packages: [
      {
        name: '@tupik/core',
        created: '2026-12-01',
        total: 15,
        daily: [
          { day: '2026-12-01', downloads: 5 },
          { day: '2026-12-02', downloads: 10 },
          { day: '2026-12-03', downloads: 0 },
        ],
      },
    ],
  };
  const next = {
    through: '2026-12-02',
    packages: [
      {
        name: '@tupik/core',
        created: '2026-12-01',
        total: 15,
        daily: [
          { day: '2026-12-01', downloads: 5 },
          { day: '2026-12-02', downloads: 10 },
        ],
      },
    ],
  };
  const merged = mergeDownloads(existing, next, ['@tupik/core']);
  assert.equal(merged.through, '2026-12-02');
  assert.deepEqual(merged.packages[0].daily, [
    { day: '2026-12-01', downloads: 5 },
    { day: '2026-12-02', downloads: 10 },
  ]);
});

test('buildDownloads soma o total, mantém só o histórico recente e ordena os pacotes', async () => {
  const fetchImpl = async (url) => {
    if (new URL(url).host === 'registry.npmjs.org') {
      return json({ time: { created: '2026-11-01T12:00:00.000Z' } });
    }
    const match = url.match(/range\/(\d{4}-\d{2}-\d{2}):(\d{4}-\d{2}-\d{2})\//);
    assert.ok(match, `range inesperado: ${url}`);
    const [, start, end] = match;
    const downloads = [];
    for (let day = start; day <= end; day = addDays(day, 1)) {
      downloads.push({ day, downloads: daysBetween(start, day) });
    }
    return json({ downloads });
  };
  const data = await buildDownloads({
    names: ['create-tupik', '@tupik/core'],
    through: '2026-12-03',
    fetchImpl,
    attempts: 1,
    concurrency: 2,
    now: () => new Date('2026-12-04T00:20:00.000Z'),
  });
  assert.equal(data.updatedAt, '2026-12-04T00:20:00.000Z');
  assert.equal(data.through, '2026-12-03');
  assert.equal(data.historyDays, 180);
  assert.deepEqual(data.packages.map((pkg) => pkg.name), ['@tupik/core', 'create-tupik']);
  const core = data.packages[0];
  assert.equal(core.created, '2026-11-01');
  assert.equal(core.daily.length, 33);
  assert.equal(core.daily[0].day, '2026-11-01');
  assert.equal(core.daily.at(-1).day, '2026-12-03');
  assert.equal(core.total, (33 * 34) / 2);
});

test('writeDownloads grava JSON válido de forma atômica', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'tupik-downloads-'));
  try {
    const file = join(dir, 'nested', 'downloads.json');
    await writeDownloads(file, { through: '2026-12-03', packages: [] });
    assert.deepEqual(JSON.parse(await readFile(file, 'utf8')), { through: '2026-12-03', packages: [] });
    assert.deepEqual(await readdir(join(dir, 'nested')), ['downloads.json']);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('parseArgs valida a data e a concorrência', () => {
  assert.equal(parseArgs(['--today', '2026-12-04']).today, '2026-12-04');
  assert.throws(() => parseArgs(['--today', '2026-02-30']), /YYYY-MM-DD/);
  assert.throws(() => parseArgs(['--concurrency', '0']), /positive integer/);
  assert.throws(() => parseArgs(['--wat']), /unknown argument/);
});

test('retryAfterMs lê segundos e data HTTP', () => {
  assert.equal(retryAfterMs('3'), 3000);
  assert.equal(retryAfterMs('Thu, 01 Jan 2026 00:00:10 GMT', Date.parse('2026-01-01T00:00:00Z')), 10_000);
  assert.equal(retryAfterMs(null), undefined);
  assert.equal(retryAfterMs('depois'), undefined);
});

test('fetchJson espera o Retry-After do 429 e, sem ele, dobra a espera', async () => {
  const waits = [];
  const responses = [
    new Response('', { status: 429, headers: { 'retry-after': '7' } }),
    new Response('', { status: 503 }),
    json({ ok: true }),
  ];
  const body = await fetchJson('https://example.test', {
    fetchImpl: async () => responses.shift(),
    sleep: async (ms) => waits.push(ms),
  });
  assert.deepEqual(body, { ok: true });
  assert.deepEqual(waits, [7000, 4000]);
});

test('fetchJson nunca espera menos que o backoff, mesmo com Retry-After 0', async () => {
  const waits = [];
  const responses = [
    new Response('', { status: 429, headers: { 'retry-after': '0' } }),
    new Response('', { status: 429, headers: { 'retry-after': '0' } }),
    json({ ok: true }),
  ];
  const body = await fetchJson('https://example.test', {
    fetchImpl: async () => responses.shift(),
    sleep: async (ms) => waits.push(ms),
  });
  assert.deepEqual(body, { ok: true });
  assert.deepEqual(waits, [2000, 4000]);
});

test('fetchJson não repete um 404', async () => {
  let calls = 0;
  await assert.rejects(
    fetchJson('https://example.test', { fetchImpl: async () => (calls++, new Response('', { status: 404 })), sleep: async () => {} }),
    /HTTP 404/,
  );
  assert.equal(calls, 1);
});

test('buildDownloads pula pacote publicado hoje, sem dia completo de downloads', async () => {
  const fetchImpl = async (url) => {
    if (url.startsWith('https://registry.npmjs.org/')) return json({ time: { created: '2026-12-04T10:00:00.000Z' } });
    throw new Error(`não devia buscar downloads: ${url}`);
  };
  const result = await buildDownloads({ names: ['@tupik/novo'], through: '2026-12-03', fetchImpl, attempts: 1 });
  assert.deepEqual(result.packages, []);
});

test('mergeDownloads mantém os dados antigos de pacote que sumiu do registry e avisa', async () => {
  const existing = {
    packages: [{ name: '@tupik/sumiu', created: '2026-01-01', total: 50, daily: [{ day: '2026-12-02', downloads: 5 }] }],
  };
  const fetchImpl = async (url) => {
    if (url.includes('%40tupik%2Fsumiu')) return new Response('', { status: 404 });
    if (url.startsWith('https://registry.npmjs.org/')) return json({ time: { created: '2026-12-01T00:00:00.000Z' } });
    return json({ downloads: [{ day: '2026-12-01', downloads: 3 }] });
  };
  const names = ['@tupik/sumiu', '@tupik/core'];
  const next = await buildDownloads({ names, through: '2026-12-02', fetchImpl, attempts: 1 });
  assert.deepEqual(unavailablePackages(existing, next, names), ['@tupik/sumiu']);
  const merged = mergeDownloads(existing, next, names);
  assert.deepEqual(merged.packages.map((pkg) => pkg.name), ['@tupik/core', '@tupik/sumiu']);
  assert.deepEqual(merged.packages[1], existing.packages[0]);
  // Pacote que saiu do monorepo (fora de names) é removido de propósito.
  assert.deepEqual(mergeDownloads(existing, next, ['@tupik/core']).packages.map((pkg) => pkg.name), ['@tupik/core']);
});

test('buildDownloads pula pacote recém-publicado que a API de downloads ainda responde com 404', async () => {
  const fetchImpl = async (url) => {
    const isNew = url.includes('novo');
    if (url.startsWith('https://registry.npmjs.org/')) {
      return json({ time: { created: isNew ? '2026-12-02T21:00:00.000Z' : '2026-12-01T00:00:00.000Z' } });
    }
    if (isNew) return new Response('{"error":"package @tupik/novo not found"}', { status: 404 });
    return json({ downloads: [{ day: '2026-12-01', downloads: 3 }, { day: '2026-12-02', downloads: 4 }] });
  };
  const result = await buildDownloads({ names: ['@tupik/core', '@tupik/novo'], through: '2026-12-02', fetchImpl, attempts: 1 });
  assert.deepEqual(result.packages.map((entry) => [entry.name, entry.total]), [['@tupik/core', 7]]);
  assert.equal(result.through, '2026-12-02');
});

test('buildDownloads pula pacote ainda não publicado no npm', async () => {
  const fetchImpl = async (url) => {
    if (url.includes('%40tupik%2Fnovo')) return new Response('', { status: 404 });
    if (url.startsWith('https://registry.npmjs.org/')) return json({ time: { created: '2026-12-01T00:00:00.000Z' } });
    return json({ downloads: [{ day: '2026-12-01', downloads: 3 }] });
  };
  const result = await buildDownloads({ names: ['@tupik/core', '@tupik/novo'], through: '2026-12-01', fetchImpl, attempts: 1 });
  assert.deepEqual(result.packages.map((entry) => entry.name), ['@tupik/core']);
});
