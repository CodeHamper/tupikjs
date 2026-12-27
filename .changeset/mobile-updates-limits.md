---
'@tupik/mobile-updates': patch
---

- `maxAssets` over 2000 is refused when the server is created: the apps refuse an update with more assets, so such a release reached
  nobody.
- The publisher and the S3 store no longer wait forever for an answer: `timeoutMs` in `createPublisher` (2 minutes, and 10 for the
  upload of a file) and in `createS3AssetStore` (1 minute).
- A failure to get the token, such as a 5xx of the issuer of `--oidc`, is tried again like a failed request.
