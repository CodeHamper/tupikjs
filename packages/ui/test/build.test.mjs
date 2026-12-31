import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { buildUi, esc } from '../scripts/build.mjs';

const out = await buildUi();
const srcDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src');

describe('@tupik/ui build', () => {
  it('declares the cascade layers in order', () => {
    expect(out.css).toContain('@layer tk.tokens, tk.base, tk.layout, tk.components, tk.motion, tk.utilities;');
  });

  it('generates light and dark themes and every brand preset', () => {
    expect(out.css).toMatch(/\[data-theme="dark"\]/);
    for (const brand of ['signal', 'violet', 'emerald', 'rose', 'ember', 'graphite']) {
      expect(out.css).toContain(`[data-brand="${brand}"]`);
    }
  });

  it('keeps hard-coded colors out of components (tokens only)', () => {
    const components = out.css.slice(out.css.indexOf('@layer tk.components {'), out.css.indexOf('@layer tk.utilities {'));
    const hex = components.replace(/url\("data:[^"]*"\)/g, '').match(/#[0-9a-f]{3,8}\b/gi) ?? [];
    expect(hex).toEqual([]);
  });

  it('lists component and utility classes', () => {
    for (const cls of ['btn', 'btn-primary', 'card', 'navbar', 'app-shell', 'stat']) {
      expect(out.componentClasses).toContain(cls);
    }
    for (const cls of ['flex', 'md:grid-cols-3', 'hover:bg-primary', 'p-4', 'text-muted']) {
      expect(out.utilityClasses).toContain(cls);
    }
  });

  it('lists the effect primitives', () => {
    const effects = [
      'surface-glass', 'border-gradient', 'border-beam',
      'bg-grid', 'bg-dots', 'bg-mesh', 'bg-noise', 'glow', 'segmented',
      'divider-label', 'text-shimmer', 'btn-shine',
    ];
    for (const cls of effects) expect(out.componentClasses).toContain(cls);
  });

  it('sem marketing, .reveal nem spotlight (Task 7: padrões vivem no @tupik/ui-blocks)', () => {
    const removidas = [
      'reveal', 'card-spotlight', 'is-visible',
      'hero', 'hero-center', 'hero-content', 'hero-glow', 'hero-grid', 'hero-actions', 'hero-note',
      'display', 'headline', 'lead', 'eyebrow', 'title', 'pill', 'section-header', 'section-header-center',
      'text-gradient', 'text-highlight', 'bento', 'bento-wide', 'bento-half', 'bento-full',
      'feature', 'feature-title', 'feature-text', 'feature-inline',
      'check-list', 'is-off', 'price-card', 'price-name', 'price-amount', 'price-featured',
      'testimonial', 'stars', 'metric', 'cta-band', 'cta-band-brand',
      'footer', 'footer-grid', 'footer-brand', 'footer-title', 'footer-links', 'footer-bottom',
      'logo-cloud', 'screenshot', 'browser-bar',
    ];
    for (const cls of removidas) expect(out.componentClasses).not.toContain(cls);
    expect(out.css).not.toContain('.reveal');
    expect(out.css).not.toContain('.card-spotlight');
    expect(out.classesTxt).not.toMatch(/^(reveal|card-spotlight|hero|price-card|cta-band)$/m);
  });

  it('uses the dark ink canvas and low-alpha borders in dark mode', () => {
    const dark = out.css.slice(out.css.indexOf('[data-theme="dark"], [data-theme="dark"] [data-brand]'));
    expect(dark).toContain('--tk-canvas: oklch(0.15 0.028');
    expect(dark).toMatch(/--tk-border: oklch\(1 0 0 \/ 0\.08\)/);
  });

  it('keeps primary and primary-hover distinct in both themes', () => {
    const pick = (scope, name) => scope.match(new RegExp(`--tk-${name}:\\s*([^;]+);`))?.[1];
    const light = out.css.slice(out.css.indexOf('[data-theme="light"]'), out.css.indexOf('[data-theme="dark"]'));
    expect(pick(light, 'primary')).toBe('var(--tk-brand-700)');
    expect(pick(light, 'primary-hover')).toBe('var(--tk-brand-800)');
    const dark = out.css.slice(out.css.indexOf('[data-theme="dark"]'));
    expect(pick(dark, 'primary')).not.toBe(pick(dark, 'primary-hover'));
  });

  it('minifies to a reasonable size', () => {
    expect(out.min.length).toBeLessThan(out.css.length);
    expect(out.min.length).toBeLessThan(260 * 1024);
  });

  it('ships readable prose defaults (18px, line-height 1.7, 68ch measure)', () => {
    expect(out.tokens).toContain('--tk-measure: 68ch;');
    expect(out.css).toMatch(/\.prose\s*\{[^}]*max-width:\s*var\(--tk-measure\);[^}]*font-size:\s*var\(--prose-fs,\s*1\.125rem\);[^}]*line-height:\s*1\.7;/);
    expect(out.css).toMatch(/\.prose\s+p\s*\{\s*text-wrap:\s*pretty;\s*\}/);
    expect(out.css).toMatch(/\.prose\s+:is\(h2, h3, h4\)\s*\{[^}]*text-wrap:\s*balance;/);
  });

  it('styles the form error state emitted by enhanceForms (aria-invalid and data-field-error)', () => {
    expect(out.css).toContain('.field-error, [data-field-error], [data-error-for]');
    expect(out.css).toContain('.field-error:empty, [data-field-error]:empty, [data-error-for]:empty { display: none; }');
    expect(out.css).toContain('.select[aria-invalid="true"]:focus');
    expect(out.css).toMatch(/\.input:user-invalid, \.select:user-invalid, \.textarea:user-invalid \{ --input-border: var\(--tk-danger\); \}/);
  });

  it('neutralizes every global animation under prefers-reduced-motion', () => {
    expect(out.css).toMatch(/@media \(prefers-reduced-motion: reduce\)\s*\{\s*\*, ::before, ::after \{[^}]*animation-duration: 0\.01ms !important/);
  });

  it('lists the chat, feedback and state classes added for assisted interfaces', () => {
    const added = [
      'chat', 'chat-bubbles', 'chat-compact', 'message', 'message-body', 'message-meta', 'message-content', 'message-actions',
      'composer', 'composer-input', 'composer-attachments', 'composer-toolbar', 'composer-actions', 'composer-hint',
      'tool-call', 'tool-call-header', 'tool-call-name', 'tool-call-status', 'tool-call-body',
      'typing', 'citation', 'sources', 'source', 'source-title', 'source-meta',
      'diff', 'diff-line', 'status', 'status-pulse',
      'progress-sm', 'progress-lg', 'progress-indeterminate', 'steps-vertical', 'field-success', 'field-count',
    ];
    for (const cls of added) {
      expect(out.componentClasses, cls).toContain(cls);
      expect(out.classesTxt, cls).toContain(`\n${cls}\n`);
    }
    expect(out.min).toContain('.composer-input');
  });

  it('keeps the chat component inside the components layer, before the effects', () => {
    const components = out.css.slice(out.css.indexOf('@layer tk.components {'), out.css.indexOf('@layer tk.utilities {'));
    expect(components.indexOf('.chat {')).toBeGreaterThan(components.indexOf('.code-block {'));
    expect(components.indexOf('.chat {')).toBeLessThan(components.indexOf('.surface-glass'));
  });

  it('draws message roles, streaming and tool states from attributes, never from classes', () => {
    for (const selector of [
      '.message[data-role="user"]', '.message[data-role="system"]', '.message[aria-busy="true"] .message-content > :last-child::after',
      '.message[data-state="error"] .message-content', '.tool-call[data-state="running"]', '.tool-call[data-state="done"]',
      '.tool-call[data-state="error"]', '.diff-line[data-diff="add"]', '.diff-line[data-diff="del"]', '.status[data-status="success"]',
      '.field-count[data-state="over"]', '.input[data-valid="true"]', '.step[aria-current="step"]',
      '[data-menu] [role="menuitem"][aria-disabled="true"]', '[data-combobox] [role="option"][aria-disabled="true"]',
      '[data-tooltip][data-tooltip-hidden]::after', '[data-copy][data-copied]',
    ]) {
      expect(out.css, selector).toContain(selector);
    }
  });

  it('stops the page behind any open modal and keeps the place of its scrollbar', () => {
    expect(out.css).toMatch(/html:has\(dialog\.modal:modal\) \{ overflow: hidden; scrollbar-gutter: stable; \}/);
  });

  it('gives links in a banner the text colour of the banner, made for the inverted background', () => {
    expect(out.css).toMatch(/\.banner a \{ color: inherit;/);
  });

  it('puts the focus ring of the composer on the whole box and keeps the error and disabled states', () => {
    expect(out.css).toMatch(/\.composer:focus-within \{[^}]*border-color: var\(--tk-primary\);[^}]*box-shadow: 0 0 0 4px/);
    expect(out.css).toContain('.composer:has(.composer-input[aria-invalid="true"]) { border-color: var(--tk-danger); }');
    expect(out.css).toContain('.composer:has(.composer-input:disabled)');
    expect(out.css).toMatch(/\.composer-input \{[^}]*field-sizing: content;/);
  });

  it('stops or slows every new animation under prefers-reduced-motion', async () => {
    const block = (file) => readFile(path.join(srcDir, 'components', file), 'utf8').then((css) => css.slice(css.lastIndexOf('@media (prefers-reduced-motion: reduce)')));
    const chat = await block('chat.css');
    expect(chat).toContain('.message[aria-busy="true"] .message-content > :last-child::after { animation: none; }');
    expect(chat).toContain('.typing { animation: none; }');
    expect(chat).toContain('.tool-call[data-state="running"] > .tool-call-header::before { animation-duration: 2.4s; }');
    expect(await block('badge.css')).toMatch(/\.status-pulse::before \{ animation: none;/);
    const feedback = await readFile(path.join(srcDir, 'components', 'feedback.css'), 'utf8');
    expect(feedback).toMatch(/prefers-reduced-motion: reduce\) \{[^@]*\.progress-indeterminate::before \{[^}]*animation: none;/);
    const content = await readFile(path.join(srcDir, 'components', 'content.css'), 'utf8');
    expect(content).toMatch(/prefers-reduced-motion: reduce\) \{\s*\.accordion details::details-content, \.accordion summary::after \{ transition: none; \}/);
  });

  it('animates the accordion only where the browser can interpolate to auto', () => {
    expect(out.css).toMatch(/@supports \(interpolate-size: allow-keywords\) \{\s*\.accordion \{ interpolate-size: allow-keywords; \}/);
    expect(out.min).toContain('interpolate-size:allow-keywords');
    expect(out.min).toContain('::details-content');
  });

  it('keeps the loading state readable with no motion and with forced colors', async () => {
    const css = await readFile(path.join(srcDir, 'components', 'loading.css'), 'utf8');
    const reduced = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'), css.indexOf('@media (forced-colors: active)'));
    expect(reduced).toContain('.loading::before, .loading-bar::before { animation: none; }');
    expect(reduced).toContain('.loading-bar::before { width: 100%; }');
    const forced = css.slice(css.indexOf('@media (forced-colors: active)'));
    expect(forced).toContain('border-top-color: Highlight');
    expect(forced).toContain('.loading-bar::before { background: Highlight;');
  });

  it('leaves `hidden` in charge of the idle loading bar and keeps it out of the way', async () => {
    const css = await readFile(path.join(srcDir, 'components', 'loading.css'), 'utf8');
    const bar = /\n\.loading-bar \{([^}]*)\}/.exec(css)?.[1] ?? '';
    // With no `display` of its own, the browser rule for [hidden] wins even where the package reset is not loaded.
    expect(bar).not.toMatch(/(^|[\s;])display\s*:/);
    expect(bar).toContain('pointer-events: none;');
    // The entrance waits, so a fast load does not flash.
    expect(bar).toContain('var(--loading-delay, 150ms)');
  });

  it('gives every component with its own animation or entrance transition a reduced-motion block', async () => {
    const files = (await readdir(path.join(srcDir, 'components'))).filter((f) => f.endsWith('.css'));
    const missing = [];
    for (const file of files) {
      const css = await readFile(path.join(srcDir, 'components', file), 'utf8');
      const animated = /animation:|@starting-style/.test(css);
      if (animated && !css.includes('prefers-reduced-motion')) missing.push(file);
    }
    expect(missing).toEqual([]);
  });
});

describe('esc (class name in a CSS selector)', () => {
  // The previous form plus the backslash, which no name below has: the output must stay byte-identical.
  const previous = (s) => s.replace(/([.:/%\\])/g, '\\$1');

  it('matches the previous escaping on every generated utility class and on edge cases', () => {
    const names = [...out.utilityClasses, ...out.componentClasses, '', 'w-1/2', 'md:hover:p-0.5', 'w-50%', 'a:b.c/d%e', '<x>', '"q"', 'line\nbreak', 'ação'];
    for (const name of names) expect(esc(name), name).toBe(previous(name));
  });

  it('escapes a backslash too, so it cannot join the escape that follows it', () => {
    expect(esc('a\\b')).toBe('a\\\\b');
    expect(esc('a\\.b')).toBe('a\\\\\\.b');
    expect(esc('\\')).toBe('\\\\');
  });

  it('escapes each character once, in one pass', () => {
    expect(esc('..')).toBe('\\.\\.');
    expect(esc(esc('a.b'))).toBe('a\\\\\\.b');
  });
});
