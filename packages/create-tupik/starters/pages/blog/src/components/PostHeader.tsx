import { formatDate } from '../lib/posts.js';
import { Icon } from './Icon.js';
import { TagBadges } from './TagBadges.js';

interface PostHeaderProps {
  readonly title: string;
  readonly description: string;
  readonly tags: readonly string[];
  readonly date: string;
  readonly readingMinutes: number;
  readonly authorName: string;
}

/** Breadcrumb, tags, title, summary, then the author line with the date and the reading time. */
export function PostHeader({ title, description, tags, date, readingMinutes, authorName }: PostHeaderProps) {
  return (
    <header class="stack stack-lg max-w-3xl" data-motion="fade-up">
      <nav class="breadcrumb" aria-label="Breadcrumb">
        <a href="/">Posts</a>
        <Icon name="arrow-right" size="sm" />
        <span aria-current="page">{title}</span>
      </nav>
      <div class="stack stack-sm">
        <TagBadges tags={tags} />
        <h1 class="display">{title}</h1>
        <p class="lead">{description}</p>
      </div>
      <div class="cluster cluster-between bl-byline">
        <div class="person">
          <span class="avatar">{authorName.slice(0, 1)}</span>
          <span>
            <span class="person-name block">{authorName}</span>
            <span class="person-meta block">
              <time dateTime={date}>{formatDate(date)}</time> · {readingMinutes} min read
            </span>
          </span>
        </div>
      </div>
    </header>
  );
}
