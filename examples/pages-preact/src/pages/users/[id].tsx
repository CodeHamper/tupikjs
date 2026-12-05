import { classify } from '@tupik/core';
import { definePage } from '@tupik/pages';
import { z } from 'zod';
import { stringParam } from '../../params.js';
import { Layout } from '../_layout.js';

// `email` is pii (rendered, but auditable); `passwordHash` is secret — cut before the component/islands see it.
const UserProps = classify(
  z.object({
    id: z.string(),
    name: z.string(),
    email: z.string(),
    passwordHash: z.string(),
  }),
  { email: 'pii', passwordHash: 'secret' },
);

// DEMO DATA — replace with a real user store. `passwordHash` is returned by the loader but marked `secret` in `props`.
const USERS: Readonly<Record<string, { name: string; email: string; passwordHash: string }>> = {
  '1': { name: 'Ana', email: 'ana@example.com', passwordHash: 'DEMO_SECRET_HASH_NOT_A_REAL_PASSWORD' },
};

export default definePage({
  access: 'authenticated',
  props: UserProps,
  load: (ctx) => {
    const id = stringParam(ctx, 'id');
    if (id === undefined) return new Response('Not found', { status: 404 });
    const user = USERS[id];
    if (user === undefined) return new Response('Not found', { status: 404 });
    // The loader may return `passwordHash`; `props` marks it `secret`, so it is removed before rendering.
    return { id, name: user.name, email: user.email, passwordHash: user.passwordHash };
  },
  component: (user) => (
    <Layout>
      <h1>{user.name}</h1>
      <p>{user.email}</p>
    </Layout>
  ),
});
