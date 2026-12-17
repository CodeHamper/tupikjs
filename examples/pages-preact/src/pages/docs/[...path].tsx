import { definePage } from '@tupik/pages';
import * as s from '@tupik/schema/builders';
import { PageHeading } from '../../components/PageHeading.js';
import { stringParam } from '../../params.js';

const DocProps = s.object({ path: s.string() });

export default definePage({
  access: 'public',
  props: DocProps,
  load: (ctx) => ({ path: stringParam(ctx, 'path') ?? '' }),
  component: ({ path }) => (
    <section class="section">
      <div class="container stack stack-lg">
        <PageHeading
          eyebrow="Catch-all route"
          title="Docs"
          lead="One file, pages/docs/[...path].tsx, serves every path below /docs."
        />
        <article class="card ex-stage">
          <div class="card-body stack stack-sm">
            <span class="ex-label">Requested path</span>
            <p class="title ex-path" data-testid="doc-path">
              {path}
            </p>
            <p class="text-muted">The loader reads the wildcard param and hands it to the page component.</p>
          </div>
        </article>
        <div class="cluster">
          <a class="btn" href="/">
            Back to home
          </a>
          <a class="btn btn-ghost" href="/docs/getting-started">
            Getting started
          </a>
        </div>
      </div>
    </section>
  ),
});
