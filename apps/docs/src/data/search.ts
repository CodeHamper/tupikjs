import { l, type Localized } from './i18n';

/** Textos da busca das docs; o script escolhe o idioma pelo <html data-lang>. "{n}" vira a contagem. */
export const searchCopy = {
  label: l('Search the docs', 'Buscar na documentação'),
  placeholder: l('Search docs', 'Buscar nas docs'),
  results: l('Search results', 'Resultados da busca'),
  count: l('{n} results', '{n} resultados'),
  empty: l('No results', 'Nenhum resultado'),
  error: l('Search is unavailable right now', 'A busca está indisponível agora'),
} as const satisfies Record<string, Localized>;

/** Quantos resultados a lista mostra. */
export const SEARCH_LIMIT = 8;
