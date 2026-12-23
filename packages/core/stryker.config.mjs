// Opt-in mutation testing of the radix router (about 5 minutes). Not part of `pnpm test` or CI; see CONTRIBUTING.md.
// `pnpm test:mutation` installs the tool in `.mutation`, outside the workspace: in the lockfile it would add more than
// a hundred packages to every install and move the peer versions of other packages. The report is .mutation/report.html.
export default {
  packageManager: 'npm',
  plugins: ['@stryker-mutator/vitest-runner'],
  testRunner: 'vitest',
  coverageAnalysis: 'perTest',
  mutate: ['src/router/radix.ts'],
  ignorePatterns: ['.mutation', 'dist'],
  concurrency: 3,
  tempDirName: '.stryker-tmp',
  reporters: ['clear-text', 'progress', 'html'],
  htmlReporter: { fileName: '.mutation/report.html' },
  thresholds: { high: 95, low: 90, break: 90 },
};
