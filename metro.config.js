// https://docs.expo.dev/guides/customizing-metro/
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// voice-server/ is a Python project (model, environment, recordings); the bundler has no business in there.
const existing = config.resolver.blockList;
config.resolver.blockList = [...(Array.isArray(existing) ? existing : existing ? [existing] : []), /\/voice-server\/.*/];

module.exports = config;
