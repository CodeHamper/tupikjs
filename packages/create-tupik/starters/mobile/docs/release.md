# Release

The workflow `.github/workflows/mobile.yml` builds the app on the GitHub Actions runners of this repository, under your
account. The signing keys live in the secrets of this repository. The result is an artifact of the run (`.aab`, `.apk` or
`.ipa`) that you download and send to the store. No build service is involved, and nothing is uploaded to a store for you.

## 1. Before the first build

- [ ] Replace `com.example` in `app.config.ts` with your domain. The stores refuse it, and the identifiers cannot change
      after the first release.
- [ ] Add an icon and a splash screen (`icon`, `android.adaptiveIcon` and the `expo-splash-screen` plugin in `app.config.ts`).
- [ ] Install with npm and commit `package-lock.json`: the workflow runs `npm ci`. With another package manager, change every
      `cache: npm` and `npm ci` of the workflow to its own.
- [ ] Create a free Expo account, a project (`npx eas-cli init`) and an access token. `eas build --local` compiles on the
      runner; it only asks Expo whether the project exists.
- [ ] Have the API on an https address. A release build without one stops when it opens.

## 2. Repository settings

Settings, Secrets and variables, Actions. Put the secrets in an environment called `mobile-release` and add reviewers to it:
each signed build then waits for an approval, and the checks of a pull request never see the keys.

| Variable | Value |
| --- | --- |
| `EAS_PROJECT_ID` | Id of the Expo project |
| `EXPO_PUBLIC_API_URL` | `https` address of the API |
| `EXPO_PUBLIC_LINK_HOST` | Optional: host of your site for https links |
| `EXPO_PUBLIC_UPDATES_URL` | Optional: address of an update server |

| Secret | For | Value |
| --- | --- | --- |
| `EXPO_TOKEN` | both | Access token of the Expo account |
| `ANDROID_KEYSTORE_BASE64` | Android | The keystore, in base64 |
| `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD` | Android | What you chose when you created it |
| `IOS_CERTIFICATE_BASE64`, `IOS_CERTIFICATE_PASSWORD` | iOS | Distribution certificate (`.p12`), in base64, and its password |
| `IOS_PROVISIONING_PROFILE_BASE64` | iOS | Provisioning profile, in base64 |

`base64 -w0 file` prints a file in base64 on Linux, and `base64 -i file` on macOS. `EXPO_PUBLIC_` values are compiled into the
app, so they are variables and never secrets.

## 3. Android

- [ ] A Google Play Console account and an app with the identifier of `app.config.ts`.
- [ ] An upload key. Keep the file and its passwords in a password manager as well:

  ```sh
  keytool -genkeypair -v -storetype PKCS12 -keystore release.keystore -alias upload -keyalg RSA -keysize 2048 -validity 10000
  ```

- [ ] Play App Signing on, so Google can replace a lost upload key.
- [ ] Actions, mobile, Run workflow, `android`, `production`. Download the `.aab` and send it to the internal testing track.

`preview` builds an `.apk` that installs straight on a phone, next to the store version.

## 4. iOS (optional)

- [ ] An Apple Developer account (paid, yearly) and the identifier of `app.config.ts` registered in it.
- [ ] A distribution certificate exported as `.p12` with a password, and an App Store provisioning profile. `preview` needs an
      ad hoc profile for the `.preview` identifier, with the devices that may install it: keep it in another environment, or
      replace the secret for that build.
- [ ] The macOS runner has Xcode 26.4 or later. The job prints the version; choose another image if it is older.
- [ ] Run workflow, `ios`, `production`. Send the `.ipa` with the Transporter app of Apple.

macOS minutes cost more than Linux ones on a private repository.

## 5. Variants and numbers

| Variant | Identifier | Scheme | Where it goes |
| --- | --- | --- | --- |
| development | `__TUPIK_APP_ID__.dev` | `__TUPIK_SCHEME__-dev://` | Your machine (`npm run android`) |
| preview | `__TUPIK_APP_ID__.preview` | `__TUPIK_SCHEME__-preview://` | Testers |
| production | `__TUPIK_APP_ID__` | `__TUPIK_SCHEME__://` | Stores |

- `version` in `app.config.ts` is what people see. Raise it by hand.
- `versionCode` (Android) and `buildNumber` (iOS) come from the number of the workflow run. A store refuses a number it has
  seen, so start a new run instead of running an old one again.
- `runtimeVersion` in `src/config.ts` goes up when native code changes: a new Expo SDK or a library with native code.

## 6. https links

Set `EXPO_PUBLIC_LINK_HOST` and serve two files on that host, over https and without a redirect:
`/.well-known/assetlinks.json` (Android, with the SHA-256 of the Play App Signing certificate) and
`/.well-known/apple-app-site-association` (iOS, with your team id). Until the phone finds them, the link opens in the browser.

## 7. If you automate the upload later

The workflow stops at the artifact on purpose. If you add your own step for Google Play, sign in with OIDC (Workload Identity
Federation, `id-token: write` on that job only) instead of storing the JSON key of a service account. App Store Connect has no
OIDC: it needs an API key, which goes in the `mobile-release` environment.

## 8. Over-the-air updates

The server is [`@tupik/mobile-updates`](https://tupik.org/docs/mobile-updates/), which you run on your own infrastructure. Its guide has
the workflow that publishes a bundle from this repository (`npx expo export`, then `tupik-updates publish`), with the signing key in the
secret `TUPIK_UPDATES_PRIVATE_KEY`. Export with the same `EXPO_PUBLIC_` values as the build in the store.

`src/updates.ts` is off. Without every item of this list it asks nothing and installs nothing:

- [ ] `EXPO_PUBLIC_UPDATES_URL` and `EXPO_PUBLIC_UPDATES_CHANNEL`: the `https` address of the manifest
      (`https://<server>/v1/apps/<app>/manifest`) and the channel.
- [ ] `current`: the `id` and `createdAt` (epoch ms) of the bundle that is running. After an update, they are the ones of its
      manifest, which the installer keeps; for the bundle built into the app, any id and the time of the build. Only an update
      newer than this one is taken, so nobody can bring back an old version, whose signature is still good.
- [ ] `transport`: `createUpdateTransport({ installationId })` of `@tupik/mobile`, with a random id that you create once and keep on the
      phone. Never an id of the user.
- [ ] `verifier`: checks the Ed25519 signature and the SHA-256, with the public key of `tupik-updates keygen` inside the app.
- [ ] `installer`: the native side, which stores the bundle and its assets and starts from them. It is not part of the packages.

Native changes always go through the stores.
