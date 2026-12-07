import { apiPackages, KIND_LABEL, type ApiPackage } from '@site-data/api-reference';
import { T } from '../shell/T.js';

export function ApiIndex() {
  return (
    <ul class="api-index">
      {apiPackages.map((pkg) => (
        <li>
          <a href={`#${pkg.id}`}>
            <code>{pkg.name}</code>
          </a>
        </li>
      ))}
    </ul>
  );
}

function ApiPackageSection({ pkg }: { pkg: ApiPackage }) {
  return (
    <section class="api-package" aria-labelledby={pkg.id}>
      <h2 id={pkg.id}>{pkg.name}</h2>
      <p>
        <T en={pkg.purpose.en} pt={pkg.purpose.pt} />
      </p>
      {pkg.status !== undefined && (
        <aside
          class="callout"
          aria-label="Package status"
          data-aria-en="Package status"
          data-aria-pt="Status do pacote"
        >
          <p>
            <T en={pkg.status.en} pt={pkg.status.pt} />
          </p>
        </aside>
      )}
      {pkg.exports.length > 0 && (
        <div
          class="api-table-wrap"
          role="region"
          tabIndex={0}
          aria-label={`${pkg.name} exports`}
          data-aria-en={`${pkg.name} exports`}
          data-aria-pt={`Exports do ${pkg.name}`}
        >
          <table class="api-table">
            <thead>
              <tr>
                <th scope="col">Export</th>
                <th scope="col">
                  <T en="Kind" pt="Tipo" />
                </th>
                <th scope="col">
                  <T en="Signature" pt="Assinatura" />
                </th>
              </tr>
            </thead>
            <tbody>
              {pkg.exports.map((item) => (
                <tr>
                  <td>
                    <code>{item.name}</code>
                  </td>
                  <td class="api-table__kind">
                    <T en={KIND_LABEL[item.kind].en} pt={KIND_LABEL[item.kind].pt} />
                  </td>
                  <td>
                    {item.sig !== undefined && <code>{item.sig}</code>}
                    {item.note !== undefined && (
                      <span class="api-table__note">
                        <T en={item.note.en} pt={item.note.pt} />
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export function ApiPackages() {
  return (
    <>
      {apiPackages.map((pkg) => (
        <ApiPackageSection pkg={pkg} />
      ))}
    </>
  );
}
