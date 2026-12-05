/**
 * Tests of the step of .github/workflows/template-release.yml that finds, on a re-run, the release
 * an earlier attempt created. The step's shell script runs with a stand-in `gh`; skipped on
 * Windows.
 *
 * Content: a runner of that step, and its found, not found and tag without release cases.
 * Exports nothing.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

const options = { skip: process.platform === 'win32' }

/**
 * Runs the recovery step.
 *
 * @param {string} tag - the tag the stand-in `gh api` finds on the commit, '' for none.
 * @param {number} [viewStatus] - the exit status of the stand-in `gh release view`.
 * @returns {{status: number, output: string}} the step's exit status and its job outputs.
 * @throws {Error} when the workflow has no such step.
 * @example
 * recover('v1.0.0').output // 'release_created=true\\ntag_name=v1.0.0\\n'
 */
function recover(tag, viewStatus = 0) {
  const workflow = readFileSync(
    new URL('../../.github/workflows/template-release.yml', import.meta.url),
    'utf8'
  )
  const step = workflow.split('- name: Find the release an earlier attempt created')[1]
  // The step's block: every following line indented deeper than `run:`.
  const script = step?.match(/^ {8}run: \|\n((?:(?: {10}.*)?\n)+)/m)?.[1]
  if (!script) throw new Error('the recovery step has no run block')

  const folder = mkdtempSync(join(tmpdir(), 'release-recovery-'))
  try {
    const stub = join(folder, 'gh')
    writeFileSync(
      stub,
      `#!/bin/sh\nif [ "$1" = api ]; then printf '%s' '${tag}'; else exit ${viewStatus}; fi\n`
    )
    chmodSync(stub, 0o755)
    const output = join(folder, 'output')
    writeFileSync(output, '')
    const { status } = spawnSync('bash', ['-c', script.replace(/^ {10}/gm, '')], {
      env: {
        PATH: `${folder}:/usr/bin:/bin`,
        GH_REPO: 'acme/app',
        GITHUB_SHA: 'abc',
        GITHUB_OUTPUT: output
      }
    })
    return { status, output: readFileSync(output, 'utf8') }
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
}

test('reports the release tagged on the commit', options, () => {
  assert.deepEqual(recover('v1.0.0'), {
    status: 0,
    output: 'release_created=true\ntag_name=v1.0.0\n'
  })
})

test('reports nothing when the commit has no release tag', options, () => {
  assert.deepEqual(recover(''), { status: 0, output: '' })
})

test('fails on a tag without a release', options, () => {
  const result = recover('v1.0.0', 1)
  assert.notEqual(result.status, 0)
  assert.equal(result.output, '')
})
