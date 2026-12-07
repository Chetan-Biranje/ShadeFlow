import tseslint from 'typescript-eslint';

export default [
  { ignores: ['**/.next/**', '**/next-env.d.ts', 'playwright-report/**', 'test-results/**'] },
  ...tseslint.configs.recommended,
];
