import { definePage } from '@tupik/pages';
import downloads from '@site-data/downloads.json';
import { l } from '@site-data/i18n';
import { DownloadsTable } from '../components/metrics/DownloadsTable.js';
import { T } from '../components/shell/T.js';
import { parseDownloadsData } from '../lib/downloads.js';
import { pageHead } from '../lib/head.js';
import { buildMetrics } from '../lib/metrics.js';
import { bilingual } from '../lib/numbers.js';

const metrics = buildMetrics(parseDownloadsData(downloads));

function Metrics() {
  return (
    <section class="metrics-page" aria-labelledby="metrics-title">
      <p class="metrics-page__eyebrow">$ npm downloads</p>
      <h1 id="metrics-title">
        <T en="Metrics" pt="Métricas" />
      </h1>
      <p class="metrics-page__intro">
        <T
          en="Downloads for every public package, straight from the npm registry. The numbers are collected at every build of the site, and the site is rebuilt every day."
          pt="Downloads de todos os pacotes públicos, direto do registry do npm. Os números são coletados a cada build do site, e o site é reconstruído todo dia."
        />
      </p>

      <ul class="metrics__grid metrics-page__stats" data-count={metrics.stats.length}>
        {metrics.stats.map((stat) => (
          <li class="metric" key={stat.label.en}>
            <span class="metric__value">
              <T {...bilingual(stat.value)} />
            </span>
            <span class="metric__label">
              <T en={stat.label.en} pt={stat.label.pt} />
            </span>
            <span class="metric__condition">
              {'code' in stat.condition ? (
                <code>{stat.condition.code}</code>
              ) : (
                <T en={stat.condition.en} pt={stat.condition.pt} />
              )}
            </span>
          </li>
        ))}
      </ul>

      <section class="downloads-panel" aria-labelledby="downloads-chart-title">
        <header class="section-head">
          <h2 id="downloads-chart-title">
            <T en="Downloads per day" pt="Downloads por dia" />
          </h2>
        </header>
        <p class="downloads-panel__meta">
          <T
            en={`All packages combined, last ${metrics.dailyList.length} days ·`}
            pt={`Todos os pacotes somados, últimos ${metrics.dailyList.length} dias ·`}
          />
          <code>{metrics.dailyList.at(-1)?.day ?? metrics.through}</code> → <code>{metrics.through}</code>
        </p>
        <ol class="daily-bars">
          {metrics.dailyList.map((point) => (
            <li class="daily-bars__row" key={point.day}>
              <code class="daily-bars__day">{point.day}</code>
              <span class="daily-bars__track" aria-hidden="true">
                <span class="daily-bars__fill" style={`--bar: ${((point.downloads / metrics.dailyMax) * 100).toFixed(1)}%`} />
              </span>
              <span class="daily-bars__value">
                <T {...bilingual(point.downloads)} />
              </span>
            </li>
          ))}
        </ol>
      </section>

      <section class="downloads-panel" aria-labelledby="downloads-table-title">
        <header class="section-head">
          <h2 id="downloads-table-title">
            <T en="By package" pt="Por pacote" />
          </h2>
        </header>
        <p class="downloads-panel__meta">
          {metrics.showSpark ? (
            <T
              en="Last day, rolling windows and all-time total. The sparkline shows the last 30 days."
              pt="Último dia, janelas móveis e total histórico. A sparkline mostra os últimos 30 dias."
            />
          ) : (
            <T
              en={`Last day and all-time total. The 7 and 30-day windows and the sparkline appear once ${metrics.coveredDays < 7 ? 7 : 30} days of history are collected.`}
              pt={`Último dia e total histórico. As janelas de 7 e 30 dias e a sparkline aparecem quando houver ${metrics.coveredDays < 7 ? 7 : 30} dias de histórico.`}
            />
          )}
        </p>
        <DownloadsTable groups={metrics.groups} windows={metrics.visibleWindows} showSpark={metrics.showSpark} />
      </section>

      <p class="metrics-page__source">
        <T
          en={`Source: npm downloads API. Collected at every site build, and the site is rebuilt daily at 00:20 UTC, keeping the last ${metrics.historyDays} days per package. History since`}
          pt={`Fonte: npm downloads API. Coletada a cada build do site, que é refeito todo dia às 00:20 UTC, guardando os últimos ${metrics.historyDays} dias por pacote. Histórico desde`}
        />
        <code>{metrics.historySince}</code>. <T en="Data updated" pt="Dados atualizados" /> <code>{metrics.updated}</code>.
      </p>
    </section>
  );
}

export default definePage({
  access: 'public',
  prerender: true,
  title: 'Tupik metrics: npm downloads of every package',
  head: pageHead({
    title: l('Tupik metrics: npm downloads of every package', 'Métricas do Tupik: downloads no npm de cada pacote'),
    description: l(
      'Daily npm downloads for every public Tupik package, collected from the npm registry at every site build.',
      'Downloads diários no npm de todos os pacotes públicos do Tupik, coletados do registry a cada build do site.',
    ),
    path: '/metrics/',
  }),
  component: Metrics,
});
