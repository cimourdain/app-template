/**
 * The repository's ESLint configuration: the template's (`gorfou/config/eslint.mjs`) and the
 * repository's own entries.
 *
 * Add entries after the template's, where they replace or complete it, for instance
 * `{ rules: { 'vue/no-v-html': 'off' } }` or `{ ignores: ['generated'] }`.
 *
 * Exports the list of configuration entries as the default.
 */
import template from './gorfou/config/eslint.mjs'

export default [...template]
