/**
 * Markdown mínimo do Tupik UI (sem dependências), saída com as classes do próprio framework.
 * Suporta: parágrafos, ### e #### títulos, listas (- e 1.), tabelas com |, blocos ```,
 * citações "> " (viram aviso; começando por Warning, Atenção, Don't ou Não em negrito viram alerta amarelo),
 * `código`, **negrito**, *itálico* e [link](url).
 */

export const esc = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Tira a indentação comum e as linhas vazias das pontas (template strings indentadas no código). */
export function dedent(text: string): string {
  const lines = text.replace(/^\n+|\s+$/g, '').split('\n');
  const sizes = lines.filter((line) => line.trim()).map((line) => /^ */.exec(line)?.[0].length ?? 0);
  const min = sizes.length > 0 ? Math.min(...sizes) : 0;
  return lines.map((line) => line.slice(min)).join('\n');
}

function inline(text: string): string {
  const codes: string[] = [];
  let s = esc(text).replace(/`([^`]+)`/g, (_m, code: string) => `\u0000${codes.push(code) - 1}\u0000`);
  s = s
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>');
  return s.replace(/\u0000(\d+)\u0000/g, (_m, i: string) => `<code>${codes[Number(i)] ?? ''}</code>`);
}

/**
 * Botão de copiar dos blocos de código, com rótulo nos dois idiomas. O nome acessível diz o que ele copia
 * (são vários por página): "Copy HTML code" / "Copiar código HTML".
 */
export const copyButton = (lang: string): string =>
  `<button class="btn btn-ghost btn-xs doc-copy" type="button" data-copy aria-label="Copy ${esc(lang)} code" data-aria-en="Copy ${esc(lang)} code" data-aria-pt="Copiar código ${esc(lang)}"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg><span lang="en">Copy</span><span lang="pt-BR">Copiar</span></button>`;

export function codeBlock(lang: string, code: string): string {
  return `<div class="code-block"><div class="code-block-header"><span>${esc(lang)}</span>${copyButton(lang)}</div><pre><code>${esc(code)}</code></pre></div>`;
}

const WARNING = /^\*\*(Warning|Careful|Don't|Do not|Atenção|Cuidado|Não)/;
const BLOCK_START = /^(```|#{3,4}\s|\||> |-\s|\d+\.\s)/;

export function md(src: string): string {
  const L = dedent(src).split('\n');
  const out: string[] = [];
  let i = 0;
  const at = (n: number): string => L[n] ?? '';
  while (i < L.length) {
    const line = at(i);
    if (!line.trim()) {
      i++;
      continue;
    }

    if (line.startsWith('```')) {
      const lang = line.slice(3).trim() || 'text';
      const buf: string[] = [];
      i++;
      while (i < L.length && !at(i).startsWith('```')) buf.push(at(i++));
      i++;
      out.push(codeBlock(lang, buf.join('\n')));
      continue;
    }

    const heading = /^(#{3,4})\s+(.*)/.exec(line);
    if (heading) {
      const level = heading[1]?.length ?? 3;
      out.push(`<h${level}>${inline(heading[2] ?? '')}</h${level}>`);
      i++;
      continue;
    }

    if (line.startsWith('|')) {
      const rows: string[] = [];
      while (i < L.length && at(i).startsWith('|')) rows.push(at(i++));
      const cells = (row: string): string[] => row.replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      const head = cells(rows[0] ?? '');
      const body = rows.slice(2).map(cells);
      out.push(
        `<div class="table-wrap doc-table"><table class="table table-compact"><thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${body
          .map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`)
          .join('')}</tbody></table></div>`,
      );
      continue;
    }

    if (line.startsWith('> ')) {
      const buf: string[] = [];
      while (i < L.length && at(i).startsWith('>')) buf.push(at(i++).replace(/^>\s?/, ''));
      const text = buf.join(' ');
      const kind = WARNING.test(text) ? 'warning' : 'info';
      out.push(`<div class="alert alert-${kind}"><div class="alert-body">${inline(text)}</div></div>`);
      continue;
    }

    if (/^(-|\d+\.)\s/.test(line)) {
      const ordered = /^\d+\./.test(line);
      const items: string[] = [];
      while (i < L.length && at(i).trim() && /^(-|\d+\.)\s|^\s{2,}\S/.test(at(i))) {
        if (/^(-|\d+\.)\s/.test(at(i))) items.push(at(i).replace(/^(-|\d+\.)\s/, ''));
        else items[items.length - 1] += ` ${at(i).trim()}`;
        i++;
      }
      const tag = ordered ? 'ol' : 'ul';
      out.push(`<${tag}>${items.map((t) => `<li>${inline(t)}</li>`).join('')}</${tag}>`);
      continue;
    }

    const buf: string[] = [];
    while (i < L.length && at(i).trim() && !BLOCK_START.test(at(i))) buf.push(at(i++));
    out.push(`<p>${inline(buf.join(' '))}</p>`);
  }
  return out.join('\n');
}

/**
 * A versão PT de um exemplo fica no mesmo documento que a EN (uma escondida pelo CSS):
 * ids e referências ganham o sufixo -pt para não repetir (abas, modais, labels, âncoras).
 */
export function suffixIds(html: string): string {
  // Só links para ids do próprio exemplo ganham o sufixo; um link para uma seção da página continua apontando para ela.
  const local = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]));
  return html
    // data-error-for leva o nome do campo, não um id: fica como está.
    .replace(/(?<!data-error-)\b(id|for|aria-controls|aria-labelledby|aria-describedby|aria-owns|aria-activedescendant|aria-details|aria-errormessage|popovertarget|commandfor|headers|form|data-open|list)="([^"]+)"/g, (_m, attr: string, value: string) =>
      `${attr}="${value.split(/\s+/).map((v) => `${v}-pt`).join(' ')}"`)
    // href cobre também xlink:href (SVG <use>); url(#id) cobre fill, clip-path, mask, filter e marker na própria marcação.
    .replace(/href="#([^"]+)"/g, (match, id: string) => (local.has(id) ? `href="#${id}-pt"` : match))
    .replace(/url\((['"]?)#([^'")\s]+)\1\)/g, 'url($1#$2-pt$1)');
}
