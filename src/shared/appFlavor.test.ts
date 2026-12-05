import { describe, it, expect } from 'vitest'
import identity from '../../app.identity.json' with { type: 'json' }
import tauriConfig from '../../src-tauri/tauri.conf.json' with { type: 'json' }
import devConfig from '../../src-tauri/tauri.dev.conf.json' with { type: 'json' }
import localConfig from '../../src-tauri/tauri.local.conf.json' with { type: 'json' }
import { appDisplayName, appIconFolder, type AppFlavor } from './appFlavor'

const FLAVORS: AppFlavor[] = ['release', 'local', 'dev']

// Only the paths are read: the globbed files are never loaded.
const iconFiles = Object.keys(import.meta.glob('../../src-tauri/icons-*/*', { query: '?url' }))

describe('appDisplayName', () => {
  it.each([
    ['release', ''],
    ['local', ' - Local Build'],
    ['dev', ' - DEV']
  ] as const)('suffixes the identity name for the %s flavor', (flavor, suffix) => {
    expect(appDisplayName(flavor)).toBe(`${identity.name}${suffix}`)
  })
})

describe('appIconFolder', () => {
  it.each(FLAVORS)('names the icon folder of the %s flavor', (flavor) => {
    expect(appIconFolder(flavor)).toBe(`icons-${flavor}`)
  })

  it.each(FLAVORS)('holds every bundled icon file for the %s flavor', (flavor) => {
    const releasePrefix = `${appIconFolder('release')}/`
    for (const icon of tauriConfig.bundle.icon) {
      expect(icon.startsWith(releasePrefix)).toBe(true)
      const file = icon.slice(releasePrefix.length)
      expect(iconFiles).toContain(`../../src-tauri/${appIconFolder(flavor)}/${file}`)
    }
  })
})

describe.each([
  ['dev', devConfig],
  ['local', localConfig]
] as const)('Tauri config overlay of the %s flavor', (flavor, overlay) => {
  it('is named like the flavor', () => {
    expect(overlay.productName).toBe(appDisplayName(flavor))
  })

  it("bundles the release icon files from the flavor's folder", () => {
    const releaseFolder = appIconFolder('release')
    expect(overlay.bundle.icon).toEqual(
      tauriConfig.bundle.icon.map((icon) => icon.replace(releaseFolder, appIconFolder(flavor)))
    )
  })

  // The identifier names the data directory, which all flavors share.
  it('overrides nothing but the name and the icons', () => {
    expect(Object.keys(overlay).sort()).toEqual(['$schema', 'bundle', 'productName'])
    expect(Object.keys(overlay.bundle)).toEqual(['icon'])
  })
})
