import { defineLayout } from '@tupik/pages';
import type { LayoutProps } from '@tupik/pages';
import { DocsShell } from '../../components/shell/DocsShell.js';
import { DocsToc } from '../../components/shell/DocsToc.js';
import { docPageFrom } from '../../lib/doc-data.js';

function DocsLayout({ children, page }: LayoutProps) {
  const doc = docPageFrom(page.props['doc']);
  if (!doc) return <>{children}</>;
  return (
    <DocsShell page={doc} toc={<DocsToc />}>
      {children}
    </DocsShell>
  );
}

export default defineLayout(DocsLayout);
