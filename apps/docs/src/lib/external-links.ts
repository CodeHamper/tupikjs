/** Links externos abrem em nova aba: aplicado uma vez sobre o HTML de cada página (ver src/middleware.ts). */
import { SITE_URL } from '../data/site';

const SITE_HOST = new URL(SITE_URL).host;

const ANCHOR = /<a\b([^>]*)>([\s\S]*?)<\/a>/g;
const HREF = /\shref="([^"]*)"/;
const TARGET_OR_REL = /\s(?:target|rel)="[^"]*"/g;

/** Aviso para leitores de tela; o CSS de idioma esconde a versão inativa. */
const NEW_TAB_NOTE =
  '<span class="visually-hidden"><span lang="en"> (opens in a new tab)</span><span lang="pt-BR"> (abre em nova aba)</span></span>';

/** true para http(s) em outro domínio; caminhos, âncoras e o próprio site ficam de fora. */
export function isExternalHref(href: string): boolean {
  if (!/^https?:\/\//i.test(href)) return false;
  try {
    return new URL(href).host !== SITE_HOST;
  } catch {
    return false;
  }
}

/** Marca cada <a> externo com target="_blank", rel="noopener noreferrer" e o aviso de nova aba. */
export function markExternalLinks(html: string): string {
  return html.replace(ANCHOR, (anchor, attrs: string, inner: string) => {
    const href = HREF.exec(attrs)?.[1];
    if (href === undefined || !isExternalHref(href)) return anchor;
    const kept = attrs.replace(TARGET_OR_REL, '');
    return `<a${kept} target="_blank" rel="noopener noreferrer">${inner}${NEW_TAB_NOTE}</a>`;
  });
}
