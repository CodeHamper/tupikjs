import { T } from '../shell/T.js';
import { count, rows } from './overview-data.js';

export function CatalogSection() {
  return (
    <>
      <h2>
        <T en={`The ${count} middlewares`} pt={`Os ${count} middlewares`} />
      </h2>
      <p lang="en">{count} guides ship today; every entry below links to its own page.</p>
      <p lang="pt-BR">{count} guias estão disponíveis hoje; cada entrada abaixo linka para a sua própria página.</p>
      <div
        class="api-table-wrap"
        tabIndex={0}
        role="region"
        aria-label="Middleware catalog"
        data-aria-en="Middleware catalog"
        data-aria-pt="Catálogo de middlewares"
      >
        <table class="api-table">
          <thead>
            <tr>
              <th>
                <T en="Middleware" pt="Middleware" />
              </th>
              <th>
                <T en="What it does" pt="O que faz" />
              </th>
              <th>
                <T en="Status" pt="Status" />
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr data-middleware={row.name} data-status={row.status}>
                <td>
                  {row.status === 'shipped' ? (
                    <a href={`/docs/middleware/${row.slug}/`}>
                      <T en={row.name} pt={row.name} />
                    </a>
                  ) : (
                    <T en={row.name} pt={row.name} />
                  )}
                </td>
                <td>
                  <T en={row.en} pt={row.pt} />
                </td>
                <td>
                  {row.status === 'shipped' ? (
                    <T en="Shipped" pt="Disponível" />
                  ) : (
                    <T en="Planned" pt="Planejado" />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
