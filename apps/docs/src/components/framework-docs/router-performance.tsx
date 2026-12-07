import { T } from '../../components/shell/T.js';
import { P } from './prose.js';

export function RouterPerformanceSection() {
  return (
    <>
      <h2>
        <T en="Performance" pt="Desempenho" />
      </h2>
      <P
        en={
          <>
            Every value below was measured on Node 24.21.0 on 2026-12-01 on the same machine. The command, the route
            kinds and the sample size stay in the row, so the number can be reproduced.
          </>
        }
        pt={
          <>
            Todo valor abaixo foi medido no Node 24.21.0 em 2026-12-01 na mesma máquina. O comando, os tipos de rota e
            o tamanho da amostra ficam na própria linha, para o número ser reproduzível.
          </>
        }
      />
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
            <tr data-measured="true">
              <th scope="row">
                <code>matchInto()</code>, static → parametric
              </th>
              <td>
                <code>54.6 to 82.4 ns</code>
              </td>
              <td>
                Node 24.21.0 · <code>pnpm bench</code> (<code>match.bench.ts</code>, 2,000,000 iterations per route
                kind, reusable state) · 2026-12-01
              </td>
            </tr>
            <tr data-measured="true">
              <th scope="row">
                <code>match()</code>, worst gated route kind
              </th>
              <td>
                <code>85.0 ns</code>
              </td>
              <td>
                Node 24.21.0 · <code>pnpm bench:ci</code> (<code>router.ci.ts</code>, best of 5 samples of 1,000,000,
                static/parametric/wildcard) · 2026-12-01, after the performance work
              </td>
            </tr>
            <tr data-measured="true">
              <th scope="row">
                <code>match()</code>, mixed suite
              </th>
              <td>
                <code>175.6 ns</code>
              </td>
              <td>
                Node 24.21.0 · <code>pnpm bench</code> (<code>router.bench.ts</code>, 200,000 iterations,
                static/parametric/wildcard plus root and miss) · 2026-12-01
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <P
        en={
          <>
            The 175.6 ns mixed-suite result is <strong>above the 150 ns target</strong>. The 85.0 ns number is the CI
            gate measurement: it samples only matched route kinds and keeps the best of five runs, so it is lower than
            the mixed suite. The gate limit is a separate number from the target. The router is a small part of a
            request; see <a href="/docs/performance/">performance</a> for the HTTP numbers.
          </>
        }
        pt={
          <>
            O resultado de 175,6 ns da suíte mista fica <strong>acima da meta de 150 ns</strong>. O número de 85,0 ns é
            a medição do gate de CI: ele amostra apenas tipos de rota que casam e mantém o melhor de cinco execuções,
            por isso é menor que a suíte mista. O limite do gate é um número separado da meta. O roteador é uma parte
            pequena da requisição; veja <a href="/docs/performance/">desempenho</a> para os números HTTP.
          </>
        }
      />
      <p class="bench-targets">
        <span lang="en">Targets, not results: </span>
        <span lang="pt-BR">Metas, não resultados: </span>
        <span data-target="true">
          <code>150 ns</code> <span lang="en">per lookup (target)</span>
          <span lang="pt-BR">por lookup (meta)</span>
        </span>
        <span aria-hidden="true"> · </span>
        <span data-target="true">
          <code>200 ns</code> <span lang="en">CI gate limit (fails above it)</span>
          <span lang="pt-BR">limite do gate de CI (falha acima dele)</span>
        </span>
      </p>
    </>
  );
}
