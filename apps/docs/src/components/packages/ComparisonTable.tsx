import type { Localized } from '@site-data/i18n';
import type { Comparison } from '@site-data/package-pages';
import { SectionHeader } from '../SectionHeader.js';
import { Icon } from '../shell/Icon.js';
import { T } from '../shell/T.js';

function Cell({ value }: { readonly value: boolean | Localized }) {
  if (value === true) {
    return (
      <span class="comparison__yes">
        <Icon name="check" class="icon icon-sm" />
        <span class="sr-only">
          <T en="Yes" pt="Sim" />
        </span>
      </span>
    );
  }
  if (value === false) {
    return (
      <span class="comparison__no">
        <Icon name="minus" class="icon icon-sm" />
        <span class="sr-only">
          <T en="No" pt="Não" />
        </span>
      </span>
    );
  }
  return (
    <span class="comparison__partial">
      <T en={value.en} pt={value.pt} />
    </span>
  );
}

/** Tabela "o pacote contra as alternativas comuns"; a primeira coluna é o próprio pacote, em destaque. */
export function ComparisonTable({ comparison, muted = true }: { readonly comparison: Comparison; readonly muted?: boolean }) {
  return (
    <section class={`section${muted ? ' section-muted' : ''}`}>
      <div class="container stack stack-xl">
        <SectionHeader center heading={comparison.heading} />
        <div class={`comparison${comparison.columns.length === 2 ? ' comparison--pair' : ''}`} data-motion="fade-up">
          <table class="comparison__table">
            <thead>
              <tr>
                <td />
                {comparison.columns.map((column, index) => (
                  <th scope="col" class={index === 0 ? 'comparison__ours' : undefined} key={column}>
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {comparison.rows.map((row) => (
                <tr key={row.feature.en}>
                  <th scope="row">
                    <T en={row.feature.en} pt={row.feature.pt} />
                  </th>
                  {row.cells.map((cell, index) => (
                    <td class={index === 0 ? 'comparison__ours' : undefined} key={comparison.columns[index]}>
                      <Cell value={cell} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
