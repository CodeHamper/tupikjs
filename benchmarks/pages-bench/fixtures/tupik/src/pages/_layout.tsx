import type { LayoutProps } from '@tupik/pages';
import { defineLayout } from '@tupik/pages';

export default defineLayout(({ children }: LayoutProps) => (
  <>
    <header class="site-header">
      <a class="brand" href="/">
        Pages Bench
      </a>
      <nav>
        <a href="/">Home</a>
        <a href="/sobre">About</a>
      </nav>
    </header>
    <main>{children}</main>
    <footer class="site-footer">
      <p>Static build benchmark fixture.</p>
    </footer>
  </>
));
