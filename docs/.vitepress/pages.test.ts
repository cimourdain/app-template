// @vitest-environment node
/**
 * Tests of the repository's pages: those that must not type an identity value a second time, but
 * use its placeholder. Exports nothing.
 */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import identity from '../../app.identity.json' with { type: 'json' }

describe('the documentation pages', () => {
  it.each(['installation', 'quickstart', 'features/home'])('has no typed identity value in %s.md', (page) => {
    const source = readFileSync(new URL(`../en/guide/usage/${page}.md`, import.meta.url), 'utf8')
    for (const value of [identity.name, identity.packageName, identity.repository]) {
      expect(source).not.toContain(value)
    }
  })
})
