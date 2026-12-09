/** The brand mark: a rounded tile with a bar, colored by the theme tokens. */
export function Logo({ size = 28 }: { readonly size?: number }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="var(--tk-primary)" />
      <path d="M10 11h12M16 11v11" stroke="var(--tk-on-primary)" stroke-width="3.2" stroke-linecap="round" />
    </svg>
  );
}
