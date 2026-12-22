import { classify } from '@tupik/core';
import { definePage, notFound } from '@tupik/pages';
import * as s from '@tupik/schema/builders';
import { PageHeading } from '../../components/PageHeading.js';
import { stringParam } from '../../params.js';

// `email` is pii (rendered, but auditable); `passwordHash` is secret and cut before the component/islands see it.
const UserProps = classify(
  s.object({
    id: s.string(),
    name: s.string(),
    email: s.string(),
    passwordHash: s.string(),
  }),
  { email: 'pii', passwordHash: 'secret' },
);

// DEMO DATA: replace with a real user store. `passwordHash` is returned by the loader but marked `secret` in `props`.
const USERS: Readonly<Record<string, { name: string; email: string; passwordHash: string }>> = {
  '1': { name: 'Ana', email: 'ana@example.com', passwordHash: 'DEMO_SECRET_HASH_NOT_A_REAL_PASSWORD' },
};

export default definePage({
  access: 'authenticated',
  props: UserProps,
  load: (ctx) => {
    const id = stringParam(ctx, 'id');
    const user = id === undefined ? undefined : USERS[id];
    // Renders pages/_404.tsx with status 404.
    if (id === undefined || user === undefined) return notFound();
    // The loader may return `passwordHash`; `props` marks it `secret`, so it is removed before rendering.
    return { id, name: user.name, email: user.email, passwordHash: user.passwordHash };
  },
  component: (user) => (
    <section class="section">
      <div class="container stack stack-lg">
        <PageHeading
          eyebrow="Authenticated route"
          title={user.name}
          lead="The access rule runs before the loader, and the props schema decides what the component may see."
        />
        <div class="grid gap-6 md:grid-cols-2 items-start">
          <article class="card ex-stage">
            <div class="card-header">
              <h2 class="card-title">Profile</h2>
              <span class="badge badge-brand">authenticated</span>
            </div>
            <div class="card-body stack">
              <div class="stack stack-xs">
                <span class="ex-label">Name</span>
                <span class="font-semibold">{user.name}</span>
              </div>
              <div class="stack stack-xs">
                <div class="cluster cluster-between">
                  <span class="ex-label">Email</span>
                  <span class="badge badge-warning">pii</span>
                </div>
                <span class="font-semibold">{user.email}</span>
              </div>
            </div>
          </article>
          <div class="alert alert-info">
            <div class="alert-body">
              <p class="alert-title">The password hash is secret</p>
              <p>
                The loader returns it, but the props schema marks it secret, so it is cut before this component renders
                and never reaches the HTML.
              </p>
            </div>
          </div>
        </div>
        <div class="cluster">
          <a class="btn" href="/">
            Back to home
          </a>
          <form method="post" action="/sign-in?action=leave">
            <button class="btn btn-ghost" type="submit">
              Sign out
            </button>
          </form>
        </div>
      </div>
    </section>
  ),
});
