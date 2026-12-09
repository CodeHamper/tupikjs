import { SITE } from '../config.js';

export function AnnouncementBar() {
  return (
    <div class="banner">
      <span>{SITE.announcement}</span>
      <a href="/#features">See what changed</a>
    </div>
  );
}
