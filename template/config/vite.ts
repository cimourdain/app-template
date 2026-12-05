/// <reference types="vitest/config" />
/**
 * The template's Vite configuration of the frontend, for `vite` and Tauri's dev and build commands,
 * and of the Vitest unit tests. A repository's `vite.config.ts` merges its own settings into it with
 * Vite's `mergeConfig`: a value replaces the template's, and a list is appended to it.
 *
 * The frontend's page is the template's (`template/frontend/index.html`), so Vite's root is that
 * folder; the build still writes the repository's `dist/`, which Tauri packages, and reads the
 * `.env` files of the repository's root. The tests include those of the application folder, which
 * app.identity.json names ("appFolder", the package name by default).
 *
 * The tests' patterns are relative to the repository's root, where Vitest runs; this file's imports
 * are relative to `template/config/`.
 *
 * A template update replaces this file: don't edit it in a repository created from the template.
 *
 * Exports `templateViteConfig`.
 */
import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import vue from '@vitejs/plugin-vue'
import type { UserConfig } from 'vite'
import identity from '../../app.identity.json' with { type: 'json' }

// The application folder, which the identity file may name; the package name by default.
const folders: { appFolder?: string; packageName: string } = identity
const appFolder = folders.appFolder ?? folders.packageName

// The repository's root and the template's frontend folder, which holds index.html.
const repositoryRoot = fileURLToPath(new URL('../..', import.meta.url))
const frontendRoot = fileURLToPath(new URL('../frontend', import.meta.url))

/**
 * Builds the plugin filling the %APP_NAME% placeholder of index.html from the identity file.
 *
 * @returns the Vite plugin.
 * @example
 * defineConfig({ plugins: [appName()] })
 */
const appName = () => ({
  name: 'app-name',
  /**
   * Replaces the placeholder with the app's name, its ampersands escaped.
   *
   * @param html - the content of index.html.
   * @returns the filled page.
   * @example
   * appName().transformIndexHtml('<title>%APP_NAME%</title>')
   */
  transformIndexHtml: (html: string) => {
    console.debug("[vite] Filling the app's name in index.html")
    return html.replaceAll('%APP_NAME%', () => identity.name.replaceAll('&', '&amp;'))
  }
})

/**
 * Builds the template's configuration. `TAURI_DEV_HOST`, which `tauri dev` sets when the app runs on
 * another device, is the address the dev server listens on.
 *
 * @returns a new configuration object, which the caller may change.
 * @example
 * defineConfig(() => mergeConfig(templateViteConfig(), { server: { open: true } }))
 */
export function templateViteConfig(): UserConfig {
  const host = process.env.TAURI_DEV_HOST
  console.debug(`[vite] Building the template's configuration, dev host: ${host ?? 'local'}`)
  console.debug(`[vite] The application folder: ${appFolder}`)
  return {
    root: frontendRoot,
    envDir: repositoryRoot,
    cacheDir: join(repositoryRoot, 'node_modules/.vite'),
    build: { outDir: join(repositoryRoot, 'dist'), emptyOutDir: true },
    plugins: [vue(), appName()],

    // Vite options tailored for Tauri development and only applied in `tauri dev` or `tauri build`
    //
    // 1. prevent Vite from obscuring rust errors
    clearScreen: false,
    // Unit tests (`pnpm test`): Vitest runs the TypeScript tests only. The
    // `template/scripts/*.test.mjs` files use node:test and run with `pnpm test:scripts` instead.
    test: {
      root: repositoryRoot,
      environment: 'happy-dom',
      include: [
        `${appFolder}/**/*.test.ts`,
        'docs/.vitepress/**/*.test.ts',
        'template/**/*.test.ts'
      ]
    },
    // 2. tauri expects a fixed port, fail if that port is not available
    server: {
      port: 1420,
      strictPort: true,
      host: host || false,
      hmr: host
        ? {
            protocol: 'ws',
            host,
            port: 1421
          }
        : undefined,
      watch: {
        // 3. tell Vite to ignore watching the Rust side and its build output
        ignored: ['**/backend/**', '**/target/**']
      }
    }
  }
}
