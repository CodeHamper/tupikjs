import { defineConfig } from 'vitest/config';

// React Native ships Flow source that only its own bundler reads, so the components are rendered with react-native-web:
// the same props go in and real DOM comes out, with roles, names and states a test can query. The branches that are
// only for iOS and Android are tested by changing Platform.OS; the demo (examples/ui-native-demo) renders the package
// on the JavaScript of React Native itself.
export default defineConfig({
  resolve: {
    alias: [
      { find: /^react-native$/, replacement: 'react-native-web' },
      { find: '@react-native/assets-registry/registry', replacement: 'react-native-web/dist/modules/AssetRegistry' },
      { find: /^react-native-svg$/, replacement: 'react-native-svg/lib/module/index.js' },
    ],
    // react-native-svg has a `.web.js` next to each file that differs in a browser, as the bundler of an app picks.
    extensions: ['.web.js', '.mjs', '.js', '.mts', '.ts', '.jsx', '.tsx', '.json'],
  },
  test: {
    name: 'ui-native',
    environment: 'jsdom',
    include: ['test/**/*.test.{ts,tsx}'],
    setupFiles: ['./test/setup.ts'],
    server: { deps: { inline: [/react-native-(web|svg)/] } },
  },
});
