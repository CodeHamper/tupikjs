import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { definePage } from '@tupik/pages';
import { z } from 'zod';

const require = createRequire(import.meta.url);

/** Rules for agents, shipped as `@tupik/ui/agents` (the package's AGENTS.md). */
const AGENTS = readFileSync(require.resolve('@tupik/ui/agents'), 'utf8');

export default definePage({
  access: 'public',
  props: z.object({}),
  prerender: false,
  load: () => new Response(AGENTS, { headers: { 'content-type': 'text/markdown; charset=utf-8' } }),
  component: () => null,
});
