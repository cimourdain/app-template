// @vitest-environment node
/**
 * Tests of the step of .github/workflows/release.yml that says, at the top of the template's release
 * notes, that the attached packages are the example application. Its shell script runs with stand-in
 * `gh` and `jq`: nothing is read from or written to GitHub. Skipped on Windows.
 * Exports nothing.
 */
import { spawnSync } from 'node:child_process'
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { describe, expect, it } from 'vitest'

const WORKFLOW = readFileSync(
  new URL('../../.github/workflows/release.yml', import.meta.url),
  'utf8'
)

/**
 * Extracts the shell script of the step.
 *
 * @returns the script, without the YAML indentation.
 * @throws Error when the workflow has no such step.
 * @example
 * stepScript().startsWith('template=') // true
 */
function stepScript(): string {
  const step = WORKFLOW.split('- name: Say that the packages are the example application')[1]
  const script = step?.match(/^ {8}run: \|\n((?:(?: {10}.*)?\n)+)/m)?.[1]
  if (!script) throw new Error('the release note step has no run block')
  return script.replace(/^ {10}/gm, '')
}

/**
 * Runs the step.
 *
 * @param repository - the repository the workflow runs in.
 * @param body - the release's notes before the step.
 * @returns the exit status and the notes written, undefined when the release was not edited.
 * @example
 * run('acme/app', 'Notes').notes // undefined
 */
function run(repository: string, body: string) {
  const folder = mkdtempSync(join(tmpdir(), 'release-note-'))
  const written = join(folder, 'notes')
  try {
    writeFileSync(join(folder, 'body'), body)
    for (const [name, commands] of [
      ['jq', 'echo acme/template'],
      ['gh', `if [ "$2" = view ]; then cat '${folder}/body'; else cat > '${written}'; fi`]
    ] as const) {
      writeFileSync(join(folder, name), `#!/bin/sh\n${commands}\n`)
      chmodSync(join(folder, name), 0o755)
    }
    const { status } = spawnSync('bash', ['-eo', 'pipefail', '-c', stepScript()], {
      env: { PATH: `${folder}:/usr/bin:/bin`, GH_REPO: repository, TAG: 'v1.2.0' }
    })
    return { status, notes: existsSync(written) ? readFileSync(written, 'utf8') : undefined }
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
}

describe.skipIf(process.platform === 'win32')('release note of the example application', () => {
  it("puts the note above the template's release notes", () => {
    const { status, notes } = run('acme/template', '## 1.2.0\n\n* a change')

    expect(status).toBe(0)
    expect(notes).toMatch(/^> \[!NOTE\]\n> .*\*\*example application\*\*/)
    expect(notes).toContain('(https://acme.github.io/template/gorfou/new-repository.html).')
    expect(notes?.endsWith('\n\n## 1.2.0\n\n* a change\n')).toBe(true)
  })

  it('leaves notes that already say it', () => {
    expect(run('acme/template', 'the **example application**')).toEqual({
      status: 0,
      notes: undefined
    })
  })

  it('does nothing in a repository created from the template', () => {
    expect(run('acme/app', '## 1.2.0')).toEqual({ status: 0, notes: undefined })
  })
})
