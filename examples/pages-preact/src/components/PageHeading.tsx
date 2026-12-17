interface PageHeadingProps {
  readonly eyebrow: string;
  readonly title: string;
  readonly lead: string;
  /** Larger display size, for the home hero. */
  readonly display?: boolean;
}

/** Opening block of a page: eyebrow, title and a short lead. */
export function PageHeading({ eyebrow, title, lead, display = false }: PageHeadingProps) {
  return (
    <div class="section-header ex-heading">
      <span class="eyebrow">{eyebrow}</span>
      <h1 class={display ? 'display' : 'headline'}>{title}</h1>
      <p class="lead">{lead}</p>
    </div>
  );
}
