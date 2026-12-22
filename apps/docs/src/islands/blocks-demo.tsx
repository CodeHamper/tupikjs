import { useEffect, useMemo, useState } from 'preact/hooks';
import { island } from '@tupik/pages';
import type { PackageDemoBlock } from '@site-data/package-pages';
import { CopyButton } from '../components/packages/CopyButton.js';
import { T } from '../components/shell/T.js';
import { ASSET_BASE } from '../lib/ui-asset-paths.js';

export interface BlocksDemoProps {
  readonly blocks: readonly PackageDemoBlock[];
}

/** Arquivos do `@tupik/ui-blocks` servidos pelo site; cada bloco é buscado uma vez por visita. */
const BLOCKS_PATH = '/ui/blocks/';
const cache = new Map<string, Promise<string>>();

function loadBlock(file: string): Promise<string> {
  let html = cache.get(file);
  if (html === undefined) {
    html = fetch(`${BLOCKS_PATH}${file}`).then((response) => {
      if (!response.ok) throw new Error(`block ${file}: HTTP ${response.status}`);
      return response.text();
    });
    cache.set(file, html);
  }
  return html;
}

/** O bloco dentro de um documento próprio: o CSS do site não vaza para ele e o tema é o mesmo da página. */
function frameDocument(html: string, theme: string | undefined): string {
  const attr = theme ? ` data-theme="${theme}"` : '';
  return `<!doctype html><html lang="en"${attr}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="${ASSET_BASE}/ui.min.css"><link rel="stylesheet" href="${ASSET_BASE}/blocks.min.css"><script src="${ASSET_BASE}/ui.js" defer></script><style>html,body{margin:0}</style></head><body>${html}</body></html>`;
}

/** O tema escolhido no cabeçalho do site (`data-theme`), lido agora e sempre que ele mudar. */
function useSiteTheme(): string | undefined {
  const [theme, setTheme] = useState<string | undefined>(undefined);
  useEffect(() => {
    const root = document.documentElement;
    setTheme(root.dataset.theme);
    const observer = new MutationObserver(() => setTheme(root.dataset.theme));
    observer.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    return () => observer.disconnect();
  }, []);
  return theme;
}

/** Troca entre 2 ou 3 blocos reais: a prévia é o bloco num quadro isolado e o HTML ao lado pode ser copiado. */
function BlocksDemo({ blocks }: BlocksDemoProps) {
  const [index, setIndex] = useState(0);
  const [html, setHtml] = useState<{ readonly file: string; readonly body: string } | undefined>();
  const [failed, setFailed] = useState(false);
  /** The preview already drawn: until the frame loads its own styles it would be a blank area. */
  const [shown, setShown] = useState('');
  const theme = useSiteTheme();
  const block = blocks[index] ?? blocks[0];
  const file = block?.file ?? '';

  useEffect(() => {
    let alive = true;
    setFailed(false);
    loadBlock(file).then(
      (body) => {
        if (alive) setHtml({ file, body });
      },
      () => {
        if (alive) setFailed(true);
      },
    );
    return () => {
      alive = false;
    };
  }, [file]);

  const body = html?.file === file ? html.body : undefined;
  const srcDoc = useMemo(() => (body === undefined ? '' : frameDocument(body, theme)), [body, theme]);

  const loading = !failed && (srcDoc === '' || shown !== srcDoc);

  if (!block) return null;
  return (
    <div class="pkg-demo blocks-demo">
      <div class="blocks-demo__tabs" role="group" aria-label="Blocks" data-aria-en="Blocks" data-aria-pt="Blocos">
        {blocks.map((item, position) => (
          <button
            type="button"
            class="btn btn-sm blocks-demo__tab"
            aria-pressed={position === index}
            onClick={() => setIndex(position)}
            key={item.id}
          >
            <T en={item.title.en} pt={item.title.pt} />
          </button>
        ))}
      </div>

      <div class="blocks-demo__body">
        <div class="blocks-demo__frame loading-region" style={`--blocks-demo-height: ${block.height}px`} aria-busy={loading}>
          {body !== undefined && (
            <iframe class="blocks-demo__iframe" title={block.title.en} srcDoc={srcDoc} loading="lazy" onLoad={() => setShown(srcDoc)} />
          )}
          {/* One status region for the whole life of the demo, so the failure is announced when it replaces the wait. */}
          <div class="blocks-demo__status" role="status">
            {loading && (
              <div class="loading loading-overlay">
                <T en="Loading the block…" pt="Carregando o bloco…" />
              </div>
            )}
            {failed && (
              <p class="blocks-demo__error text-sm text-muted">
                <T en="The preview did not load." pt="A prévia não carregou." />
              </p>
            )}
          </div>
        </div>

        <div class="blocks-demo__code">
          <pre
            class="blocks-demo__pre"
            tabIndex={0}
            role="group"
            aria-label="HTML of the block"
            data-aria-en="HTML of the block"
            data-aria-pt="HTML do bloco"
          >
            <code>{body ?? ''}</code>
          </pre>
          {body !== undefined && <CopyButton key={file} text={body} />}
        </div>
      </div>
    </div>
  );
}

export default island('blocks-demo', BlocksDemo, { hydrate: 'visible' });
