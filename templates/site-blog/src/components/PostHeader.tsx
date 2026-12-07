interface PostHeaderProps {
  readonly title: string;
  readonly date: string;
  readonly authorName: string;
  readonly authorEmail: string;
}

export function PostHeader({ title, date, authorName, authorEmail }: PostHeaderProps) {
  return (
    <header class="stack stack-lg">
      <nav class="breadcrumb" aria-label="Breadcrumb">
        <a href="/">Posts</a>
        <span aria-current="page">{title}</span>
      </nav>
      <h1 class="display">{title}</h1>
      <div class="cluster cluster-between">
        <div class="person">
          <span class="avatar">{authorName.slice(0, 1)}</span>
          <span>
            <span class="person-name block">{authorName}</span>
            <a class="person-meta block" href={'mailto:' + authorEmail}>
              {authorEmail}
            </a>
          </span>
        </div>
        <p class="text-sm text-muted">
          <time dateTime={date}>{date}</time>
        </p>
      </div>
    </header>
  );
}
