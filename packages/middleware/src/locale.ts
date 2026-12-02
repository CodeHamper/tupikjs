import type { MiddlewareHandler, TupikContext } from '@tupik/core';
import { decorate } from './headers.js';
import type { StoreHolder } from './headers.js';

export interface LocaleOptions<TLocale extends string, TDeps extends Record<string, unknown> = Record<string, unknown>> {
  /** Supported locales, in order of preference on ties (`['en', 'pt-BR']`). */
  locales: readonly TLocale[];
  /** Used when nothing matches; must be one of `locales`. */
  fallback: NoInfer<TLocale>;
  /** Explicit choice checked before `Accept-Language` (a cookie, a query param, the user profile). */
  detect?: (ctx: TupikContext<TDeps, Record<string, unknown>>) => string | undefined;
}

export type LocaleMiddleware<TLocale extends string, TDeps extends Record<string, unknown> = Record<string, unknown>> =
  MiddlewareHandler<TDeps> & {
    /** Locale chosen for this request. Throws when the middleware did not run. */
    get(ctx: StoreHolder): TLocale;
  };

const LOCALE = 'locale';

/** Language ranges by descending `q` (stable on ties), `q=0` dropped. */
function ranges(header: string | null): string[] {
  if (header === null) return [];
  const parsed: Array<{ tag: string; q: number }> = [];
  for (const part of header.split(',')) {
    const [rawTag = '', ...params] = part.split(';');
    const tag = rawTag.trim().toLowerCase();
    if (tag === '') continue;
    const qParam = params.map((param) => param.trim()).find((param) => param.startsWith('q='));
    const q = qParam === undefined ? 1 : Number(qParam.slice(2));
    if (Number.isFinite(q) && q > 0) parsed.push({ tag, q });
  }
  return parsed.sort((a, b) => b.q - a.q).map((entry) => entry.tag);
}

function match<TLocale extends string>(tag: string, locales: readonly TLocale[]): TLocale | undefined {
  const lower = tag.toLowerCase();
  const exact = locales.find((locale) => locale.toLowerCase() === lower);
  if (exact !== undefined) return exact;
  const base = lower.split('-')[0] ?? lower;
  return locales.find((locale) => {
    const candidate = locale.toLowerCase();
    return candidate === base || candidate.startsWith(base + '-');
  });
}

/**
 * Picks one locale per request from `detect`, then `Accept-Language`
 * (q-values, then the base language: `pt` matches `pt-BR`), then `fallback`.
 * Read it with `locale.get(ctx)`, typed as the union of `locales`. Adds
 * `Content-Language` and `Vary: Accept-Language` to the response.
 */
export function locale<const TLocale extends string, TDeps extends Record<string, unknown> = Record<string, unknown>>(
  options: LocaleOptions<TLocale, TDeps>,
): LocaleMiddleware<TLocale, TDeps> {
  const { locales, fallback, detect } = options;
  if (!Array.isArray(locales) || locales.length === 0) throw new TypeError('locale: locales must be a non-empty list');
  if (!locales.includes(fallback)) throw new TypeError('locale: fallback must be one of locales');

  const handler: MiddlewareHandler<TDeps> = async (ctx, next) => {
    const explicit = detect?.(ctx);
    let chosen = explicit === undefined ? undefined : match(explicit, locales);
    for (const tag of chosen === undefined ? ranges(ctx.req.headers.get('accept-language')) : []) {
      chosen = tag === '*' ? fallback : match(tag, locales);
      if (chosen !== undefined) break;
    }
    const value = chosen ?? fallback;
    ctx.rawStore.set(LOCALE, value);
    const response = await next();
    return decorate(response, ctx.resHeaders, [['content-language', value], ['vary', 'Accept-Language']], false);
  };
  return Object.assign(handler, {
    get(ctx: StoreHolder): TLocale {
      const value = ctx.rawStore.get(LOCALE);
      // Only this middleware writes the key, always with one of `locales`.
      if (typeof value === 'string' && locales.includes(value as TLocale)) return value as TLocale;
      throw new Error('locale: register the locale middleware before reading it');
    },
  });
}
