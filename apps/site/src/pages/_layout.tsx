import { defineLayout } from '@tupik/pages';
import type { LayoutProps } from '@tupik/pages';
import { Footer } from '../components/Footer.js';
import { Header } from '../components/Header.js';
import { SkipLink } from '../components/SkipLink.js';

function Layout({ children, page }: LayoutProps) {
  return (
    <>
      <SkipLink />
      <Header path={page.path} />
      <main id="content">{children}</main>
      <Footer />
    </>
  );
}

export default defineLayout(Layout);
