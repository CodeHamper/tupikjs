import { SITE } from '../config.js';

export function AnnouncementBar() {
  return (
    <aside class="banner" aria-label="Announcement">
      <span>{SITE.announcement}</span>
      <a href="/#features">See what changed</a>
    </aside>
  );
}
