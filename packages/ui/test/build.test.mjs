import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { buildUi } from '../scripts/build.mjs';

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
