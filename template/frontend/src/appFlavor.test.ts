/**
 * Tests of the build flavors: their display names, window titles and icon folders, and the application folder's
 * Tauri configuration (`backend/tauri.app.conf.json` and the flavors' overlays), which must name
 * and draw each flavor as `appFlavor.ts` does. The application folder is the one app.identity.json
 * names, whatever its name. Exports nothing.
 */
import { describe, it, expect } from 'vitest'
import identity from '../../../app.identity.json' with { type: 'json' }
import { appDisplayName, appIconFolder, appWindowTitle, type AppFlavor } from './appFlavor'

/** What the tests read of a Tauri configuration file. */
interface TauriConfig {
  productName?: string
  bundle?: { icon?: string[] }
  [key: string]: unknown
}

const FLAVORS: AppFlavor[] = ['release', 'local', 'dev']
// The application folder: "appFolder", the package name by default.
const folders: { appFolder?: string; packageName: string } = identity
const appFolder = folders.appFolder ?? folders.packageName

// The Tauri configuration files of every folder's backend; the application folder's are picked.
const configs = import.meta.glob<TauriConfig>('../../../*/backend/tauri.*.conf.json', {
  import: 'default',
  eager: true
})
// Only the paths are read: the globbed files are never loaded.
const iconFiles = Object.keys(
  import.meta.glob('../../../*/resources/icons-*/*', { query: '?url' })
).map((file) => file.replace('../../../', ''))

/**
 * Reads a Tauri configuration file of the application folder's backend.
 *
 * @param name - its name, such as `tauri.app.conf.json`.
 * @returns its content.
 * @example
 * appConfig('tauri.dev.conf.json').productName // 'Gorfou - DEV'
 */
function appConfig(name: string): TauriConfig {
  const config = configs[`../../../${appFolder}/backend/${name}`]
  if (!config) throw new Error(`${appFolder}/backend/${name} is missing`)
  return config
}

/**
 * Lists the icons a flavor bundles, as the Tauri project (template/backend/host/) finds them.
 *
 * @param config - the flavor's configuration.
 * @returns the icon paths, relative to the repository's root.
 * @example
 * bundledIcons(appConfig('tauri.app.conf.json'))[0] // 'app/resources/icons-release/32x32.png'
 */
const bundledIcons = (config: TauriConfig): string[] =>
  (config.bundle?.icon ?? []).map((icon) => icon.replace(/^\.\.\/\.\.\/\.\.\//, ''))

const releaseConfig = appConfig('tauri.app.conf.json')

describe('appDisplayName', () => {
  it.each([
    ['release', ''],
    ['local', ' - Local Build'],
    ['dev', ' - DEV']
  ] as const)('suffixes the identity name for the %s flavor', (flavor, suffix) => {
    expect(appDisplayName(flavor)).toBe(`${identity.name}${suffix}`)
  })
})

describe('appWindowTitle', () => {
  it.each([
    ['release', ''],
    ['local', ' - Local Build'],
    ['dev', ' - DEV']
  ] as const)('puts the emoji, when there is one, before the %s name', (flavor, suffix) => {
    expect(appWindowTitle(flavor, { name: 'My App', emoji: '🦊' })).toBe(`🦊 My App${suffix}`)
    expect(appWindowTitle(flavor, { name: 'My App' })).toBe(`My App${suffix}`)
  })

  it.each(FLAVORS)("reads the identity's fields for the %s flavor", (flavor) => {
    const fields: { emoji?: string } & { name: string } = identity
    const prefix = fields.emoji ? `${fields.emoji} ` : ''
    expect(appWindowTitle(flavor)).toBe(`${prefix}${appDisplayName(flavor)}`)
  })
})

describe('appIconFolder', () => {
  it.each(FLAVORS)('names the icon folder of the %s flavor', (flavor) => {
    expect(appIconFolder(flavor)).toBe(`icons-${flavor}`)
  })

  it.each(FLAVORS)('holds every bundled icon file for the %s flavor', (flavor) => {
    const releasePrefix = `${appFolder}/resources/${appIconFolder('release')}/`
    const icons = bundledIcons(releaseConfig)
    expect(icons.length).toBeGreaterThan(0)
    for (const icon of icons) {
      expect(icon.startsWith(releasePrefix)).toBe(true)
      const file = icon.slice(releasePrefix.length)
      expect(iconFiles).toContain(`${appFolder}/resources/${appIconFolder(flavor)}/${file}`)
    }
  })
})

describe("the application's Tauri configuration", () => {
  it('names the release flavor', () => {
    expect(releaseConfig.productName).toBe(appDisplayName('release'))
  })
})

describe.each([['dev'], ['local']] as const)('Tauri config overlay of the %s flavor', (flavor) => {
  const overlay = appConfig(`tauri.${flavor}.conf.json`)

  it('is named like the flavor', () => {
    expect(overlay.productName).toBe(appDisplayName(flavor))
  })

  it("bundles the release icon files from the flavor's folder", () => {
    const releaseFolder = `/${appIconFolder('release')}/`
    expect(bundledIcons(overlay)).toEqual(
      bundledIcons(releaseConfig).map((icon) =>
        icon.replace(releaseFolder, `/${appIconFolder(flavor)}/`)
      )
    )
  })

  // The identifier names the data directory, which all flavors share. The application may add
  // other settings of its own to an overlay.
  it('keeps the identifier and binary name of every flavor', () => {
    expect(overlay).not.toHaveProperty('identifier')
    expect(overlay).not.toHaveProperty('mainBinaryName')
  })
})
