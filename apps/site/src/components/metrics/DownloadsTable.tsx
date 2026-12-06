import type { PackageRow } from '../../lib/metrics.js';
import { bilingual } from '../../lib/numbers.js';
import { T } from '../T.js';

export interface DownloadsTableProps {
  readonly rows: readonly PackageRow[];
}

/** Per-package downloads: last day, last 30 days and all-time total. */
export function DownloadsTable({ rows }: DownloadsTableProps) {
  return (
    <section class="downloads-panel" aria-labelledby="downloads-table-title">
      <header class="section-head">
        <h2 id="downloads-table-title">
          <T en="By package" pt="Por pacote" />
        </h2>
      </header>
      <p class="downloads-panel__meta">
        <T en="Last day, last 30 days and all-time total." pt="Último dia, últimos 30 dias e total histórico." />
      </p>
      <div class="downloads-table-wrap" role="region" aria-labelledby="downloads-table-title" tabIndex={0}>
        <table class="downloads-table" aria-labelledby="downloads-table-title">
          <thead>
            <tr>
              <th scope="col">
                <T en="Package" pt="Pacote" />
              </th>
              <th scope="col" class="downloads-table__num">
                <T en="Last day" pt="Último dia" />
              </th>
              <th scope="col" class="downloads-table__num">
                <T en="30 days" pt="30 dias" />
              </th>
              <th scope="col" class="downloads-table__num">
                <T en="Total" pt="Total" />
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.name}>
                <th scope="row">
                  <a href={`https://www.npmjs.com/package/${row.name}`}>
                    <code>{row.name}</code>
                  </a>
                </th>
                <td class="downloads-table__num">
                  <T {...bilingual(row.last)} />
                </td>
                <td class="downloads-table__num">
                  <T {...bilingual(row.month)} />
                </td>
                <td class="downloads-table__num">
                  <T {...bilingual(row.total)} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
