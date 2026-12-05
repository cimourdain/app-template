/**
 * Tests of the flavors' icon sources, the SVGs of `resources/` that `make icons` generates from
 * `resources/app-icons.toml`: each flavor has one, flattened. Exports nothing.
 */
import { describe, it, expect } from 'vitest'
import type { AppFlavor } from './appFlavor'

/** Each flavor's icon source, inside `resources/`. */
const ICON_SOURCES: Record<AppFlavor, string> = {
  release: 'app-icon.svg',
  local: 'app-icon-local.svg',
  dev: 'app-icon-dev.svg'
}

const sources = import.meta.glob<string>('../../resources/*.svg', {
  query: '?raw',
  import: 'default',
  eager: true
})

describe('flavor icon sources', () => {
  // No font is needed to display a flattened SVG, as the documentation favicon requires.
  it.each(Object.entries(ICON_SOURCES))('is a flattened SVG for the %s flavor', (_, file) => {
    const svg = sources[`../../resources/${file}`]
    expect(svg).toContain('<svg')
    expect(svg).not.toMatch(/<text[\s>/]/)
  })
})
