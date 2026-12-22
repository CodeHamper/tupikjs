// Turns the shapes of @tupik/ui-icons (packages/ui-icons/src/icons.mjs, the file the web sprite is built from) into one
// SVG path per icon. One path is one native view on the screen, instead of one per circle and rectangle. No drawing is
// written here.

import { icons } from '../../ui-icons/src/icons.mjs';

const number = (value) => String(Number(value.toFixed(3)));

/** Two half circles: an SVG arc cannot be a complete turn. */
function ellipse(cx, cy, rx, ry) {
  const [x, dx] = [number(cx - rx), number(rx * 2)];
  const arc = `a${number(rx)} ${number(ry)} 0 1 0`;
  return `M${x} ${number(cy)}${arc} ${dx} 0${arc} -${dx} 0Z`;
}

function rectangle(x, y, width, height, rx, ry) {
  if (rx === 0) return `M${number(x)} ${number(y)}h${number(width)}v${number(height)}h${number(-width)}Z`;
  const corner = (dx, dy) => `a${number(rx)} ${number(ry)} 0 0 1 ${number(dx)} ${number(dy)}`;
  const [w, h] = [width - 2 * rx, height - 2 * ry];
  return [
    `M${number(x + rx)} ${number(y)}h${number(w)}`,
    `${corner(rx, ry)}v${number(h)}`,
    `${corner(-rx, ry)}h${number(-w)}`,
    `${corner(-rx, -ry)}v${number(-h)}`,
    `${corner(rx, -ry)}Z`,
  ].join('');
}

/**
 * The `d` of a path with an absolute start. In a path of its own a leading `m` is absolute; after another shape it would
 * be relative, and so would the lines that follow it with no letter.
 */
export function absoluteStart(d) {
  if (!d.startsWith('m')) return d;
  const [, x, y, rest] = d.match(/^m\s*(-?(?:\d+\.?\d*|\.\d+))[\s,]*(-?(?:\d+\.?\d*|\.\d+))\s*(.*)$/s);
  return `M${x} ${y}${/^[-.\d]/.test(rest) ? 'l' : ''}${rest}`;
}

/** One path with every shape of an icon, in the order they are drawn. */
export function toPath(markup) {
  return [...markup.matchAll(/<([a-z]+)((?:\s+[a-zA-Z][a-zA-Z0-9]*="[^"]*")*)\s*\/>/g)]
    .map(([, tag, text]) => {
      const attributes = Object.fromEntries([...text.matchAll(/([a-zA-Z][a-zA-Z0-9]*)="([^"]*)"/g)].map(([, name, value]) => [name, value]));
      const at = (name, fallback = 0) => (attributes[name] === undefined ? fallback : Number(attributes[name]));
      if (tag === 'path') return absoluteStart(attributes.d);
      if (tag === 'circle') return ellipse(at('cx'), at('cy'), at('r'), at('r'));
      if (tag === 'ellipse') return ellipse(at('cx'), at('cy'), at('rx'), at('ry'));
      if (tag === 'rect') return rectangle(at('x'), at('y'), at('width'), at('height'), at('rx', at('ry')), at('ry', at('rx')));
      throw new Error(`icons: no conversion for <${tag}>`);
    })
    .join('');
}

const HEADER = '// Generated from packages/ui-icons/src/icons.mjs by `pnpm --filter @tupik/ui-native generate`. Do not edit.';

/** Source of src/generated/icon-names.ts: only a type, so the main entry does not carry the drawings. */
export function iconNamesModule() {
  return `${HEADER}\n\n/** Name of an icon of \`@tupik/ui-icons\`. */\nexport type IconName =\n${icons.map(({ name }) => `  | '${name}'`).join('\n')};\n`;
}

/** Source of src/generated/icon-paths.ts. */
export function iconPathsModule() {
  const lines = icons.map(({ name, path }) => `  '${name}': '${toPath(path)}',`);
  return `${HEADER}\n\nimport type { IconName } from './icon-names.js';\n\nexport const iconPaths: Readonly<Record<IconName, string>> = {\n${lines.join('\n')}\n};\n`;
}
