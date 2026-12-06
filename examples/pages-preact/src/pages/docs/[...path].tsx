import { definePage } from '@tupik/pages';
import { z } from 'zod';
import { stringParam } from '../../params.js';

const DocProps = z.object({ path: z.string() });

export default definePage({
  access: 'public',
  props: DocProps,
  load: (ctx) => ({ path: stringParam(ctx, 'path') ?? '' }),
  component: ({ path }) => (
    <>
      <h1>Docs</h1>
      <p data-testid="doc-path">{path}</p>
    </>
  ),
});
