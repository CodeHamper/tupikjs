/**
 * Runs the theme tests every Pages starter ships (starters/pages/shared/test/theme.test.ts) in this suite too: the
 * templates job installs and builds the generated projects, but does not run their tests. The file is loaded by URL
 * because it is outside the `rootDir` of this package.
 */
await import(new URL('../../starters/pages/shared/test/theme.test.ts', import.meta.url).href);
