import { useMemo, useState } from 'preact/hooks';
import { island } from '@tupik/pages';
import { T } from '../components/shell/T.js';

export interface ExplorerIcon {
  readonly name: string;
  readonly category: string;
  readonly tags: readonly string[];
}

interface IconExplorerProps {
  readonly icons: readonly ExplorerIcon[];
}

/** O sprite do site (o mesmo de /ui/assets). A ilha não importa o Icon do site: ele puxa dados que só existem no servidor. */
const SPRITE = '/ui/assets/icons.svg';

function Icon({ name, class: className = 'icon' }: { readonly name: string; readonly class?: string }) {
  return (
    <svg class={className} aria-hidden="true">
      <use href={`${SPRITE}#i-${name}`} />
    </svg>
  );
}

const ALL = 'all';
const SIZES = { min: 16, max: 48, start: 28 } as const;
const STROKES = { min: 1, max: 2.5, start: 1.75 } as const;

const snippetOf = (name: string): string => `<svg class="icon" aria-hidden="true"><use href="/icons.svg#i-${name}" /></svg>`;

function matches(icon: ExplorerIcon, query: string, category: string): boolean {
  if (category !== ALL && icon.category !== category) return false;
  if (query === '') return true;
  const haystack = [icon.name, icon.category, ...icon.tags].join(' ');
  return query.split(/\s+/).every((part) => haystack.includes(part));
}

/** Galeria da landing do @tupik/ui-icons: busca, categoria, tamanho e espessura ao vivo, e o trecho do ícone escolhido. */
function IconExplorer({ icons }: IconExplorerProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string>(ALL);
  const [size, setSize] = useState<number>(SIZES.start);
  const [stroke, setStroke] = useState<number>(STROKES.start);
  const [selected, setSelected] = useState(icons[0]?.name ?? '');
  const [copied, setCopied] = useState(false);

  const categories = useMemo(() => [ALL, ...new Set(icons.map((icon) => icon.category))], [icons]);
  const term = query.trim().toLowerCase();
  const visible = icons.filter((icon) => matches(icon, term, category));
  const snippet = snippetOf(selected);

  const copy = () => {
    const done = () => setCopied(true);
    if (navigator.clipboard) navigator.clipboard.writeText(snippet).then(done, done);
    else done();
  };

  return (
    <div class="icon-explorer" style={`--explorer-size: ${size}px; --explorer-stroke: ${stroke}`}>
      <div class="icon-explorer__toolbar">
        <label class="input-icon icon-explorer__search">
          <Icon name="search" />
          <input class="input" type="search" placeholder="git, deploy, chart…" aria-label="Search icons" value={query} onInput={(event) => setQuery(event.currentTarget.value)} />
        </label>
        <label class="icon-explorer__range">
          <span class="text-sm text-muted">
            <T en="Size" pt="Tamanho" /> <output>{size}px</output>
          </span>
          <input type="range" min={SIZES.min} max={SIZES.max} step={2} value={size} onInput={(event) => setSize(Number(event.currentTarget.value))} />
        </label>
        <label class="icon-explorer__range">
          <span class="text-sm text-muted">
            <T en="Stroke" pt="Traço" /> <output>{stroke.toFixed(2)}</output>
          </span>
          <input type="range" min={STROKES.min} max={STROKES.max} step={0.25} value={stroke} onInput={(event) => setStroke(Number(event.currentTarget.value))} />
        </label>
      </div>

      <div class="icon-explorer__chips" role="group" aria-label="Category">
        {categories.map((id) => (
          <button type="button" class="btn btn-sm icon-explorer__chip" aria-pressed={id === category} onClick={() => setCategory(id)} key={id}>
            {id === ALL ? <T en="All" pt="Todos" /> : id}
          </button>
        ))}
      </div>

      <div class="icon-explorer__body">
        <div class="icon-explorer__grid" role="list">
          {visible.map((icon) => (
            <button
              type="button"
              role="listitem"
              class={`icon-explorer__tile${icon.name === selected ? ' is-selected' : ''}`}
              title={icon.name}
              onClick={() => {
                setSelected(icon.name);
                setCopied(false);
              }}
              key={icon.name}
            >
              <Icon name={icon.name} class="icon icon-explorer__glyph" />
              <span class="icon-explorer__name">{icon.name}</span>
            </button>
          ))}
          {visible.length === 0 && (
            <p class="icon-explorer__empty text-muted">
              <T en="No icon matches. Try another word." pt="Nenhum ícone encontrado. Tente outra palavra." />
            </p>
          )}
        </div>

        <aside class="icon-explorer__spotlight" aria-live="polite">
          <div class="icon-explorer__preview">
            <Icon name={selected} class="icon icon-explorer__big" />
          </div>
          <p class="icon-explorer__selected">{selected}</p>
          <pre class="icon-explorer__code">
            <code>{snippet}</code>
          </pre>
          <button type="button" class="btn btn-primary btn-sm btn-block" onClick={copy}>
            <Icon name={copied ? 'check' : 'copy'} class="icon icon-sm" />
            {copied ? <T en="Copied" pt="Copiado" /> : <T en="Copy snippet" pt="Copiar trecho" />}
          </button>
          <p class="text-xs text-muted">
            <T en={`${visible.length} of ${icons.length} icons`} pt={`${visible.length} de ${icons.length} ícones`} />
          </p>
        </aside>
      </div>
    </div>
  );
}

export default island('icon-explorer', IconExplorer, { hydrate: 'visible' });
