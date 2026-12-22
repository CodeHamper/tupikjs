interface SectionHeaderProps {
  readonly eyebrow: string;
  readonly title: string;
  readonly lead?: string;
  /** Centered for the wide sections, start-aligned beside a side column. */
  readonly align?: 'center' | 'start';
  /** 1 when this is the title of the page. */
  readonly level?: 1 | 2;
}

/** Eyebrow, headline and optional lead above a section. */
export function SectionHeader({ eyebrow, title, lead, align = 'center', level = 2 }: SectionHeaderProps) {
  const Heading = level === 1 ? 'h1' : 'h2';
  return (
    <div class={align === 'center' ? 'section-header section-header-center' : 'section-header'}>
      <span class="eyebrow lp-kicker">{eyebrow}</span>
      <Heading class="headline">{title}</Heading>
      {lead === undefined ? null : <p class="lead">{lead}</p>}
    </div>
  );
}
