const path = require('node:path');

const own = (name) => path.join(__dirname, 'node_modules', name);

/** @type {import('jest').Config} */
module.exports = {
  // The iOS preset renders with the JavaScript of React Native itself, native views mocked.
  preset: 'jest-expo/ios',
  testMatch: ['<rootDir>/test/**/*.test.tsx'],
  setupFilesAfterEnv: ['<rootDir>/test/setup.ts'],
  // The first test also loads and compiles React Native, which takes about 4 s on a fast machine.
  testTimeout: 30_000,
  moduleNameMapper: {
    // One React and one React Native, the same rule as metro.config.cjs.
    '^react$': own('react'),
    '^react/(.*)$': `${own('react')}/$1`,
    '^react-native$': own('react-native'),
    '^react-native-svg$': own('react-native-svg'),
    // These packages export only the `import` condition, and Jest resolves with `require`. Metro needs no mapping.
    '^@tupik/(client|core|schema)$': '<rootDir>/../../packages/$1/dist/index.mjs',
    '^@tupik/schema/builders$': '<rootDir>/../../packages/schema/dist/builders.mjs',
  },
  // The packages of the monorepo are ES modules, and pnpm keeps the ones to transform under node_modules/.pnpm.
  transform: { '\\.[jt]sx?$': 'babel-jest', '\\.mjs$': 'babel-jest' },
  transformIgnorePatterns: ['node_modules/(?!(\\.pnpm/)?((jest-)?react-native|@react-native|expo|@expo|react-native-.*|expo-.*))'],
};
