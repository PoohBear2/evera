// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    // The React Compiler is off for this app (see app.json), so its
    // compiler-only rules do not apply to the classic Animated/ref patterns used here.
    rules: {
      'react-hooks/refs': 'off',
      'react-hooks/immutability': 'off',
      'react-hooks/purity': 'off',
      'react-hooks/set-state-in-effect': 'off',
    },
  },
  { ignores: ['dist/*', 'jest.setup.js', 'voice-server/*'] },
]);
