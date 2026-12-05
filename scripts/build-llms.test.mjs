import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { test } from 'node:test';
import { buildFull, buildIndex, firstSentence, sources, stripFrontmatter, summary } from './build-llms.mjs';

test('summary reads the title and the first paragraph, skipping frontmatter, quotes and code', () => {
  const markdown = '---\nname: x\n---\n# Title\n\n> note\n\nFirst line\nsecond line.\n\nNext paragraph.\n';
  assert.deepEqual(summary(markdown), { title: 'Title', text: 'First line second line.' });
  assert.equal(stripFrontmatter('# No frontmatter\n'), '# No frontmatter\n');
});

test('firstSentence stops at the first period followed by a space or the end', () => {
  assert.equal(firstSentence('Use `a.b` here. Then more.'), 'Use `a.b` here.');
  assert.equal(firstSentence('No period'), 'No period');
});

test('the index links the skill, every reference and every package README', () => {
  const groups = sources();
  const index = buildIndex(groups);
  assert.match(index, /^# Tupik\n\n> /);
  const references = readdirSync(new URL('../skills/tupik/references/', import.meta.url)).filter((name) => name.endsWith('.md'));
  for (const name of references) assert.ok(index.includes(`skills/tupik/references/${name})`), name);
  for (const path of groups.packages) assert.ok(index.includes(`${path})`), path);
});

test('the full text holds every source once', () => {
  const groups = sources();
  const full = buildFull(groups);
  for (const path of [...groups.skill, ...groups.packages, ...groups.examples]) {
    assert.equal(full.split(`<!-- source: ${path} -->`).length, 2, path);
  }
  assert.ok(!full.includes('\nname: tupik\n'), 'skill frontmatter is stripped');
});

test('the examples are sources: README and src/app.ts of every example app', () => {
  const { examples } = sources();
  for (const name of ['minimal', 'webhooks', 'realtime', 'mcp-server', 'saas-workers-d1', 'hono-mount']) {
    assert.ok(examples.includes(`examples/${name}/README.md`), name);
    assert.ok(examples.includes(`examples/${name}/src/app.ts`), name);
  }
  const index = buildIndex();
  assert.match(index, /## Examples/);
  for (const path of examples) assert.ok(index.includes(`${path})`), path);
});
