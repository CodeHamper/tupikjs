import { Icon } from './Icon.js';

/** Links to the tag pages, one badge per tag. */
export function TagBadges({ tags }: { readonly tags: readonly string[] }) {
  return (
    <div class="cluster bl-tags">
      {tags.map((tag) => (
        <a key={tag} class="badge" href={'/tags/' + tag}>
          <Icon name="tag" size="sm" />
          {tag}
        </a>
      ))}
    </div>
  );
}
