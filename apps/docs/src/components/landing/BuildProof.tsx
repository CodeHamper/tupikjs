import type { BuildRow } from '@site-data/home';
import type { Localized } from '@site-data/i18n';
import type { Heading, LandingLink } from '@site-data/landing';
import { bilingual } from '../../lib/numbers.js';
import { Section } from '../Section.js';
import { SectionHeader } from '../SectionHeader.js';
import { Icon } from '../shell/Icon.js';
import { T } from '../shell/T.js';

export interface BuildProofProps {
  readonly heading: Heading;
  readonly caption: Localized;
  readonly columns: readonly Localized[];
  readonly rows: readonly BuildRow[];
  readonly condition: Localized;
  readonly more: readonly LandingLink[];
  readonly id?: string;
}

/** Bytes as kB with one decimal, in the page language. */
function kilobytes(bytes: number): Localized {
  const value = Math.round(bytes / 100) / 10;
  const text = bilingual(value);
  return { en: `${text.en} kB`, pt: `${text.pt} kB` };
}

function milliseconds(runs: readonly number[]): Localized {
  const en = runs.map((run) => `${bilingual(run).en} ms`).join(' · ');
  const pt = runs.map((run) => `${bilingual(run).pt} ms`).join(' · ');
  return { en, pt };
}

/** The published build benchmark as a small table: the measured proof on the home page. */
export function BuildProof({ heading, caption, columns, rows, condition, more, id }: BuildProofProps) {
  return (
    <Section class="section" containerClass="container stack stack-xl" {...(id ? { id } : {})}>
      <SectionHeader center heading={heading} />
      <div class="card home-proof" data-motion="fade-up">
        <div class="table-wrap home-proof-scroll">
          <table class="table home-proof-table">
            <caption class="visually-hidden">
              <T en={caption.en} pt={caption.pt} />
            </caption>
            <thead>
              <tr>
                {columns.map((column) => (
                  <th scope="col" key={column.en}>
                    <T en={column.en} pt={column.pt} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const build = milliseconds(row.buildMs);
                const total = kilobytes(row.totalBytes);
                const js = kilobytes(row.jsBytes);
                return (
                  <tr data-tool={row.id} key={row.id}>
                    <th scope="row">
                      {row.label} <span class="home-proof-version">{row.version}</span>
                    </th>
                    <td>
                      <T en={build.en} pt={build.pt} />
                    </td>
                    <td>
                      <T en={total.en} pt={total.pt} />
                    </td>
                    <td>
                      <T en={js.en} pt={js.pt} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p class="home-proof-condition">
          <T en={condition.en} pt={condition.pt} />
        </p>
      </div>
      <p class="cluster home-center">
        {more.map((link) => (
          <a class="btn btn-link" href={link.href} key={link.href}>
            <T en={link.label.en} pt={link.label.pt} />
            <Icon name="arrow-right" />
          </a>
        ))}
      </p>
    </Section>
  );
}
