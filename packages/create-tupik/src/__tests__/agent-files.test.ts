import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import { agentFiles, MIGRATION_GUIDE, readSkill, section, skillRoot, SKILL_DIR, SKILL_PATH } from '../agent-files.js';
import { renderTemplate, TEMPLATES } from '../templates.js';

const source = new URL('../../../../skills/tupik/', import.meta.url);
const read = (path: string): string => readFileSync(new URL(path, source), 'utf8');
const referenceNames = readdirSync(new URL('references/', source)).filter((name) => name.endsWith('.md')).sort();

describe('agent files', () => {
  it('ships the skill and every reference unchanged from skills/tupik', () => {
    const files = agentFiles('demo', 'Node.js');
    expect(files[SKILL_PATH]).toBe(read('SKILL.md'));
    expect(referenceNames.length).toBeGreaterThan(0);
    for (const name of referenceNames) expect(files[`${SKILL_DIR}/references/${name}`]).toBe(read(`references/${name}`));
  });

  it('copies the rules and the checklist of the skill into AGENTS.md', () => {
    const skill = read('SKILL.md');
    const agents = agentFiles('demo', 'Node.js')['AGENTS.md'] ?? '';
    expect(agents).toContain(section(skill, 'Non-negotiable rules'));
    expect(agents).toContain(section(skill, 'Before you finish'));
    expect(agents).toContain(SKILL_PATH);
    expect(agents).not.toMatch(/\]\(references\//); // skill-relative links would break at the project root
  });

  it('carries the migration playbook, with a link to the guide, before the final checklist', () => {
    const agents = agentFiles('demo', 'Node.js')['AGENTS.md'] ?? '';
    expect(MIGRATION_GUIDE).toBe('https://tupik.org/docs/migration/');
    expect(agents).toContain('## Migrating an existing app');
    expect(agents).toContain('one route\nfamily per pull request');
    expect(agents).toContain(MIGRATION_GUIDE);
    expect(agents.indexOf('## Migrating an existing app')).toBeLessThan(agents.indexOf('## Before you finish'));
  });

  it('links every skill file from llms.txt', () => {
    const files = agentFiles('demo', 'Bun');
    const llms = files['llms.txt'] ?? '';
    for (const path of Object.keys(files).filter((key) => key.startsWith(SKILL_DIR))) expect(llms).toContain(`](${path})`);
    expect(llms).toContain('A Tupik API for Bun');
  });

  it('withDataMap is explicit and independent of the entry point', () => {
    const withMap = agentFiles('demo', 'Node.js', undefined, 'src/server.ts', true)['AGENTS.md'] ?? '';
    expect(withMap).toContain('npm run data-map');
    const withoutMap = agentFiles('demo', 'Node.js', undefined, 'src/index.ts', false)['AGENTS.md'] ?? '';
    expect(withoutMap).not.toContain('npm run data-map');
  });

  it.each(TEMPLATES)('%s template includes the agent files', (template) => {
    const files = renderTemplate(template, 'demo');
    expect(Object.keys(files)).toEqual(expect.arrayContaining(['AGENTS.md', 'llms.txt', SKILL_PATH]));
  });

  it('reads a skill from another root and needs its sections', () => {
    expect(Object.keys(readSkill(source))).toEqual(['SKILL.md', ...referenceNames.map((name) => `references/${name}`)]);
    expect(() => section('# Title\n\n## Other\n', 'Non-negotiable rules')).toThrow(/no "## Non-negotiable rules" section/);
    expect(() => agentFiles('demo', 'Node.js', {})).toThrow(/no SKILL.md/);
    expect(section('## A\none\n## B\ntwo\n', 'A')).toBe('one');
    expect(section('## A\none\n## B\ntwo\n', 'B')).toBe('two');
  });

  it('skillRoot takes the first root that holds SKILL.md and throws when none does', () => {
    const missing = new URL('./does-not-exist/', import.meta.url);
    expect(skillRoot([missing, source])).toBe(source);
    expect(() => skillRoot([])).toThrow(/skill is missing/);
    expect(() => skillRoot([missing])).toThrow(/skill is missing/);
  });

  it('readSkill works without a references folder and skips entries that are not Markdown', () => {
    const root = mkdtempSync(join(tmpdir(), 'create-tupik-skill-'));
    try {
      writeFileSync(join(root, 'SKILL.md'), '# Skill\n');
      const url = pathToFileURL(root + '/');
      expect(readSkill(url)).toEqual({ 'SKILL.md': '# Skill\n' });

      mkdirSync(join(root, 'references'));
      writeFileSync(join(root, 'references', 'a.md'), 'A\n');
      writeFileSync(join(root, 'references', 'notes.txt'), 'not a reference\n');
      expect(readSkill(url)).toEqual({ 'SKILL.md': '# Skill\n', 'references/a.md': 'A\n' });
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
