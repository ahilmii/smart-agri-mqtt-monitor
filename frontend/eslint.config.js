import js from '@eslint/js'
import reactRefresh from 'eslint-plugin-react-refresh'

export default [
  { ignores: ['dist/**'] },
  {
    ...js.configs.recommended,
    files: ['**/*.{js,jsx}'],
    languageOptions: {
      globals: { document: 'readonly' },
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
  },
  reactRefresh.configs.vite,
]
