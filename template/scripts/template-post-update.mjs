/**
 * The second half of a template update, run by template-update.mjs once it has replaced the
 * template's files, so that these steps are the new version's:
 *
 *   node template/scripts/template-post-update.mjs --root <dir> --from <old> --to <new>
 *
 * It reports the upgrade notes between the two versions (template/UPGRADE_NOTES.md), regenerates
 * the generated files (sync-identity.mjs), records the template files' checksums and says what is
 * left to do. When it fails, template-update.mjs undoes the whole update.
 *
 * This command line is the contract between two versions of the template: the script of the
 * version a repository holds calls that of the version it receives. Keep its name and arguments.
 *
 * Dependency-free on purpose: it must run before `pnpm install`.
 * Exit codes: 0 done, 2 error.
 * Exports `upgradeNotes`.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, realpathSync } from 'node:fs'
import { join, resolve } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { writeChecksums } from './template-checksums.mjs'

const NOTES_FILE = 'template/UPGRADE_NOTES.md'

/**
 * Compares two versions.
 *
 * @param {string} a - a version, vX.Y.Z.
 * @param {string} b - another one.
 * @returns {number} negative when a is older than b, 0 when equal, positive when newer.
 * @example
 * compareVersions('v1.9.0', 'v1.10.0') < 0 // true
 */
function compareVersions(a, b) {
  const [left, right] = [a, b].map((version) => version.slice(1).split('.').map(Number))
  return left[0] - right[0] || left[1] - right[1] || left[2] - right[2]
}

/**
 * Splits a Markdown document into its second level sections, ignoring headings in code blocks.
 *
 * @param {string} text - the document.
 * @returns {{title: string, body: string}[]} each section's title and text, in order.
 * @example
 * sections('## v1.1.0\n\nNote.\n') // [{ title: 'v1.1.0', body: 'Note.' }]
 */
function sections(text) {
  const found = []
  let fence = null
  for (const line of text.split(/\r?\n/)) {
    const marker = /^\s*(`{3,}|~{3,})/.exec(line)?.[1]
    if (marker && !fence) fence = marker
    else if (marker && marker.startsWith(fence)) fence = null
    const title = !fence && /^## +(.*)$/.exec(line)?.[1]
    if (title) found.push({ title: title.trim(), lines: [] })
    else found.at(-1)?.lines.push(line)
  }
  return found.map(({ title, lines }) => ({ title, body: lines.join('\n').trim() }))
}

/**
 * Picks the upgrade notes a repository must read when it goes from one version to a newer one: the
 * sections of the versions after the old one, up to the new one. An "Unreleased" section with text
 * counts too: at a release's tag, it holds notes that were not named after the version.
 *
 * @param {string} text - UPGRADE_NOTES.md of the new version.
 * @param {string} from - the version the repository held, vX.Y.Z.
 * @param {string} to - the version it receives.
 * @returns {{title: string, body: string}[]} the sections, in the file's order; none when `to` is
 * not newer than `from`.
 * @example
 * upgradeNotes('## v1.1.0\n\nNote.\n', 'v1.0.0', 'v1.1.0') // [{ title: 'v1.1.0', body: 'Note.' }]
 */
export function upgradeNotes(text, from, to) {
  if (compareVersions(to, from) <= 0) return []
  return sections(text).filter(({ title, body }) => {
    if (/^unreleased\b/i.test(title)) return body !== ''
    const version = /^v\d+\.\d+\.\d+/.exec(title)?.[0]
    return (
      Boolean(version) && compareVersions(version, from) > 0 && compareVersions(version, to) <= 0
    )
  })
}

/**
 * Prints the upgrade notes between two versions.
 *
 * @param {string} root - the project directory.
 * @param {string} from - the version the repository held.
 * @param {string} to - the version it receives.
 * @returns {void}
 * @throws {Error} when the notes exist and cannot be read.
 * @example
 * reportNotes('/path/to/project', 'v1.0.0', 'v1.1.0')
 */
function reportNotes(root, from, to) {
  const file = join(root, NOTES_FILE)
  if (!existsSync(file)) {
    console.warn(`This version has no ${NOTES_FILE}.`)
    return
  }
  if (compareVersions(to, from) < 0) {
    console.warn(`${to} is older than ${from}: ${NOTES_FILE} does not tell how to go back.`)
    return
  }
  const notes = upgradeNotes(readFileSync(file, 'utf8'), from, to)
  if (notes.length === 0) {
    console.info(`No upgrade notes between ${from} and ${to}.`)
    return
  }
  console.info(`\n=== Upgrade notes from ${from} to ${to}: check these by hand ===`)
  for (const { title, body } of notes) console.info(`\n## ${title}\n\n${body}`)
  console.info(`\n=== End of the upgrade notes (${NOTES_FILE}) ===\n`)
}

/**
 * Reads the command line.
 *
 * @param {string[]} args - the arguments after the script's name.
 * @returns {{root: string, from: string, to: string}} the options.
 * @throws {Error} on an unknown argument or a missing one.
 * @example
 * parseArgs(['--root', '.', '--from', 'v1.0.0', '--to', 'v1.1.0']).to // 'v1.1.0'
 */
function parseArgs(args) {
  const options = {}
  for (let i = 0; i < args.length; i += 2) {
    const name = args[i].replace(/^--/, '')
    if (!['root', 'from', 'to'].includes(name) || !args[i + 1]) {
      throw new Error(`unknown or incomplete argument: ${args[i]}`)
    }
    options[name] = args[i + 1]
  }
  if (!options.root || !options.from || !options.to) {
    throw new Error('--root, --from and --to are required')
  }
  return { ...options, root: resolve(options.root) }
}

/**
 * Finishes an update: notes, generated files, checksums, next steps.
 *
 * @param {string[]} args - the command line arguments.
 * @returns {void}
 * @throws {Error} on a bad argument, a failed generation or when the checksums cannot be written.
 * @example
 * main(['--root', '.', '--from', 'v1.0.0', '--to', 'v1.1.0'])
 */
function main(args) {
  const { root, from, to } = parseArgs(args)
  // First, so that they are shown even when a generation step fails because of what they tell.
  reportNotes(root, from, to)

  console.info('Regenerating the files generated from the template.')
  const sync = spawnSync(
    process.execPath,
    [join(root, 'template/scripts/sync-identity.mjs'), '--root', root],
    { cwd: root, stdio: 'inherit' }
  )
  if (sync.status !== 0) throw new Error('sync-identity failed (see above)')

  writeChecksums(root)

  console.info(
    [
      '',
      `The template is now ${to}. Nothing is committed. Next:`,
      '  1. make install    (pnpm-lock.yaml may need refreshing)',
      '  2. make typecheck  (Cargo.lock may need refreshing)',
      '  3. make tests && make lint-check',
      '  4. Review with git status and git diff, then commit, for instance:',
      `     chore(template): update to ${to}`
    ].join('\n')
  )
}

// Run only as a command, not when imported.
if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main(process.argv.slice(2))
  } catch (error) {
    console.error(`template-post-update: ${error.message}`)
    process.exitCode = 2
  }
}
