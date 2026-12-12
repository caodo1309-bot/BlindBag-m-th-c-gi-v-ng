import js from '@eslint/js';
import globals from 'globals';
import importPlugin from 'eslint-plugin-import';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';

export default [
  { ignores: ['dist', 'node_modules'] },
  {
    files: ['**/*.{js,jsx,mjs}'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: { ...globals.browser, ...globals.node },
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    settings: {
      react: { version: '18.3' },
      'import/extensions': ['.js', '.jsx', '.mjs'],
      'import/resolver': { node: { extensions: ['.js', '.jsx', '.mjs'] } },
    },
    plugins: { import: importPlugin, react, 'react-hooks': reactHooks, 'react-refresh': reactRefresh },
    rules: {
      ...js.configs.recommended.rules,
      ...reactHooks.configs.recommended.rules,
      'react/jsx-uses-vars': 'error',
      'react/jsx-uses-react': 'off',
      'react/jsx-key': 'error',
      'no-unused-vars': ['error', { varsIgnorePattern: '^_', argsIgnorePattern: '^_', ignoreRestSiblings: true }],
      // Kiểm tra import/export giữa các file: sai đường dẫn, thiếu export, import trùng, thứ tự nhất quán.
      'import/no-unresolved': ['error', { ignore: ['^/src/'] }],
      'import/named': 'error',
      'import/default': 'error',
      'import/no-duplicates': 'error',
      'import/no-cycle': 'off',
      'import/order': ['warn', { groups: ['builtin', 'external', 'internal', 'parent', 'sibling', 'index'], 'newlines-between': 'never' }],
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
    },
  },
];
