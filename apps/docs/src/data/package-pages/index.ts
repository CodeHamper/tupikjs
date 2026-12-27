import type { PackageLanding } from './types';
import { core } from './core';
import { schema } from './schema';
import { client } from './client';
import { middleware } from './middleware';
import { postgres } from './postgres';
import { redis } from './redis';
import { openapi } from './openapi';
import { mcp } from './mcp';
import { env } from './env';
import { password } from './password';
import { infra } from './infra';
import { testing } from './testing';
import { lint } from './lint';
import { createTupik } from './create-tupik';
import { node } from './node';
import { bun } from './bun';
import { edge } from './edge';
import { hono } from './hono';
import { uws } from './uws';
import { uiIcons } from './ui-icons';
import { uiMotion } from './ui-motion';
import { uiBlocks } from './ui-blocks';
import { uiCharts } from './ui-charts';
import { uiNative } from './ui-native';
import { uiReact } from './ui-react';
import { mobile } from './mobile';
import { mobileUpdates } from './mobile-updates';

export type { Comparison, ComparisonRow, PackageDemo, PackageDemoBlock, PackageDemoKind, PackageLanding } from './types';

/** Landings de pacote em /packages/<slug>/, na ordem do índice: framework, runtimes e depois a UI. Pacote novo: um arquivo nesta pasta e uma linha aqui. */
export const packageLandings: readonly PackageLanding[] = [
  core, schema, client, mobile, mobileUpdates, middleware, postgres, redis, openapi, mcp, env, password, infra, testing, lint, createTupik, node, bun, edge, hono, uws, uiIcons, uiMotion, uiBlocks, uiCharts, uiReact, uiNative,
];

export const PACKAGES_PATH = '/packages/';

export const packagePath = (slug: string): string => `${PACKAGES_PATH}${slug}/`;

export function findPackageLanding(slug: string): PackageLanding | undefined {
  return packageLandings.find((landing) => landing.slug === slug);
}
