import { validateSitemapOrigin } from './sitemap.js';

/** Locales of the site: every page is served once per locale, under the locale's code. */
export interface I18nOptions {
  /** Locale codes, such as `['en', 'pt-BR']`. Each one is the first segment of its URLs and the `hreflang` value. */
  readonly locales: readonly string[];
  /** The locale served without a prefix (`/about`), unless `prefixDefault` is true. One of `locales`. */
  readonly defaultLocale: string;
  /** Serve the default locale under its code too (`/en/about`); `/` then redirects to it. Default false. */
  readonly prefixDefault?: boolean;
  /**
   * Absolute https origin for the `hreflang` alternates, such as `https://tupik.org`. Defaults to `sitemap.origin`;
   * without either the alternates are written as paths.
   */
  readonly origin?: string;
}

/** `I18nOptions` after validation, with every default applied. */
export interface ResolvedI18n {
  readonly locales: readonly string[];
  readonly defaultLocale: string;
  readonly prefixDefault: boolean;
  /** Empty when the alternates are written as paths. */
  readonly origin: string;
}

/** A BCP 47 shaped code: a language of 2 or 3 letters and optional subtags (`pt-BR`, `zh-Hant`). */
const LOCALE = /^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/;

/** Checks the `locales` and `defaultLocale` of an i18n option; `label` starts the errors. */
function checkLocales(options: I18nOptions, label: string): void {
  if (typeof options !== 'object' || options === null || !Array.isArray(options.locales) || options.locales.length === 0) {
    throw new Error(`${label} \`locales\` must be a non-empty array of locale codes`);
  }
  const seen = new Set<string>();
  for (const locale of options.locales as readonly unknown[]) {
    if (typeof locale !== 'string' || !LOCALE.test(locale)) throw new Error(`${label} locale "${String(locale)}" is not a locale code such as "en" or "pt-BR"`);
    if (seen.has(locale.toLowerCase())) throw new Error(`${label} locale "${locale}" is listed twice`);
    seen.add(locale.toLowerCase());
  }
  if (!options.locales.includes(options.defaultLocale)) {
    throw new Error(`${label} \`defaultLocale\` "${String(options.defaultLocale)}" is not one of the locales (${options.locales.join(', ')})`);
  }
}

/** Validates the `i18n` option of `createPages`; `fallbackOrigin` is the sitemap origin, already validated. */
export function resolveI18n(options: I18nOptions, fallbackOrigin: string | undefined): ResolvedI18n {
  checkLocales(options, 'pages: i18n');
  let origin = fallbackOrigin ?? '';
  if (options.origin !== undefined) {
    try {
      origin = validateSitemapOrigin(options.origin);
    } catch {
      throw new Error('pages: i18n `origin` must be an https:// origin without a path, such as "https://example.com"');
    }
  }
  return { locales: [...options.locales], defaultLocale: options.defaultLocale, prefixDefault: options.prefixDefault === true, origin };
}

/** The URL prefix of a locale: `/pt`, or nothing for the default locale served bare. */
export function localePrefix(locale: string, i18n: Pick<I18nOptions, 'defaultLocale' | 'prefixDefault'>): string {
  return locale === i18n.defaultLocale && i18n.prefixDefault !== true ? '' : `/${locale}`;
}

/** The locale a pathname starts with (`/pt/about` → `pt`), compared as a whole segment; undefined when it has none. */
export function localeOfPath(pathname: string, i18n: Pick<I18nOptions, 'locales'>): string | undefined {
  const end = pathname.indexOf('/', 1);
  const first = pathname.slice(1, end === -1 ? undefined : end);
  return i18n.locales.find((locale) => locale === first);
}

/**
 * The address of a path in a locale: `localePath('/about', 'pt', i18n)` is `/pt/about`, and the default locale stays
 * `/about` (or `/en/about` with `prefixDefault`). A path that already starts with a locale has it replaced, so
 * `localePath(page.path, other, i18n)` is the link of a language switcher. The query and the fragment are kept, and
 * so is a trailing slash; the root of a prefixed locale is `/pt`. Pass the same `i18n` object `createPages` gets.
 */
export function localePath(path: string, locale: string, i18n: I18nOptions): string {
  checkLocales(i18n, 'pages: localePath:');
  if (!i18n.locales.includes(locale)) throw new Error(`pages: localePath: "${locale}" is not one of the locales (${i18n.locales.join(', ')})`);
  if (typeof path !== 'string' || !path.startsWith('/') || path.startsWith('//') || path.includes('\\')) {
    throw new Error(`pages: localePath: "${String(path)}" must be a path that starts with "/"`);
  }
  const cut = path.search(/[?#]/);
  const pathname = cut === -1 ? path : path.slice(0, cut);
  const rest = cut === -1 ? '' : path.slice(cut);
  const current = localeOfPath(pathname, i18n);
  const bare = current === undefined ? pathname : pathname.slice(current.length + 1) || '/';
  const prefix = localePrefix(locale, i18n);
  return (bare === '/' ? prefix || '/' : prefix + bare) + rest;
}
