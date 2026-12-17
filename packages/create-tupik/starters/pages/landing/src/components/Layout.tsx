import type { ComponentChildren } from 'preact';
import { FOOTER_GROUPS, NAV_LINKS, SITE } from '../config.js';
import { AnnouncementBar } from './AnnouncementBar.js';
import { Footer } from './Footer.js';
import { Navbar } from './Navbar.js';

/** Announcement, navbar, content and footer around every public page. `current` is the href highlighted in the navbar. */
export function Layout({ current, children }: { readonly current: string; readonly children: ComponentChildren }) {
  return (
    <>
      <a class="skip-link" href="#content">
        Skip to content
      </a>
      <AnnouncementBar />
      <Navbar brand={SITE.name} links={NAV_LINKS} current={current} />
      <main id="content" class="lp">{children}</main>
      <Footer brand={SITE.name} tagline={SITE.tagline} groups={FOOTER_GROUPS} />
    </>
  );
}
