/**
 * The template's ESLint configuration (flat format), which a repository's `eslint.config.mjs`
 * spreads before its own entries: in the flat format a later entry replaces or completes an earlier
 * one. See docs/en/contributing/architecture.md ("Code patterns") for the coding-style rules it
 * enforces. It lints the `.js`, `.cjs`, `.mjs`, `.ts` and `.vue` files with the Vue 3 recommended
 * rules and the typescript-eslint recommended preset, Prettier's rule switch-offs last.
 * The Rust crates are linted by cargo, not by ESLint; their build output (`target/`) and the
 * schemas Tauri's build writes (`template/backend/host/gen/`) are ignored. The ignored paths are
 * relative to the folder of the repository's `eslint.config.mjs`.
 *
 * A template update replaces this file: don't edit it in a repository created from the template.
 *
 * Exports the list of configuration entries as the default.
 */
import eslintConfigPrettier from 'eslint-config-prettier'
import eslintPluginVue from 'eslint-plugin-vue'
import vueParser from 'vue-eslint-parser'
import tseslint from 'typescript-eslint'

export default tseslint.config(
  {
    ignores: [
      '**/node_modules',
      '**/dist',
      '**/target',
      'docs/.vitepress/cache',
      'template/backend/host/gen'
    ]
  },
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
