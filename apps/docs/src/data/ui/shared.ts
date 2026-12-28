import uiConfig, { type UiConfig } from '@tupik/ui/config';
import uiPackage from '@tupik/ui/package.json';
import classesTxt from '@tupik/ui/classes?raw';

/** Configuração do pacote (ui.config.mjs). As páginas geram swatches, escalas e tabelas a partir dela. */
export const tupikConfig: UiConfig = uiConfig;

/** Classes válidas, lidas do dist/classes.txt do pacote (sem os comentários de cabeçalho). */
export const uiClasses: readonly string[] = classesTxt
  .split('\n')
  .map((line) => line.trim())
  .filter((line) => line !== '' && !line.startsWith('#'));

/**
 * Arquivos dos pacotes de UI no jsDelivr, o CDN público que lê direto do npm: não pesa no tupik.org e serve com
 * cache de um ano. A faixa é a do minor atual (`@0.1`): recebe as correções sem trazer mudança que quebre.
 * Os pacotes de UI sobem de versão juntos, então a faixa do @tupik/ui vale para todos.
 */
export const UI_CDN_RANGE = uiPackage.version.split('.').slice(0, 2).join('.');

/** Um arquivo publicado: o pacote no npm e o caminho dentro dele. */
export interface UiCdnSource {
  readonly pkg: string;
  readonly path: string;
}

export const UI_CDN_FILES = {
  'ui.min.css': { pkg: '@tupik/ui', path: 'dist/ui.min.css' },
  'ui.js': { pkg: '@tupik/ui', path: 'dist/ui.js' },
  'data.min.js': { pkg: '@tupik/ui', path: 'dist/data.min.js' },
  'mask.min.js': { pkg: '@tupik/ui', path: 'dist/mask.min.js' },
  'motion.min.css': { pkg: '@tupik/ui-motion', path: 'dist/motion.min.css' },
  'motion.js': { pkg: '@tupik/ui-motion', path: 'dist/motion.js' },
  'view-transitions.min.css': { pkg: '@tupik/ui-motion', path: 'dist/view-transitions.min.css' },
  'blocks.min.css': { pkg: '@tupik/ui-blocks', path: 'dist/blocks.min.css' },
  'charts.min.css': { pkg: '@tupik/ui-charts', path: 'dist/charts.min.css' },
  'charts.js': { pkg: '@tupik/ui-charts', path: 'dist/charts.js' },
} as const satisfies Readonly<Record<string, UiCdnSource>>;

export type UiCdnFile = keyof typeof UI_CDN_FILES;

/** Endereço de um arquivo no jsDelivr: na faixa do minor atual, ou numa versão exata. */
export function uiCdn(file: UiCdnFile, version: string = UI_CDN_RANGE): string {
  const { pkg, path } = UI_CDN_FILES[file];
  return `https://cdn.jsdelivr.net/npm/${pkg}@${version}/${path}`;
}
