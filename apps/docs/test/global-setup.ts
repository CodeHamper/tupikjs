import { execSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Build the site once before the test files run: several suites read `dist/client`. */
export default function setup(): void {
  const siteDir = fileURLToPath(new URL('..', import.meta.url));
  if (existsSync(resolve(siteDir, 'dist/client/sitemap.xml'))) return;
  execSync('pnpm --filter @tupik/docs build', { cwd: resolve(siteDir, '../..'), stdio: 'inherit' });
}
