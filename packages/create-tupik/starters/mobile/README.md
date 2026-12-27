# __TUPIK_SLUG__

A React Native app on [Expo](https://expo.dev) with a [Tupik](https://tupik.org) backend: typed calls, a session kept in the
secure storage of the phone, live events that reconnect, and links that open a screen.

## Run it

```sh
npm install          # commit the package-lock.json it writes: the workflow installs from it
npm run api          # the API on http://localhost:3000, in one terminal
npm run android      # or npm run ios, in another: compiles a development app and opens it
```

The first `npm run android` needs Android Studio with an emulator, and `npm run ios` a Mac with Xcode. Create an account in the
app; the data of the example API is in memory and goes away when it restarts. For a phone, copy `.env.example` to `.env`
and set `EXPO_PUBLIC_API_URL` to the address of your machine on the network.

`npm run check` runs the types and the tests of the API and the session; `npm run bundle` proves that both platforms bundle.

## Layout

- `src/api`: the example API (`app.ts`, `schema.ts`, `store.ts`, `server.ts`). The app imports only its type.
- `src/session.ts`: the session (`@tupik/mobile`), its refresh and the typed clients.
- `src/links.ts`: the links the app answers to. Any other one is refused.
- `src/screens`: sign-in, the list with live events, and a note, with components of `@tupik/ui-native`.
- `src/updates.ts`: hook for over-the-air updates, off until you give it all that section 8 of `docs/release.md` lists.
- `app.config.ts`: name, identifiers and scheme of each variant (development, preview, production).
- `eas.json`, `.github/workflows/mobile.yml`, `scripts/write-credentials.mjs`: signed builds on your own runners.

## Your own backend

When the API lives in another project, delete `src/api` and import the type of that app in `src/session.ts`
(`import type { app } from ...`, then `typeof app`). Keep the three session routes or change the two places that call them:
`refresh` in `src/session.ts` and `src/screens/SignIn.tsx`.

Before you ship the example API: put a database behind `src/api/store.ts`, serve it over https behind a proxy that sets
`x-forwarded-for` (the sign-in limit counts by it), and confirm the e-mail of new accounts.

Each renewal of the session replaces the refresh token, and the old one stops working at once. If the connection drops after the
API replaced it and before the phone got the answer, the user has to sign in again. The example keeps it this way because the
alternative, to accept the old token for some time, gives the same time to whoever stole one. If your users lose their session too
often, decide it with your database: a few seconds at most, only for the last token replaced, and end the session when an older one
shows up.

## Release

[docs/release.md](docs/release.md) has the accounts, the keys and the secrets a signed build needs, step by step.
