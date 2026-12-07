import type { DocPage } from '@site-data/docs';
import { code, list, p, section, table } from '@site-data/guide-blocks';
import { l } from '@site-data/i18n';
import type { MiddlewareGuide } from '@site-data/middleware-guides';
import { GuideSections } from '../GuideSections.js';
import { DocPage as DocArticle } from '../shell/DocPage.js';
import { c, esc, INSTALL, TITLES } from './shared.js';

function sectionsFor(guide: MiddlewareGuide) {
  const signature = `<code>${esc(guide.signature)}</code>. `;
  const shape = `<code>${esc(guide.shape)}</code>`;

  return [
    section(TITLES.what, p(signature + guide.what.en, signature + guide.what.pt)),
    section(TITLES.install, code(INSTALL, 'terminal'), p(guide.order.en, guide.order.pt)),
    section(TITLES.example, code(guide.example, `${guide.slug}.ts`)),
    section(
      TITLES.api,
      table(
        l(`${guide.name} options`, `opções do ${guide.name}`),
        [l('Option', 'Opção'), l('Type', 'Tipo'), l('Default behavior', 'Comportamento padrão')],
        guide.options.map((option) => [c(option.name), c(option.type), option.doc]),
      ),
      p(shape, shape),
    ),
    section(TITLES.errors, list(...guide.errors)),
    section(TITLES.whenNot, p(guide.whenNot.en, guide.whenNot.pt)),
  ];
}

export interface GuideDocProps {
  readonly doc: DocPage;
  readonly guide: MiddlewareGuide;
}

/** Renders one of the 19 generated SaaS middleware guides from its typed data. */
export function GuideDoc({ doc, guide }: GuideDocProps) {
  return (
    <DocArticle doc={doc} lead={guide.lead}>
      <GuideSections sections={sectionsFor(guide)} />
    </DocArticle>
  );
}
