import { join } from 'node:path';
import { readStarter, startersDir, toBrand } from '../pages-starter/index.js';
import { TUPIK_RANGE } from '../templates.js';
import type { FileMap } from '../templates.js';

export const MOBILE_TEMPLATE = 'mobile';

/**
 * Ranges of the mobile packages, which move on version lines of their own: each one is its current workspace version (a
 * test pins them), and the release script (`.github/scripts/version-packages.mjs`) rewrites both.
 */
export const MOBILE_RANGE = '^0.1.0';
export const UI_NATIVE_RANGE = '^0.2.2';

/** Versions that belong to one Expo SDK: they change together, from the `bundledNativeModules.json` of `expo`. */
const EXPO_SDK = {
  expo: '~58.1.4',
  'expo-dev-client': '~58.0.23',
  'expo-secure-store': '~58.0.4',
  'expo-status-bar': '~58.0.6',
  react: '19.3.0',
  'react-native': '0.88.2',
  'react-native-safe-area-context': '~5.11.1',
  'react-native-svg': '15.16.0',
} as const;

/** What the name of the project becomes in the places that take fewer characters than npm. */
export function mobileIdentifiers(name: string): { slug: string; scheme: string; appId: string } {
  const slug = name.replace(/^@[^/]+\//, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'app';
  // A URL scheme and a part of a Java package start with a letter; the package takes no hyphen.
  const letters = slug.replace(/-/g, '');
  const scheme = /^[a-z]/.test(letters) ? letters : `app${letters}`;
  return { slug, scheme, appId: `com.example.${scheme}` };
}

function json(value: unknown): string {
  return JSON.stringify(value, null, 2) + '\n';
}

function packageJson(name: string): string {
  return json({
    name,
    version: '1.0.0',
    private: true,
    type: 'module',
    main: 'index.ts',
    scripts: {
      start: 'expo start',
      dev: 'expo start',
      android: 'expo run:android',
      ios: 'expo run:ios',
      api: 'tsx watch src/api/server.ts',
      typecheck: 'tsc --noEmit',
      test: 'tsx --test test/*.test.ts',
      check: 'tsc --noEmit && tsx --test test/*.test.ts',
      bundle: 'expo export --platform android --platform ios --output-dir dist',
    },
    engines: { node: '>=22.13' },
    dependencies: {
      '@tupik/client': TUPIK_RANGE,
      '@tupik/mobile': MOBILE_RANGE,
      '@tupik/ui-native': UI_NATIVE_RANGE,
      ...EXPO_SDK,
    },
    // The example API runs on your machine and never enters the app.
    devDependencies: {
      '@tupik/core': TUPIK_RANGE,
      '@tupik/middleware': TUPIK_RANGE,
      '@tupik/node': TUPIK_RANGE,
      '@tupik/password': TUPIK_RANGE,
      '@tupik/schema': TUPIK_RANGE,
      '@types/node': '^22.0.0',
      '@types/react': '~19.3.0',
      // Named in babel.config.cjs: only a direct dependency is found there with every package manager.
      'babel-preset-expo': '~58.0.32',
      tsx: '^4.23.15',
      typescript: '^5.6.0',
    },
  });
}

function tsconfig(): string {
  return json({
    extends: 'expo/tsconfig.base',
    compilerOptions: {
      strict: true,
      noUncheckedIndexedAccess: true,
      exactOptionalPropertyTypes: true,
      noImplicitOverride: true,
      types: ['node'],
    },
    include: ['index.ts', 'app.config.ts', 'src', 'test'],
  });
}

const GITIGNORE = `node_modules
dist
.expo
expo-env.d.ts
.env
.env.*
!.env.example
*.log

# Generated from app.config.ts by expo prebuild
/android
/ios

# Signing: never commit these
credentials
credentials.json
*.keystore
*.jks
*.p8
*.p12
*.mobileprovision

# Builds
*.aab
*.apk
*.ipa
`;

/** Build every file of the mobile template in memory; writing is the CLI's job. */
export function renderMobile(name: string): FileMap {
  const { slug, scheme, appId } = mobileIdentifiers(name);
  return {
    'package.json': packageJson(name),
    'tsconfig.json': tsconfig(),
    '.gitignore': GITIGNORE,
    ...readStarter(join(startersDir(), '..', 'mobile'), {
      __TUPIK_BRAND__: toBrand(slug),
      __TUPIK_SLUG__: slug,
      __TUPIK_SCHEME__: scheme,
      __TUPIK_APP_ID__: appId,
    }),
  };
}
