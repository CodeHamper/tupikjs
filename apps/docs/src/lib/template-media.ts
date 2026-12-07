import { readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { templateImageSources } from '../data/templates.js';
import type { AssetBody } from './ui-assets.js';

const ROOT = fileURLToPath(new URL('../../../../', import.meta.url));

const TYPES: Readonly<Record<string, string>> = {
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

/** SVG is text; any other image is served as bytes. */
function readMedia(path: string, ext: string): string | Uint8Array<ArrayBuffer> {
  return ext === '.svg' ? readFileSync(path, 'utf8') : new Uint8Array(readFileSync(path));
}

/** As imagens dos cards em `/examples/media/<slug>.<ext>`, lidas do repositório no build. */
export const TEMPLATE_MEDIA: Readonly<Record<string, AssetBody>> = Object.fromEntries(
  Object.entries(templateImageSources).map(([slug, source]) => {
    const ext = extname(source);
    return [
      `${slug}${ext}`,
      { body: readMedia(join(ROOT, source), ext), type: TYPES[ext] ?? 'application/octet-stream' },
    ];
  }),
);
