// Files of publishable packages that the version script (.github/scripts/version-packages.mjs) rewrites in the
// "Version Packages" pull request so they follow the versions it just set. They change in a release PR because
// another package was released, not because their own package needs one: the changeset gate skips them there.
// One list for both scripts, so a new synced file cannot be forgotten by the gate.

export const CREATE_TUPIK_CLI = 'packages/create-tupik/src/cli.ts';
export const CREATE_TUPIK_TEMPLATES = 'packages/create-tupik/src/templates.ts';
export const PAGES_STARTER = 'packages/create-tupik/src/pages-starter/index.ts';
export const MOBILE_STARTER = 'packages/create-tupik/src/mobile-starter/index.ts';

/** @type {readonly string[]} */
export const RELEASE_SYNCED_FILES = [CREATE_TUPIK_CLI, CREATE_TUPIK_TEMPLATES, PAGES_STARTER, MOBILE_STARTER];
