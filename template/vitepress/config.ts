/**
 * The template's VitePress configuration of the documentation site: its title and favicon, its base
 * path, and its Markdown settings (heading anchors built like GitHub's, so the pages' links to their
 * own headings work on both, and identity placeholders, see `identityPlaceholders.ts`). The pages
 * are the repository's: its `docs/.vitepress/config.mts` merges the menus, sidebars and any other
 * setting into this one. The site's description comes from `app.identity.json`, its favicons from
 * the application folder's `resources/`. A dead internal link
 * fails the build (VitePress's default, `ignoreDeadLinks` is left unset).
 *
 * The title and favicon tell the build flavors apart: `docs:dev` is `dev`, `docs:build` is `local`
 * with the environment variable `APP_BUILD=local` and `release` without it. `docs:preview` serves
 * what was built, so it shows the flavor of that build, whatever `APP_BUILD` is at preview time.
 *
 * The site is served at `/`, except when built with `DOCS_PAGES=true`, as the documentation workflow
 * does to publish it: its base path is then the one GitHub Pages serves the repository under (see
 * `siteBase.ts`).
 *
 * A template update replaces this file: don't edit it in a repository created from the template.
 *
 * Exports `templateSiteConfig`, `mergeSiteConfig` and `SiteConfig`.
 */
import { readFileSync } from 'node:fs'
import process from 'node:process'
import { mergeConfig, type DefaultTheme, type UserConfig } from 'vitepress'
import identity from '../../app.identity.json' with { type: 'json' }
import { appDisplayName, type AppFlavor } from '../frontend/src/appFlavor'
import { identityPlaceholders } from './identityPlaceholders'
import { siteBase } from './siteBase'

/** A documentation site's settings, the argument of VitePress's `defineConfig`. */
export type SiteConfig = UserConfig<DefaultTheme.Config>

// The application folder, which holds the icons: "appFolder", the package name by default.
const folders: { appFolder?: string; packageName: string } = identity
const appFolder = folders.appFolder ?? folders.packageName

/** Each flavor's icon, inside the application folder's `resources/`. */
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
 * @throws Error when the icon's file cannot be read.
 * @example
 * faviconDataUri('dev') // 'data:image/svg+xml,%3C%3Fxml...'
 */
function faviconDataUri(flavor: AppFlavor): string {
  console.debug(`[docs] Inlining the ${flavor} favicon`)
  const svg = readFileSync(
    new URL(`../../${appFolder}/resources/${ICON_FILES[flavor]}`, import.meta.url),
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
  // Not logged: called for every heading of every page.
  return heading
    .trim()
    .toLowerCase()
    .replace(/[^\p{Letter}\p{Number}\p{Mark} _-]/gu, '')
    .replace(/ /g, '-')
}

/**
 * Builds the template's settings of the site. It has no menu nor sidebar: they name the pages of
 * `docs/en/`, which are the repository's.
 *
 * @param mode - Vite's mode, which VitePress passes to a configuration function.
 * @returns a new settings object, which the caller may change.
 * @throws Error when the flavor's icon cannot be read.
 * @example
 * templateSiteConfig('production').srcDir // 'en'
 */
export function templateSiteConfig(mode: string): SiteConfig {
  const flavor = siteFlavor(mode)
  console.debug(`[docs] Building the template's configuration, ${flavor} flavor`)
  return {
    base: process.env.DOCS_PAGES === 'true' ? siteBase(identity.repository) : '/',
    title: appDisplayName(flavor),
    description: identity.description,
    head: [['link', { rel: 'icon', type: 'image/svg+xml', href: faviconDataUri(flavor) }]],
    srcDir: 'en',
    markdown: {
      anchor: { slugify: githubAnchor },
      config: (md) => identityPlaceholders(md, identity)
    }
  }
}

/**
 * Merges a repository's settings into the template's, as VitePress's `mergeConfig` does: objects are
 * merged key by key, a list is appended to the template's, any other value replaces it, and an
 * `undefined` or `null` one is ignored. To replace a list, assign it on the result.
 *
 * Unlike `mergeConfig`, a repository's `markdown.config` doesn't replace the template's: both run,
 * the template's first, so that the identity placeholders keep working.
 *
 * @param base - the template's settings, from `templateSiteConfig`.
 * @param repository - the repository's settings.
 * @returns the merged settings; neither argument is changed.
 * @example
 * mergeSiteConfig(templateSiteConfig('production'), { themeConfig: { nav: [] } })
 */
export function mergeSiteConfig(base: SiteConfig, repository: SiteConfig): SiteConfig {
  console.debug("[docs] Merging the repository's configuration into the template's")
  const merged = mergeConfig(base, repository) as SiteConfig
  const baseSetUp = base.markdown?.config
  const repositorySetUp = repository.markdown?.config
  if (baseSetUp && repositorySetUp) {
    merged.markdown = {
      ...merged.markdown,
      config: (md) => {
        baseSetUp(md)
        repositorySetUp(md)
      }
    }
  }
  return merged
}
