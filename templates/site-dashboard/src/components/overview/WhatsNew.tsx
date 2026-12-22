import { formatDate } from '../../format.js';
import { releases } from '../../data/releases.js';

/** Release notes from the Markdown collection in src/content/releases, newest first. */
export function WhatsNew() {
  return (
    <ul class="list">
      {releases
        .all()
        .slice()
        .sort((a, b) => (a.data.date < b.data.date ? 1 : -1))
        .map((entry) => (
          <li class="list-item" key={entry.slug}>
            <div class="list-item-main">
              <p class="text-sm font-semibold">{entry.data.title}</p>
              <p class="text-xs text-subtle">
                {entry.data.tag} · {formatDate(entry.data.date)}
              </p>
              <div class="prose prose-sm mt-1" dangerouslySetInnerHTML={{ __html: entry.html }} />
            </div>
          </li>
        ))}
    </ul>
  );
}
