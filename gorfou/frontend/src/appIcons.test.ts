/**
 * Tests of the flavors' icon sources, the SVGs of the application folder's `resources/` that
 * `make icons` generates from its `resources/app-icons.toml`: each flavor has one, flattened. The
 * application folder is the one app.identity.json names, whatever its name. Exports nothing.
 */
import { describe, it, expect } from 'vitest'
import identity from '../../../app.identity.json' with { type: 'json' }
import type { AppFlavor } from './appFlavor'

// The application folder: "appFolder", the package name by default.
const folders: { appFolder?: string; packageName: string } = identity
const appFolder = folders.appFolder ?? folders.packageName

/** Each flavor's icon source, inside the application folder's `resources/`. */
const ICON_SOURCES: Record<AppFlavor, string> = {
  release: 'app-icon.svg',
  local: 'app-icon-local.svg',
  dev: 'app-icon-dev.svg'
}

const sources = import.meta.glob<string>('../../../*/resources/*.svg', {
  query: '?raw',
  import: 'default',
  eager: true
})

describe('flavor icon sources', () => {
  // No font is needed to display a flattened SVG, as the documentation favicon requires.
  it.each(Object.entries(ICON_SOURCES))('is a flattened SVG for the %s flavor', (_, file) => {
    const svg = sources[`../../../${appFolder}/resources/${file}`]
    expect(svg).toContain('<svg')
    expect(svg).not.toMatch(/<text[\s>/]/)
  })
})
