// Contrast of the colour pairs the components really use, in both themes.
// Text needs 4.5:1 (WCAG 1.4.3 AA); a control boundary, an icon or a focus ring needs 3:1 (WCAG 1.4.11).
// The colours come from the built tokens CSS (buildUi), so a change in ui.config.mjs is what gets checked.
import { describe, expect, it } from 'vitest';
import config from '../ui.config.mjs';
import { buildUi } from '../scripts/build.mjs';
import { contrastOn, contrastRatio, opaqueSrgb, resolveColor, themeEnv } from './contrast-math.mjs';

const ui = await buildUi();
const TEXT = 4.5;
const CONTROL = 3;

const t = (name) => `var(--tk-${name})`;
const mix = (percent, color, with_) => `color-mix(in oklch, ${color} ${percent}%, ${with_})`;

/** The colour of a rule as the built CSS declares it, so the pair follows the rule and not a copy of it. */
function declared(selector, property) {
  const start = ui.css.indexOf(`${selector} {`);
  const body = start === -1 ? '' : ui.css.slice(ui.css.indexOf('{', start) + 1, ui.css.indexOf('}', start));
  const entry = body.split(';').map((line) => line.trim()).find((line) => line.startsWith(`${property}:`));
  if (!entry) throw new Error(`no ${property} in ${selector}`);
  return entry.slice(property.length + 1).trim();
}

/** [name, text colour, background, minimum]. Backgrounds are the ones the rule sets, hover and active included. */
export const PAIRS = [
  // Botões
  ['btn text on surface', t('fg'), t('surface'), TEXT],
  ['btn text on surface-2 (hover)', t('fg'), t('surface-2'), TEXT],
  ['btn border on surface', t('border-strong'), t('surface'), CONTROL],
  ['btn border on canvas', t('border-strong'), t('canvas'), CONTROL],
  ['btn-primary text', t('on-primary'), t('primary'), TEXT],
  ['btn-primary text (hover)', t('on-primary'), t('primary-hover'), TEXT],
  ['btn-primary fill on surface', t('primary'), t('surface'), CONTROL],
  ['btn-secondary text', t('fg'), t('surface-2'), TEXT],
  ['btn-secondary text (hover)', t('fg'), t('surface-3'), TEXT],
  ['btn-soft text', t('primary-soft-fg'), t('primary-soft'), TEXT],
  ['btn-soft text (hover)', t('primary-soft-fg'), mix(16, t('primary'), t('surface')), TEXT],
  ['btn-ghost text', t('fg-muted'), t('surface'), TEXT],
  ['btn-ghost text (hover)', t('fg-muted'), t('surface-2'), TEXT],
  ['btn-ghost text on canvas', t('fg-muted'), t('canvas'), TEXT],
  ['btn-danger text', t('on-danger'), t('danger'), TEXT],
  ['btn-danger text (hover)', t('on-danger'), `color-mix(in oklch, ${t('danger')}, black 12%)`, TEXT],
  ['btn-inverse text', t('on-inverse'), t('inverse'), TEXT],
  ['btn-inverse text (hover)', t('on-inverse'), `color-mix(in oklch, ${t('inverse')}, ${t('on-inverse')} 14%)`, TEXT],
  ['btn-link text on canvas', t('primary'), t('canvas'), TEXT],
  ['btn-link text on surface', t('primary'), t('surface'), TEXT],
  ['btn-link danger text on canvas', t('danger'), t('canvas'), TEXT],
  ['btn-link danger text on surface', t('danger'), t('surface'), TEXT],
  // Texto, rótulos e links
  ['fg on canvas', t('fg'), t('canvas'), TEXT],
  ['fg on surface-3', t('fg'), t('surface-3'), TEXT],
  ['fg-muted on canvas', t('fg-muted'), t('canvas'), TEXT],
  ['fg-muted on surface', t('fg-muted'), t('surface'), TEXT],
  ['fg-muted on surface-2', t('fg-muted'), t('surface-2'), TEXT],
  ['fg-muted on surface-3', t('fg-muted'), t('surface-3'), TEXT],
  ['fg-subtle on canvas', t('fg-subtle'), t('canvas'), TEXT],
  ['fg-subtle on surface', t('fg-subtle'), t('surface'), TEXT],
  ['fg-subtle on surface-2', t('fg-subtle'), t('surface-2'), TEXT],
  ['primary text on canvas', t('primary'), t('canvas'), TEXT],
  ['primary text on surface', t('primary'), t('surface'), TEXT],
  ['chip text on primary-soft (selected)', t('primary-soft-fg'), t('primary-soft'), TEXT],
  ['link hover text on surface', t('primary-hover'), t('surface'), TEXT],
  ['banner text', t('on-inverse'), t('inverse'), TEXT],
  ['selection text', t('fg'), mix(24, t('primary'), t('surface')), TEXT],
  // Estados de texto
  ['text-success on canvas', t('success-fg'), t('canvas'), TEXT],
  ['text-success on surface', t('success-fg'), t('surface'), TEXT],
  ['text-danger on canvas', t('danger'), t('canvas'), TEXT],
  ['text-danger on surface', t('danger'), t('surface'), TEXT],
  ['text-warning on canvas', t('warning-fg'), t('canvas'), TEXT],
  ['text-info on canvas', t('info-fg'), t('canvas'), TEXT],
  ['text-info on surface', t('info-fg'), t('surface'), TEXT],
  ['field-error on surface', t('danger'), t('surface'), TEXT],
  ['field-success on surface', t('success-fg'), t('surface'), TEXT],
  ['field-count near limit on surface', t('warning-fg'), t('surface'), TEXT],
  ['status and stat delta up', t('success-fg'), t('success-soft'), TEXT],
  ['stat delta down', t('danger-fg'), t('danger-soft'), TEXT],
  ['stat delta neutral', t('fg-muted'), t('surface-2'), TEXT],
  // Badges e alertas (texto sobre o fundo suave; o aviso usa a mesma cor de texto)
  ['badge default', t('fg-muted'), t('surface-2'), TEXT],
  ['badge success', t('success-fg'), t('success-soft'), TEXT],
  ['badge warning', t('warning-fg'), t('warning-soft'), TEXT],
  ['badge danger', t('danger-fg'), t('danger-soft'), TEXT],
  ['badge info', t('info-fg'), t('info-soft'), TEXT],
  ['badge brand', t('primary-soft-fg'), t('primary-soft'), TEXT],
  ['badge solid', t('on-primary'), t('primary'), TEXT],
  ['alert info', t('info-fg'), t('info-soft'), TEXT],
  ['alert success', t('success-fg'), t('success-soft'), TEXT],
  ['alert warning', t('warning-fg'), t('warning-soft'), TEXT],
  ['alert danger', t('danger-fg'), t('danger-soft'), TEXT],
  ['alert body (85% text) success', mix(85, t('success-fg'), 'transparent'), t('success-soft'), TEXT],
  ['alert body (85% text) danger', mix(85, t('danger-fg'), 'transparent'), t('danger-soft'), TEXT],
  ['alert action link success', t('success-fg'), t('success-soft'), TEXT],
  ['alert action link danger', t('danger-fg'), t('danger-soft'), TEXT],
  ['alert action link info', t('info-fg'), t('info-soft'), TEXT],
  ['alert action link warning', t('warning-fg'), t('warning-soft'), TEXT],
  ['alert icon success', t('success'), t('success-soft'), CONTROL],
  ['alert icon warning', t('warning'), t('warning-soft'), CONTROL],
  ['alert icon danger', t('danger'), t('danger-soft'), CONTROL],
  ['alert icon info', t('info'), t('info-soft'), CONTROL],
  ['indicator count on danger', t('on-danger'), t('danger'), TEXT],
  // Campos
  ['input text on surface', t('fg'), t('surface'), TEXT],
  ['input border on surface', t('border-strong'), t('surface'), CONTROL],
  ['input border on hover', mix(82, t('border-strong'), t('fg')).replace('82', '82'), t('surface'), CONTROL],
  ['input placeholder on surface', t('fg-subtle'), t('surface'), TEXT],
  ['checkbox border on surface', t('border-strong'), t('surface'), CONTROL],
  ['checkbox mark on primary', t('on-primary'), t('primary'), CONTROL],
  ['switch track off on surface', t('border-strong'), t('surface'), CONTROL],
  ['switch thumb on track off', 'oklch(1 0 0)', t('border-strong'), CONTROL],
  ['switch track on on surface', t('primary'), t('surface'), CONTROL],
  ['hint on surface', t('fg-muted'), t('surface'), TEXT],
  ['label-optional on surface', t('fg-subtle'), t('surface'), TEXT],
  ['choice card selected text on surface', t('fg'), mix(55, t('primary-soft'), t('surface')), TEXT],
  // Menu, navegação, abas, tabela, código
  ['menu item text on surface', t('fg'), t('surface'), TEXT],
  ['menu item text (hover, focus)', t('fg'), t('surface-2'), TEXT],
  ['menu item danger text', t('danger-fg'), t('surface'), TEXT],
  ['menu item danger text (hover)', t('danger-fg'), t('danger-soft'), TEXT],
  ['menu label on surface', t('fg-subtle'), t('surface'), TEXT],
  ['menu icon (fg-subtle) on surface', t('fg-subtle'), t('surface'), TEXT],
  ['menu current page icon (primary)', t('primary'), t('surface-2'), CONTROL],
  ['nav link on canvas', t('fg-muted'), t('canvas'), TEXT],
  ['nav link hover', t('fg'), t('surface-2'), TEXT],
  ['tab text on canvas', t('fg-muted'), t('canvas'), TEXT],
  ['tab text selected', t('fg'), t('canvas'), TEXT],
  ['table header on surface', t('fg-muted'), mix(60, t('surface-2'), t('surface')), TEXT],
  ['code keyword on inverse', t('code-keyword'), t('inverse'), TEXT],
  ['code string on inverse', t('code-string'), t('inverse'), TEXT],
  ['code number on inverse', t('code-number'), t('inverse'), TEXT],
  ['code comment on inverse', t('code-comment'), t('inverse'), TEXT],
  ['code type on inverse', t('code-type'), t('inverse'), TEXT],
  ['code function on inverse', t('code-function'), t('inverse'), TEXT],
  ['code macro on inverse', t('code-macro'), t('inverse'), TEXT],
  ['code attribute on inverse', t('code-attribute'), t('inverse'), TEXT],
  ['code block copy button on inverse', t('on-inverse'), t('inverse'), TEXT],
  ['code block header on inverse', mix(60, t('on-inverse'), 'transparent'), t('inverse'), TEXT],
  ['diff added line', t('on-inverse'), `color-mix(in oklch, ${t('success')} 20%, ${t('inverse')})`, TEXT],
  ['diff removed line', t('on-inverse'), `color-mix(in oklch, ${t('danger')} 22%, ${t('inverse')})`, TEXT],
  ['diff hunk line', declared('.diff-line[data-diff="hunk"]', 'color'), t('inverse'), TEXT],
  // Arquivos: o estado muda a cor do texto pequeno
  ['file meta on surface', declared('.file-item-meta', 'color'), t('surface'), TEXT],
  ['file meta failed on surface', declared('.file-item[data-state="error"] .file-item-meta', 'color'), t('surface'), TEXT],
  ['file meta done on surface', declared('.file-item[data-state="done"] .file-item-meta', 'color'), t('surface'), TEXT],
  // Data, comandos, árvore, painéis e carrossel
  ['calendar day chosen', t('on-primary'), t('primary'), TEXT],
  ['calendar day blocked on surface', t('fg-subtle'), t('surface'), TEXT],
  ['calendar weekday on surface', t('fg-subtle'), t('surface'), TEXT],
  ['calendar today outline on surface', t('border-strong'), t('surface'), CONTROL],
  ['date field button on surface', t('fg-muted'), t('surface'), CONTROL],
  ['command item active', t('fg'), t('surface-2'), TEXT],
  ['command item active outline', t('ring'), t('surface-2'), CONTROL],
  ['command group on surface', t('fg-subtle'), t('surface'), TEXT],
  ['command empty on surface', t('fg-muted'), t('surface'), TEXT],
  ['tree row on canvas', t('fg-muted'), t('canvas'), TEXT],
  ['tree row selected', t('primary-soft-fg'), t('primary-soft'), TEXT],
  ['tree arrow on canvas', t('fg-subtle'), t('canvas'), CONTROL],
  ['tree arrow on hover', t('fg-subtle'), t('surface-2'), CONTROL],
  ['resizable grip on canvas', t('border-strong'), t('canvas'), CONTROL],
  ['resizable grip active on canvas', t('primary'), t('canvas'), CONTROL],
  ['carousel count on canvas', t('fg-muted'), t('canvas'), TEXT],
  // Carregamento: a cobertura é translúcida, então o pior caso é ficar sobre o próprio texto
  ['loading text on canvas', t('fg-muted'), t('canvas'), TEXT],
  ['loading text on surface', t('fg-muted'), t('surface'), TEXT],
  ['loading ring on canvas', t('primary'), t('canvas'), CONTROL],
  ['loading overlay text over content text', t('fg'), mix(90, t('surface'), t('fg')), TEXT],
  ['loading overlay ring over content text', t('primary'), mix(90, t('surface'), t('fg')), CONTROL],
  ['loading bar on canvas', t('primary'), t('canvas'), CONTROL],
  ['loading bar on its track', t('primary'), mix(20, t('primary'), 'transparent'), CONTROL],
  // Foco
  ['focus ring on canvas', t('ring'), t('canvas'), CONTROL],
  ['focus ring on surface', t('ring'), t('surface'), CONTROL],
  ['focus ring on menu hover', t('ring'), t('surface-2'), CONTROL],
  ['focus ring on surface-3 (pressed or striped area)', t('ring'), t('surface-3'), CONTROL],
];

// Every brand preset changes the hue and chroma of the brand palette, so each one is checked too (the default is the
// signal preset from :root).
const brands = [['default', undefined], ...Object.entries(config.brandPresets)];

for (const theme of ['light', 'dark']) {
  for (const [brand, preset] of brands) {
    describe(`@tupik/ui contrast, ${theme} theme, brand ${brand}`, () => {
      const env = themeEnv(ui.tokens, theme);
      if (preset) {
        env.set('--tk-brand-h', String(preset.h));
        env.set('--tk-brand-c', String(preset.c));
      }
      // A translucent background (a soft tint) is measured on every surface the component can sit on; the worst case counts.
      const surfaces = ['canvas', 'surface', 'surface-2', 'surface-3'].map((name) => opaqueSrgb(resolveColor(`var(--tk-${name})`, env)));
      it.each(PAIRS)('%s', (name, fg, bg, min) => {
        const ratio = Math.min(...surfaces.map((backdrop) => contrastOn(resolveColor(fg, env), resolveColor(bg, env), backdrop)));
        expect(ratio, `${theme}, brand ${brand}: ${name} is ${ratio.toFixed(2)}:1, needs ${min}:1`).toBeGreaterThanOrEqual(min);
      });
    });
  }
}

describe('contrast resolver', () => {
  const env = themeEnv(ui.tokens, 'light');
  it('gives 21:1 for black on white and 1:1 for a colour on itself', () => {
    expect(contrastRatio(resolveColor('black', env), resolveColor('white', env))).toBeCloseTo(21, 5);
    expect(contrastRatio(resolveColor(t('fg'), env), resolveColor(t('fg'), env))).toBeCloseTo(1, 5);
  });
  it('composites translucent text over the background before measuring', () => {
    const half = resolveColor('oklch(0 0 0 / 0.5)', env);
    // 50% black over white is sRGB 50% grey: linear 0.214, so (1.05) / (0.214 + 0.05) = 3.98.
    expect(contrastRatio(half, resolveColor('white', env))).toBeCloseTo(3.98, 2);
    expect(contrastOn(half, resolveColor('transparent', env), opaqueSrgb(resolveColor('white', env)))).toBeCloseTo(3.98, 2);
  });
});
