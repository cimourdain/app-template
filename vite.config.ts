/// <reference types="vitest/config" />
/**
 * Vite configuration of the frontend, for `vite` and Tauri's dev and build commands, and of its
 * Vitest unit tests. Exports the configuration as the default.
 */
import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import identity from "./app.identity.json" with { type: "json" };
import process from "node:process";
const host = process.env.TAURI_DEV_HOST;

/**
 * Builds the plugin filling the %APP_NAME% placeholder of index.html from the identity file.
 *
 * @returns the Vite plugin.
 * @example
 * defineConfig({ plugins: [appName()] })
 */
const appName = () => ({
  name: "app-name",
  /**
   * Replaces the placeholder with the app's name, its ampersands escaped.
   *
   * @param html - the content of index.html.
   * @returns the filled page.
   * @example
   * appName().transformIndexHtml('<title>%APP_NAME%</title>')
   */
  transformIndexHtml: (html: string) =>
    html.replaceAll("%APP_NAME%", () => identity.name.replaceAll("&", "&amp;")),
});

// https://vite.dev/config/
export default defineConfig(() => ({
  plugins: [vue(), appName()],

  // Vite options tailored for Tauri development and only applied in `tauri dev` or `tauri build`
  //
  // 1. prevent Vite from obscuring rust errors
  clearScreen: false,
  // 2. tauri expects a fixed port, fail if that port is not available
  // Unit tests (`pnpm test`): Vitest runs the frontend tests only. The `template/scripts/*.test.mjs` files
  // use node:test and run with `pnpm test:scripts` instead.
  test: {
    environment: "happy-dom",
    include: ["src/**/*.test.ts", "docs/.vitepress/**/*.test.ts"],
  },
  server: {
    port: 1420,
    strictPort: true,
    host: host || false,
    hmr: host
      ? {
          protocol: "ws",
          host,
          port: 1421,
        }
      : undefined,
    watch: {
      // 3. tell Vite to ignore watching `src-tauri`
      ignored: ["**/src-tauri/**"],
    },
  },
}));
