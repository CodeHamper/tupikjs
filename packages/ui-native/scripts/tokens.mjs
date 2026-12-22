// Resolves the design tokens of @tupik/ui (packages/ui/ui.config.mjs) to values React Native accepts: hex colours,
// numbers in dp and box-shadow strings. The colours go through the same tokens CSS and the same resolver the contrast
// tests of @tupik/ui use, so the web and the native theme cannot drift. No value of the palette is written here.

import config from '../../ui/ui.config.mjs';
import { buildUi } from '../../ui/scripts/build.mjs';
import { opaqueSrgb, resolveColor, substituteVars, themeEnv } from '../../ui/test/contrast-math.mjs';

export const SCHEMES = ['light', 'dark'];
export const DEFAULT_BRAND = 'signal';

/** Px of 1rem on the web, used as dp here. */
const REM = 16;

/** Tokens of the web theme with no use on native: code highlighting and the inner light edge of raised surfaces. */
const isSkipped = (name) => name.startsWith('code-') || name === 'highlight' || name.startsWith('shadow-color');

const t = (name) => `var(--tk-${name})`;
const fade = (name, percent) => `color-mix(in oklch, ${t(name)} ${percent}%, transparent)`;

/**
 * Colours the web components mix inside their own CSS (button.css, badge.css, alert.css). React Native has no
 * color-mix(), so they become tokens with the same recipe.
 */
const DERIVED = {
  'primary-border': fade('primary', 20),
  'danger-hover': `color-mix(in oklch, ${t('danger')}, black 12%)`,
  'success-border': fade('success', 22),
  'warning-border': fade('warning', 35),
  'danger-border': fade('danger', 22),
  'info-border': fade('info', 22),
};

export const camel = (name) => name.replace(/-([a-z0-9])/g, (_, ch) => ch.toUpperCase());

const byte = (x) => Math.round(Math.min(1, Math.max(0, x)) * 255).toString(16).padStart(2, '0');

/** #rrggbb, or #rrggbbaa for a translucent colour. */
export function toHex(color) {
  const rgb = opaqueSrgb({ ...color, a: 1 }).map(byte).join('');
  return `#${rgb}${color.a < 1 ? byte(color.a) : ''}`;
}

/** Number of dp of a length (`0.25rem`, `12px`, `9999px`, `calc(0.5rem * 1)`). */
export function toDp(value, env) {
  const text = substituteVars(value, env).replace(/calc|[()]/g, '').trim();
  const [length, factor = '1'] = text.split(/\s*\*\s*/);
  const match = length.match(/^(-?\d*\.?\d+)(rem|px)?$/);
  if (!match) throw new Error(`cannot convert the length ${value} to dp`);
  return Number((Number(match[1]) * (match[2] === 'rem' ? REM : 1) * Number(factor)).toFixed(3));
}

function envOf(tokensCss, scheme, brand) {
  const env = themeEnv(tokensCss, scheme);
  env.set('--tk-brand-h', String(config.brandPresets[brand].h));
  env.set('--tk-brand-c', String(config.brandPresets[brand].c));
  return env;
}

function colorsOf(env, scheme) {
  const out = {};
  for (const name of Object.keys(config.themes[scheme])) {
    if (!isSkipped(name)) out[camel(name)] = toHex(resolveColor(t(name), env));
  }
  for (const [name, value] of Object.entries(DERIVED)) out[camel(name)] = toHex(resolveColor(value, env));
  return out;
}

/** The shadow tokens as React Native box-shadow strings: the lengths stay, var(--tk-shadow-color*) becomes a colour. */
function shadowsOf(env) {
  const out = {};
  for (const [name, value] of Object.entries(config.root)) {
    const size = name.match(/^shadow-(xs|sm|md|lg|xl)$/)?.[1];
    if (size === undefined) continue;
    out[size] = value.replace(/var\(--tk-shadow-color(-strong)?\)/g, (ref) => toHex(resolveColor(ref, env)));
  }
  return out;
}

const bezier = (value) => value.match(/^cubic-bezier\((.*)\)$/)[1].split(',').map(Number);

/** Every token of the native theme, as plain data. */
export async function resolveTokens() {
  const { tokens: css } = await buildUi();
  const env = envOf(css, 'light', DEFAULT_BRAND);

  const colors = {};
  const brandColors = {};
  const shadows = {};
  for (const scheme of SCHEMES) {
    const base = colorsOf(envOf(css, scheme, DEFAULT_BRAND), scheme);
    colors[scheme] = base;
    shadows[scheme] = shadowsOf(envOf(css, scheme, DEFAULT_BRAND));
    const perBrand = Object.keys(config.brandPresets).map((brand) => [brand, colorsOf(envOf(css, scheme, brand), scheme)]);
    // A brand only moves the colours made from the brand palette: those are the ones each preset lists.
    const moved = Object.keys(base).filter((name) => perBrand.some(([, set]) => set[name] !== base[name]));
    for (const [brand, set] of perBrand) {
      (brandColors[brand] ??= {})[scheme] = Object.fromEntries(moved.map((name) => [name, set[name]]));
    }
  }

  const unit = toDp(config.root.spacing, env);
  const space = Object.fromEntries(config.spacing.map((key) => [key, key === 'px' ? 1 : Number(key) * unit]));
  const radius = Object.fromEntries(
    Object.keys(config.root)
      .filter((name) => name.startsWith('radius-') && name !== 'radius-scale')
      .map((name) => [camel(name.slice('radius-'.length)), toDp(config.root[name], env)]),
  );
  const fontSizes = Object.fromEntries(
    Object.entries(config.fontSizes).map(([name, [size, line]]) => {
      const fontSize = toDp(size, env);
      // A line height with no unit is a factor of the font size.
      const lineHeight = /[a-z]/.test(line) ? toDp(line, env) : Number((fontSize * Number(line)).toFixed(3));
      return [name, { fontSize, lineHeight }];
    }),
  );
  const motion = {
    duration: Number.parseInt(config.root.duration, 10),
    durationSlow: Number.parseInt(config.root['duration-slow'], 10),
    easeOut: bezier(config.root['ease-out']),
    easeInOut: bezier(config.root['ease-in-out']),
  };
  return { colors, brandColors, shadows, space, radius, fontSizes, motion };
}

const literal = (value) => JSON.stringify(value, null, 2).replace(/"([A-Za-z_$][\w$]*)":/g, '$1:').replace(/"/g, "'");

/** Source of src/generated/tokens.ts. */
export async function tokensModule() {
  const tokens = await resolveTokens();
  const parts = Object.entries(tokens).map(([name, value]) => `export const ${name} = ${literal(value)} as const;`);
  return [
    '// Generated from packages/ui/ui.config.mjs by `pnpm --filter @tupik/ui-native generate`. Do not edit.',
    ...parts,
    '',
  ].join('\n\n').replace(/\n\n$/, '\n');
}
