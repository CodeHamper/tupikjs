import { defineLayout } from '@tupik/pages';
import type { LayoutProps } from '@tupik/pages';
import { Footer } from '../components/shell/Footer.js';
import { Header } from '../components/shell/Header.js';
import { PageLoading } from '../components/shell/PageLoading.js';
import { SkipLink } from '../components/shell/SkipLink.js';
import { layoutOf } from '../lib/layout.js';
import { familyOf } from '../lib/family.js';
import { layoutStyles } from '../lib/head.js';
import { ASSET_BASE } from '../lib/ui-assets.js';
import { CODE_COPY_SCRIPT, CODE_SCROLL_SCRIPT, NAV_REVEAL_SCRIPT } from '../lib/scripts.js';

/** `/ui/**` uses the showcase shell; every other route uses the docs shell. */
function contextOf(path: string): 'docs' | 'showcase' {
  return path === '/ui' || path.startsWith('/ui/') ? 'showcase' : 'docs';
}

function Layout({ children, page }: LayoutProps) {
  const context = contextOf(page.path);
  const layout = layoutOf(page.path);
  const family = familyOf(page.path);
  return (
    <>
      <PageLoading />
      <SkipLink />
      <Header context={context} path={page.path} family={family} />
      <main id="content" tabIndex={-1} data-family={family}>
        {children}
      </main>
      <Footer context={context} />
      <script src={`${ASSET_BASE}/ui.js`} defer />
      {/* The examples and the catalog of `/ui/**` have data tables and masked fields; no other page does. */}
      {context === 'showcase' && <script src={`${ASSET_BASE}/data.min.js`} defer />}
      {context === 'showcase' && <script src={`${ASSET_BASE}/mask.min.js`} defer />}
      {layout === 'ui' && (
        <>
          <script src={`${ASSET_BASE}/motion.js`} defer />
          <script type="module" src={`${ASSET_BASE}/charts.js`} />
          <script src="/ui/site.js" defer />
        </>
      )}
      <script dangerouslySetInnerHTML={{ __html: NAV_REVEAL_SCRIPT }} />
      <script dangerouslySetInnerHTML={{ __html: CODE_COPY_SCRIPT }} />
      <script dangerouslySetInnerHTML={{ __html: CODE_SCROLL_SCRIPT }} />
    </>
  );
}

export default defineLayout(Layout, { head: (page) => ({ styles: layoutStyles(page.path) }) });
