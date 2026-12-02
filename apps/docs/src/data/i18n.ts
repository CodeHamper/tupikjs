/** Idiomas suportados: inglês é o padrão; PT-BR é opcional (seletor no header). */
export const LANGS = ['en', 'pt-BR'] as const;
export type Lang = (typeof LANGS)[number];
export const DEFAULT_LANG: Lang = 'en';

/** Chave do localStorage e do query param (?lang=pt-BR) que persistem a escolha. */
export const LANG_STORAGE_KEY = 'tupik-lang';
export const LANG_QUERY_PARAM = 'lang';

/** Texto nos dois idiomas. */
export interface Localized {
  en: string;
  pt: string;
}

/** Atalho para declarar um texto bilíngue. */
export function l(en: string, pt: string): Localized {
  return { en, pt };
}
