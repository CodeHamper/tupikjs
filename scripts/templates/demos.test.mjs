// Unit tests of the public demo metadata: a template advertises a live preview only when its entry names one, and
// the check reports every demo that does not answer 2xx. No test touches the network: fetch is injected.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { checkDemos, demoProblems } from './demos.mjs';
import { TEMPLATES, createCommand } from './templates.mjs';
import { templateMetadata } from './readme.mjs';

const repo = new URL('../../', import.meta.url);
const read = (path) => readFileSync(new URL(path, repo), 'utf8');

describe('template demo metadata', () => {
  it('names a demo only as an https URL without spaces', () => {
    for (const spec of TEMPLATES.filter((item) => item.demo)) {
      const url = new URL(spec.demo);
      assert.equal(url.protocol, 'https:', spec.slug);
      assert.doesNotMatch(spec.demo, /\s/, spec.slug);
    }
  });

  it('publishes null for a template without a demo, in template.json and in the templates index', () => {
    for (const spec of TEMPLATES.filter((item) => !item.demo)) {
      assert.equal(templateMetadata(spec).demo, null, spec.slug);
      const manifest = JSON.parse(read(`templates/${spec.slug}/template.json`));
      assert.equal(manifest.demo, null, spec.slug);
      const row = read('templates/README.md').split('\n').find((line) => line.startsWith(`| [\`${spec.slug}\`]`));
      assert.ok(row, `${spec.slug} has an index row`);
      assert.doesNotMatch(row, /Live preview/, spec.slug);
      assert.doesNotMatch(read(`templates/${spec.slug}/README.md`), /Live preview/, spec.slug);
    }
  });

  it('gives a template with a demo the same URL in template.json, its README and the index', () => {
    for (const spec of TEMPLATES.filter((item) => item.demo)) {
      const manifest = JSON.parse(read(`templates/${spec.slug}/template.json`));
      assert.equal(manifest.demo, spec.demo, spec.slug);
      assert.match(read(`templates/${spec.slug}/README.md`), new RegExp(`Live preview: ${spec.demo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`));
      assert.match(read('templates/README.md'), new RegExp(`\\[Live preview\\]\\(${spec.demo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\)`));
    }
  });

  it('keeps the create command of each template in its metadata', () => {
    for (const spec of TEMPLATES) assert.equal(templateMetadata(spec).create, createCommand(spec), spec.slug);
  });
});

describe('demoProblems', () => {
  const specs = [
    { slug: 'live', demo: 'https://live.example.test' },
    { slug: 'gone', demo: 'https://gone.example.test' },
    { slug: 'down', demo: 'https://down.example.test' },
    { slug: 'none', demo: null },
  ];

  it('reports a demo that answers a status outside 2xx, and one that cannot be reached', async () => {
    const fetchImpl = async (url) => {
      if (url.startsWith('https://down')) throw new Error('getaddrinfo ENOTFOUND');
      return new Response('', { status: url.startsWith('https://gone') ? 404 : 200 });
    };
    const results = await checkDemos(specs, fetchImpl);
    assert.deepEqual(
      results.map((item) => [item.slug, item.ok]),
      [
        ['live', true],
        ['gone', false],
        ['down', false],
      ],
    );
    const problems = demoProblems(results);
    assert.equal(problems.length, 2);
    assert.match(problems[0], /gone: https:\/\/gone\.example\.test answered 404/);
    assert.match(problems[0], /Remove the demo field/);
    assert.match(problems[1], /down: https:\/\/down\.example\.test could not be reached/);
  });

  it('returns no problem when every listed demo answers 2xx', async () => {
    const results = await checkDemos([specs[0]], async () => new Response('ok', { status: 200 }));
    assert.deepEqual(demoProblems(results), []);
  });

  it('does not fetch templates without a demo', async () => {
    const seen = [];
    await checkDemos([specs[3]], async (url) => {
      seen.push(url);
      return new Response('', { status: 200 });
    });
    assert.deepEqual(seen, []);
  });
});
