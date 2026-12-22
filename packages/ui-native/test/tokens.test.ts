import { describe, expect, it } from 'vitest';
import config from '../../ui/ui.config.mjs';
import { buttonPaint } from '../src/components/Button.js';
import { badgePaint } from '../src/components/Badge.js';
import { statusPaint } from '../src/components/tones.js';
import { brandColors, brands, colors, fontSizes, radius, resolveColors, shadows, space } from '../src/tokens.js';
import type { ColorScheme, ThemeColors } from '../src/tokens.js';

const SCHEMES: ColorScheme[] = ['light', 'dark'];
const TEXT = 4.5;
const CONTROL = 3;

type Rgba = [number, number, number, number];

function parse(hex: string): Rgba {
  const match = /^#([\da-f]{6})([\da-f]{2})?$/.exec(hex);
  if (!match) throw new Error(`not a hex colour: ${hex}`);
  const at = (i: number): number => Number.parseInt((match[1] ?? '').slice(i, i + 2), 16) / 255;
  return [at(0), at(2), at(4), match[2] === undefined ? 1 : Number.parseInt(match[2], 16) / 255];
}

function over([r, g, b, a]: Rgba, [br, bg, bb]: Rgba): Rgba {
  return [r * a + br * (1 - a), g * a + bg * (1 - a), b * a + bb * (1 - a), 1];
}

function luminance([r, g, b]: Rgba): number {
  const linear = (x: number): number => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

/** WCAG 2 contrast of a text on a background painted on a surface. */
function contrast(fg: string, bg: string, surface: string): number {
  const base = over(parse(bg === 'transparent' ? surface : bg), parse(surface));
  const [a, b] = [luminance(over(parse(fg), base)), luminance(base)];
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

/** [name, foreground, background, minimum], with the paints the components use. */
function pairs(c: ThemeColors): [string, string, string, number][] {
  const buttons = (['outline', 'primary', 'secondary', 'ghost', 'danger'] as const).flatMap((variant) => {
    const paint = buttonPaint(c, variant);
    return [
      [`button ${variant}`, paint.text, paint.fill, TEXT],
      [`button ${variant}, pressed`, paint.text, paint.pressed, TEXT],
    ] as [string, string, string, number][];
  });
  const badges = (['neutral', 'brand', 'info', 'success', 'warning', 'danger'] as const).map((tone) => {
    const paint = badgePaint(c, tone);
    return [`badge ${tone}`, paint.text, paint.background, TEXT] as [string, string, string, number];
  });
  const alerts = (['info', 'success', 'warning', 'danger'] as const).flatMap((tone) => {
    const paint = statusPaint(c, tone);
    return [
      [`alert ${tone}`, paint.text, paint.background, TEXT],
      [`alert mark ${tone}`, paint.accent, paint.background, CONTROL],
    ] as [string, string, string, number][];
  });
  return [
    ...buttons,
    ...badges,
    ...alerts,
    ['outline button border', c.borderStrong, c.surface, CONTROL],
    ...(['canvas', 'surface', 'surface2'] as const).flatMap(
      (name) =>
        [
          [`text on ${name}`, c.fg, c[name], TEXT],
          [`muted text on ${name}`, c.fgMuted, c[name], TEXT],
          [`subtle text on ${name}`, c.fgSubtle, c[name], TEXT],
          [`focus ring on ${name}`, c.ring, c[name], CONTROL],
        ] as [string, string, string, number][],
    ),
    ...(['canvas', 'surface'] as const).flatMap(
      (name) =>
        [
          [`primary text on ${name}`, c.primary, c[name], TEXT],
          [`success text on ${name}`, c.successFg, c[name], TEXT],
          [`warning text on ${name}`, c.warningFg, c[name], TEXT],
          [`danger text on ${name}`, c.dangerFg, c[name], TEXT],
          [`info text on ${name}`, c.infoFg, c[name], TEXT],
        ] as [string, string, string, number][],
    ),
    ['chosen day', c.onPrimary, c.primary, TEXT],
    ['toast', c.onInverse, c.inverse, TEXT],
    ['invalid border', c.danger, c.surface, CONTROL],
    ['switch off, thumb on the track', c.surface, c.borderStrong, CONTROL],
    ['switch on, thumb on the track', c.onPrimary, c.primary, CONTROL],
    ['switch on, track on the canvas', c.primary, c.canvas, CONTROL],
    ['checkbox border on the canvas', c.borderStrong, c.canvas, CONTROL],
    ['checkbox mark', c.onPrimary, c.primary, CONTROL],
    ['progress on its track', c.primary, c.surface3, CONTROL],
    ['initials of an avatar', c.primarySoftFg, c.primarySoft, TEXT],
    ['icon of a failed load', c.dangerFg, c.dangerSoft, CONTROL],
  ];
}

describe.each(SCHEMES)('contrast in the %s scheme', (scheme) => {
  it.each(brands)('brand %s', (brand) => {
    const c = resolveColors(scheme, brand);
    const low = pairs(c)
      .map(([name, fg, bg, min]) => {
        // A translucent background is measured on every surface it can sit on; the worst one counts.
        const ratio = Math.min(...[c.canvas, c.surface, c.surface2].map((surface) => contrast(fg, bg, surface)));
        return { name, ratio, min };
      })
      .filter(({ ratio, min }) => ratio < min)
      .map(({ name, ratio, min }) => `${name}: ${ratio.toFixed(2)}, needs ${min}`);
    expect(low).toEqual([]);
  });
});

describe('tokens follow packages/ui/ui.config.mjs', () => {
  it('has the brand presets of the web, in the same order', () => {
    expect(brands).toEqual(Object.keys(config.brandPresets));
  });

  it('has every semantic colour of the web, except the ones for code and for the inner light edge', () => {
    const camel = (name: string): string => name.replace(/-([a-z0-9])/g, (_, ch: string) => ch.toUpperCase());
    for (const scheme of SCHEMES) {
      const expected = Object.keys(config.themes[scheme]).filter((name) => !/^(code-|shadow-color|highlight)/.test(name));
      expect(Object.keys(colors[scheme])).toEqual(expect.arrayContaining(expected.map(camel)));
    }
  });

  it('writes only colours React Native accepts', () => {
    const all = [
      ...SCHEMES.flatMap((scheme) => Object.values(colors[scheme])),
      ...brands.flatMap((brand) => SCHEMES.flatMap((scheme) => Object.values(brandColors[brand][scheme]))),
    ];
    for (const color of all) expect(color).toMatch(/^#[\da-f]{6}([\da-f]{2})?$/);
    for (const scheme of SCHEMES) for (const shadow of Object.values(shadows[scheme])) expect(shadow).not.toMatch(/var\(|oklch/);
  });

  it('keeps white as white and gives 16 dp to 1rem', () => {
    expect(colors.light.surface).toBe('#ffffff');
    expect(space[4]).toBe(16);
    expect(space.px).toBe(1);
    expect(radius.control).toBe(radius.lg);
    expect(fontSizes.base).toEqual({ fontSize: 16, lineHeight: 24 });
    expect(fontSizes['5xl'].lineHeight).toBeCloseTo(52.8);
  });

  it('a brand changes the brand colours and nothing else', () => {
    const signal = resolveColors('light');
    const violet = resolveColors('light', 'violet');
    expect(signal).toEqual(colors.light);
    expect(violet.primary).not.toBe(signal.primary);
    expect(violet.danger).toBe(signal.danger);
    expect(violet.canvas).toBe(signal.canvas);
  });
});
