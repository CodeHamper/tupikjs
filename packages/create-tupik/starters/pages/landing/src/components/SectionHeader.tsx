interface SectionHeaderProps {
  readonly eyebrow: string;
  readonly title: string;
  readonly lead?: string;
  /** Centered for the wide sections, start-aligned beside a side column. */
  readonly align?: 'center' | 'start';
}

/** Eyebrow, headline and optional lead above a section. */
export function SectionHeader({ eyebrow, title, lead, align = 'center' }: SectionHeaderProps) {
  return (
    <div class={align === 'center' ? 'section-header section-header-center' : 'section-header'}>
      <span class="eyebrow lp-kicker">{eyebrow}</span>
      <h2 class="headline">{title}</h2>
      {lead === undefined ? null : <p class="lead">{lead}</p>}
    </div>
  );
}
