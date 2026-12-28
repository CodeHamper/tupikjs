import type { StaticFile } from './prerender.js';
import { validateSitemapOrigin } from './sitemap.js';

/** One group of `robots.txt`: the crawlers it names and the paths they may or may not fetch. Other fields are not read. */
export interface RobotsRule {
  /** Product token of one crawler, or of several that share the rule; `*` is every crawler without a group of its own. */
  readonly userAgent: string | readonly string[];
  /** Path prefixes the crawler may fetch, each starting with `/`; `*` and a final `$` are the wildcards of the format. */
  readonly allow?: string | readonly string[];
  /** Path prefixes the crawler may not fetch; `/` is the whole site. */
  readonly disallow?: string | readonly string[];
}

export interface RobotsOptions {
  /** The groups, in order. Default: one group that allows every crawler everywhere. */
  readonly rules?: readonly RobotsRule[];
  /** Write `Sitemap: <origin>/sitemap.xml`. Default: true when there is an origin. */
  readonly sitemap?: boolean;
}

/**
 * Product tokens of known AI crawlers, to use as the `userAgent` of a rule. `training` collects pages to train models;
 * `search` indexes them for answers that link back to the site. Nothing uses the lists unless a rule names them. They
 * are what this version of the package knows, not every crawler there is, and a later version may add tokens.
 */
export const AI_CRAWLERS: { readonly training: readonly string[]; readonly search: readonly string[] } = {
  training: ['Applebot-Extended', 'Bytespider', 'CCBot', 'ClaudeBot', 'Google-Extended', 'GPTBot', 'meta-externalagent'],
  search: ['Claude-SearchBot', 'OAI-SearchBot', 'PerplexityBot'],
};

const USER_AGENT = /^(?:\*|[\w.-]+)$/;
/** A `#` starts a comment and a line break starts another line, so neither may be in a path, nor any control character. */
const PATH = /^\/[^\s#\p{Cc}]*$/u;

/** The items of a field. A value of the wrong type is kept as one item, so the check of the items names it. */
const listOf = (value: unknown): readonly unknown[] => (value === undefined ? [] : Array.isArray(value) ? value : [value]);

/** The error of one invalid value: a `TypeError` when it is not even a string. `JSON.stringify` refuses a BigInt. */
function invalid(field: string, value: unknown, expected: string): Error {
  const shown = typeof value === 'bigint' ? `${value}n` : JSON.stringify(value);
  return new (typeof value === 'string' ? Error : TypeError)(`pages: robots ${field} ${shown} must be ${expected}`);
}

/** The rules as a list of objects; what is in each one is checked by `group`. */
function checkedRules(rules: unknown): readonly RobotsRule[] {
  if (!Array.isArray(rules)) throw new TypeError("pages: robots `rules` must be an array, such as [{ userAgent: '*', allow: '/' }]");
  for (const [index, rule] of rules.entries()) {
    if (typeof rule !== 'object' || rule === null || Array.isArray(rule)) {
      throw new TypeError(`pages: robots \`rules[${index}]\` must be an object with \`userAgent\` and \`allow\` or \`disallow\``);
    }
  }
  return rules;
}

/** The lines of one group. `seen` holds the crawlers of the groups before it, in lowercase. */
function group(rule: RobotsRule, seen: Set<string>): string {
  const agents = listOf(rule.userAgent);
  if (agents.length === 0) throw new Error('pages: every robots rule needs a `userAgent`');
  for (const agent of agents) {
    if (typeof agent !== 'string' || !USER_AGENT.test(agent)) {
      throw invalid('userAgent', agent, '"*" or a crawler token such as "Googlebot"');
    }
    // A crawler reads the group that names it; two of them would leave the result to how it merges groups.
    if (seen.has(agent.toLowerCase())) throw new Error(`pages: robots userAgent "${agent}" is listed twice; put its paths in one rule`);
    seen.add(agent.toLowerCase());
  }
  const paths = (['allow', 'disallow'] as const).flatMap((field) =>
    listOf(rule[field]).map((path) => {
      if (typeof path !== 'string' || !PATH.test(path)) {
        throw invalid(field, path, 'a path that starts with "/", without spaces, control characters or "#"');
      }
      return `${field === 'allow' ? 'Allow' : 'Disallow'}: ${path}`;
    }),
  );
  if (paths.length === 0) throw new Error(`pages: the robots rule of "${agents.join(', ')}" needs \`allow\` or \`disallow\``);
  return [...agents.map((agent) => `User-agent: ${agent}`), ...paths].join('\n') + '\n';
}

/**
 * The `robots.txt` file: one group per rule, then the `Sitemap` line of `origin` (an absolute https origin, checked as
 * `sitemap.origin` is). Without rules every crawler is allowed. A crawler obeys only the group that names it, so a rule
 * for one crawler does not add to the `*` rule: repeat the paths it must also stay out of. `rules` that is not a list
 * (`null` too), a rule that is not an object and a value that is not a string throw a `TypeError`; an invalid token or
 * path, a crawler listed twice and a rule without a crawler or paths throw an `Error`. `createPages({ robots })` writes
 * this file in the static build.
 */
export function robotsFile(origin?: string, options: RobotsOptions = {}): StaticFile {
  const site = origin === undefined ? undefined : validateSitemapOrigin(origin, 'robots');
  const sitemap = options.sitemap ?? site !== undefined;
  if (sitemap && site === undefined) throw new Error('pages: robots `sitemap` needs an origin for the absolute URL of sitemap.xml');
  const rules = checkedRules(options.rules === undefined ? [{ userAgent: '*', allow: '/' }] : options.rules);
  const seen = new Set<string>();
  const blocks = rules.map((rule) => group(rule, seen));
  if (sitemap) blocks.push(`Sitemap: ${site}/sitemap.xml\n`);
  return { path: '/robots.txt', file: 'robots.txt', body: blocks.join('\n'), contentType: 'text/plain; charset=utf-8' };
}
