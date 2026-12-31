// README sections, the templates index and template.json metadata. Kept apart from the deploy file overlays.

import { createCommand, RUNTIME_LABEL, TARGET_LABEL } from './templates.mjs';

const CLOUDFLARE_URL = (slug) => `https://deploy.workers.cloudflare.com/?url=https://github.com/CodeHamper/tupikjs/tree/main/templates/${slug}`;
/** Vercel asks for the listed environment variables before the first deploy. */
const VERCEL_URL = (slug, env = []) =>
  `https://vercel.com/new/clone?repository-url=https://github.com/CodeHamper/tupikjs/tree/main/templates/${slug}` +
  (env.length > 0 ? `&env=${env.join(',')}` : '');

function dockerBlock(slug, env = []) {
  const flags = env.map((name) => ` -e ${name}=...`).join('');
  return `### Docker

\`\`\`sh
docker build -t ${slug} .
docker run --rm -p 3000:3000${flags} ${slug}
\`\`\``;
}

const TARGET_BLOCKS = {
  docker: dockerBlock,
  railway: (slug) => `### Railway

Create a project from this repository and set the Root Directory to \`templates/${slug}\`. Railway uses the Dockerfile; no extra file is needed.`,
  render: (slug) => `### Render

Create a Web Service from this repository, set the Root Directory to \`templates/${slug}\` and the runtime to Docker. \`render.yaml\` carries the service definition.`,
  fly: (slug) => `### Fly

Run \`fly launch\` inside \`templates/${slug}\`, then \`fly deploy\`. The generated \`fly.toml\` uses port 3000.`,
};

export function deploySection(spec) {
  const buttons = [];
  if (spec.deploy.includes('cloudflare')) {
    buttons.push(`[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](${CLOUDFLARE_URL(spec.slug)})`);
  }
  if (spec.deploy.includes('vercel')) {
    buttons.push(`[![Deploy with Vercel](https://vercel.com/button)](${VERCEL_URL(spec.slug, spec.env)})`);
  }
  const blocks = spec.deploy.map((target) => TARGET_BLOCKS[target]?.(spec.slug, spec.env)).filter((block) => block !== undefined);
  const demo = spec.demo ? `Live preview: ${spec.demo}` : '';
  return ['## Deploy', demo, buttons.join('\n'), ...blocks].filter((part) => part !== '').join('\n\n') + '\n';
}

export function templatesReadme(templates) {
  const rows = templates.map(
    (spec) =>
      `| [\`${spec.slug}\`](./${spec.slug}) | ${spec.summary.en}${spec.demo ? ` [Live preview](${spec.demo})` : ''} | ${RUNTIME_LABEL[spec.runtime]} | ${spec.deploy
        .map((target) => TARGET_LABEL[target])
        .join(', ')} |`,
  );
  return `# Templates

Every folder is a standalone Tupik project generated from \`create-tupik\`. It uses the published npm packages, so it
installs and deploys without the monorepo workspace.

| Template | What it is | Runtime | Deploy |
| --- | --- | --- | --- |
${rows.join('\n')}

Each folder also has \`template.json\` with the metadata read by the marketplace page.

The templates with a Dockerfile that runs npm also commit \`package-lock.json\`, so the image installs with \`npm ci\`.

Regenerate with \`pnpm templates:sync\` (it keeps the lockfiles) and refresh the lockfiles with
\`pnpm templates:lockfiles\`; \`pnpm templates:check\` fails when a generated file or a lockfile is out of date.
`;
}

export function templateMetadata(spec) {
  return {
    slug: spec.slug,
    title: spec.title,
    summary: spec.summary,
    kind: spec.kind,
    runtime: spec.runtime,
    tags: spec.tags,
    create: createCommand(spec),
    deploy: spec.deploy,
    source: `templates/${spec.slug}`,
    image: spec.image,
    demo: spec.demo ?? null,
    env: spec.env ?? [],
  };
}
