# @tupik/mobile-updates

An over-the-air update server for React Native apps that you run yourself, as a **Tupik** app. Your own GitHub Actions
publish a bundle and its assets, and the app, with [`@tupik/mobile`](https://github.com/CodeHamper/tupikjs/tree/main/packages/mobile),
asks for a signed manifest.

- **Signed by you.** The signing key stays in the secrets of your repository. The server checks what it receives and the app
  checks what it downloads, so neither trusts HTTPS alone.
- **Gradual rollout** by percentage, without a list of devices: a device that is in stays in.
- **Rollback in one request.** The files of earlier releases stay in the storage, so nothing is built or uploaded again.
- **Adoption** by release and channel, from an opaque installation id.
- Runs on Node.js, Bun and Cloudflare Workers, with PostgreSQL or D1 and any storage with the S3 API or R2.

It does not build the app, send it to a store or keep store credentials. It also has no native installer: see
[Limits](#limits). The package is in `0.x`: a minor release may change its API.

Documentation: [tupik.org/docs/mobile-updates](https://tupik.org/docs/mobile-updates/)

## Self-hosted or managed

The package is the whole server, free and under the MIT license. Running it on your own infrastructure is the default. CodeHamper
can also run the same package for you, as an optional paid deployment. The API and the signing key are the same in both, and the
key stays with you: what changes in the app is the address of the manifest.

## 1. Keys

```bash
npx --package @tupik/mobile-updates tupik-updates keygen   # the pair that signs the updates
npx --package @tupik/mobile-updates tupik-updates schema   # the SQL of the three tables, for PostgreSQL and D1
```

The public key goes in the server and in the app. The private one goes in the secret `TUPIK_UPDATES_PRIVATE_KEY` of the repository
of the app, with a copy in a safe place: an installed app accepts only updates signed with it.

Give each app its own pair of keys. An app does not check which app a manifest was made for, so two apps with the same key would
accept each other's updates.

## 2. Server

On Node.js, with PostgreSQL and an S3 bucket:

```bash
npm install @tupik/mobile-updates @tupik/node pg
```

```ts
import pg from 'pg';
import { serve } from '@tupik/node';
import { createGitHubOidcAuth, createPgReleaseStore, createS3AssetStore, createUpdatesServer, createVerifier } from '@tupik/mobile-updates';

const env = (name: string): string => {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required`);
  return value;
};

const publicUrl = 'https://updates.acme.com';

const { app, service } = createUpdatesServer({
  publicUrl,
  apps: [{ id: 'acme', verifier: createVerifier(env('UPDATES_PUBLIC_KEY')) }],
  releases: createPgReleaseStore(new pg.Pool({ connectionString: env('DATABASE_URL') })),
  assets: createS3AssetStore({
    endpoint: 'https://s3.us-east-1.amazonaws.com',
    region: 'us-east-1',
    bucket: 'acme-updates',
    credentials: { accessKeyId: env('S3_ACCESS_KEY_ID'), secretAccessKey: env('S3_SECRET_ACCESS_KEY') },
  }),
  auth: createGitHubOidcAuth({
    audience: publicUrl,
    trust: [{ appId: 'acme', repository: 'acme/app', ref: 'refs/heads/main', scopes: ['publish', 'rollout', 'rollback', 'read'] }],
  }),
});

serve(app, { port: 3000, bodyLimit: 50 * 1024 * 1024 }); // the default of serve, 1 MiB, is smaller than a bundle
setInterval(() => service.prune('acme').catch(console.error), 24 * 60 * 60 * 1000);
```

On Cloudflare Workers, with D1 and R2, there is no credential to keep:

```ts
import { env } from 'cloudflare:workers';
import { createEdgeWorker } from '@tupik/edge';
import { createD1ReleaseStore, createR2AssetStore, createUpdatesServer } from '@tupik/mobile-updates';

const { app } = createUpdatesServer({
  releases: createD1ReleaseStore(env.DB),
  assets: createR2AssetStore(env.FILES),
  // publicUrl, apps and auth as above
});

export default createEdgeWorker(app);
```

`publicUrl` is part of what is signed, and the app takes only `https`. Behind a proxy, it is the address the phones see. With a CDN
or a public bucket in front of the files, pass its address in `filesUrl`: the keys are `appId/channel/releaseId/sha256`.

The routes that phones call have no credential. Put a limit on them, for example with `rateLimit` of `@tupik/middleware`:
`app.use(rateLimit({ windowMs: 60_000, limit: 120, trust: 'proxy' }))`.

### Who may publish

| | |
| --- | --- |
| `createGitHubOidcAuth({ audience, trust })` | The identity of a GitHub Actions run: the repository stores no token. A rule needs a `ref` or an `environment`, so other branches cannot publish. `repositoryId` also refuses a new repository with the same name. A run gets the grant of **every** rule that matches it |
| `createTokenAuth([{ name, appId, scopes, sha256 }])` | A token of `tupik-updates token`, for any other CI. The server keeps only its SHA-256. `expiresAt`, in epoch ms, is optional; a value that is not a finite number is refused |

Each rule or token is for one app, with only the scopes it needs (`publish`, `rollout`, `rollback`, `read`) and, with `channels`, only
some channels. A repository with two apps has a rule for each, with the same `repository` and `ref`. Give a list to `auth` to accept
both kinds: the caller has the grants of all of them. One grant has to cover the operation by itself, so the app of one never goes with
the scopes of another. A token that is in the list of `createTokenAuth` twice has both grants. When one of the authenticators fails and
the grants of the others are not enough, the answer is a 500, which is logged and which the publisher tries again, and not a 403.

## 3. Publish from your GitHub Actions

Add the package to the app (`npm install --save-dev @tupik/mobile-updates`) and this workflow to its repository. In Settings, Secrets
and variables, Actions, create the variable `TUPIK_UPDATES_URL` and the secret `TUPIK_UPDATES_PRIVATE_KEY`.

```yaml
name: updates

on:
  push:
    branches: [main]

permissions:
  contents: read

concurrency:
  group: updates-${{ github.ref }}
  cancel-in-progress: false

jobs:
  publish:
    runs-on: ubuntu-latest
    timeout-minutes: 20
    permissions:
      contents: read
      id-token: write # the identity of the run, for --oidc
    strategy:
      matrix:
        platform: [android, ios]
    env:
      # The same values as the build in the store: they are compiled into the bundle.
      APP_VARIANT: production
      EXPO_PUBLIC_API_URL: ${{ vars.EXPO_PUBLIC_API_URL }}
      EXPO_PUBLIC_UPDATES_URL: ${{ vars.TUPIK_UPDATES_URL }}/v1/apps/acme/manifest
      EXPO_PUBLIC_UPDATES_CHANNEL: production
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          persist-credentials: false
      - uses: actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      - run: npx expo export --platform ${{ matrix.platform }} --output-dir dist
      - name: Publish to 10% of the devices
        run: >-
          npx tupik-updates publish --oidc --app acme --channel production --platform ${{ matrix.platform }}
          --runtime-version 1 --export dist --rollout 10
        env:
          TUPIK_UPDATES_URL: ${{ vars.TUPIK_UPDATES_URL }}
          TUPIK_UPDATES_PRIVATE_KEY: ${{ secrets.TUPIK_UPDATES_PRIVATE_KEY }}
```

The release is called after the run, the commit and the platform, so running a failed job again finishes the same publication
instead of making another. Do that only while no newer release came out: the job would publish its old code over it, because the server
orders releases by when they become current, not by commit. To publish old code again, prefer a rollback. With a token instead of OIDC, take `--oidc` out and pass the secret `TUPIK_UPDATES_TOKEN`. Without Expo, use
`--bundle <file>` and `--assets <folder>`.

A second workflow, started by hand, makes the rollback a button:

```yaml
name: rollback

on:
  workflow_dispatch:
    inputs:
      platform:
        type: choice
        options: [android, ios]
      from:
        description: Update to take out, as "tupik-updates status" or the publish job shows it
        required: true

permissions:
  contents: read
  id-token: write

jobs:
  rollback:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          persist-credentials: false
      - uses: actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0
        with:
          node-version: 22
          cache: npm
      - run: npm ci --ignore-scripts
      - run: >-
          npx --no-install tupik-updates rollback --oidc --app acme --channel production
          --platform ${{ inputs.platform }} --runtime-version 1 --from "$FROM"
        env:
          FROM: ${{ inputs.from }}
          TUPIK_UPDATES_URL: ${{ vars.TUPIK_UPDATES_URL }}
          TUPIK_UPDATES_PRIVATE_KEY: ${{ secrets.TUPIK_UPDATES_PRIVATE_KEY }}
```

`npm ci` installs the version in the lockfile of the app, so the step that has the signing key never runs a package that was published
a minute ago. With `--from`, running the job again never goes one more release back.

## 4. App

```ts
import { createUpdates, createUpdateTransport } from '@tupik/mobile';

const endpoint = 'https://updates.acme.com/v1/apps/acme/manifest';
const transport = createUpdateTransport({ installationId }); // random, created once and kept on the device

const updates = createUpdates({
  endpoint,
  channel: 'production',
  platform: 'android',
  runtimeVersion: '1',
  current, // id and createdAt of the running manifest, or the built-in bundle and the time of its build
  transport,
  verifier,
  installer,
});

const result = await updates.checkForUpdate();
if (result.status === 'available') await updates.applyUpdate(result.manifest);

// optional, for the adoption numbers: once the app has started well
await transport.report({ endpoint, channel: 'production', platform: 'android', runtimeVersion: '1', updateId: current.id });
```

`checkForUpdate`, `applyUpdate` and `report` take an `AbortSignal` and have no time limit of their own: pass the signal of an
`AbortController` that a timer aborts. A download stops at the signed size, and the
manifest at 4 MiB. Without a `TextDecoder` in the JavaScript engine, the size of the manifest is checked after its download.

`verifier` checks an Ed25519 signature (base64) with the public key inside the app, and gives a SHA-256 in hexadecimal. `installer`
is the native side. For example, with `@noble/curves` and `expo-crypto`:

```ts
import { ed25519 } from '@noble/curves/ed25519.js';
import { CryptoDigestAlgorithm, digest } from 'expo-crypto';

const fromBase64 = (text: string) => Uint8Array.from(atob(text), (char) => char.charCodeAt(0));

const verifier = {
  verify: async (payload: Uint8Array, signature: string) => ed25519.verify(fromBase64(signature), payload, fromBase64(PUBLIC_KEY)),
  sha256: async (bytes: Uint8Array) =>
    Array.from(new Uint8Array(await digest(CryptoDigestAlgorithm.SHA256, bytes)), (byte) => byte.toString(16).padStart(2, '0')).join(''),
};
```

## Rollout and rollback

```bash
tupik-updates status   --app acme --channel production --platform android --runtime-version 1
tupik-updates rollout  --percentage 50 ...the same target
tupik-updates rollback ...the same target
tupik-updates adoption --app acme --channel production --days 7
```

Each command takes only its own options: with one of another command, such as `publish --percentage`, it ends with the code 2 and
changes nothing. The percentage a release starts with is `publish --rollout`. `rollout --release <id>` (or `--from`, with the id that
`status` shows) changes the percentage only while that one is the current update.

- Each app, channel, platform and runtime version is a line of its own.
- The place of a device comes from a hash of the app, the release and its installation id. It never changes for a release, so raising the
  percentage only adds devices. Devices outside, and requests without an id, get the last complete release.
- A release published over an unfinished rollout takes its place. The devices that already have the unfinished one get the new one only
  if they are inside its percentage, and the last complete release is older than what they run. So when a partial release is bad, **roll
  back first** and then publish the fix: the rollback reaches every device.
- Lowering the percentage, down to 0, stops new installations. It does not take the update from the devices that have it: that is the
  rollback.
- A rollback goes to every device. It is a new signed manifest, with a new date, that points at the files of the earlier release: the
  app refuses anything older than what it runs. Devices still on that release download nothing.
- A second rollback goes one release further back. `--to <release>` picks one. `--from <id>` names the update to take out: with it, a
  command whose answer was lost can run again without going back twice. Without it, look at `status` first.
- Before it signs, the CLI checks that the release has the content, the app, the channel, the platform and the runtime version that were
  signed when it was published, so a server that was broken into cannot get other code signed. It can still choose which of your earlier
  releases is the one before: `--to` leaves it no choice. After a change of keys, put the public keys, the earlier one included, in
  `TUPIK_UPDATES_PUBLIC_KEY`, separated by commas.
- Rolling back needs the signing key. To need only a token, give the app a `signer: createSigner(privateKey)` on the server. Then
  whoever breaks into the server can sign updates too.
- The manifest is never cached, so a device sees the change the next time it asks.

`service.prune(appId, { keep: 10 })` deletes old files. The current release, the one under it and the `keep` most recent ones of each
line always stay, and so does a release that a rollback is bringing back at that moment. A release that was removed cannot be brought
back. Run it on a schedule (on Workers, from a `scheduled` handler); nothing else deletes files, so do not set an expiration rule on the
bucket.

## What is stored about a device

One row per installation: the SHA-256 of the app and the installation id, the channel, the platform, the runtime version, the release
and the day it was last seen. No name, address, model or IP. Rows not seen for 90 days are deleted by `prune`. The report is optional:
an app that never calls it still gets updates.

## API

| Export | Purpose |
| --- | --- |
| `createUpdatesServer(options)` | `{ app, service }`: the Tupik app and the rules under it |
| `createUpdatesService(options)` | The rules without HTTP, for an API of your own |
| `createPgReleaseStore(client)`, `createD1ReleaseStore(database)`, `createMemoryReleaseStore()` | `ReleaseStore`: releases, history and adoption |
| `releaseStoreSchema({ prefix? })` | Migration SQL. The stores never run it |
| `createS3AssetStore(options)`, `createR2AssetStore(bucket)`, `createMemoryAssetStore()` | `AssetStore`: `put`, `get`, `head`, `delete` |
| `createTokenAuth(tokens)`, `createGitHubOidcAuth(options)`, `generateToken()` | `Authenticator`: from a bearer token to an app, scopes and channels |
| `createSigner(privateKey)`, `createVerifier(publicKey)`, `generateSigningKeys()` | Ed25519. Give the verifier two keys while you replace one |
| `createPublisher(options)` | What the CLI uses: `publish`, `setRollout`, `rollback`, `status`, `adoption` |
| `runUpdatesCli(argv)` | From `@tupik/mobile-updates/cli` |

| Route | Credential |
| --- | --- |
| `GET /v1/apps/:appId/manifest?channel&platform&runtimeVersion&current` | none. `204` when there is nothing to install |
| `POST /v1/apps/:appId/installs` | none |
| `GET /v1/files/:appId/:channel/:releaseId/:sha256` | none |
| `PUT /v1/apps/:appId/channels/:channel/releases/:releaseId` | `publish`: declares the files, answers the missing ones |
| `PUT .../releases/:releaseId/files/:sha256` | `publish` |
| `POST .../releases/:releaseId/activate` | `publish`: with the date and the signature |
| `GET .../releases/:releaseId` | any scope. The release and, in `publication`, its signed deployment |
| `GET .../channels/:channel/status` | any scope |
| `PATCH .../channels/:channel/rollout` | `rollout` |
| `POST .../channels/:channel/rollback` | `rollback` |
| `GET .../channels/:channel/adoption` | `read` |

Every operation of the CI can be repeated: a release id names one content forever, and a release becomes current only when all its files
are in the storage and its signature is good.

## Moving to another server

Publish the current release to the new server with the same key, then change the address in the app. The installed apps ask the old
address until they get a build or an update with the new one, so keep the old server running until its adoption goes to zero.

## Limits

- There is no native installer: `installer` is a port you write. Replacing the bundle that React Native starts from needs native code
  in the app.
- A rollback needs an earlier release on the server. When the first one is bad, set its rollout to 0 and publish a fixed one: the devices
  that have it do not go back to the built-in bundle on their own.
- The signature does not carry the percentage or the channel state. Someone who controls the connection of a phone, HTTPS included, can hide
  an update from it, or show it a signed one that was newer than its own.
- Bundles and assets are public to whoever has their address, like the ones inside an app. Do not put secrets in them.
- A release has at most 50 MiB, bundle and assets together: the limit of `createUpdates` in the app. To raise it, change `maxReleaseBytes` on
  the server and `maxBytes` in the app. Each file goes through the memory of the server once, when it is published.
- A release has at most 1000 assets. `maxAssets` raises it up to 2000, which is the most the app takes.
- The list of files that declares a release has at most 4 MiB, like the manifest in the app (`MAX_MANIFEST_BYTES`). A server or a proxy in
  front with a lower limit, such as the 1 MiB of `serve`, applies first.
- The publisher waits 2 minutes for the whole answer, and 10 for the upload of a file, and tries 4 times (`timeoutMs` of `createPublisher`).
  An answer that stops in the middle counts as lost. A repeated rollback never goes back twice: the update to take out is read once, before
  the first attempt, and the server answers the others as done. That is about one run; to run the command again, use `--from`. The S3
  store waits 1 minute for the storage (`timeoutMs` of `createS3AssetStore`).
- Publishing makes one storage call per distinct file, twice. On Cloudflare Workers that counts as subrequests, which each plan limits.
- The adoption numbers come from requests without a credential: they are good for following a rollout, not for billing. A device on a
  release that `prune` removed is no longer counted, and the total covers the 500 largest combinations of platform, runtime version and
  release.

## License

MIT
