import { describe, expect, it } from 'vitest';
import { catalogEntries } from '@site-data/ui/catalog';
import { catalogKeywords } from '@site-data/ui/catalog/keywords';
import { CATALOG_MATCH_SOURCE, catalogSearchText } from '@site-lib/catalog-search';
import { createSite } from '../src/site.js';
import catalogPage from '../src/pages/ui/components/index.js';
import layout from '../src/pages/_layout.js';

/** The matcher the page runs, not a copy of it. */
const matches = new Function(`${CATALOG_MATCH_SOURCE};return matches`)() as (query: string, text: string) => boolean;
const texts = catalogEntries.map((entry) => ({ id: entry.id, text: catalogSearchText(entry) }));
const find = (query: string): readonly string[] => texts.filter(({ text }) => matches(query, text)).map(({ id }) => id);

/** What people type, in both languages, and an item that has to be in the answer. */
const TERMS: readonly (readonly [string, string])[] = [
  ['button', 'button'], ['botao', 'button'], ['Botão', 'button'], ['botões', 'button'], ['.btn-primary', 'button'],
  ['select', 'combobox'], ['seletor', 'combobox'], ['autocomplete', 'combobox'],
  ['toggle', 'switch'], ['interruptor', 'switch'], ['checkbox', 'checkbox-group'], ['radio', 'checkbox-group'],
  ['picker', 'date-field'], ['date picker', 'date-field'], ['calendar', 'date-field'], ['calendário', 'date-field'], ['calendario', 'date-field'], ['date-field', 'date-field'],
  ['upload', 'dropzone'], ['arquivo', 'dropzone'], ['slider', 'range'], ['senha', 'password'], ['textarea', 'input-sizes'], ['formulário', 'field-basic'],
  ['tabela', 'table'], ['datatable', 'table'], ['cartão', 'card'], ['kpi', 'stat'], ['gráfico', 'bars'], ['faq', 'accordion'], ['sanfona', 'accordion'],
  ['dialog', 'modal'], ['popup', 'modal'], ['janela', 'modal'], ['gaveta', 'drawer'], ['notificação', 'toast'], ['snackbar', 'toast'], ['dica', 'tooltip'], ['aviso', 'alert'],
  ['loader', 'spinner'], ['carregando', 'loading'], ['abas', 'tabs'], ['wizard', 'steps'], ['paginação', 'pagination'], ['menu', 'dropdown'], ['barra lateral', 'app-shell'],
  ['mensagem', 'chat'], ['etiqueta', 'badge'], ['avaliação', 'rating'], ['carrossel', 'carousel'], ['pastas', 'tree'],
];

describe('catalog filter', () => {
  it.each(TERMS)('"%s" finds %s, among few others', (query, id) => {
    const found = find(query);
    expect(found).toContain(id);
    expect(found.length).toBeLessThanOrEqual(16);
  });

  it('asks for every word, from its start, and gives nothing for an unknown one', () => {
    expect(find('botao tabela')).toEqual([]);
    expect(find('otao')).toEqual([]);
    expect(find('zzz')).toEqual([]);
    expect(find('')).toHaveLength(catalogEntries.length);
  });

  it('has synonyms for every item, folded, and for no item that does not exist', () => {
    expect(Object.keys(catalogKeywords).sort()).toEqual(catalogEntries.map((entry) => entry.id).sort());
    for (const [id, words] of Object.entries(catalogKeywords)) expect(words, id).toMatch(/^[a-z0-9]+( [a-z0-9]+)*$/);
  });

  it('writes the search text, the count and the way out of an empty result in the page', async () => {
    const app = createSite({ '/pages/ui/components/index.tsx': catalogPage, '/pages/_layout.tsx': layout }, {});
    const html = await (await app.fetch(new Request('http://localhost/ui/components/', { headers: { accept: 'text/html' } }))).text();
    for (const { id, text } of texts) expect(html, id).toContain(`data-search="${text}"`);
    expect(html).toMatch(/<span[^>]*data-catalog-status[^>]*role="status"/);
    expect(html).toMatch(/<button[^>]*data-catalog-clear[^>]*><span lang="en">Clear filter<\/span><span lang="pt-BR">Limpar filtro<\/span>/);
    expect(html).toContain(CATALOG_MATCH_SOURCE.replace(/\n/g, ''));
  });
});
