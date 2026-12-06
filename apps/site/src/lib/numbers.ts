import type { Localized } from '@site-data/i18n';

const en = new Intl.NumberFormat('en-US');
const pt = new Intl.NumberFormat('pt-BR');

/** The same number formatted for both languages, ready for the T component. */
export function bilingual(value: number): Localized {
  return { en: en.format(value), pt: pt.format(value) };
}
