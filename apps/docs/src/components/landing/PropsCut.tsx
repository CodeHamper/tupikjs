import { Fragment } from 'preact';
import { T } from '../shell/T.js';

interface Field {
  readonly name: string;
  readonly value: string;
  readonly dataClass?: 'pii' | 'secret';
}

const FIELDS: readonly Field[] = [
  { name: 'id', value: '"7"' },
  { name: 'name', value: '"Ana"' },
  { name: 'email', value: '"ana@example.com"', dataClass: 'pii' },
  { name: 'passwordHash', value: '"$argon2id$…"', dataClass: 'secret' },
];

const PANELS = [
  {
    id: 'loader',
    title: { en: 'load() returns', pt: 'load() devolve' },
    fields: FIELDS,
  },
  {
    id: 'html',
    title: { en: 'the HTML receives', pt: 'o HTML recebe' },
    fields: FIELDS.filter((field) => field.dataClass !== 'secret'),
  },
] as const;

/** Diagram of the loader props being cut before they reach the HTML. */
export function PropsCut() {
  return (
    <figure class="hero__art props-cut" aria-labelledby="props-cut-caption">
      <div class="props-cut__panels">
        {PANELS.map((panel, index) => (
          <Fragment key={panel.id}>
            {index > 0 && (
              <span class="props-cut__arrow" aria-hidden="true">
                →
              </span>
            )}
            <div class="props-cut__panel" data-panel={panel.id}>
              <p class="props-cut__title">
                <T en={panel.title.en} pt={panel.title.pt} />
              </p>
              <ul class="props-cut__fields">
                {panel.fields.map((field) => (
                  <li
                    class="props-cut__field"
                    data-class={panel.id === 'loader' ? field.dataClass : field.dataClass === 'pii' ? 'pii' : undefined}
                    key={field.name}
                  >
                    <span class="props-cut__name">{field.name}</span>
                    <span class="props-cut__value">{field.value}</span>
                    {panel.id === 'loader' && field.dataClass && (
                      <span class="props-cut__badge">{field.dataClass}</span>
                    )}
                  </li>
                ))}
                {panel.id === 'html' && <li class="props-cut__gap" aria-hidden="true" />}
              </ul>
            </div>
          </Fragment>
        ))}
      </div>
      <figcaption class="hero__caption" id="props-cut-caption">
        <T
          en="The props schema marks passwordHash as secret, so it is removed before the component or any island sees it. email is pii: rendered, and marked for audit."
          pt="O schema das props marca passwordHash como secret, então ele é removido antes que o componente ou qualquer ilha o veja. email é pii: é renderizado e marcado para auditoria."
        />
      </figcaption>
    </figure>
  );
}
