// @vitest-environment node
/**
 * Tests of the published documentation site's base path: how it is built from
 * the repository, that only the build for GitHub Pages uses it, that the
 * documentation workflow asks for that build, and that the link the release workflow adds to the
 * release notes is the same address (run with a stub `gh`; skipped on Windows).
 * Exports nothing.
 */
import { spawnSync } from 'node:child_process'
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { afterEach, describe, expect, it, vi } from 'vitest'
import identity from '../../app.identity.json' with { type: 'json' }
import { templateSiteConfig } from './config'
import { siteBase } from './siteBase'

describe('siteBase', () => {
  it.each([
    ['acme/app', '/app/'],
    ['acme/My.App', '/My.App/'],
    ['acme/acme.github.io', '/'],
    ['Acme/acme.GitHub.io', '/'],
    // Another owner's name: an ordinary project site.
    ['acme/other.github.io', '/other.github.io/']
  ])('serves %s under %s', (repository, base) => {
    expect(siteBase(repository)).toBe(base)
  })
})

describe("the documentation site's base", () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it.each(['development', 'production'])('is the root in a local %s run', (mode) => {
    vi.stubEnv('DOCS_PAGES', undefined)
    expect(templateSiteConfig(mode).base).toBe('/')
  })

  it('comes from the repository in the build for GitHub Pages', () => {
    vi.stubEnv('DOCS_PAGES', 'true')
    const config = templateSiteConfig('production')
    expect(config.base).toBe(siteBase(identity.repository))
    // Inlined, so the base can't break its address.
    expect(config.head?.[0]?.[1].href).toMatch(/^data:image\/svg\+xml,/)
  })

  it('is asked for by the documentation workflow, in the release flavor', () => {
    const workflow = readFileSync(
      new URL('../../.github/workflows/template-docs.yml', import.meta.url),
      'utf8'
    )
    expect(workflow).toContain("DOCS_PAGES: 'true'")
    expect(workflow).not.toContain('APP_BUILD')
  })
})

/**
 * Runs the release workflow's step adding the documentation link, with a stub `gh`.
 *
 * @param repository - the GitHub repository, as `owner/repo`.
 * @returns the release notes the step writes.
 * @throws Error when the step is not found in the workflow or fails.
 * @example
 * linkedNotes('acme/app') // 'Changes\n\n📖 Documentation: https://acme.github.io/app/\n'
 */
function linkedNotes(repository: string): string {
  const workflow = readFileSync(
    new URL('../../.github/workflows/template-release.yml', import.meta.url),
    'utf8'
  )
  // The step's block: every following line indented deeper than `run:`, or empty.
  const step = workflow.split('- name: Link the documentation from the release notes')[1]
  const script = step?.match(/^ {8}run: \|\n((?:(?: {10}.*)?\n)+)/m)?.[1]
  if (!script) throw new Error('the documentation link step has no run block')

  const folder = mkdtempSync(join(tmpdir(), 'release-notes-'))
  try {
    // `view` prints the current notes, `edit` saves the new ones.
    const stub = join(folder, 'gh')
    writeFileSync(
      stub,
      '#!/bin/sh\nif [ "$2" = view ]; then echo Changes; else cat > "$NOTES"; fi\n'
    )
    chmodSync(stub, 0o755)
    const notes = join(folder, 'notes')
    const result = spawnSync('bash', ['-c', script.replace(/^ {10}/gm, '')], {
      encoding: 'utf8',
      env: { PATH: `${folder}:/usr/bin:/bin`, REPOSITORY: repository, TAG: 'v1', NOTES: notes }
    })
    if (result.status !== 0) throw new Error(result.stderr)
    return readFileSync(notes, 'utf8')
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
}

describe.skipIf(process.platform === 'win32')("the release notes' documentation link", () => {
  it.each(['acme/app', 'acme/acme.github.io', 'Acme/acme.GitHub.io', 'acme/other.github.io'])(
    'points to where the site of %s is served',
    (repository) => {
      const [owner] = repository.split('/')
      expect(linkedNotes(repository)).toBe(
        `Changes\n\n📖 Documentation: https://${owner}.github.io${siteBase(repository)}\n`
      )
    }
  )
})
