import type { Block, Cell, GuideSection } from '@site-data/guide-blocks';
import { T } from './T.js';

function cell(cell: Cell, key: number) {
  if (typeof cell === 'string') return <td key={key} dangerouslySetInnerHTML={{ __html: cell }} />;
  return (
    <td key={key}>
      <span lang="en" dangerouslySetInnerHTML={{ __html: cell.en }} />
      <span lang="pt-BR" dangerouslySetInnerHTML={{ __html: cell.pt }} />
    </td>
  );
}

function block(item: Block, key: number) {
  if (item.kind === 'p') {
    return [
      <p key={`${key}-en`} lang="en" dangerouslySetInnerHTML={{ __html: item.text.en }} />,
      <p key={`${key}-pt`} lang="pt-BR" dangerouslySetInnerHTML={{ __html: item.text.pt }} />,
    ];
  }
  if (item.kind === 'code') {
    return (
      <figure class="code-block" key={key}>
        <figcaption class="code-block__label">
          <span>{item.label}</span>
        </figcaption>
        <pre tabIndex={0}>
          <code>{item.code}</code>
        </pre>
      </figure>
    );
  }
  if (item.kind === 'note') {
    return (
      <aside class="callout" key={key} aria-label="Note" data-aria-en="Note" data-aria-pt="Nota">
        <p lang="en" dangerouslySetInnerHTML={{ __html: item.text.en }} />
        <p lang="pt-BR" dangerouslySetInnerHTML={{ __html: item.text.pt }} />
      </aside>
    );
  }
  if (item.kind === 'list') {
    return [
      <ul class="docs-guide__points" lang="en" key={`${key}-en`}>
        {item.items.map((entry, index) => (
          <li key={index} dangerouslySetInnerHTML={{ __html: entry.en }} />
        ))}
      </ul>,
      <ul class="docs-guide__points" lang="pt-BR" key={`${key}-pt`}>
        {item.items.map((entry, index) => (
          <li key={index} dangerouslySetInnerHTML={{ __html: entry.pt }} />
        ))}
      </ul>,
    ];
  }
  return (
    <div
      class="api-table-wrap"
      key={key}
      tabIndex={0}
      role="region"
      aria-label={item.label.en}
      data-aria-en={item.label.en}
      data-aria-pt={item.label.pt}
    >
      <table class="api-table">
        <thead>
          <tr>
            {item.head.map((entry, index) => (
              <th key={index}>
                <T en={entry.en} pt={entry.pt} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {item.rows.map((row, rowIndex) => (
            <tr key={rowIndex}>{row.map((entry, index) => cell(entry, index))}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export interface GuideSectionsProps {
  readonly sections: readonly GuideSection[];
}

/** Render the typed guide blocks, with both languages present in the HTML. */
export function GuideSections({ sections }: GuideSectionsProps) {
  return (
    <>
      {sections.map((section) => (
        <section key={section.title.en}>
          <h2>
            <T en={section.title.en} pt={section.title.pt} />
          </h2>
          {section.blocks.map((item, index) => block(item, index))}
        </section>
      ))}
    </>
  );
}
