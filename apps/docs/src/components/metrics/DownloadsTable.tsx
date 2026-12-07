import type { DownloadsGroup, DownloadsWindow } from '../../lib/metrics.js';
import { bilingual } from '../../lib/numbers.js';
import { T } from '../shell/T.js';

export interface DownloadsTableProps {
  readonly groups: readonly DownloadsGroup[];
  readonly windows: readonly DownloadsWindow[];
  readonly showSpark: boolean;
}

/** Downloads by family: package rows, rolling windows, all-time total and the 30-day sparkline. */
export function DownloadsTable({ groups, windows, showSpark }: DownloadsTableProps) {
  // Package, windows, total and (with enough history) the sparkline.
  const columns = 2 + windows.length + (showSpark ? 1 : 0);
  const groupTotal = (group: DownloadsGroup) => group.rows.reduce((sum, row) => sum + row.total, 0);

  return (
    <div class="downloads-table-wrap" role="region" aria-labelledby="downloads-table-title" tabIndex={0}>
      <table class="downloads-table" aria-labelledby="downloads-table-title">
        <thead>
          <tr>
            <th scope="col">
              <T en="Package" pt="Pacote" />
            </th>
            {windows.map((window) => (
              <th scope="col" class="downloads-table__num" key={window.key}>
                <T en={window.label.en} pt={window.label.pt} />
              </th>
            ))}
            <th scope="col" class="downloads-table__num">
              <T en="Total" pt="Total" />
            </th>
            {showSpark && (
              <th scope="col">
                <T en="Last 30 days" pt="Últimos 30 dias" />
              </th>
            )}
          </tr>
        </thead>
        {groups.map((group) => (
          <tbody data-family={group.family.id} key={group.family.id}>
            <tr class="downloads-table__group">
              <th scope="colgroup" colSpan={columns - 1}>
                <a href={group.family.href}>
                  <T en={group.family.name.en} pt={group.family.name.pt} />
                </a>
                <code>v{group.version}</code>
                <span class="downloads-table__count">
                  <T
                    en={`${group.rows.length + group.pending.length} packages`}
                    pt={`${group.rows.length + group.pending.length} pacotes`}
                  />
                </span>
              </th>
              <td class="downloads-table__num">
                <T {...bilingual(groupTotal(group))} />
              </td>
            </tr>
            {group.rows.map((row) => (
              <tr key={row.name}>
                <th scope="row">
                  <a href={`https://www.npmjs.com/package/${row.name}`}>
                    <code>{row.name}</code>
                  </a>
                </th>
                {windows.map((window) => (
                  <td class="downloads-table__num" key={window.key}>
                    <T {...bilingual(row[window.key])} />
                  </td>
                ))}
                <td class="downloads-table__num">
                  <T {...bilingual(row.total)} />
                </td>
                {showSpark && (
                  <td class="downloads-table__spark">
                    <svg viewBox="0 0 88 22" width="88" height="22" aria-hidden="true" focusable="false" preserveAspectRatio="none">
                      <polyline class="downloads-spark__line" points={row.sparkPoints} />
                    </svg>
                  </td>
                )}
              </tr>
            ))}
            {group.pending.map((pkg) => (
              <tr class="downloads-table__pending" key={pkg.name}>
                <th scope="row">
                  <a href={`https://www.npmjs.com/package/${pkg.name}`}>
                    <code>{pkg.name}</code>
                  </a>
                </th>
                <td colSpan={columns - 1}>
                  <span class="downloads-table__new">
                    <T en="New" pt="Novo" />
                  </span>
                  <T
                    en="Numbers appear after its first full day on npm."
                    pt="Os números aparecem depois do primeiro dia completo no npm."
                  />
                </td>
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </div>
  );
}
