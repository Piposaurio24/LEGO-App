// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    // index.ts of each Supabase function is Deno code: its npm: imports don't resolve here.
    ignores: ['dist/*', 'supabase/functions/*/index.ts'],
  },
]);
