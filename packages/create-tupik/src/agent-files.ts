import { existsSync, readdirSync, readFileSync } from 'node:fs';
import type { FileMap } from './templates.js';

/** Where the Agent Skill lands in the generated project (Claude Code and other Agent Skills readers). */
export const SKILL_DIR = '.claude/skills/tupik';
export const SKILL_PATH = `${SKILL_DIR}/SKILL.md`;
/** The migration guide on the site, linked from the playbook paragraph of AGENTS.md. */
export const MIGRATION_GUIDE = 'https://tupik.org/docs/migration/';

/**
 * The skill has one source: `skills/tupik/` at the root of the framework
 * repository. The build copies it to `dist/skill/` (see `build.config.ts`), so
 * the published CLI reads it next to `dist/index.mjs`; inside the workspace
 * (tests run from `src/`) it is read from the repository directly.
 */
const SKILL_SOURCES = [new URL('./skill/', import.meta.url), new URL('../../../skills/tupik/', import.meta.url)];

/** The first candidate that holds `SKILL.md`. The candidates are a parameter so a package without the skill stays testable. */
export function skillRoot(candidates: readonly URL[] = SKILL_SOURCES): URL {
  const root = candidates.find((candidate) => existsSync(new URL('SKILL.md', candidate)));
  if (root === undefined) throw new Error('create-tupik: the Tupik skill is missing from the package; reinstall create-tupik');
  return root;
}

/** `SKILL.md` and `references/*.md`, keyed by their path inside the skill. */
export function readSkill(root: URL = skillRoot()): FileMap {
  const files: Record<string, string> = { 'SKILL.md': readFileSync(new URL('SKILL.md', root), 'utf8') };
  const references = new URL('references/', root);
  if (existsSync(references)) {
    for (const name of readdirSync(references).filter((entry) => entry.endsWith('.md')).sort()) {
      files[`references/${name}`] = readFileSync(new URL(name, references), 'utf8');
    }
  }
  return files;
}

/** Body of the `## <heading>` section of a Markdown document, without the heading. */
export function section(markdown: string, heading: string): string {
  const lines = markdown.split('\n');
  const start = lines.indexOf(`## ${heading}`);
  if (start === -1) throw new Error(`create-tupik: the Tupik skill has no "## ${heading}" section`);
  const end = lines.findIndex((line, index) => index > start && line.startsWith('## '));
  return lines.slice(start + 1, end === -1 ? undefined : end).join('\n').trim();
}

/** AGENTS.md: the skill's rules and checklist (same text, one source) plus this project's commands. */
function agents(skill: string, withDataMap: boolean): string {
  return `# AGENTS.md

Rules for coding agents (and people) working on this Tupik API. They come from the Tupik skill in
\`${SKILL_PATH}\`, which also has recipes, the middleware list and common mistakes with their fixes.

## Non-negotiable rules

${section(skill, 'Non-negotiable rules')}

## Commands

| Command | What it does |
| --- | --- |
| \`npm run typecheck\` | Type-checks the app (a route without \`access\` does not compile) |
| \`npm run audit\` | \`tupik audit\`: security report of the routes; fails on errors |
| \`npm run contract\` | Compares the routes with \`contract/baseline.json\`; fails on a change that breaks clients and on a weaker protection (\`WEAKENED\`) |
| \`npm run routes\` | Every route with its access rule, auth level, sensitive data and tags |
| \`npm run request -- GET /path\` | Calls the app in process and prints \`{ status, headers, body }\` as JSON; add \`--header "name: value"\` and \`--body '{...}'\`. Use it to check a route instead of starting a server |
${withDataMap ? '| `npm run data-map` | Personal data map (LGPD/GDPR) in `docs/data-map.md` |\n' : ''}\
## Migrating an existing app

When this project replaces routes or pages of another app (Next.js, Astro, Express, Hono), move it gradually: keep the
old app deployed, record a golden list of its URLs with the status and body each one must keep, port **one route
family per pull request** and compare it against that list before the next one. Never rewrite everything in one
change, and keep every public URL or declare a redirect for it. The mapping tables (Astro → Tupik, Next.js → Tupik)
and the step-by-step plan are in the migration guide: ${MIGRATION_GUIDE}

## Before you finish

${section(skill, 'Before you finish')}
`;
}

function llms(name: string, runtime: string, skill: FileMap, entry: string): string {
  const references = Object.keys(skill)
    .filter((path) => path.startsWith('references/'))
    .map((path) => `- [${path.slice('references/'.length, -'.md'.length)}](${SKILL_DIR}/${path})`)
    .join('\n');
  return `# ${name}

> A Tupik API for ${runtime}. Routes declare who may call them (\`access\`), validate their input and
> classify personal data; \`tupik audit\` checks them.

Read \`AGENTS.md\` first: it lists the rules every change must follow.

## Code

- [src/app.ts](src/app.ts): routes (\`createModule\`) and the app (\`createApp\`, \`authenticate\`)
- [${entry}](${entry}): runtime entry point
- [AGENTS.md](AGENTS.md): rules and commands

## Tupik skill

- [SKILL.md](${SKILL_PATH}): how to write Tupik routes correctly
${references}

## Tupik docs

- [Tupik](https://tupik.org/llms.txt): framework documentation for language models
`;
}

/**
 * `AGENTS.md`, `llms.txt` and the Agent Skill (with its references) of a new project.
 * `entry` is the runtime entry point the generated `llms.txt` points at (`src/index.ts`
 * for the runtime templates, `src/server.ts` for the `--example` apps). `withDataMap`
 * says whether the generated project has the `data-map` script (runtime templates do,
 * `--example` apps do not); it is passed explicitly, never inferred from `entry`.
 */
export function agentFiles(
  name: string,
  runtime: string,
  skill: FileMap = readSkill(),
  entry = 'src/index.ts',
  withDataMap = true,
): FileMap {
  const main = skill['SKILL.md'];
  if (main === undefined) throw new Error('create-tupik: the Tupik skill has no SKILL.md');
  const files: Record<string, string> = { 'AGENTS.md': agents(main, withDataMap), 'llms.txt': llms(name, runtime, skill, entry) };
  for (const [path, contents] of Object.entries(skill)) files[`${SKILL_DIR}/${path}`] = contents;
  return files;
}
