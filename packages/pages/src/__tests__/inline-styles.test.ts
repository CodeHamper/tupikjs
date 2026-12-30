import { createHash } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { INLINE_STYLE_CSS, INLINE_STYLE_HASHES, createPages, defaultDocument, navigationHead } from '../index.js';
import { clearPrerender } from '../prerender-registry.js';

beforeEach(() => clearPrerender());

const sha256 = (css: string): string => `'sha256-${createHash('sha256').update(css, 'utf8').digest('base64')}'`;
const csp = (value: string) => ({ 'Content-Security-Policy': value });
const { island, viewTransition } = INLINE_STYLE_HASHES;

describe('inline style hashes', () => {
  it('are the SHA-256 of the exact CSS the package writes', () => {
    expect(INLINE_STYLE_CSS).toEqual({ island: 'tupik-island{display:contents}', viewTransition: '@view-transition{navigation:auto}' });
    expect(island).toBe(sha256(INLINE_STYLE_CSS.island));
    expect(viewTransition).toBe(sha256(INLINE_STYLE_CSS.viewTransition));
  });

  it('cover the exact style blocks of the default document and the navigation head', () => {
    const parts = { lang: 'en', title: 'T', head: '<meta name="x" content="y">', body: '<p>b</p>', htmlAttrs: ' lang="en"', bodyAttrs: '' };
    expect(defaultDocument(parts)).toBe(
      '<!doctype html><html lang="en"><head><meta charset="utf-8">' +
        '<meta name="viewport" content="width=device-width, initial-scale=1"><title>T</title>' +
        '<style>tupik-island{display:contents}</style><meta name="x" content="y"></head><body><p>b</p></body></html>',
    );
    expect(navigationHead({ viewTransitions: true })).toBe('<style>@view-transition{navigation:auto}</style>');
    expect(navigationHead({ viewTransitions: false })).toBe('');
    for (const css of Object.values(INLINE_STYLE_CSS)) {
      expect(defaultDocument(parts) + navigationHead({ viewTransitions: true })).toContain(`<style>${css}</style>`);
    }
  });
});

describe('createPages under a Content-Security-Policy that restricts styles', () => {
  const pages = (headers: Record<string, string>, extra: { viewTransitions?: boolean; document?: () => string } = {}) => () =>
    createPages({ pages: {}, headers, ...extra });

  it("refuses default-src 'self', naming every missing hash and the fix", () => {
    const attempt = pages(csp("default-src 'self'"), { viewTransitions: true });
    expect(attempt).toThrow(island);
    expect(attempt).toThrow(viewTransition);
    expect(attempt).toThrow(/INLINE_STYLE_HASHES\.island.*INLINE_STYLE_HASHES\.viewTransition/);
    expect(attempt).toThrow(/'unsafe-inline'.*ignore 'unsafe-inline' once any hash or nonce/);
    expect(pages(csp("default-src 'self'"))).toThrow(island);
  });

  it('needs the view transition hash too when view transitions are on', () => {
    const attempt = pages(csp(`default-src 'self'; style-src 'self' ${island}`), { viewTransitions: true });
    expect(attempt).toThrow(viewTransition);
    expect(attempt).not.toThrow(/INLINE_STYLE_HASHES\.island/);
  });

  it('accepts both hashes, or the island hash alone without view transitions', () => {
    expect(pages(csp(`default-src 'self'; style-src 'self' ${island} ${viewTransition}`), { viewTransitions: true })).not.toThrow();
    expect(pages(csp(`default-src 'self' ${island}`), { viewTransitions: false })).not.toThrow();
    expect(pages(csp(`style-src 'self' ${island}`))).not.toThrow();
  });

  it("accepts 'unsafe-inline' only when the directive has no hash or nonce", () => {
    expect(pages(csp("default-src 'self'; style-src 'self' 'unsafe-inline'"), { viewTransitions: true })).not.toThrow();
    expect(pages(csp(`style-src 'self' 'unsafe-inline' ${island}`), { viewTransitions: true })).toThrow(viewTransition);
    expect(pages(csp("style-src 'self' 'unsafe-inline' 'nonce-abc'"))).toThrow(island);
  });

  it("refuses style-src 'none' and an empty style-src, naming the island hash", () => {
    const none = pages(csp("style-src 'none'"));
    expect(none).toThrow(island);
    expect(none).toThrow(/INLINE_STYLE_HASHES\.island/);
    expect(none).not.toThrow(/INLINE_STYLE_HASHES\.viewTransition/);
    // An empty source list allows nothing, the same as 'none'.
    expect(pages(csp('style-src'))).toThrow(island);
    expect(pages(csp("default-src 'self'; style-src;"))).toThrow(island);
    expect(pages(csp('style-src'), { viewTransitions: true })).toThrow(/INLINE_STYLE_HASHES\.island.*INLINE_STYLE_HASHES\.viewTransition/);
  });

  it("accepts 'none' next to the island hash, since browsers ignore 'none' once another source is listed", () => {
    expect(pages(csp(`style-src 'none' ${island}`))).not.toThrow();
    expect(pages(csp(`default-src 'none'; style-src 'none' ${island}`))).not.toThrow();
    expect(pages(csp(`style-src 'none' ${island}`), { viewTransitions: true })).toThrow(viewTransition);
  });

  it('reads style-src-elem first, then style-src, then default-src', () => {
    expect(pages(csp(`default-src 'self'; style-src 'self'; style-src-elem 'self' ${island}`))).not.toThrow();
    expect(pages(csp(`default-src 'self'; style-src 'self' ${island}; style-src-elem 'self'`))).toThrow(island);
    expect(pages(csp(`default-src 'self'; style-src 'self' 'unsafe-inline'`))).not.toThrow();
  });

  it('allows a policy that does not restrict styles, no policy at all, and a custom document', () => {
    expect(pages(csp("script-src 'self'; img-src https:"), { viewTransitions: true })).not.toThrow();
    expect(pages({ 'X-Content-Type-Options': 'nosniff' }, { viewTransitions: true })).not.toThrow();
    expect(pages({}, { viewTransitions: true })).not.toThrow();
    expect(pages(csp("default-src 'none'"), { viewTransitions: true, document: () => '<!doctype html>' })).not.toThrow();
  });

  it('checks every policy and header name casing, and skips a policy it cannot read', () => {
    expect(pages(csp(`style-src ${island}, default-src 'self'`))).toThrow(island);
    expect(pages({ 'content-security-policy': "default-src 'self'" })).toThrow(island);
    expect(pages(csp(`STYLE-SRC 'SELF' 'SHA256-${island.slice(8)}`))).not.toThrow();
    expect(pages(csp("default-src 'self'; st@yle-src 'self'"))).not.toThrow();
    expect(pages(csp("default-src 'self'; style-src 'self'; style-src 'unsafe-inline'"))).toThrow(island);
  });
});
