import type { PackageLanding } from '@site-data/package-pages';
import { Section } from '../Section.js';
import { SectionHeader } from '../SectionHeader.js';
import { Icon } from '../shell/Icon.js';
import { T } from '../shell/T.js';

/** Todos os componentes do pacote por tarefa; cada nome leva à referência dele. */
export function PackageParts({ heading, groups, more }: NonNullable<PackageLanding['parts']>) {
  return (
    <Section class="section section-muted" containerClass="container stack stack-xl" id="components">
      <SectionHeader center heading={heading} />
      <div class="pkg-parts">
        {groups.map((group) => (
          <article class="card pkg-parts__group" data-parts={group.id} key={group.id}>
            <div class="card-body stack stack-sm">
              <h3 class="card-title pkg-parts__title">
                <Icon name={group.icon} />
                <T en={group.title.en} pt={group.title.pt} />
              </h3>
              <p class="card-description">
                <T en={group.text.en} pt={group.text.pt} code />
              </p>
              <ul class="part-list">
                {group.parts.map(({ name, href }) => (
                  <li key={name}>
                    <a class="chip part-list__link" href={href}>
                      <code>{name}</code>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </article>
        ))}
      </div>
      <p class="cluster app-screens__source">
        <a class="btn btn-link" href={more.href}>
          <T en={more.label.en} pt={more.label.pt} />
          <Icon name="arrow-right" />
        </a>
      </p>
    </Section>
  );
}
