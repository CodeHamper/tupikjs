import type { GuideSection } from '@site-data/guide-blocks';
import { l, type Localized } from '@site-data/i18n';

/** Terminal command shown by every middleware page. */
export const INSTALL = 'pnpm add @tupik/middleware';

/** Section titles shared by the hand-written middleware pages, in page order. */
export const TITLES = {
  what: l('What it does', 'O que faz'),
  install: l('Install and order', 'Instalar e ordenar'),
  example: l('Example', 'Exemplo'),
  api: l('API', 'API'),
  errors: l('Errors and limits', 'Erros e limites'),
  whenNot: l('When not to use it', 'Quando não usar'),
} as const;

/** A hand-written middleware page: its lead and the typed blocks below it. */
export interface MiddlewareDoc {
  readonly lead: Localized;
  readonly sections: readonly GuideSection[];
}

/** Escape text that goes inside inline HTML (code spans, table cells). */
export function esc(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

/** Inline code with the text escaped, safe inside `dangerouslySetInnerHTML`. */
export function c(value: string): string {
  return `<code>${esc(value)}</code>`;
}
