import type { ExpoConfig } from 'expo/config';

// One app per variant, so the development, preview and store builds install side by side on a phone. The build
// profiles of eas.json choose it.
const VARIANTS = {
  development: { name: '__TUPIK_BRAND__ (dev)', id: '__TUPIK_APP_ID__.dev', scheme: '__TUPIK_SCHEME__-dev' },
  preview: { name: '__TUPIK_BRAND__ (preview)', id: '__TUPIK_APP_ID__.preview', scheme: '__TUPIK_SCHEME__-preview' },
  production: { name: '__TUPIK_BRAND__', id: '__TUPIK_APP_ID__', scheme: '__TUPIK_SCHEME__' },
};

const variant = VARIANTS[(process.env.APP_VARIANT ?? 'development') as keyof typeof VARIANTS];
if (variant === undefined) throw new Error(`APP_VARIANT must be one of: ${Object.keys(VARIANTS).join(', ')}`);

// The stores refuse a build number they have seen. The workflow passes the number of its run.
const buildNumber = Number(process.env.BUILD_NUMBER ?? 1);
if (!Number.isInteger(buildNumber) || buildNumber < 1) throw new Error('BUILD_NUMBER must be a positive integer');

// Host of your site, for links that start with https (see docs/release.md).
const linkHost = process.env.EXPO_PUBLIC_LINK_HOST;
const projectId = process.env.EAS_PROJECT_ID;

const config: ExpoConfig = {
  name: variant.name,
  slug: '__TUPIK_SLUG__',
  version: '1.0.0',
  scheme: variant.scheme,
  orientation: 'default',
  userInterfaceStyle: 'automatic',
  platforms: ['ios', 'android'],
  plugins: ['expo-secure-store'],
  ios: {
    supportsTablet: true,
    bundleIdentifier: variant.id,
    buildNumber: String(buildNumber),
    ...(linkHost ? { associatedDomains: [`applinks:${linkHost}`] } : {}),
  },
  android: {
    package: variant.id,
    versionCode: buildNumber,
    ...(linkHost
      ? {
          intentFilters: [
            { action: 'VIEW', autoVerify: true, data: [{ scheme: 'https', host: linkHost, pathPrefix: '/notes' }], category: ['BROWSABLE', 'DEFAULT'] },
          ],
        }
      : {}),
  },
  ...(projectId ? { extra: { eas: { projectId } } } : {}),
};

export default config;
