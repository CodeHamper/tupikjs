import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { withPreviewBar } from './template-preview-bar.js';

import { ASSET_BASE } from './ui-asset-paths.js';

export { ASSET_BASE };

/** One file served to the browser. */
export interface AssetBody {
  /** Text files as strings; images such as PNG as bytes. */
  readonly body: string | Uint8Array<ArrayBuffer>;
  readonly type: string;
}

const require = createRequire(import.meta.url);

const TYPES: Readonly<Record<string, string>> = {
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
};

function contentType(file: string): string {
  return TYPES[extname(file)] ?? 'application/octet-stream';
}

function packageRoot(name: string): string {
  return dirname(require.resolve(`${name}/package.json`));
}

function read(file: string): string {
  return readFileSync(file, 'utf8');
}

/** The field mask script is new in `@tupik/ui`: until the release that exports it is published to npm, serve the workspace build. */
const WORKSPACE_UI_DIST = new URL('../../../../packages/ui/dist/', import.meta.url);
const PRE_RELEASE_UI_FILES: ReadonlySet<string> = new Set(['mask.min.js', 'mask.js']);

function readUiFile(specifier: string, publicName: string): string {
  try {
    return read(require.resolve(specifier));
  } catch (error) {
    if (!PRE_RELEASE_UI_FILES.has(publicName)) throw error;
    return read(fileURLToPath(new URL(publicName, WORKSPACE_UI_DIST)));
  }
}

/** Every file under `dir`, keyed by its forward-slash relative path. */
function walk(dir: string): Readonly<Record<string, string>> {
  const entries: Array<readonly [string, string]> = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      for (const [name, body] of Object.entries(walk(path))) {
        entries.push([`${entry.name}/${name}`, body]);
      }
    } else {
      entries.push([entry.name, read(path)]);
    }
  }
  return Object.fromEntries(entries);
}

function withTypes(files: Readonly<Record<string, string>>): Readonly<Record<string, AssetBody>> {
  return Object.fromEntries(Object.entries(files).map(([file, body]) => [file, { body, type: contentType(file) }]));
}

/** The `@tupik/ui` files that `apps/docs/scripts/copy-ui.mjs` copied to `/ui/assets`. */
const UI_FILES: readonly (readonly [string, string])[] = [
  ['@tupik/ui/min', 'ui.min.css'],
  ['@tupik/ui', 'ui.css'],
  ['@tupik/ui/js', 'ui.js'],
  ['@tupik/ui/js/data', 'data.min.js'],
  ['@tupik/ui/js/data/readable', 'data.js'],
  ['@tupik/ui/js/mask', 'mask.min.js'],
  ['@tupik/ui/js/mask/readable', 'mask.js'],
  ['@tupik/ui/classes', 'classes.txt'],
  ['@tupik/ui-motion', 'motion.css'],
  ['@tupik/ui-motion/js', 'motion.js'],
  ['@tupik/ui-motion/min', 'motion.min.css'],
  ['@tupik/ui-motion/view-transitions', 'view-transitions.css'],
  ['@tupik/ui-motion/view-transitions.min', 'view-transitions.min.css'],
  ['@tupik/ui-charts/css', 'charts.css'],
  ['@tupik/ui-charts/min', 'charts.min.css'],
  ['@tupik/ui-charts/js', 'charts.js'],
  ['@tupik/ui-icons/sprite', 'icons.svg'],
  ['@tupik/ui-icons/json', 'icons.json'],
  ['@tupik/ui-blocks/css', 'blocks.css'],
  ['@tupik/ui-blocks/min', 'blocks.min.css'],
];

/** Package files by public name under `/ui/assets/`. */
export const ASSET_BODIES: Readonly<Record<string, AssetBody>> = Object.fromEntries([
  ['tokens.css', { body: read(require.resolve('@tupik/ui/tokens')), type: contentType('tokens.css') }],
  ...UI_FILES.map(([specifier, publicName]) => [
    publicName,
    { body: readUiFile(specifier, publicName), type: contentType(publicName) },
  ]),
]);

const BLOCKS_ROOT = packageRoot('@tupik/ui-blocks');

/** Template documents under `/ui/templates/`, keyed by their relative path, with the site's preview bar. */
export const TEMPLATES: Readonly<Record<string, AssetBody>> = withTypes(
  Object.fromEntries(
    Object.entries(walk(join(BLOCKS_ROOT, 'templates'))).map(([file, body]) => [file, withPreviewBar(file, body)]),
  ),
);

/** Block documents under `/ui/blocks/`, keyed by their relative path. */
export const BLOCKS: Readonly<Record<string, AssetBody>> = withTypes(walk(join(BLOCKS_ROOT, 'blocks')));

/** Static file response for one entry of an asset map, or `undefined` when it is missing. */
export function fileResponse(
  files: Readonly<Record<string, AssetBody>>,
  name: string,
): Response | undefined {
  if (!Object.hasOwn(files, name)) return undefined;
  const file = files[name];
  if (!file) return undefined;
  return new Response(file.body, {
    headers: {
      'content-type': file.type,
      'cache-control': 'public, max-age=31536000, immutable',
    },
  });
}

/** Every static path the build writes for the UI package files. */
export function uiAssetPaths(): readonly string[] {
  return [
    ...Object.keys(ASSET_BODIES).map((file) => `${ASSET_BASE}/${file}`),
    ...Object.keys(TEMPLATES).map((file) => `/ui/templates/${file}`),
    ...Object.keys(BLOCKS).map((file) => `/ui/blocks/${file}`),
  ];
}
