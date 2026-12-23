/** Realce de sintaxe mínimo (sem dependências) para os exemplos TS/JSON/HTTP do site. */

// `(?<!:)`: o `//` de uma URL (`https://…`) não abre comentário.
const TOKEN =
  /((?<!:)\/\/[^\n]*)|('(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*")|\b(import|from|export|default|const|let|await|async|return|if|else|new|type|interface|for|of|as|typeof)\b|\b(\d[\d_]*(?:\.\d+)?)\b/g;

const KIND = ['comment', 'string', 'keyword', 'number'] as const;

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** Devolve HTML escapado com <span class="tok-*"> em comentários, strings, palavras-chave e números. */
export function highlight(code: string): string {
  let html = '';
  let last = 0;
  for (const match of code.matchAll(TOKEN)) {
    const index = match.index;
    html += escapeHtml(code.slice(last, index));
    const group = match.slice(1).findIndex((value) => value !== undefined);
    const kind = KIND[group] ?? 'keyword';
    html += `<span class="tok-${kind}">${escapeHtml(match[0])}</span>`;
    last = index + match[0].length;
  }
  return html + escapeHtml(code.slice(last));
}

/**
 * Exemplos bilíngues: trechos «inglês|português» viram a versão de cada idioma.
 * Usado só em comentários de código; o código em si é idêntico nos dois idiomas.
 */
const BILINGUAL = /«([^|»]*)\|([^»]*)»/g;

export function hasBilingual(code: string): boolean {
  return /«[^|»]*\|[^»]*»/.test(code);
}

export function pickLang(code: string, lang: 'en' | 'pt'): string {
  return code.replace(BILINGUAL, (_match, en: string, pt: string) => (lang === 'en' ? en : pt));
}
