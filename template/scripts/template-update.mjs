/**
 * Brings a version of the template into a repository created from it (`make template-update
 * VERSION=vX.Y.Z`).
 *
 *   node template/scripts/template-update.mjs --version vX.Y.Z
 *   --source <address or path>   the template's git repository, instead of the GitHub repository of
 *                                template/template.json (or the TEMPLATE_SOURCE variable)
 *   --root <dir>                 work on another project directory
 *
 * It replaces template/ and .github/workflows/template-*.yml with the content of the version's tag,
 * then runs the received template-post-update.mjs, which reports the upgrade notes, regenerates the
 * generated files and records the checksums. Nothing is committed.
 *
 * It changes nothing when the version is invalid, the working tree holds uncommitted changes, a
 * template file was edited, the download fails or the downloaded tree is refused; and it undoes its
 * changes when a later step fails. No file outside the template's is ever deleted. Ignored files in
 * template/, such as build output, are left as they are.
 *
 * The download is read as git objects, never checked out: no hook, filter or line ending conversion
 * applies, and nothing of it runs before it has replaced the files.
 *
 * This script replaces itself: Node has loaded it, and its imports, before the first change.
 *
 * Dependency-free on purpose: it must run before `pnpm install`. It needs git.
 * Exit codes: 0 updated, 2 refused or failed.
 * Exports nothing: it is run, not imported.
 */
import { spawnSync } from 'node:child_process'
import {
  chmodSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmdirSync,
  rmSync,
  unlinkSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import {
  checkChecksums,
  CHECKSUMS_FILE,
  describeDifferences,
  git,
  isOwned,
  isTemplateRepository,
  readTemplate,
  redact,
  splitNul
} from './template-checksums.mjs'

const POST_UPDATE = 'template/scripts/template-post-update.mjs'
// A version without one of these is not one this command can bring: it would break the repository,
// or leave it without the update command.
const REQUIRED_FILES = [
  'template/template.json',
  'template/template.mk',
  'template/scripts/template-update.mjs',
  POST_UPDATE
]
const FILE_MODES = ['100644', '100755']
// What Windows can't name, what would be read as another path, and control characters.
const FORBIDDEN_CHARACTERS = /[\\<>:"|?*\p{Cc}�]/u
const USAGE = 'make template-update VERSION=vX.Y.Z'

/**
 * Reads the command line.
 *
 * @param {string[]} args - the arguments after the script's name.
 * @returns {{root: string, version: string, source: string}} the options; `source` is empty when
 * neither --source nor TEMPLATE_SOURCE gives one.
 * @throws {Error} on an unknown or incomplete argument, or a version that is not vX.Y.Z.
 * @example
 * parseArgs(['--version', 'v1.1.0']).version // 'v1.1.0'
 */
function parseArgs(args) {
  const options = {
    root: resolve(dirname(fileURLToPath(import.meta.url)), '../..'),
    version: '',
    source: process.env.TEMPLATE_SOURCE ?? ''
  }
  for (let i = 0; i < args.length; i += 2) {
    const value = args[i + 1]
    if (args[i] === '--version' && value !== undefined) options.version = value
    else if (args[i] === '--source' && value) options.source = value
    else if (args[i] === '--root' && value) options.root = resolve(value)
    else throw new Error(`unknown or incomplete argument: ${args[i]}`)
  }
  if (!/^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(options.version)) {
    const given =
      options.version === '' ? 'no version given' : `invalid version "${options.version}"`
    throw new Error(`${given}: run ${USAGE}, with a release of the template`)
  }
  return options
}

/**
 * Refuses to go on unless the project is the root of a git working tree, with nothing uncommitted
 * that the update could overwrite or mix with: no change to a tracked file, and no untracked file
 * among the template's.
 *
 * @param {string} root - the project directory.
 * @returns {void}
 * @throws {Error} naming the files, or when the project is not the root of a git repository.
 * @example
 * checkClean('/path/to/project')
 */
function checkClean(root) {
  if (git(root, ['rev-parse', '--show-prefix']).toString().trim() !== '') {
    throw new Error(`${root} is not the root of its git repository`)
  }
  const status = splitNul(
    git(root, ['status', '--porcelain=v1', '-z', '--untracked-files=all', '--no-renames'])
  )
  // Each entry is two status letters, a space and the path.
  const blocking = status.filter((entry) => !entry.startsWith('??') || isOwned(entry.slice(3)))
  if (blocking.length > 0) {
    throw new Error(
      `uncommitted changes: commit, stash or remove them first.\n  ${blocking.join('\n  ')}`
    )
  }
  console.debug('[template] No uncommitted change')
}

/**
 * Refuses to go on when a template file was edited, removed or added since the last update.
 *
 * @param {string} root - the project directory.
 * @returns {void}
 * @throws {Error} listing those files.
 * @example
 * checkLocalEdits('/path/to/project')
 */
function checkLocalEdits(root) {
  const result = checkChecksums(root)
  if (result === null) {
    console.warn(
      `No ${CHECKSUMS_FILE}: committed edits of template files can't be detected, and the update ` +
        'replaces them. Check the diff before committing.'
    )
    return
  }
  const lines = describeDifferences(result)
  if (lines.length > 0) {
    throw new Error(
      `template files were edited locally, and an update would lose the edits:\n${lines.join('\n')}\n` +
        'Undo them first (see git log for each file).'
    )
  }
  console.info('[template] No template file was edited locally')
}

/**
 * Tells why a path of the downloaded tree must not be written, if so.
 *
 * @param {string} path - the file's path, with forward slashes.
 * @returns {boolean} whether it could escape its folder, name git's own files or installed
 * packages, or can't be named on every system.
 * @example
 * isUnsafePath('template/../src/a') // true
 */
const isUnsafePath = (path) =>
  path
    .split('/')
    .some(
      (part) =>
        part === '' ||
        part.endsWith('.') ||
        part.endsWith(' ') ||
        /^(\.git|git~\d+|node_modules)$/i.test(part) ||
        FORBIDDEN_CHARACTERS.test(part)
    )

/**
 * Keeps the template's files of a tree, refusing anything that could write elsewhere.
 *
 * @param {{mode: string, oid: string, path: string}[]} entries - every file of the tree.
 * @returns {{mode: string, oid: string, path: string}[]} the template's files.
 * @throws {Error} on a link or submodule, an unsafe path, two paths differing only by case, or
 * something other than a folder where the template's folders are.
 * @example
 * selectFiles([{ mode: '100644', oid: 'ab', path: 'src/a' }]) // []
 */
function selectFiles(entries) {
  const names = new Map()
  const selected = []
  for (const entry of entries) {
    const { mode, path } = entry
    if (['template', '.github', '.github/workflows'].includes(path.toLowerCase())) {
      throw new Error(`refused: "${path}" is not a folder in the downloaded version`)
    }
    if (!isOwned(path)) continue
    if (path.toLowerCase() === CHECKSUMS_FILE) {
      console.warn(`[template] Ignoring the downloaded ${path}: checksums are recorded locally`)
      continue
    }
    if (isUnsafePath(path)) {
      throw new Error(`refused: unsafe path ${JSON.stringify(path)} in the downloaded version`)
    }
    if (!FILE_MODES.includes(mode)) {
      throw new Error(`refused: "${path}" is a symbolic link or a submodule, not a file`)
    }
    // A case-insensitive file system would merge names that differ only by case.
    const parts = path.split('/')
    for (let length = 1; length <= parts.length; length += 1) {
      const name = parts.slice(0, length).join('/')
      const known = names.get(name.toLowerCase()) ?? name
      if (known !== name) throw new Error(`refused: "${known}" and "${name}" differ only by case`)
      names.set(name.toLowerCase(), name)
    }
    selected.push(entry)
  }
  return selected
}

/**
 * Downloads the template's files of a version, into memory.
 *
 * @param {string} source - the git repository's address or path.
 * @param {string} version - the tag, vX.Y.Z.
 * @returns {{mode: string, oid: string, path: string, content: Buffer}[]} the files.
 * @throws {Error} when the tag cannot be fetched or its tree is refused.
 * @example
 * download('https://github.com/acme/template.git', 'v1.1.0')
 */
function download(source, version) {
  console.info(`[template] Downloading ${version} from ${redact(source)}`)
  // A bare repository with no hooks: the objects are read from it, nothing is checked out.
  const directory = mkdtempSync(join(tmpdir(), 'template-update-'))
  try {
    git(directory, ['init', '--bare', '--quiet', '--template=', '.'])
    // Named explicitly: git's safe.bareRepository setting may forbid finding it by itself.
    const bare = '--git-dir=.'
    git(directory, [
      bare,
      '-c',
      'fetch.fsckObjects=true',
      'fetch',
      '--quiet',
      '--depth=1',
      '--no-tags',
      '--no-recurse-submodules',
      '--',
      source,
      `refs/tags/${version}`
    ])
    const entries = splitNul(
      git(directory, [bare, 'ls-tree', '-r', '-z', '--full-tree', 'FETCH_HEAD^{commit}'])
    ).map((entry) => {
      const tab = entry.indexOf('\t')
      const [mode, , oid] = entry.slice(0, tab).split(' ')
      return { mode, oid, path: entry.slice(tab + 1) }
    })
    const files = selectFiles(entries)
    console.debug(`[template] Reading ${files.length} files`)
    const objects = git(directory, [bare, 'cat-file', '--batch'], {
      input: files.map(({ oid }) => `${oid}\n`).join('')
    })
    // Each object is "<oid> blob <size>", a newline, its content and another newline.
    let offset = 0
    return files.map((file) => {
      const end = objects.indexOf('\n', offset)
      const size = Number(objects.subarray(offset, end).toString().split(' ')[2])
      if (!Number.isInteger(size)) throw new Error(`cannot read ${file.path} of ${version}`)
      const content = objects.subarray(end + 1, end + 1 + size)
      offset = end + size + 2
      return { ...file, content }
    })
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
}

/**
 * Checks that the downloaded files are a template version this command can bring, and makes
 * template.json record the version asked for.
 *
 * @param {{mode: string, oid: string, path: string, content: Buffer}[]} files - the files.
 * @param {string} version - the version asked for.
 * @returns {{mode: string, oid: string, path: string, content: Buffer}[]} the files to write.
 * @throws {Error} when a required file is missing or template.json is not valid.
 * @example
 * checkVersion(download(source, 'v1.1.0'), 'v1.1.0')
 */
function checkVersion(files, version) {
  const paths = new Set(files.map(({ path }) => path))
  const missing = REQUIRED_FILES.filter((path) => !paths.has(path))
  if (missing.length > 0) {
    throw new Error(
      `${version} can't be brought by this command, it has no ${missing.join(', ')}. ` +
        'Versions older than the template updates have none.'
    )
  }
  return files.map((file) => {
    if (file.path !== 'template/template.json') return file
    let data
    try {
      data = JSON.parse(file.content.toString('utf8'))
    } catch (error) {
      throw new Error(`template/template.json of ${version} is not valid JSON: ${error.message}`)
    }
    if (!/^[A-Za-z0-9][A-Za-z0-9-]*\/[A-Za-z0-9._-]+$/.test(data?.repository)) {
      throw new Error(`template/template.json of ${version} names no repository`)
    }
    if (data.version === version) return file
    console.warn(`[template] The tag ${version} records ${data.version}: recording ${version}`)
    const content = Buffer.from(`${JSON.stringify({ ...data, version }, null, 2)}\n`)
    // No object has this content: it is always written.
    return { ...file, oid: '', content }
  })
}

/**
 * Compares the downloaded files with those git tracks in the project.
 *
 * @param {string} root - the project directory, with no uncommitted change.
 * @param {{mode: string, oid: string, path: string, content: Buffer}[]} files - the new files.
 * @returns {{added: object[], changed: object[], removed: string[]}} the files to create, those to
 * overwrite (each with `wasExecutable`) and the paths to delete.
 * @throws {Error} when git fails or the project tracks a link or a submodule among the template's
 * files.
 * @example
 * planChanges('/path/to/project', files).removed // ['template/old.mjs']
 */
function planChanges(root, files) {
  const tracked = new Map()
  const listed = git(root, ['ls-files', '-s', '-z', '--', 'template', '.github/workflows'])
  for (const entry of splitNul(listed)) {
    const tab = entry.indexOf('\t')
    const [mode, oid] = entry.slice(0, tab).split(' ')
    const path = entry.slice(tab + 1)
    if (!isOwned(path)) continue
    // Neither could be put back by undoing a failed update.
    if (!FILE_MODES.includes(mode)) {
      throw new Error(`${path} is a symbolic link or a submodule: remove it first`)
    }
    tracked.set(path, { mode, oid })
  }
  const added = []
  const changed = []
  for (const file of files) {
    const current = tracked.get(file.path)
    if (!current) added.push(file)
    else if (current.oid !== file.oid || current.mode !== file.mode) {
      changed.push({ ...file, wasExecutable: current.mode === '100755' })
    }
  }
  const kept = new Set(files.map(({ path }) => path))
  const removed = [...tracked.keys()].filter((path) => !kept.has(path) && path !== CHECKSUMS_FILE)
  console.debug(
    `[template] ${added.length} files to add, ${changed.length} to change, ${removed.length} to remove`
  )
  return { added, changed, removed }
}

/**
 * Reads what is at a path, without following a link.
 *
 * @param {string} path - the path.
 * @returns {import('node:fs').Stats | undefined} its description; undefined when nothing is there.
 * @throws {Error} when it cannot be read.
 * @example
 * statOf('/path/to/project/template')?.isDirectory() // true
 */
function statOf(path) {
  try {
    return lstatSync(path)
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return undefined
    throw error
  }
}

/**
 * Lists the files under a folder, links not followed.
 *
 * @param {string} root - the project directory.
 * @param {string} folder - the folder's path from it.
 * @returns {string[]} the paths of the files and links, from the project's root.
 * @throws {Error} when a folder cannot be read.
 * @example
 * filesUnder('/path/to/project', 'template/config')
 */
const filesUnder = (root, folder) =>
  readdirSync(join(root, folder), { withFileTypes: true }).flatMap((entry) => {
    const path = `${folder}/${entry.name}`
    return entry.isDirectory() ? filesUnder(root, path) : [path]
  })

/**
 * Refuses, before any change, what would make writing fail, write outside the template's folders or
 * destroy a file git does not hold: a new file git would ignore, a link on the way, or a file or
 * folder in the way.
 *
 * @param {string} root - the project directory.
 * @param {{added: object[], changed: object[], removed: string[]}} plan - the changes.
 * @returns {void}
 * @throws {Error} naming what is in the way.
 * @example
 * checkTargets('/path/to/project', plan)
 */
function checkTargets(root, { added, changed, removed }) {
  const created = [...added.map(({ path }) => path), CHECKSUMS_FILE]
  console.debug('[template] Checking that nothing is in the way')
  const leaving = new Set(removed)
  const written = [...created, ...changed.map(({ path }) => path)]
  for (const path of [...written, ...removed]) {
    const parts = path.split('/')
    for (let length = 1; length < parts.length; length += 1) {
      const parent = parts.slice(0, length).join('/')
      const stats = statOf(join(root, parent))
      if (stats?.isSymbolicLink()) throw new Error(`${parent} is a symbolic link: remove it first`)
      if (stats && !stats.isDirectory() && !leaving.has(parent)) {
        throw new Error(`${parent} is a file where a folder is needed: remove it first`)
      }
    }
  }
  // Exit code 1 means that none is ignored.
  const ignored = splitNul(
    git(root, ['check-ignore', '-z', '--stdin'], {
      input: `${created.join('\0')}\0`,
      statuses: [0, 1]
    })
  )
  if (ignored.length > 0) {
    throw new Error(
      `git ignores files the update must add, so they could not be committed. Change the ignore ` +
        `rules first (git check-ignore -v <file>):\n  ${ignored.join('\n  ')}`
    )
  }
  for (const path of written) {
    if (!statOf(join(root, path))?.isDirectory()) continue
    const kept = filesUnder(root, path).filter((file) => !leaving.has(file))
    if (kept.length > 0) {
      throw new Error(
        `${path} becomes a file, but its folder holds other files:\n  ${kept.join('\n  ')}`
      )
    }
  }
}

/**
 * Removes the folders of the template that a removal left empty.
 *
 * @param {string} root - the project directory.
 * @param {string} path - the removed file's path.
 * @returns {void}
 * @throws {Error} when a folder cannot be read or removed.
 * @example
 * pruneFolders('/path/to/project', 'template/old/script.mjs')
 */
function pruneFolders(root, path) {
  let folder = path.slice(0, path.lastIndexOf('/'))
  while (folder.startsWith('template/')) {
    const full = join(root, folder)
    if (!statOf(full)?.isDirectory() || readdirSync(full).length > 0) return
    rmdirSync(full)
    console.debug(`[template] Removed the empty folder ${folder}`)
    folder = folder.slice(0, folder.lastIndexOf('/'))
  }
}

/**
 * Keeps what the update is about to change, to put it back if a step fails.
 *
 * @param {string} root - the project directory.
 * @param {{added: object[], changed: object[], removed: string[]}} plan - the changes.
 * @returns {Map<string, {content: Buffer, mode: number} | null>} the file at each path, null when
 * there is none yet.
 * @throws {Error} when a file cannot be read.
 * @example
 * takeBackup('/path/to/project', plan).get('template/template.mk').content
 */
function takeBackup(root, { added, changed, removed }) {
  console.debug('[template] Keeping the current files, to undo a failed update')
  const backup = new Map(added.map(({ path }) => [path, null]))
  for (const path of [...removed, ...changed.map((file) => file.path), CHECKSUMS_FILE]) {
    const stats = statOf(join(root, path))
    const held = stats?.isFile()
    backup.set(path, held ? { content: readFileSync(join(root, path)), mode: stats.mode } : null)
  }
  return backup
}

/**
 * Deletes and writes the template's files.
 *
 * @param {string} root - the project directory.
 * @param {{added: object[], changed: object[], removed: string[]}} plan - the changes.
 * @returns {void}
 * @throws {Error} when a file cannot be written or deleted.
 * @example
 * applyChanges('/path/to/project', plan)
 */
function applyChanges(root, { added, changed, removed }) {
  // Removals first: a file may become a folder, or change only the case of its name.
  for (const path of removed) {
    console.debug(`[template] Removing ${path}`)
    rmSync(join(root, path), { force: true })
    pruneFolders(root, path)
  }
  for (const { path, content, mode, wasExecutable } of [...added, ...changed]) {
    console.debug(`[template] Writing ${path}`)
    const file = join(root, path)
    mkdirSync(dirname(file), { recursive: true })
    // A folder the removals emptied, but for empty folders.
    if (statOf(file)?.isDirectory()) rmSync(file, { recursive: true })
    writeFileSync(file, content)
    if (mode === '100755') chmodSync(file, 0o755)
    else if (wasExecutable) chmodSync(file, 0o644)
  }
}

/**
 * Puts the project back as it was: the template's files from the backup, then, from git, the other
 * tracked files the generation steps changed. Files they created outside the template's are kept,
 * and named.
 *
 * @param {string} root - the project directory.
 * @param {Map<string, {content: Buffer, mode: number} | null>} backup - what takeBackup kept.
 * @returns {boolean} whether everything was put back; the failures are printed.
 * @example
 * rollBack('/path/to/project', backup) // true
 */
function rollBack(root, backup) {
  console.warn('[template] Undoing the update')
  const failures = []
  /**
   * Runs one step of the rollback, so that a failure doesn't stop the others.
   *
   * @param {string} what - what the step puts back, for the report.
   * @param {() => void} step - the step.
   * @returns {void}
   * @example
   * attempt('template/a', () => rmSync('template/a'))
   */
  const attempt = (what, step) => {
    try {
      step()
    } catch (error) {
      failures.push(`  - ${what}: ${error.message}`)
    }
  }
  // New files and their folders go first: one may be where a former file was.
  for (const [path, held] of backup) {
    if (held) continue
    attempt(path, () => {
      const stats = statOf(join(root, path))
      if (!stats || stats.isDirectory()) return
      unlinkSync(join(root, path))
      pruneFolders(root, path)
    })
  }
  for (const [path, held] of backup) {
    if (!held) continue
    attempt(path, () => {
      mkdirSync(dirname(join(root, path)), { recursive: true })
      writeFileSync(join(root, path), held.content)
      chmodSync(join(root, path), held.mode & 0o777)
    })
  }
  attempt('the generated files', () => {
    const modified = splitNul(git(root, ['diff', '--name-only', '-z'])).filter(
      (path) => !isOwned(path)
    )
    if (modified.length > 0) git(root, ['--literal-pathspecs', 'checkout', '--', ...modified])
    const untracked = splitNul(git(root, ['ls-files', '-z', '--others', '--exclude-standard']))
    for (const path of untracked) {
      if (!isOwned(path)) {
        console.warn(`[template] Left untracked, check whether the update made it: ${path}`)
      } else if (failures.length === 0) {
        // There was no untracked template file before the update. After a failure, the ignore rules
        // may not be back, and build output would pass for the update's files.
        rmSync(join(root, path), { force: true })
      }
    }
  })
  if (failures.length > 0) {
    console.error(
      `[template] Could not undo everything. Restore with git (git status, git restore):\n${failures.join('\n')}`
    )
  }
  return failures.length === 0
}

/**
 * Replaces the template's files, then runs the received version's finishing steps. Everything is
 * undone when either fails. Interruption signals are ignored meanwhile, so that they don't leave
 * half an update; one that stops the finishing steps undoes it.
 *
 * @param {string} root - the project directory.
 * @param {{added: object[], changed: object[], removed: string[]}} plan - the changes.
 * @param {string} from - the version the project held.
 * @param {string} to - the version it receives.
 * @returns {void}
 * @throws {Error} when a step fails, saying whether the project was put back.
 * @example
 * install('/path/to/project', plan, 'v1.0.0', 'v1.1.0')
 */
function install(root, plan, from, to) {
  const backup = takeBackup(root, plan)
  const signals = ['SIGINT', 'SIGTERM', 'SIGHUP']
  /**
   * Ignores an interruption while files are being replaced.
   *
   * @returns {void}
   * @example
   * process.on('SIGINT', hold)
   */
  const hold = () => console.warn('[template] Interruption ignored while updating')
  for (const signal of signals) process.on(signal, hold)
  try {
    applyChanges(root, plan)
    const list = [
      ...plan.added.map(({ path }) => `  - added: ${path}`),
      ...plan.changed.map(({ path }) => `  - changed: ${path}`),
      ...plan.removed.map((path) => `  - removed: ${path}`)
    ]
    console.info(
      list.length === 0
        ? "[template] The template's files were already the same."
        : `[template] Replaced the template's files:\n${list.join('\n')}`
    )
    // A new process: it runs the files just written.
    const result = spawnSync(
      process.execPath,
      [join(root, POST_UPDATE), '--root', root, '--from', from, '--to', to],
      { cwd: root, stdio: 'inherit' }
    )
    if (result.status !== 0) {
      throw new Error(`the finishing steps of ${to} failed (see above)`)
    }
  } catch (error) {
    const undone = rollBack(root, backup)
    throw new Error(
      `${error.message}. ${undone ? 'Nothing was changed.' : 'The update was only partly undone.'}`
    )
  } finally {
    for (const signal of signals) process.removeListener(signal, hold)
  }
}

/**
 * Updates the template of a project.
 *
 * @param {string[]} args - the command line arguments.
 * @returns {void}
 * @throws {Error} when the update is refused or fails; the project is then left as it was.
 * @example
 * main(['--version', 'v1.1.0'])
 */
function main(args) {
  const { root, version, source } = parseArgs(args)
  const current = readTemplate(root)
  if (isTemplateRepository(root)) {
    throw new Error(
      `this is the template's own repository (app.identity.json names ${current.repository}): ` +
        'only a repository created from it is updated'
    )
  }
  console.info(`[template] Updating the template from ${current.version} to ${version}`)
  checkClean(root)
  checkLocalEdits(root)
  const address = source || `https://github.com/${current.repository}.git`
  // git runs in a temporary folder: a relative path must be resolved here.
  const files = checkVersion(
    download(existsSync(address) ? resolve(address) : address, version),
    version
  )
  const plan = planChanges(root, files)
  checkTargets(root, plan)
  install(root, plan, current.version, version)
}

try {
  main(process.argv.slice(2))
} catch (error) {
  console.error(`template-update: ${error.message}`)
  process.exitCode = 2
}
