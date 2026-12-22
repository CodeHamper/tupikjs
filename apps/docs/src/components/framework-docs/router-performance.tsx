import { T } from '../../components/shell/T.js';
import { P } from './prose.js';
import { MEASURED, ROUTER, commitUrl, measuredOn, nanoseconds } from '@site-data/tupik-measurements';

const gate = nanoseconds(ROUTER.gateWorst);
const matchIntoMin = nanoseconds(ROUTER.matchInto.min);
const matchIntoMax = nanoseconds(ROUTER.matchInto.max);
const mixedMin = nanoseconds(ROUTER.mixed.min);
const mixedMax = nanoseconds(ROUTER.mixed.max);

export function RouterPerformanceSection() {
  return (
    <>
      <h2>
        <T en="Performance" pt="Desempenho" />
      </h2>
      <P
        en={
          <>
            Tupik {MEASURED.version} (commit{' '}
            <a href={commitUrl}>
              <code>{MEASURED.commit}</code>
            </a>
            ) on Node {MEASURED.node}, measured on {MEASURED.date} on one machine ({MEASURED.platform}, {MEASURED.cpu}).
            The command, the route kinds and the sample size stay in the row, so the number can be reproduced.
          </>
        }
        pt={
          <>
            Tupik {MEASURED.version} (commit{' '}
            <a href={commitUrl}>
              <code>{MEASURED.commit}</code>
            </a>
            ) no Node {MEASURED.node}, medido em {MEASURED.date} numa única máquina ({MEASURED.platform}, {MEASURED.cpu}).
            O comando, os tipos de rota e o tamanho da amostra ficam na própria linha, para o número ser reproduzível.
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
                <code>matchInto()</code>, <T en="static, parametric and wildcard" pt="estática, paramétrica e wildcard" />
              </th>
              <td>
                <code>
                  <T en={`${matchIntoMin.en} to ${matchIntoMax.en}`} pt={`${matchIntoMin.pt} a ${matchIntoMax.pt}`} />
                </code>
              </td>
              <td>
                <code>pnpm bench</code> (<code>match.bench.ts</code>
                <T
                  en={`, 2,000,000 iterations per route kind, reusable state, ${ROUTER.runs} runs) · ${measuredOn}`}
                  pt={`, 2.000.000 de iterações por tipo de rota, estado reutilizável, ${ROUTER.runs} execuções) · ${measuredOn}`}
                />
              </td>
            </tr>
            <tr data-measured="true">
              <th scope="row">
                <code>match()</code>, <T en="worst gated route kind" pt="pior tipo de rota do gate" />
              </th>
              <td>
                <code>
                  <T en={gate.en} pt={gate.pt} />
                </code>
              </td>
              <td>
                <code>pnpm bench:ci</code> (<code>router.ci.ts</code>
                <T
                  en={`, best of 5 samples of 1,000,000, static/parametric/wildcard) · ${measuredOn}`}
                  pt={`, melhor de 5 amostras de 1.000.000, estática/paramétrica/wildcard) · ${measuredOn}`}
                />
              </td>
            </tr>
            <tr data-measured="true">
              <th scope="row">
                <code>match()</code>, <T en="mixed suite" pt="suíte mista" />
              </th>
              <td>
                <code>
                  <T en={`${mixedMin.en} to ${mixedMax.en}`} pt={`${mixedMin.pt} a ${mixedMax.pt}`} />
                </code>
              </td>
              <td>
                <code>pnpm bench</code> (<code>router.bench.ts</code>
                <T
                  en={`, 200,000 iterations, static/parametric/wildcard plus root and miss, ${ROUTER.runs} runs) · ${measuredOn}`}
                  pt={`, 200.000 iterações, estática/paramétrica/wildcard mais raiz e miss, ${ROUTER.runs} execuções) · ${measuredOn}`}
                />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <P
        en={
          <>
            The mixed suite stays under the 150 ns target, at {mixedMin.en} to {mixedMax.en}. The {gate.en} number is
            the CI gate measurement: it samples only matched route kinds after a longer warm-up and keeps the best of
            five samples, so it is lower than the mixed suite. The gate limit is a separate number from the target. The
            router is a small part of a request; see <a href="/docs/performance/">performance</a> for the HTTP numbers.
          </>
        }
        pt={
          <>
            A suíte mista fica abaixo da meta de 150 ns, entre {mixedMin.pt} e {mixedMax.pt}. O número de {gate.pt} é a
            medição do gate de CI: ele amostra apenas tipos de rota que casam, depois de um aquecimento maior, e mantém
            a melhor de cinco amostras, por isso é menor que a suíte mista. O limite do gate é um número separado da
            meta. O roteador é uma parte pequena da requisição; veja <a href="/docs/performance/">desempenho</a> para os
            números HTTP.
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
