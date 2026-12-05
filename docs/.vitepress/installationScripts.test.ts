// @vitest-environment node
/**
 * Tests of the shell scripts of the Installation page: their syntax, that they
 * fail with a message, installing nothing, when there is no release or no
 * matching file, and that they pick the release workflow's file, named as GitHub
 * renames it. `curl` and `uname` are replaced by stubs and `HOME` is a
 * temporary folder: nothing is downloaded or installed. Skipped on Windows.
 * Exports nothing.
 */
import { spawnSync } from 'node:child_process'
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { describe, expect, it } from 'vitest'
import identity from '../../app.identity.json' with { type: 'json' }
import { replaceIdentityPlaceholders } from '../../template/vitepress/identityPlaceholders'

const PAGE = readFileSync(new URL('../en/guide/usage/installation.md', import.meta.url), 'utf8')

/**
 * Extracts the shell script of a section of the Installation page, as the site shows it.
 *
 * @param system - the section's heading.
 * @returns the first `sh` block of the section, placeholders replaced.
 * @throws Error when the section has no `sh` block.
 * @example
 * installScript('Linux') // 'EXECUTABLES_PATH=~/.local/bin\n(...'
 */
function installScript(system: string): string {
  const section = PAGE.split(/^## /m).find((part) => part.startsWith(`${system}\n`))
  const script = section?.match(/^```sh\n([\s\S]*?)^```$/m)?.[1]
  if (!script) throw new Error(`no sh block in the ${system} section`)
  return replaceIdentityPlaceholders(script, identity)
}

/**
 * Runs a script with stubbed `curl` and `uname`, in a temporary home folder.
 *
 * @param script - the script.
 * @param curlStub - the shell commands standing for `curl`.
 * @param machine - what `uname -m` prints.
 * @returns the exit status, both outputs and whether `~/.local/bin` was created.
 * @example
 * run(installScript('Linux'), 'exit 22', 'x86_64').status // 1
 */
function run(script: string, curlStub: string, machine: string) {
  const home = mkdtempSync(join(tmpdir(), 'install-script-'))
  try {
    for (const [name, body] of [
      ['curl', curlStub],
      ['uname', `echo ${machine}`]
    ]) {
      writeFileSync(join(home, name), `#!/bin/sh\n${body}\n`)
      chmodSync(join(home, name), 0o755)
    }
    const result = spawnSync('bash', ['-c', script], {
      encoding: 'utf8',
      env: { HOME: home, PATH: `${home}:${home}/.local/bin:/usr/bin:/bin` }
    })
    return {
      status: result.status,
      stdout: result.stdout,
      stderr: result.stderr,
      installed: existsSync(join(home, '.local'))
    }
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
}

/**
 * Builds a `curl` stub answering with a release holding the given files.
 *
 * @param files - the names of the release's files.
 * @returns the stub's commands.
 * @example
 * releaseWith('a.sig') // 'echo \'{"browser_download_url": "https://..."}\''
 */
function releaseWith(...files: string[]): string {
  return files
    .map((file) => {
      const url = `https://github.com/o/r/releases/download/v1/${file}`
      return `echo '{"browser_download_url": "${url}"}'`
    })
    .join('\n')
}

// The usable file is the one a release holds: Tauri's name, its space turned into a period.
describe.skipIf(process.platform === 'win32').each([
  ['Linux', 'x86_64', 'App_1.0.0_amd64.AppImage.sig', 'My.App_1.0.0_amd64.AppImage'],
  ['macOS', 'arm64', 'App_1.0.0_x64.dmg', 'My.App_1.0.0_universal.dmg'],
  ['macOS', 'x86_64', 'App_1.0.0_aarch64.dmg', 'My.App_1.0.0_universal.dmg']
])('the %s install script on %s', (system, machine, unusableFile, releaseFile) => {
  it('is valid shell', () => {
    const result = spawnSync('bash', ['-n'], { input: installScript(system), encoding: 'utf8' })
    expect(result.stderr).toBe('')
    expect(result.status).toBe(0)
  })

  it('fails clearly when there is no release', () => {
    const result = run(installScript(system), 'exit 22', machine)
    expect(result.status).toBe(1)
    expect(result.stderr).toContain(`No release found for ${identity.repository}`)
    expect(result.installed).toBe(false)
  })

  it('fails clearly when the release has no usable file', () => {
    const result = run(installScript(system), releaseWith(unusableFile), machine)
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('The latest release has no')
    expect(result.installed).toBe(false)
  })

  it("downloads the release's file", () => {
    // The stubbed download writes no file, so the script stops right after announcing it.
    const result = run(installScript(system), releaseWith(unusableFile, releaseFile), machine)
    expect(result.stdout).toContain(
      `Downloading https://github.com/o/r/releases/download/v1/${releaseFile}\n`
    )
  })
})
