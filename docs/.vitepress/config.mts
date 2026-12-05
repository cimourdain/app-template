/**
 * VitePress configuration of the documentation site, generated from the
 * Markdown files of `docs/en/`: its two menus (Usage and Contributing), their
 * sidebars, and heading anchors built like GitHub's, so the pages' links to
 * their own headings work on both. The site's description comes from
 * `app.identity.json`. A dead internal link fails the build (VitePress's
 * default, `ignoreDeadLinks` is left unset). The pages' identity placeholders
 * (see `identityPlaceholders.ts`) are filled from `app.identity.json` too.
 *
 * The title and favicon tell the build flavors apart: `docs:dev` is `dev`,
 * `docs:build` is `local` with the environment variable `APP_BUILD=local` and
 * `release` without it. `docs:preview` serves what was built, so it shows the
 * flavor of that build, whatever `APP_BUILD` is at preview time.
 *
 * The site is served at `/`, except when built with `DOCS_PAGES=true`, as the
 * documentation workflow does to publish it: its base path is then the one GitHub
 * Pages serves the repository under (see `siteBase.ts`).
 *
 * Used by the `docs:dev`, `docs:build` and `docs:preview` scripts.
 */
import { readFileSync } from 'node:fs'
import process from 'node:process'
import { defineConfig } from 'vitepress'
import identity from '../../app.identity.json'
import { appDisplayName, type AppFlavor } from '../../src/shared/appFlavor'
import { identityPlaceholders } from './identityPlaceholders'
import { siteBase } from './siteBase'

/** Each flavor's icon, inside `resources/`. */
const ICON_FILES: Record<AppFlavor, string> = {
  release: 'app-icon.svg',
  local: 'app-icon-local.svg',
  dev: 'app-icon-dev.svg'
}

/**
 * Picks the site's flavor.
 *
 * @param mode - Vite's mode: `development` for the dev server only.
 * @returns the flavor.
 * @example
 * siteFlavor('production') // 'release', or 'local' when APP_BUILD=local
 */
function siteFlavor(mode: string): AppFlavor {
  if (mode === 'development') return 'dev'
  return process.env.APP_BUILD === 'local' ? 'local' : 'release'
}

/**
 * Inlines a flavor's icon, so that its address doesn't depend on the site's `base`.
 *
 * @param flavor - the site's flavor.
 * @returns the icon as a data URI.
 * @example
 * faviconDataUri('dev') // 'data:image/svg+xml,%3C%3Fxml...'
 */
function faviconDataUri(flavor: AppFlavor): string {
  const svg = readFileSync(
    new URL(`../../resources/${ICON_FILES[flavor]}`, import.meta.url),
    'utf8'
  )
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

/**
 * Builds a heading's anchor as GitHub does: lower case, punctuation removed,
 * each space a hyphen.
 *
 * @param heading - the heading's text.
 * @returns its anchor.
 * @example
 * githubAnchor('Structure & Interface') // 'structure--interface'
 */
function githubAnchor(heading: string): string {
  return heading
    .trim()
    .toLowerCase()
    .replace(/[^\p{Letter}\p{Number}\p{Mark} _-]/gu, '')
    .replace(/ /g, '-')
}

// A function rather than an object, for Vite to pass it the mode.
export default ({ mode }: { mode: string }) => {
  const flavor = siteFlavor(mode)
  return defineConfig({
    base: process.env.DOCS_PAGES === 'true' ? siteBase(identity.repository) : '/',
    title: appDisplayName(flavor),
    description: identity.description,
    head: [['link', { rel: 'icon', type: 'image/svg+xml', href: faviconDataUri(flavor) }]],
    srcDir: 'en',
    markdown: {
      anchor: { slugify: githubAnchor },
      config: (md) => identityPlaceholders(md, identity)
    },
    themeConfig: {
      nav: [
        { text: 'Usage', link: '/guide/', activeMatch: '/guide/' },
        { text: 'Contributing', link: '/contributing/', activeMatch: '/contributing/' }
      ],
      sidebar: {
        '/guide/': [
          {
            text: 'Usage',
            base: '/guide/usage/',
            items: [
              { text: 'Installation', link: 'installation' },
              { text: 'Quickstart', link: 'quickstart' },
              {
                text: 'Features',
                collapsed: false,
                base: '/guide/usage/features/',
                items: [
                  { text: 'Home', link: 'home' },
                  { text: 'List', link: 'list' },
                  {
                    text: 'Settings',
                    collapsed: false,
                    items: [
                      { text: 'General', link: 'general' },
                      { text: 'Presets', link: 'presets' },
                      { text: 'Themes', link: 'themes' },
                      { text: 'Import/Export', link: 'import-export' },
                      { text: 'Notifications', link: 'notifications' },
                      { text: 'Background Tasks', link: 'background-tasks' },
                      { text: 'Logs', link: 'logs' }
                    ]
                  },
                  { text: 'About', link: 'about' }
                ]
              }
            ]
          }
        ],
        '/contributing/': [
          {
            text: 'Contributing',
            base: '/contributing/',
            items: [
              { text: 'Introduction', link: 'index' },
              { text: 'Local usage', link: 'local-usage' },
              { text: 'Workflow', link: 'dev-workflow' },
              { text: 'Architecture', link: 'architecture' },
              { text: 'Roadmap', link: 'roadmap' }
            ]
          }
        ]
      }
    }
  })
}
