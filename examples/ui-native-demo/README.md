# ui-native-demo

An Expo app (SDK 58, React Native 0.88) built with [`@tupik/ui-native`](../../packages/ui-native): the orders of a bakery,
in Brazilian Portuguese.

![Catalog, search, product, form with errors, calendar and appearance in the dark scheme](./docs/screens.webp)

<sub>The web build in Chrome, 390 by 844.</sub>

| Screen | Shows |
| --- | --- |
| Encomendas (`src/screens/Catalog.tsx`) | `Screen` with pull to refresh, `Tabs` as a filter, pressable `Card`, `Badge`, `Skeleton`, `EmptyState` with "try again" |
| Product (`src/screens/ProductDetail.tsx`) | `Tabs` with a panel, `ProgressBar`, `Sheet` that gives the focus back, toast |
| Encomendar (`src/screens/OrderForm.tsx`) | `Input`, `Stepper`, `DateField`, `Select` and `Checkbox` with the messages of a Standard Schema, a footer above the keyboard, `loading`, the typed client |
| Aparência (`src/screens/Appearance.tsx`) | Schemes, brand presets, `Switch`, `ListItem`, `Avatar`, `Divider`, `Icon`, button variants, `Loading` |
| Buscar, in the header (`src/App.tsx`) | `CommandPalette` over screens and products, with the arrow keys and Enter |

The icons are drawn by `react-native-svg`, passed once in `icons={svgIcons}` (`src/App.tsx`).

## Run

The demo is not part of the pnpm workspace, so Expo is not installed with the monorepo. It has its own lockfile, and links
the packages of `../../packages`, which have to be built first:

```bash
# at the root of the monorepo
pnpm install
pnpm exec turbo run build --filter=@tupik/ui-native --filter=@tupik/client --filter=@tupik/node --filter=@tupik/middleware --filter=@tupik/schema

cd examples/ui-native-demo
pnpm install
pnpm start      # then w for the browser, or the QR code for Expo Go with SDK 58
```

`pnpm check` runs the type check and the tests; `pnpm bundle` writes the web, Android and iOS bundles to `dist/`, with no
native build. After a change in `packages/ui-native`, build it again.

## One schema, two sides

`src/api/schema.ts` has the schema of an order, made with `@tupik/schema/builders`. The route validates the body with it
(`src/api/app.ts`) and the form validates the fields with it (`src/validate.ts`, which takes any Standard Schema). The
client gets paths, bodies and answers from the type of the app (`src/api/client.ts`).

By default the client calls the API inside the app, so nothing else has to run. To go over the network:

```bash
pnpm api                                                  # http://localhost:3000
EXPO_PUBLIC_API_URL=http://localhost:3000 pnpm start      # on a phone, the address of the computer
```

## What was and was not checked

- **Checked**: types, the tests on the JavaScript of React Native (iOS preset, native views mocked), the three bundles
  (Android and iOS compiled to Hermes bytecode) and the web build in Chrome.
- **Not checked**: a device or a simulator. VoiceOver, TalkBack, the smoothness of the animations, the keyboard over a sheet
  or a footer, and the API running inside
  Hermes have not been tried. If the products do not load on a device, use `pnpm api`.
- `timeout` of `@tupik/client` needs `DOMException`, which Expo installs and bare React Native may not have. The demo
  does not use it.

## Notes

- `metro.config.cjs` and the mappings of `jest.config.cjs` exist only because the packages are links. An app that
  installs `@tupik/ui-native` from npm needs none of it.
- Relative imports have no `.js` here: Metro does not map `./file.js` to `file.ts`.
- Four screens in a list are the navigation. Use a router in a product.
