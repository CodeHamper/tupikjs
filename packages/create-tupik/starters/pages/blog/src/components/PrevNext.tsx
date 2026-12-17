import type { PostLink } from '../lib/posts.js';
import { Icon } from './Icon.js';

interface Side {
  readonly label: string;
  readonly post: PostLink;
  /** The older post points back, the newer one points forward. */
  readonly older: boolean;
}

/** Older and newer posts at the foot of an article; a missing side is left out. */
export function PrevNext({ previous, next }: { readonly previous: PostLink | null; readonly next: PostLink | null }) {
  const sides: Side[] = [];
  if (previous !== null) sides.push({ label: 'Older post', post: previous, older: true });
  if (next !== null) sides.push({ label: 'Newer post', post: next, older: false });
  if (sides.length === 0) return null;
  return (
    <nav class="grid grid-cols-1 gap-4 md:grid-cols-2" aria-label="Previous and next posts">
      {sides.map((side) => (
        <a key={side.post.slug} class="card card-interactive card-compact bl-pager" data-side={side.older ? 'older' : 'newer'} href={'/posts/' + side.post.slug}>
          <div class="card-body stack stack-sm">
            <span class="bl-pager-label">{side.label}</span>
            <span class="title flex items-center gap-2">
              {side.older ? <Icon name="arrow-left" size="sm" /> : null}
              {side.post.title}
              {side.older ? null : <Icon name="arrow-right" size="sm" />}
            </span>
          </div>
        </a>
      ))}
    </nav>
  );
}
