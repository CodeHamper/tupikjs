import { pillars, pillarsHeading, themePair } from '@site-data/ui/home';
import { SectionHeader } from '../../SectionHeader.js';
import { Icon } from '../../shell/Icon.js';
import { T } from '../../shell/T.js';

/** One pane of the theme pair: the same card, with the theme set on the pane instead of the page. */
function ThemePane({ theme }: { readonly theme: 'light' | 'dark' }) {
  const label = theme === 'light' ? themePair.light : themePair.dark;
  const id = `ui-home-pair-${theme}`;
  return (
    <div class="demo-stage ui-home-pair-pane" data-theme={theme} data-brand="signal">
      <p class="ui-home-pair-label">
        <T en={label.en} pt={label.pt} />
      </p>
      <div class="card">
        <div class="card-header">
          <h3 class="card-title">
            <T en={themePair.title.en} pt={themePair.title.pt} />
          </h3>
          <span class="badge badge-success badge-dot">
            <T en={themePair.status.en} pt={themePair.status.pt} />
          </span>
        </div>
        <div class="card-body stack">
          <div class="field">
            <label class="label" for={id}>
              <T en={themePair.field.en} pt={themePair.field.pt} />
            </label>
            <input class="input" id={id} type="email" value="ana@example.com" autocomplete="off" />
          </div>
          <label class="choice">
            <input class="switch" type="checkbox" role="switch" checked />
            <span>
              <T en={themePair.remind.en} pt={themePair.remind.pt} />
            </span>
          </label>
        </div>
        <div class="card-footer cluster cluster-end">
          <button class="btn btn-ghost btn-sm" type="button">
            <T en={themePair.cancel.en} pt={themePair.cancel.pt} />
          </button>
          <button class="btn btn-primary btn-sm" type="button">
            <T en={themePair.send.en} pt={themePair.send.pt} />
          </button>
        </div>
      </div>
    </div>
  );
}

/** What holds for every component: six cards with a line of proof each, then the same HTML in both themes. */
export function HomePillars() {
  return (
    <section class="section section-muted ui-home-pillars" id="principles" aria-labelledby="principles-title">
      <div class="container stack stack-xl">
        <SectionHeader center heading={pillarsHeading} id="principles-title" />
        <ul class="ui-home-pillar-grid" data-stagger="fade-up">
          {pillars.map((pillar) => (
            <li class="card card-interactive ui-home-pillar" data-pillar={pillar.id} key={pillar.id}>
              <div class="card-body stack stack-sm">
                <span class="icon-box">
                  <Icon name={pillar.icon} />
                </span>
                <h3 class="card-title">
                  <a class="card-link" href={pillar.href}>
                    <T en={pillar.title.en} pt={pillar.title.pt} />
                  </a>
                </h3>
                <p class="card-description">
                  <T en={pillar.text.en} pt={pillar.text.pt} code />
                </p>
                <code class="ui-home-pillar-proof">{pillar.proof}</code>
              </div>
            </li>
          ))}
        </ul>
        <figure class="ui-home-pair" data-motion="fade-up">
          <div class="ui-home-pair-panes">
            <ThemePane theme="light" />
            <ThemePane theme="dark" />
          </div>
          <figcaption class="text-sm text-muted">
            <T en={themePair.caption.en} pt={themePair.caption.pt} />
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
