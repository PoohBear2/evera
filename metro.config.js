// https://docs.expo.dev/guides/customizing-metro/
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// voice-server/ is a Python project (model, environment, recordings); the bundler has no business in there.
const existing = config.resolver.blockList;
config.resolver.blockList = [...(Array.isArray(existing) ? existing : existing ? [existing] : []), /\/voice-server\/.*/];

// The reading voice ships as plain files inside the app (scripts/get-voice.mjs).
config.resolver.assetExts.push('pte', 'bin');
if (!require('fs').existsSync(require('path').join(__dirname, 'assets/voice/synthesizer.pte'))) console.warn('The reading voice is missing. Run: npm run voice');

module.exports = config;
