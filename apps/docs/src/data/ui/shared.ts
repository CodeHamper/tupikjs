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

/** Versão exata do @tupik/ui, para quem fixa a versão em produção. */
export const UI_PACKAGE_VERSION: string = uiPackage.version;

const UI_CDN_FILES = {
  'ui.min.css': '@tupik/ui/dist/ui.min.css',
  'ui.js': '@tupik/ui/dist/ui.js',
  'motion.min.css': '@tupik/ui-motion/dist/motion.min.css',
  'motion.js': '@tupik/ui-motion/dist/motion.js',
  'view-transitions.min.css': '@tupik/ui-motion/dist/view-transitions.min.css',
  'blocks.min.css': '@tupik/ui-blocks/dist/blocks.min.css',
  'charts.min.css': '@tupik/ui-charts/dist/charts.min.css',
  'charts.js': '@tupik/ui-charts/dist/charts.js',
} as const;

export type UiCdnFile = keyof typeof UI_CDN_FILES;

/** Endereço de um arquivo no jsDelivr, na faixa de versão atual. */
export function uiCdn(file: UiCdnFile): string {
  const [scope, name, ...rest] = UI_CDN_FILES[file].split('/');
  return `https://cdn.jsdelivr.net/npm/${scope}/${name}@${UI_CDN_RANGE}/${rest.join('/')}`;
}
