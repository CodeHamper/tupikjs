import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { lintSource, runLintCli } from '../index.js';

const INVALID = 'tupik/invalid-suppression';

describe('suppression comments', () => {
  const ids = (source: string): string[] => lintSource(source).map((d) => d.ruleId);

  it('reports an id without the tupik/ prefix and does not let it silence anything', () => {
    const diagnostics = lintSource(`// tupik-lint-disable-next-line no-dynamic-code\neval(code);`);
    expect(diagnostics.map((d) => d.ruleId)).toEqual([INVALID, 'tupik/no-dynamic-code']);
    const [invalid] = diagnostics;
    expect(invalid?.severity).toBe('error');
    expect(invalid?.line).toBe(1);
    expect(invalid?.message).toContain('tupik/no-dynamic-code');
  });

  it('reports an unknown rule id and keeps the finding it meant to silence', () => {
    expect(ids(`/* tupik-lint-disable tupik/no-such-rule */\neval(code);`)).toEqual([INVALID, 'tupik/no-dynamic-code']);
  });

  it('reports the bad id of a mixed list and still honours the good one', () => {
    expect(ids(`eval(a); const token = Math.random(); // tupik-lint-disable-line tupik/no-dynamic-code, no-insecure-random`).sort()).toEqual([INVALID, 'tupik/no-insecure-random']);
  });

  it('keeps the meaning of a bare directive: every rule on the line or in the file', () => {
    expect(ids(`// tupik-lint-disable -- generated file\neval(a);\nconst token = Math.random();`)).toEqual([]);
    expect(ids(`eval(a); // tupik-lint-disable-line`)).toEqual([]);
  });
});

describe('invalid suppression in the CLI outputs', () => {
  const SOURCE = `// tupik-lint-disable-next-line no-dynamic-code\neval(ctx.query.code);\n`;

  async function runWith(format: string): Promise<{ code: number; out: string }> {
    const dir = await mkdtemp(join(tmpdir(), 'tupik-lint-suppression-'));
    await writeFile(join(dir, 'a.ts'), SOURCE);
    let out = '';
    const code = await runLintCli(['a.ts', `--format=${format}`], { cwd: dir, stdout: (text) => (out += text) });
    return { code, out };
  }

  it('prints the invalid suppression in the text output and fails the run', async () => {
    const { code, out } = await runWith('text');
    expect(code).toBe(1);
    expect(out).toContain('tupik/invalid-suppression');
    expect(out).toContain('a.ts:1:');
  });

  it('lists the invalid suppression in the JSON output', async () => {
    const { out } = await runWith('json');
    const parsed = JSON.parse(out) as { diagnostics: Array<{ ruleId: string; line: number; severity: string }> };
    expect(parsed.diagnostics).toContainEqual(expect.objectContaining({ ruleId: INVALID, line: 1, severity: 'error' }));
  });

  it('writes the invalid suppression as a SARIF result', async () => {
    const { out } = await runWith('sarif');
    const sarif = JSON.parse(out) as { runs: Array<{ results: Array<{ ruleId: string; level: string }> }> };
    expect(sarif.runs[0]?.results).toContainEqual(expect.objectContaining({ ruleId: INVALID, level: 'error' }));
  });
});
