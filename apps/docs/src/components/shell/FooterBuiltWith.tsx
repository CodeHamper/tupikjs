import { T } from './T.js';

/** The Tupik packages this site runs on, linked from the footer. */
const BUILT_WITH: readonly { readonly href: string; readonly label: string }[] = [
  { href: '/pages/', label: 'Tupik Pages' },
  { href: '/ui/', label: 'Tupik UI' },
];

/** "Built with love on Tupik": the site is its own showcase. */
export function FooterBuiltWith() {
  return (
    <p class="site-footer__built">
      <T en="Built with" pt="Feito com" />{' '}
      <span class="site-footer__heart" aria-hidden="true">
        ♥
      </span>
      <span class="visually-hidden">
        <T en="love" pt="amor" />
      </span>{' '}
      <T en="on" pt="em" />{' '}
      {BUILT_WITH.map((link, index) => (
        <span key={link.href}>
          {index > 0 && (
            <>
              {' '}
              <T en="and" pt="e" />{' '}
            </>
          )}
          <a href={link.href}>{link.label}</a>
        </span>
      ))}
    </p>
  );
}
