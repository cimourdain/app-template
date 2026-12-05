/**
 * The repository's Vite configuration, of the frontend and its unit tests: the template's
 * (`template/config/vite.ts`) and the repository's own settings.
 *
 * Add settings to the object merged below: a value replaces the template's, and a list is appended to
 * it (for instance `{ plugins: [myPlugin()] }`).
 *
 * Exports the configuration as the default.
 */
import { defineConfig, mergeConfig } from 'vite'
import { templateViteConfig } from './template/config/vite.ts'

export default defineConfig(() => mergeConfig(templateViteConfig(), {}))
