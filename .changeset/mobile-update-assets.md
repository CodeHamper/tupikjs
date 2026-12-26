---
'@tupik/mobile': minor
---

Updates with assets, and a transport for the server of `@tupik/mobile-updates`.

- `UpdateManifest.assets` lists the images and fonts of an update. They are part of the signature, their size and SHA-256 are
  checked, and `installer.install(manifest, bundle, assets)` runs only when every file is the signed one. The payload of a
  manifest without assets is the same as before. `maxBytes` now covers the bundle and the assets together.
- `createUpdateTransport({ installationId })` asks for the manifest, downloads the files up to their signed size and reports the
  running update. A transport of your own needs `downloadAsset` for updates that have assets.
- `UpdateRefusal` has two more values: `bad-asset` and `unsupported-assets`.
