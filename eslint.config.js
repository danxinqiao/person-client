// ESLint 9 flat config —— 用 recommended 默认，不自定义规则（AGENTS.md §5.3 / §14.1）
import js from '@eslint/js'
import tseslint from 'typescript-eslint'
import reactHooks from 'eslint-plugin-react-hooks'

export default tseslint.config(
  { ignores: ['dist', 'node_modules', 'playwright-report', 'test-results'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: {
      // ★ 不关闭 exhaustive-deps —— 依赖数组必须完整（AGENTS.md §5.4 ③）
      ...reactHooks.configs.recommended.rules,
      // ★ 禁止 any（AGENTS.md §5 硬禁止项）
      '@typescript-eslint/no-explicit-any': 'error',
      // ★ 禁止非空断言 !（AGENTS.md §5）
      '@typescript-eslint/no-non-null-assertion': 'error',
    },
  },
)
