import globals from 'globals';
import pluginJs from '@eslint/js';
import nodePlugin from 'eslint-plugin-n';

export default [
  // The client has its own eslint config (client/eslint.config.js)
  { ignores: ['client/'] },
  {
    languageOptions: { globals: globals.node },
    plugins: { nodePlugin },
    rules: { 'no-process-env': 'off' },
  },
  {
    files: ['**/*.test.js', '**/*.spec.js'],
    languageOptions: { globals: { ...globals.node, ...globals.jest } },
  },
  pluginJs.configs.recommended,
];
