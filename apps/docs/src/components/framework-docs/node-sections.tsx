import { T } from '../shell/T.js';
import { handlerRows, throughput, webSocketOptions } from './node-sections-data.js';

function Html({ html, lang }: { html: string; lang: 'en' | 'pt-BR' }) {
  return <span lang={lang} dangerouslySetInnerHTML={{ __html: html }} />;
}

export function HandlersList() {
  return (
    <ul>
      {handlerRows.map((row) => (
        <li>
          <code>
            {row.name}
            {row.value}
          </code>
          : <Html html={row.text.en} lang="en" />
          <Html html={row.text.pt} lang="pt-BR" />
        </li>
      ))}
    </ul>
  );
}

export function WebSocketOptionsTable() {
  return (
    <div class="api-table-wrap">
      <table class="api-table">
        <thead>
          <tr>
            <th>
              <T en="Option" pt="Opção" />
            </th>
            <th>
              <T en="Default" pt="Padrão" />
            </th>
            <th>
              <T en="Behavior" pt="Comportamento" />
            </th>
          </tr>
        </thead>
        <tbody>
          {webSocketOptions.map((row) => (
            <tr>
              <th scope="row">
                <code>{row.name}</code>
              </th>
              <td>
                <code>{row.value}</code>
              </td>
              <td>
                <Html html={row.text.en} lang="en" />
                <Html html={row.text.pt} lang="pt-BR" />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ThroughputTable() {
  return (
    <div class="api-table-wrap">
      <table class="api-table">
        <thead>
          <tr>
            <th>
              <T en="Measurement" pt="Medição" />
            </th>
            <th>
              <T en="Result" pt="Resultado" />
            </th>
            <th>
              <T en="Condition" pt="Condição" />
            </th>
          </tr>
        </thead>
        <tbody>
          {throughput.map((row) => (
            <tr data-measured="true">
              <th scope="row">
                <Html html={row.name.en} lang="en" />
                <Html html={row.name.pt} lang="pt-BR" />
              </th>
              <td>
                <code>
                  <T en={row.result.en} pt={row.result.pt} />
                </code>
                <br />
                <T en={row.detail.en} pt={row.detail.pt} />
              </td>
              <td>
                <Html html={row.condition.en} lang="en" />
                <Html html={row.condition.pt} lang="pt-BR" />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
