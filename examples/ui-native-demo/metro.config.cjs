const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

const root = __dirname;
const packages = path.resolve(root, '../../packages');
const config = getDefaultConfig(root);

// The @tupik/* packages are links to the monorepo, outside this folder: Metro has to watch them.
config.watchFolders = [...(config.watchFolders ?? []), packages];

// @tupik/ui-native has its own copies of its peers for its tests. The app must have one React and one React Native, so
// these always come from here. An app that installs the package from npm needs none of this file.
const single = /^(react|react-dom|react-native|react-native-web|react-native-svg)(\/|$)/;
const resolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  const from = single.test(moduleName) ? { ...context, originModulePath: path.join(root, 'index.ts') } : context;
  return (resolveRequest ?? context.resolveRequest)(from, moduleName, platform);
};

module.exports = config;
