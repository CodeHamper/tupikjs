import { NAV_SECTIONS, SITE } from '../config.js';
import type { NavItem } from '../config.js';
import { Icon } from './Icon.js';
import { OrgSwitcher } from './OrgSwitcher.js';
import { SidebarFooter } from './SidebarFooter.js';

function NavLinks({ item, current }: { readonly item: NavItem; readonly current: string }) {
  return (
    <a class="sidebar-link" href={item.href} aria-current={item.href === current ? 'page' : undefined}>
      <Icon name={item.icon} />
      {item.label}
      {item.count !== undefined ? <span class="badge" >
        <span class="sr-only">open: </span>
        {item.count}
      </span> : null}
    </a>
  );
}

interface NavbarProps {
  /** href of the current page; it gets aria-current. */
  readonly current: string;
}

/** Sidebar content: brand, workspace switcher, the sections with counters and the account card. Used twice: in the sidebar and in the mobile drawer. */
export function Navbar({ current }: NavbarProps) {
  return (
    <>
      <div class="stack stack-sm">
        <a class="sidebar-brand" href="/">
          <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
            <rect width="32" height="32" rx="9" fill="var(--tk-primary)" />
            <path d="M10 11h12M16 11v11" stroke="var(--tk-on-primary)" stroke-width="3.2" stroke-linecap="round" />
          </svg>
          {SITE.name}
        </a>
        <OrgSwitcher />
      </div>
      {NAV_SECTIONS.map((section, index) => (
        <nav class="sidebar-section" key={section.title ?? index} aria-label={section.title ?? 'Main'}>
          {section.title ? <p class="sidebar-label">{section.title}</p> : null}
          {section.items.map((item) => (
            <NavLinks key={item.href} item={item} current={current} />
          ))}
        </nav>
      ))}
      <SidebarFooter />
    </>
  );
}
