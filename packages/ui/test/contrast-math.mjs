// Resolve the design tokens of the built CSS to colours and compute WCAG 2 contrast ratios.
// Handles the forms the tokens use: var(), calc() products, oklch() with alpha, color-mix(in oklch, ...),
// and the keywords transparent, black and white. Nothing else is needed for the build output.

const NUM = String.raw`[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?`;

/** Splits the body of a function at top-level commas. */
function splitArgs(text) {
  const out = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '(') depth++;
    else if (ch === ')') depth--;
    else if (ch === ',' && depth === 0) {
      out.push(text.slice(start, i).trim());
      start = i + 1;
    }
  }
  out.push(text.slice(start).trim());
  return out;
}

/** Splits at a separator outside parentheses; whitespace is the separator when it is ' '. */
function splitTop(text, separator) {
  const out = [];
  let depth = 0;
  let start = 0;
  const isSep = (ch) => (separator === ' ' ? /\s/.test(ch) : ch === separator);
  for (let i = 0; i <= text.length; i++) {
    const ch = text[i] ?? separator;
    if (ch === '(') depth++;
    else if (ch === ')') depth--;
    else if (isSep(ch) && depth === 0) {
      const part = text.slice(start, i).trim();
      if (part !== '') out.push(part);
      start = i + 1;
    }
  }
  return out;
}

/** Index of the parenthesis that closes the one opened at `open`. */
function closeOf(text, open) {
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === '(') depth++;
    else if (text[i] === ')' && --depth === 0) return i;
  }
  throw new Error(`unbalanced parentheses in: ${text}`);
}

/** Replaces every var(--x) with its value from env (recursively). Throws on an unknown token. */
export function substituteVars(value, env, seen = new Set()) {
  let out = value;
  for (let at = out.indexOf('var('); at !== -1; at = out.indexOf('var(')) {
    const open = at + 3;
    const close = closeOf(out, open);
    const [name, fallback] = splitArgs(out.slice(open + 1, close));
    if (seen.has(name)) throw new Error(`cyclic token ${name}`);
    let replacement = env.get(name);
    if (replacement === undefined) {
      if (fallback === undefined) throw new Error(`unknown token ${name}`);
      replacement = fallback;
    } else {
      replacement = substituteVars(replacement, env, new Set([...seen, name]));
    }
    out = out.slice(0, at) + `(${replacement})` + out.slice(close + 1);
  }
  return out;
}

/** Drops parentheses that enclose the whole text, as left by the var() substitution. */
function unwrap(text) {
  let out = text;
  while (out.startsWith('(') && closeOf(out, 0) === out.length - 1) out = out.slice(1, -1).trim();
  return out;
}

/** Evaluates calc() made of numbers, `*`, `/`, `+` and `-` (only the forms the build writes). */
function evalNumber(text) {
  const inner = text.trim().replace(/^calc\((.*)\)$/, '$1').replace(/^\((.*)\)$/, '$1');
  if (new RegExp(`^${NUM}$`).test(inner.trim())) return Number(inner);
  // Products and quotients first, then sums.
  const products = inner.replace(/\(([^()]*)\)/g, (_, body) => String(evalNumber(body)));
  const terms = products.split(/\s*([+-])\s*(?=[\d.(])/);
  let total = 0;
  let sign = 1;
  for (const term of terms) {
    if (term === '+') continue;
    if (term === '-') {
      sign = -1;
      continue;
    }
    const factors = term.trim().split(/\s*([*/])\s*/);
    let product = Number(factors[0]);
    for (let i = 1; i < factors.length; i += 2) {
      const operand = Number(factors[i + 1]);
      product = factors[i] === '*' ? product * operand : product / operand;
    }
    total += sign * product;
    sign = 1;
  }
  if (Number.isNaN(total)) throw new Error(`cannot evaluate number: ${text}`);
  return total;
}

const CHANNELS = (value) => (value.endsWith('%') ? Number(value.slice(0, -1)) / 100 : Number(value));

/** Parses a colour into { L, C, h, a } (OKLCH, alpha 0 to 1). h is NaN for achromatic colours. */
export function parseColor(raw) {
  const value = unwrap(raw.trim());
  if (value === 'transparent') return { L: 0, C: 0, h: NaN, a: 0 };
  if (value === 'black') return { L: 0, C: 0, h: NaN, a: 1 };
  if (value === 'white') return { L: 1, C: 0, h: NaN, a: 1 };
  if (value.startsWith('oklch(')) {
    const body = value.slice(6, closeOf(value, 5));
    const [main, alpha] = splitTop(body, '/');
    const [l, c, h] = splitTop(main, ' ');
    const hue = h === undefined || h === 'none' ? NaN : evalNumber(h);
    return { L: CHANNELS(l ?? '0'), C: c === undefined ? 0 : evalNumber(c), h: hue, a: alpha === undefined ? 1 : CHANNELS(alpha) };
  }
  throw new Error(`unsupported colour: ${raw}`);
}

/** color-mix(in oklch, A [p%], B [q%]) with premultiplied alpha, as CSS Color 5 specifies for polar spaces. */
function mixOklch(a, b, p, q) {
  const total = p + q;
  const wa = p / total;
  const wb = q / total;
  const alpha = a.a * wa + b.a * wb;
  if (alpha === 0) return { L: 0, C: 0, h: NaN, a: 0 };
  const hueOf = (x) => (Number.isNaN(x.h) ? NaN : x.h);
  let h = NaN;
  const ha = hueOf(a);
  const hb = hueOf(b);
  if (Number.isNaN(ha)) h = hb;
  else if (Number.isNaN(hb)) h = ha;
  else {
    let delta = hb - ha;
    if (delta > 180) delta -= 360;
    else if (delta < -180) delta += 360;
    h = ha + delta * wb;
  }
  const L = (a.L * a.a * wa + b.L * b.a * wb) / alpha;
  const C = (a.C * a.a * wa + b.C * b.a * wb) / alpha;
  return { L, C, h, a: alpha };
}

/** Resolves a token value (var, calc, color-mix, oklch, keywords) to a colour object. */
export function resolveColor(value, env) {
  const text = unwrap(substituteVars(value, env).trim());
  if (text.startsWith('color-mix(')) {
    const args = splitArgs(text.slice(10, closeOf(text, 9)));
    if (!/^in oklch$/.test(args[0] ?? '')) throw new Error(`only color-mix(in oklch) is supported: ${value}`);
    const parts = args.slice(1).map((part) => {
      const m = part.match(/^(.*?)\s*(\d+(?:\.\d+)?%)?$/);
      if (!m) throw new Error(`bad color-mix part: ${part}`);
      return { color: resolveColor(m[1] ?? '', env), percent: m[2] === undefined ? undefined : Number(m[2].slice(0, -1)) };
    });
    const [first, second] = parts;
    if (!first || !second) throw new Error(`color-mix needs two colours: ${value}`);
    const p = first.percent ?? (second.percent === undefined ? 50 : 100 - second.percent);
    const q = second.percent ?? 100 - p;
    return mixOklch(first.color, second.color, p, q);
  }
  return parseColor(text);
}

function oklchToLinearSrgb({ L, C, h }) {
  const a = Number.isNaN(h) ? 0 : C * Math.cos((h * Math.PI) / 180);
  const b = Number.isNaN(h) ? 0 : C * Math.sin((h * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((x) => Math.min(1, Math.max(0, x)));
}

const toGamma = (x) => (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055);
const toLinear = (x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);

/** The colour as gamma-encoded sRGB, opaque: translucent colours are composited over `backdrop` (gamma triplet). */
export function opaqueSrgb(color, backdrop = [1, 1, 1]) {
  const rgb = oklchToLinearSrgb(color).map(toGamma);
  return rgb.map((x, i) => x * color.a + backdrop[i] * (1 - color.a));
}

/** WCAG 2 relative luminance of a gamma-encoded sRGB triplet. */
export function luminanceOf([r, g, b]) {
  const [lr, lg, lb] = [r, g, b].map(toLinear);
  return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
}

/**
 * WCAG 2 contrast of `fg` on `bg` as they are painted on `backdrop` (a gamma triplet, the surface under the
 * element). A translucent background is composited over the backdrop first, then translucent text over the result.
 */
export function contrastOn(fg, bg, backdrop = [1, 1, 1]) {
  const bgRgb = opaqueSrgb(bg, backdrop);
  const fgRgb = opaqueSrgb(fg, bgRgb);
  const lf = luminanceOf(fgRgb);
  const lb = luminanceOf(bgRgb);
  const [hi, lo] = lf > lb ? [lf, lb] : [lb, lf];
  return (hi + 0.05) / (lo + 0.05);
}

/** WCAG 2 contrast ratio between two opaque colours. */
export function contrastRatio(fg, bg) {
  return contrastOn(fg, bg);
}

/** Reads the custom properties that apply to a theme from the built tokens CSS. */
export function themeEnv(tokensCss, theme) {
  const env = new Map();
  const blocks = [...tokensCss.matchAll(/([^{}]+)\{([^{}]*)\}/g)];
  for (const [, selector, body] of blocks) {
    // The selector is the last line before the brace; the lines above it are at-rule headers (@layer, @media).
    const selectors = selector.split('\n').pop().split(',').map((s) => s.trim());
    const applies = selectors.includes(':root') || (theme === 'dark' && selectors.includes('[data-theme="dark"]'));
    if (!applies) continue;
    for (const [, name, value] of body.matchAll(/(--tk-[\w-]+)\s*:\s*([^;]+);/g)) env.set(name, value.trim());
  }
  return env;
}
