import { useEffect, useState } from 'preact/hooks';
import { island } from '@tupik/pages';
import type { Localized } from '@site-data/i18n';
import { KIND_FILTERS, RUNTIME_FILTERS, type FilterOption, type KindFilter, type RuntimeFilter } from '@site-data/template-filters';
import { T } from '../components/shell/T.js';

interface TemplateFiltersProps {
  readonly total: number;
}

interface FilterGroupProps<T extends string> {
  readonly name: string;
  readonly legend: Localized;
  readonly options: readonly FilterOption<T>[];
  readonly value: T;
  readonly onSelect: (value: T) => void;
}

function FilterGroup<T extends string>({ name, legend, options, value, onSelect }: FilterGroupProps<T>) {
  return (
    <fieldset class="template-filters__group">
      <legend class="template-filters__legend">
        <T en={legend.en} pt={legend.pt} />
      </legend>
      <div class="segmented template-filters__segmented">
        {options.map((option) => (
          <label key={option.id}>
            <input
              type="radio"
              name={name}
              value={option.id}
              checked={value === option.id}
              onChange={() => onSelect(option.id)}
            />
            <span>
              <T en={option.label.en} pt={option.label.pt} />
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Filtros da vitrine: estado nos radios, cards escondidos pelo atributo `hidden`; sem JS, todos aparecem. */
function TemplateFilters({ total }: TemplateFiltersProps) {
  const [kind, setKind] = useState<KindFilter>('all');
  const [runtime, setRuntime] = useState<RuntimeFilter>('all');
  const [count, setCount] = useState(total);

  useEffect(() => {
    let shown = 0;
    for (const card of document.querySelectorAll<HTMLElement>('[data-template-card]')) {
      const match = (kind === 'all' || card.dataset.kind === kind) && (runtime === 'all' || card.dataset.runtime === runtime);
      card.hidden = !match;
      if (match) shown += 1;
    }
    setCount(shown);
  }, [kind, runtime]);

  return (
    <form class="template-filters" data-template-filters onSubmit={(event) => event.preventDefault()}>
      <FilterGroup name="template-kind" legend={{ en: 'Kind', pt: 'Tipo' }} options={KIND_FILTERS} value={kind} onSelect={setKind} />
      <FilterGroup name="template-runtime" legend={{ en: 'Runtime', pt: 'Runtime' }} options={RUNTIME_FILTERS} value={runtime} onSelect={setRuntime} />
      <p class="template-filters__count text-sm text-muted" aria-live="polite">
        <T en={`${count} of ${total} templates`} pt={`${count} de ${total} templates`} />
      </p>
      {count === 0 && (
        <p class="template-filters__empty" role="status">
          <T en="No template matches these filters. Try another combination." pt="Nenhum template combina com esses filtros. Tente outra combinação." />
        </p>
      )}
    </form>
  );
}

export default island('template-filters', TemplateFilters, { hydrate: 'visible' });
