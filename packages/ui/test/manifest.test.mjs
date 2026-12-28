import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { FIELD_SCRIPTS, buildManifestFile, buildUi } from '../scripts/build.mjs';
import { CLASS_ROLES, MANIFEST_FORMAT, analyzeCss, buildManifest, manifestJson, parseRules, tokensFrom } from '../scripts/manifest.mjs';
import { specs } from '../specs/index.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
const ui = await buildUi();
const manifest = await buildManifestFile(ui.tokens);

const text = (value) => typeof value === 'object' && value !== null && typeof value.en === 'string' && value.en.trim() !== '' && typeof value.pt === 'string' && value.pt.trim() !== '';

describe('@tupik/ui manifest', () => {
  it('is deterministic: two builds give the same bytes', async () => {
    const again = await buildManifestFile();
    expect(manifestJson(again)).toBe(manifestJson(manifest));
    expect(manifestJson(manifest).endsWith('}\n')).toBe(true);
  });

  it('carries the format, the package version and the links', () => {
    expect(manifest.format).toBe(MANIFEST_FORMAT);
    expect(manifest.package).toEqual({ name: '@tupik/ui', version: pkg.version, license: 'MIT' });
    expect(manifest.links.manifest).toBe('https://tupik.org/ui/manifest.json');
    expect(manifest.links.llms).toBe('https://tupik.org/ui/llms.txt');
    expect(manifest.links.llmsFull).toBe('https://tupik.org/ui/llms-full.txt');
    for (const url of Object.values(manifest.links)) expect(url).toMatch(/^https:\/\/[a-z.]+\//);
    expect(manifest.layers).toEqual(['tk.tokens', 'tk.base', 'tk.layout', 'tk.components', 'tk.motion', 'tk.utilities']);
    expect(ui.css).toContain(`@layer ${manifest.layers.join(', ')};`);
    expect(manifest.brandPresets).toEqual(['signal', 'violet', 'emerald', 'rose', 'ember', 'graphite']);
    expect(manifest.themes).toEqual(['light', 'dark']);
  });

  it('lists every token of the tokens layer, with the dark value where the theme changes it', () => {
    const declared = new Set([...ui.tokens.matchAll(/(--tk-[\w-]+)\s*:/g)].map((match) => match[1]));
    const names = manifest.tokens.map((token) => token.name);
    expect(new Set(names).size).toBe(names.length);
    expect(new Set(names)).toEqual(declared);
    for (const token of manifest.tokens) {
      expect(['scale', 'palette', 'theme'], token.name).toContain(token.kind);
      expect(token.value, token.name).not.toBe('');
      expect(ui.tokens, token.name).toContain(`${token.name}: ${token.value};`);
      if (token.dark !== undefined) expect(ui.tokens, token.name).toContain(`${token.name}: ${token.dark};`);
    }
    expect(manifest.tokens.find((token) => token.name === '--tk-primary')?.kind).toBe('theme');
    expect(manifest.tokens.find((token) => token.name === '--tk-neutral-500')?.kind).toBe('palette');
    expect(manifest.tokens.some((token) => token.dark !== undefined)).toBe(true);
  });

  it('gives every component the same shape, sorted by id', () => {
    const ids = manifest.components.map((component) => component.id);
    expect(ids).toEqual([...ids].sort());
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBe(specs.length);
    for (const component of manifest.components) {
      const where = component.id;
      expect(Object.keys(component).filter((key) => key !== 'selectors'), where).toEqual([
        'id', 'name', 'description', 'selector', 'files', 'script', 'classes', 'attributes', 'customProperties', 'accessibility', 'usage', 'tokens', 'doc',
      ]);
      expect(text(component.name), where).toBe(true);
      expect(text(component.description), where).toBe(true);
      expect(typeof component.script, where).toBe('boolean');
      expect(component.files.length, where).toBeGreaterThan(0);
      for (const cls of component.classes) {
        expect(CLASS_ROLES, `${where} .${cls.name}`).toContain(cls.role);
        expect(cls.states, `${where} .${cls.name}`).toEqual([...cls.states].sort());
      }
      for (const attribute of component.attributes) {
        expect(text(attribute.description), `${where} ${attribute.name}`).toBe(true);
        expect(typeof attribute.styled, `${where} ${attribute.name}`).toBe('boolean');
      }
      if (component.accessibility.applicable) {
        expect(component.accessibility.notes.length, where).toBeGreaterThan(0);
        for (const note of component.accessibility.notes) expect(text(note), where).toBe(true);
      } else expect(text(component.accessibility.reason), where).toBe(true);
      expect(component.usage.do.length, where).toBeGreaterThan(0);
      expect(component.usage.dont.length, where).toBeGreaterThan(0);
      for (const rule of [...component.usage.do, ...component.usage.dont]) expect(text(rule), where).toBe(true);
      expect(component.tokens, where).toEqual([...component.tokens].sort());
      expect(component.doc.url, where).toBe(`https://tupik.org/ui/docs/${component.doc.slug}/#contract`);
      expect(component.doc.markdown, where).toBe(`https://tupik.org/ui/docs/${component.doc.slug}.md`);
      expect(component.doc.markdownPt, where).toBe(`https://tupik.org/ui/docs/${component.doc.slug}.pt-BR.md`);
    }
  });

  it('matches the real files: every class, file, token and attribute exists in the package', async () => {
    const tokenNames = new Set(manifest.tokens.map((token) => token.name));
    const styles = ui.css.replace(/\/\*[\s\S]*?\*\//g, '');
    const scripts = (await Promise.all(['ui.js', ...FIELD_SCRIPTS, 'data.js'].map((file) => readFile(path.join(root, 'src', file), 'utf8')))).join('\n');
    for (const component of manifest.components) {
      const css = (await Promise.all(component.files.map((file) => readFile(path.join(root, 'src', file), 'utf8')))).join('\n');
      for (const cls of component.classes) {
        expect(ui.componentClasses, `${component.id} .${cls.name}`).toContain(cls.name);
        expect(ui.classesTxt, `${component.id} .${cls.name}`).toContain(`\n${cls.name}\n`);
      }
      if (component.selector.startsWith('.')) expect(css, component.id).toContain(component.selector);
      for (const token of component.tokens) {
        expect(tokenNames.has(token) || ui.css.includes(`${token}:`), `${component.id} ${token}`).toBe(true);
        expect(ui.css, `${component.id} ${token}`).toContain(`var(${token}`);
      }
      for (const property of component.customProperties) expect(ui.css, `${component.id} ${property}`).toContain(`var(${property}`);
      for (const attribute of component.attributes) {
        const key = /^[\w-]+/.exec(attribute.name)?.[0] ?? '';
        const styled = styles.includes(`[${key}`) || styles.includes(`attr(${key})`) || (key === 'disabled' && styles.includes(':disabled'));
        expect(attribute.styled, `${component.id} ${attribute.name}`).toBe(styled);
        // Um atributo que o CSS não lê só existe por causa do script, e o componente diz que precisa dele.
        if (!styled) {
          expect(scripts, `${component.id} ${attribute.name}`).toContain(key);
          expect(component.script, `${component.id} ${attribute.name}`).toBe(true);
        }
      }
    }
  });

  it('claims every component and layout class exactly once', () => {
    const claimed = manifest.components.flatMap((component) => component.classes.map((cls) => cls.name));
    expect(new Set(claimed).size).toBe(claimed.length);
    const artifacts = new Set(ui.componentClasses.filter((name) => !claimed.includes(name)));
    // classes.txt também lista o marcador do script e pedaços de URL e de nomes de arquivo nos comentários do CSS.
    expect([...artifacts].sort()).toEqual(['js', 'org', 'tk-js', 'w3']);
    expect(manifest.script).toEqual({ file: 'ui.js', readyClass: 'tk-js' });
  });

  it('derives the states from the selectors', () => {
    const button = manifest.components.find((component) => component.id === 'button');
    const base = button.classes.find((cls) => cls.name === 'btn');
    expect(base.role).toBe('base');
    expect(base.states).toEqual(expect.arrayContaining([':active', ':disabled', ':focus-visible', ':hover', '[aria-busy="true"]', '[aria-disabled="true"]']));
    expect(button.classes.find((cls) => cls.name === 'btn-primary')).toEqual({ name: 'btn-primary', role: 'variant', states: [':hover'] });
    expect(button.classes.find((cls) => cls.name === 'btn-lg')).toEqual({ name: 'btn-lg', role: 'size', states: [] });
    expect(button.files).toEqual(['components/button.css']);
    expect(button.tokens).toContain('--tk-primary');
    expect(button.customProperties).toContain('--btn-bg');
    const modal = manifest.components.find((component) => component.id === 'modal');
    expect(modal.script).toBe(true);
    expect(modal.attributes.map((attribute) => attribute.name)).toEqual(expect.arrayContaining(['open', 'data-open="<id>"', 'data-close']));
  });

  it('describes the chat components on their own docs page, with roles, states and attributes', () => {
    const byId = (id) => manifest.components.find((component) => component.id === id);
    for (const id of ['chat', 'composer', 'tool-call', 'typing', 'citation', 'sources']) {
      expect(byId(id)?.doc.slug, id).toBe('chat');
      expect(byId(id)?.files, id).toEqual(['components/chat.css']);
    }
    const chat = byId('chat');
    expect(chat.classes.find((cls) => cls.name === 'message')).toEqual({
      name: 'message', role: 'part', states: ['[aria-busy="true"]', '[data-role="assistant"]', '[data-role="system"]', '[data-role="user"]', '[data-state="error"]'],
    });
    expect(chat.classes.find((cls) => cls.name === 'chat-bubbles')?.role).toBe('variant');
    expect(chat.script).toBe(false);

    const composer = byId('composer');
    expect(composer.script).toBe(true);
    expect(composer.classes.find((cls) => cls.name === 'composer').states).toEqual(
      expect.arrayContaining([':focus-within', ':hover', ':has(:disabled)', ':has([aria-invalid="true"])']),
    );
    expect(composer.attributes.find((attribute) => attribute.name === 'data-composer')?.styled).toBe(false);
    expect(composer.customProperties).toContain('--composer-max');

    const tool = byId('tool-call');
    expect(tool.classes.find((cls) => cls.name === 'tool-call').states).toEqual(['[data-state="done"]', '[data-state="error"]', '[data-state="running"]', '[open]']);
    expect(tool.classes.find((cls) => cls.name === 'tool-call-header').states).toEqual(expect.arrayContaining([':focus-visible', ':hover']));
  });

  it('describes the copy button, the diff, the status and the new states of existing components', () => {
    const byId = (id) => manifest.components.find((component) => component.id === id);
    const copy = byId('copy-button');
    expect(copy.selector).toBe('[data-copy]');
    expect(copy.script).toBe(true);
    expect(copy.selectors).toEqual([{ selector: '[data-copy]', states: [':hover', '[data-copied]'] }]);
    expect(copy.attributes.map((attribute) => attribute.name)).toEqual(['data-copy-text="<text>"', 'data-copied', 'data-copied-label="<text>"']);
    expect(byId('diff').classes.find((cls) => cls.name === 'diff-line').states).toEqual(['[data-diff="add"]', '[data-diff="del"]', '[data-diff="hunk"]']);
    expect(byId('status').classes.map((cls) => `${cls.role}:${cls.name}`)).toEqual(['base:status', 'modifier:status-pulse']);
    expect(byId('status').doc.slug).toBe('badges-alerts');

    expect(byId('progress').classes.filter((cls) => cls.role === 'size').map((cls) => cls.name)).toEqual(['progress-sm', 'progress-lg']);
    expect(byId('progress').classes.map((cls) => cls.name)).toContain('progress-indeterminate');
    expect(byId('steps').classes.find((cls) => cls.name === 'step').states).toEqual(expect.arrayContaining(['[aria-current="step"]', '[data-state="current"]', '[data-state="done"]']));
    expect(byId('steps').classes.find((cls) => cls.name === 'steps-vertical')?.role).toBe('modifier');
    expect(byId('field').classes.map((cls) => cls.name)).toEqual(expect.arrayContaining(['field-success', 'field-count']));
    expect(byId('field').script).toBe(true);
    expect(byId('input').classes.find((cls) => cls.name === 'input').states).toContain('[data-valid="true"]');
    expect(byId('tooltip').script).toBe(true);
    expect(byId('tooltip').attributes.map((attribute) => attribute.name)).toContain('data-tooltip-hidden');
    expect(byId('menu-button').attributes.map((attribute) => attribute.name)).toContain('aria-disabled="true"');
    expect(byId('menu').classes.find((cls) => cls.name === 'menu-item').states).toEqual(expect.arrayContaining([':disabled', '[aria-disabled="true"]']));
  });

  it('describes the loading state and the loading bar on their own page, with no script', () => {
    const byId = (id) => manifest.components.find((component) => component.id === id);
    for (const id of ['loading', 'loading-bar']) {
      expect(byId(id)?.doc.slug, id).toBe('loading');
      expect(byId(id)?.files, id).toEqual(['components/loading.css']);
      expect(byId(id)?.script, id).toBe(false);
    }
    expect(byId('loading').classes.map((cls) => `${cls.role}:${cls.name}`).sort()).toEqual([
      'base:loading', 'part:loading-region', 'variant:loading-inline', 'variant:loading-overlay',
    ]);
    expect(byId('loading-bar').classes.map((cls) => `${cls.role}:${cls.name}`).sort()).toEqual(['base:loading-bar', 'modifier:loading-bar-local']);
    expect(byId('loading').customProperties).toEqual(expect.arrayContaining(['--loading-min', '--size']));
    expect(byId('loading-bar').customProperties).toEqual(expect.arrayContaining(['--loading-delay', '--h']));
  });

  it('is what the build writes and the package exports', async () => {
    expect(pkg.exports['./manifest']).toBe('./dist/manifest.json');
    const written = await readFile(path.join(root, 'dist/manifest.json'), 'utf8').catch(() => undefined);
    if (written !== undefined) expect(written).toBe(manifestJson(manifest));
  });
});

describe('manifest builder checks', () => {
  const base = {
    pkg: { name: '@tupik/ui', version: '0.0.0', license: 'MIT', homepage: 'https://tupik.org/ui/', repository: { url: 'https://example.test/r.git', directory: 'packages/ui' } },
    cfg: { colors: { palettes: {} }, breakpoints: {}, brandPresets: {}, themes: {} },
    tokensCss: ':root { --tk-fg: black; }',
    sources: { 'components/x.css': '.x { color: var(--tk-fg); } .x-big { font-size: 2rem; } .x[data-on] { opacity: 1; }' },
    scripts: { 'ui.js': "document.documentElement.classList.add('tk-js');" },
  };
  const l = (en, pt) => ({ en, pt });
  const spec = (extra = {}) => ({
    id: 'x', name: l('X', 'X'), description: l('An x.', 'Um x.'), doc: 'x', base: ['.x'], sizes: ['x-big'],
    attributes: [{ name: 'data-on', on: '.x', description: l('On.', 'Ligado.') }],
    a11y: [l('Note.', 'Nota.')], do: [l('Do.', 'Faça.')], dont: [l('Do not.', 'Não faça.')], ...extra,
  });
  const build = (specs, extra = {}) => buildManifest({ ...base, ...extra, specs });

  it('accepts a spec that matches the code', () => {
    const [component] = build([spec()]).components;
    expect(component.classes).toEqual([{ name: 'x', role: 'base', states: ['[data-on]'] }, { name: 'x-big', role: 'size', states: [] }]);
    expect(component.tokens).toEqual(['--tk-fg']);
  });

  it('refuses a class that is not in the CSS, a class claimed twice and a class nobody claims', () => {
    expect(() => build([spec({ variants: ['x-ghost'] })])).toThrow(/class \.x-ghost is not in the CSS/);
    expect(() => build([spec(), spec({ id: 'y', sizes: [] })])).toThrow(/class \.x is claimed by "x" and "y"/);
    expect(() => build([spec({ sizes: [] })])).toThrow(/no spec claims \.x-big/);
  });

  it('refuses an attribute the code does not know and one the spec forgot', () => {
    expect(() => build([spec({ attributes: [...spec().attributes, { name: 'data-nope', on: '.x', description: l('a', 'b') }] })])).toThrow(/attribute data-nope is in neither/);
    expect(build([spec()]).components[0].attributes[0].styled).toBe(true);
    expect(() => build([spec({ attributes: [] })])).toThrow(/the CSS styles \[data-on\] but the spec does not declare it/);
  });

  it('refuses a spec without accessibility notes or usage rules, and an unknown token', () => {
    expect(() => build([spec({ a11y: [] })])).toThrow(/accessibility notes or mark it not applicable/);
    expect(() => build([spec({ dont: [] })])).toThrow(/`do` and `dont` need at least one rule each/);
    expect(() => build([spec()], { tokensCss: ':root { --tk-bg: white; }' })).toThrow(/unknown token --tk-fg/);
    const [component] = build([spec({ a11y: { notApplicable: l('No.', 'Não.') } })]).components;
    expect(component.accessibility).toEqual({ applicable: false, reason: l('No.', 'Não.') });
  });

  it('parses rules inside at-rules and skips keyframes', () => {
    const rules = parseRules('/* .ghost {} */ @media (min-width: 1px) { .a, .b:is(:hover, .c) { x: y } } @keyframes k { from { a: b } } .d { e: f }');
    expect(rules.map((rule) => rule.selectors)).toEqual([['.a', '.b:is(:hover, .c)'], ['.d']]);
    expect([...analyzeCss({ 'a.css': '.a:not(.tk-js) .b[open] { background: url("https://www.w3.org/x.svg") }' }).classes.keys()]).toEqual(['a', 'tk-js', 'b']);
    expect(tokensFrom(':root { --tk-a: 1; } [data-theme="dark"] { --tk-a: 2; }', {})).toEqual([{ name: '--tk-a', kind: 'theme', value: '1', dark: '2' }]);
  });
});
