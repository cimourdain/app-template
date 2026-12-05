/**
 * ESLint configuration (flat format) — see docs/en/contributing/architecture.md ("Code patterns")
 * for the project's coding-style rules this enforces. It lints the `.js`, `.cjs`, `.mjs`, `.ts` and
 * `.vue` files with the Vue 3 recommended rules and the typescript-eslint recommended preset,
 * Prettier's rule switch-offs last. `src-tauri/` (Rust) is linted by cargo, not by ESLint.
 */
import eslintConfigPrettier from 'eslint-config-prettier'
import eslintPluginVue from 'eslint-plugin-vue'
import vueParser from 'vue-eslint-parser'
import tseslint from 'typescript-eslint'

export default tseslint.config(
  { ignores: ['**/node_modules', '**/dist', 'docs/.vitepress/cache', 'src-tauri'] },
  tseslint.configs.recommended,
  eslintPluginVue.configs['flat/recommended'],
  {
    files: ['**/*.vue'],
    languageOptions: {
      parser: vueParser,
      parserOptions: {
        ecmaVersion: 2022,
        sourceType: 'module',
        parser: tseslint.parser,
        extraFileExtensions: ['.vue']
      }
    }
  },
  eslintConfigPrettier
)
