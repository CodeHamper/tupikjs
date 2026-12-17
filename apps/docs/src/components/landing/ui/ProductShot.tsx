import { h } from 'preact';
import { shot } from '@site-data/ui/home-shot';
import { Icon } from '../../shell/Icon.js';
import { T } from '../../shell/T.js';

/** The product shot in the hero: a dashboard built with Tupik UI components. */
export function ProductShot() {
  return (
    <div class="screenshot ui-home-stage">
      <div class="card card-flat border-beam ui-home-window">
        <div class="browser-bar" aria-hidden="true">
          <i />
          <i />
          <i />
        </div>
        <div class="ui-home-app">
          <aside class="ui-home-side" aria-hidden="true">
            {shot.nav.map((item, index) => (
              <span class={`ui-home-side-link${index === 0 ? ' is-active' : ''}`} key={item.label.en}>
                <Icon name={item.icon} class="icon icon-sm" />
                <T en={item.label.en} pt={item.label.pt} />
              </span>
            ))}
          </aside>
          <div class="ui-home-main">
            <div class="ui-home-stats" data-stagger="fade-up">
              {shot.stats.map((stat) => (
                <div class="card card-compact stat" key={stat.label.en}>
                  <span class="stat-label">
                    <T en={stat.label.en} pt={stat.label.pt} />
                  </span>
                  <span
                    class="stat-value"
                    data-count-to={stat.value}
                    data-count-decimals={stat.decimals}
                    data-count-prefix={stat.prefix}
                    data-count-suffix={stat.suffix}
                  >
                    {stat.prefix}
                    {stat.value.toLocaleString('en-US', { minimumFractionDigits: stat.decimals })}
                    {stat.suffix}
                  </span>
                  <span class="stat-delta" data-trend={stat.trend}>
                    {stat.delta}
                  </span>
                  {h('tk-sparkline', { label: stat.label.en, values: stat.spark.join(' '), height: '40' })}
                </div>
              ))}
            </div>
            <figure class="card chart-card ui-home-chart">
              <header class="chart-card-head">
                <h2 class="chart-card-title">
                  <T en={shot.chart.title.en} pt={shot.chart.title.pt} />
                </h2>
              </header>
              {(['en', 'pt'] as const).map((lang) => (
                <div lang={lang === 'en' ? 'en' : 'pt-BR'} key={lang}>
                  {h(
                    'tk-chart',
                    {
                      type: 'area',
                      curve: 'smooth',
                      legend: '',
                      format: 'compact',
                      height: '220',
                      label: shot.chart.title[lang],
                    },
                    <table>
                      <thead>
                        <tr>
                          <th>{shot.chart.month[lang]}</th>
                          {shot.chart.series.map((series) => (
                            <th key={series[lang]}>{series[lang]}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {shot.chart.rows.map((row) => (
                          <tr key={row.month[lang]}>
                            <td>{row.month[lang]}</td>
                            {row.values.map((value, index) => (
                              <td key={index}>{value}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>,
                  )}
                </div>
              ))}
            </figure>
          </div>
        </div>
      </div>
    </div>
  );
}
