// Unit tests of the deploy overlays: every generated Dockerfile pins its build and runtime base image by digest, and
// the npm ones install from the committed lockfile with `npm ci`.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { repoRoot } from './generate.mjs';
import { DOCKER_BASE_IMAGES, applyOverlays } from './overlays.mjs';
import { TEMPLATES } from './templates.mjs';

const PINNED = /^[a-z0-9./-]+:[\w.-]+@sha256:[0-9a-f]{64}$/;

// The image of every FROM line, in order. Refuses a Dockerfile whose FROM is not pinned by tag and digest.
function pinnedImages(dockerfile) {
  const from = dockerfile.split('\n').filter((line) => /^FROM\s/i.test(line));
  return from.map((line) => {
    const image = line.split(/\s+/)[1] ?? '';
    if (!PINNED.test(image)) throw new Error(`base image not pinned by digest: ${line}`);
    return image;
  });
}

function overlayDockerfile(spec) {
  const files = {
    'package.json': JSON.stringify({ name: spec.slug, scripts: { build: 'tsc', start: 'node dist/index.js' } }),
    '.gitignore': 'node_modules\n',
    'README.md': '# app\n',
  };
  applyOverlays(files, spec);
  return files.Dockerfile;
}

const dockerTemplates = TEMPLATES.filter((spec) => spec.deploy.includes('docker'));

describe('docker overlay', () => {
  it('pins both base images by tag and digest', () => {
    for (const image of Object.values(DOCKER_BASE_IMAGES)) assert.match(image, PINNED);
  });

  it('uses the runtime image for the build and the runtime stage', () => {
    for (const runtime of ['node', 'bun']) {
      const dockerfile = overlayDockerfile({ slug: `app-${runtime}`, runtime, deploy: ['docker'] });
      assert.deepEqual(pinnedImages(dockerfile), [DOCKER_BASE_IMAGES[runtime], DOCKER_BASE_IMAGES[runtime]]);
      assert.match(dockerfile, / AS build\n/);
    }
  });

  it('refuses a FROM without a digest, with a short digest or with no tag', () => {
    const digest = 'c88745c2d38bc82ba20d2bdfdb18423b1d2b8968dbcfc6dbae140044ed14b31e';
    assert.throws(() => pinnedImages('FROM node:22-slim AS build\n'), /not pinned/);
    assert.throws(() => pinnedImages(`FROM node:22-slim@sha256:${digest}\nFROM node:22-slim\n`), /not pinned/);
    assert.throws(() => pinnedImages(`FROM node:22-slim@sha256:${digest.slice(1)}\n`), /not pinned/);
    assert.throws(() => pinnedImages(`FROM node@sha256:${digest}\n`), /not pinned/);
  });

  it('every committed template Dockerfile pins its build and runtime stage', () => {
    assert.ok(dockerTemplates.length > 0);
    for (const spec of dockerTemplates) {
      const dockerfile = readFileSync(join(repoRoot, 'templates', spec.slug, 'Dockerfile'), 'utf8');
      const expected = DOCKER_BASE_IMAGES[spec.runtime === 'bun' ? 'bun' : 'node'];
      assert.deepEqual(pinnedImages(dockerfile), [expected, expected], spec.slug);
    }
  });

  it('installs with npm ci from the lockfile on Node and with bun install on Bun', () => {
    const node = overlayDockerfile({ slug: 'app-node', runtime: 'node', deploy: ['docker'] });
    assert.match(node, /^COPY package\.json package-lock\.json \.\/$/m);
    assert.match(node, /^RUN npm ci --no-audit --no-fund$/m);
    assert.doesNotMatch(node, /npm install/);
    const bun = overlayDockerfile({ slug: 'app-bun', runtime: 'bun', deploy: ['docker'] });
    assert.match(bun, /^COPY package\.json \.\/$/m);
    assert.match(bun, /^RUN bun install$/m);
    assert.doesNotMatch(bun, /npm (ci|install)|package-lock/);
  });

  it('no committed template Dockerfile runs npm install, and the npm ones copy the lockfile', () => {
    for (const spec of dockerTemplates) {
      const dockerfile = readFileSync(join(repoRoot, 'templates', spec.slug, 'Dockerfile'), 'utf8');
      assert.doesNotMatch(dockerfile, /npm install/, spec.slug);
      if (spec.runtime === 'bun') continue;
      assert.match(dockerfile, /^COPY package\.json package-lock\.json \.\/$/m, spec.slug);
      assert.match(dockerfile, /^RUN npm ci --no-audit --no-fund$/m, spec.slug);
    }
  });
});
