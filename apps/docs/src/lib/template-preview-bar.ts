/**
 * Faixa "você está vendo um template" no topo dos templates servidos em /ui/templates/.
 * O site injeta a faixa ao servir: o arquivo do pacote @tupik/ui-blocks continua limpo para quem copia.
 * Nas prévias em iframe (vitrine da home e da documentação) a faixa fica escondida.
 */

const SOURCE_BASE = 'https://github.com/CodeHamper/tupikjs/blob/main/packages/ui-blocks/templates';

interface BarText {
  readonly back: string;
  readonly backHref: string;
  readonly label: string;
  readonly source: string;
}

const TEXT: Readonly<Record<'en' | 'pt-BR', BarText>> = {
  en: {
    back: 'All templates',
    backHref: '/ui/docs/templates/',
    label: 'You are viewing a Tupik UI template',
    source: 'View source',
  },
  'pt-BR': {
    back: 'Todos os templates',
    backHref: '/ui/docs/templates/?lang=pt-BR',
    label: 'Você está vendo um template do Tupik UI',
    source: 'Ver o código',
  },
};

const STYLE = `<style>
.tupik-preview-bar{position:relative;z-index:60;display:flex;align-items:center;justify-content:space-between;gap:1rem;padding:.5rem 1rem;font:500 .8125rem/1.4 system-ui,sans-serif;color:var(--tk-on-inverse,#fff);background:var(--tk-inverse,#0b1220)}
.tupik-preview-bar[hidden]{display:none}
.tupik-preview-bar a{color:inherit;text-decoration:none;display:inline-flex;align-items:center;gap:.375rem;padding:.25rem .5rem;border-radius:.375rem}
.tupik-preview-bar a:hover{background:color-mix(in oklch,currentColor 14%,transparent)}
.tupik-preview-bar a:focus-visible{outline:2px solid currentColor;outline-offset:2px}
.tupik-preview-bar__label{opacity:.75;text-align:center}
@media (max-width:40rem){.tupik-preview-bar__label{display:none}}
</style>`;

const ARROW =
  '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>';

/** Faixa para um template, pelo caminho relativo dele (`login.html`, `pt-BR/login.html`). */
export function previewBar(file: string): string {
  const lang = file.startsWith('pt-BR/') ? 'pt-BR' : 'en';
  const text = TEXT[lang];
  const source = `${SOURCE_BASE}/${file}`;
  return `${STYLE}
<div class="tupik-preview-bar" id="tupik-preview-bar" role="region" aria-label="${text.label}" hidden>
  <a href="${text.backHref}">${ARROW}${text.back}</a>
  <span class="tupik-preview-bar__label">${text.label}</span>
  <a href="${source}" rel="noopener">${text.source}</a>
</div>
<script>if (window.self === window.top) document.getElementById('tupik-preview-bar').hidden = false;</script>`;
}

/** Template com a faixa logo depois de `<body>`; outros arquivos passam sem mudança. */
export function withPreviewBar(file: string, body: string): string {
  if (!file.endsWith('.html')) return body;
  return body.replace(/<body([^>]*)>/, (tag) => `${tag}\n${previewBar(file)}`);
}
