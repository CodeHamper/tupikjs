import type { ComponentChildren } from 'preact';

export interface SectionProps {
  readonly children: ComponentChildren;
  readonly class?: string;
  readonly containerClass?: string;
  readonly id?: string;
  readonly ariaLabelledby?: string;
}

/** Standard page section: outer section + inner container. */
export function Section({
  children,
  class: className = 'section',
  containerClass = 'container',
  id,
  ariaLabelledby,
}: SectionProps) {
  return (
    <section class={className} id={id} aria-labelledby={ariaLabelledby}>
      <div class={containerClass}>{children}</div>
    </section>
  );
}
