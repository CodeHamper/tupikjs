import type { Benefit, PreviewPiece } from '@site-data/landing';
import { Icon } from '../shell/Icon.js';
import { T } from '../shell/T.js';

const PREVIEW_CLASS: Record<PreviewPiece['kind'], string> = {
  'button-primary': 'btn btn-primary btn-sm',
  button: 'btn btn-sm',
  'badge-success': 'badge badge-success',
  'badge-warning': 'badge badge-warning',
  input: 'input input-sm',
};

/** One benefit card, with optional UI preview and documentation links. */
export function BenefitCard({ item }: { readonly item: Benefit }) {
  return (
    <article class={`card card-interactive landing-benefit${item.wide ? ' bento-wide' : ''}`} data-benefit={item.id}>
      <div class="card-body stack stack-sm">
        <span class="icon-box">
          <Icon name={item.icon} />
        </span>
        <h3 class="card-title">
          {item.href ? (
            <a class="card-link" href={item.href}>
              <T en={item.title.en} pt={item.title.pt} />
            </a>
          ) : (
            <T en={item.title.en} pt={item.title.pt} />
          )}
        </h3>
        <p class="card-description">
          <T en={item.text.en} pt={item.text.pt} code />
        </p>
        {item.preview && (
          <div class="landing-preview" aria-hidden="true" inert>
            {item.preview.map((piece, index) => (
              <span class={PREVIEW_CLASS[piece.kind]} key={index}>
                <T en={piece.label.en} pt={piece.label.pt} />
              </span>
            ))}
          </div>
        )}
        {item.links && (
          <p class="landing-links">
            {item.links.map((link) => (
              <a class="btn btn-link btn-sm" href={link.href} key={link.href}>
                <T en={link.label.en} pt={link.label.pt} />
                <Icon name="arrow-right" class="icon icon-sm" />
              </a>
            ))}
          </p>
        )}
      </div>
    </article>
  );
}
