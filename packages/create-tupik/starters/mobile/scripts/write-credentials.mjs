// Writes credentials.json and the files it points to from environment variables, for a build with
// `"credentialsSource": "local"`. Both are in .gitignore. Usage: node scripts/write-credentials.mjs android|ios
import { mkdirSync, writeFileSync } from 'node:fs';

const env = (name) => {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set: add it to the secrets of the repository (docs/release.md)`);
  return value;
};

/** Only the owner of the process can read what is written here. */
const write = (path, contents) => writeFileSync(path, contents, { mode: 0o600 });
const file = (path, variable) => {
  const contents = Buffer.from(env(variable), 'base64');
  mkdirSync('credentials', { recursive: true, mode: 0o700 });
  write(path, contents);
  return path;
};

const platforms = {
  android: () => ({
    keystore: {
      keystorePath: file('credentials/release.keystore', 'ANDROID_KEYSTORE_BASE64'),
      keystorePassword: env('ANDROID_KEYSTORE_PASSWORD'),
      keyAlias: env('ANDROID_KEY_ALIAS'),
      keyPassword: env('ANDROID_KEY_PASSWORD'),
    },
  }),
  ios: () => ({
    provisioningProfilePath: file('credentials/profile.mobileprovision', 'IOS_PROVISIONING_PROFILE_BASE64'),
    distributionCertificate: {
      path: file('credentials/certificate.p12', 'IOS_CERTIFICATE_BASE64'),
      password: env('IOS_CERTIFICATE_PASSWORD'),
    },
  }),
};

const platform = process.argv[2];
if (!Object.hasOwn(platforms, platform ?? '')) throw new Error('usage: write-credentials.mjs android|ios');
write('credentials.json', JSON.stringify({ [platform]: platforms[platform]() }, null, 2));
console.log(`credentials.json written for ${platform}`);
