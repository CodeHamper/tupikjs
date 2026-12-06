import uiConfig, { type UiConfig } from '@tupik/ui/config';
import classesTxt from '@tupik/ui/classes?raw';

/** Configuração do pacote (ui.config.mjs). As páginas geram swatches, escalas e tabelas a partir dela. */
export const tupikConfig: UiConfig = uiConfig;

/** Classes válidas, lidas do dist/classes.txt do pacote (sem os comentários de cabeçalho). */
export const uiClasses: readonly string[] = classesTxt
  .split('\n')
  .map((line) => line.trim())
  .filter((line) => line !== '' && !line.startsWith('#'));

/** Arquivos publicados do framework, no formato de CDN. */
export const UI_ASSETS_URL = 'https://tupik.org/ui/assets';
