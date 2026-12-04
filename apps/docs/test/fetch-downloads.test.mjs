import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import {
  addDays,
  buildDownloads,
  chunkRange,
  fetchDaily,
  mergeDaily,
  mergeDownloads,
  parseArgs,
  writeDownloads,
} from '../scripts/fetch-downloads.mjs';

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const daysBetween = (start, end) =>
  Math.round((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86_400_000) + 1;

test('chunkRange divide uma série longa em janelas contíguas de no máximo 18 meses', () => {
  const chunks = chunkRange('2024-01-01', '2026-12-03');
  assert.equal(chunks[0].start, '2024-01-01');
  assert.equal(chunks.at(-1).end, '2026-12-03');
  for (let index = 0; index < chunks.length; index += 1) {
    const chunk = chunks[index];
    assert.ok(daysBetween(chunk.start, chunk.end) <= 550, `janela longa demais: ${chunk.start}:${chunk.end}`);
    if (index > 0) assert.equal(chunk.start, addDays(chunks[index - 1].end, 1), 'buraco entre janelas');
  }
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

test('buildDownloads soma o total, mantém só o histórico recente e ordena os pacotes', async () => {
  const fetchImpl = async (url) => {
    if (url.includes('registry.npmjs.org')) {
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
