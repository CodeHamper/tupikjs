import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { UI_CDN_FILES, uiCdn, type UiCdnFile } from '../data/ui/shared';

const require = createRequire(import.meta.url);

/** Um arquivo de UI fixado numa versão exata, com o hash de integridade (SRI) para o atributo `integrity`. */
export interface PinnedUiFile {
  readonly href: string;
  readonly integrity: string;
}

/**
 * Endereço exato no jsDelivr e o SRI do arquivo. O hash sai do pacote instalado: com a versão fixada, o jsDelivr
 * serve exatamente os bytes publicados no npm, então o hash confere. O site depende da versão publicada do pacote.
 */
export function pinnedUiFile(file: UiCdnFile): PinnedUiFile {
  const { pkg, path } = UI_CDN_FILES[file];
  const root = dirname(require.resolve(`${pkg}/package.json`));
  const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { version: string };
  const digest = createHash('sha384').update(readFileSync(join(root, path))).digest('base64');
  return { href: uiCdn(file, version), integrity: `sha384-${digest}` };
}
