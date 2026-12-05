/**
 * Tests of the template update (template-update.mjs and template-post-update.mjs), on temporary
 * git repositories: a template with tagged versions and a project created from it, with no network.
 *
 * Content: the versions the template releases, the successful update, the refusals, which must
 * change nothing, the undoing of a failed update, and the upgrade notes. Run with
 * `pnpm test:scripts`; the cases needing links or make are skipped on Windows. Exports nothing.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync, symlinkSync } from 'node:fs'
import { join, relative } from 'node:path'
import process from 'node:process'
import { afterEach, test } from 'node:test'
import { checkChecksums, CHECKSUMS_FILE } from './template-checksums.mjs'
import {
  commit,
  createProject,
  createTemplate,
  git,
  read,
  release,
  removeTemporaryDirectories,
  runScript,
  scriptSource,
  temporaryDirectory,
  write
} from './template-fixtures.mjs'
import { upgradeNotes } from './template-post-update.mjs'

afterEach(removeTemporaryDirectories)

const unix = { skip: process.platform === 'win32' }
const CLEAN = { differing: [], missing: [], added: [] }
const POST_UPDATE = 'gorfou/scripts/template-post-update.mjs'

const NOTES = `# Upgrade notes

## Unreleased

## v1.1.0

Grant the new permission.

## v1.0.0

The first version.
`

/**
 * Releases v1.1.0: files added, changed and removed, the update scripts themselves included, with
 * a new generation step.
 *
 * @param {string} template - the template's repository.
 * @returns {void}
 * @throws {Error} when a file or git fails.
 * @example
 * releaseNext(createTemplate())
 */
function releaseNext(template) {
  const postUpdate = scriptSource('template-post-update.mjs').replace(
    '  writeChecksums(root)',
    "  console.info('Running the generation step of v1.1.0')\n  writeChecksums(root)"
  )
  assert.match(postUpdate, /step of v1\.1\.0/)
  release(template, 'v1.1.0', {
    [POST_UPDATE]: postUpdate,
    'gorfou/scripts/template-update.mjs': `${scriptSource('template-update.mjs')}// v1.1.0\n`,
    'gorfou/config/release-please.base.json':
      '{ "packages": { ".": { "release-type": "simple" } } }\n',
    'gorfou/config/old.json': null,
    'gorfou/new/tool.mjs': '// new\n',
    'gorfou/UPGRADE_NOTES.md': NOTES,
    '.github/workflows/template-old.yml': null,
    '.github/workflows/template-new.yml': 'name: New\n'
  })
}

/**
 * Makes a template with v1.0.0 and v1.1.0, and a project at v1.0.0.
 *
 * @returns {{template: string, project: string}} their paths.
 * @throws {Error} when a file or git fails.
 * @example
 * const { template, project } = setUp()
 */
function setUp() {
  const template = createTemplate()
  const project = createProject(template)
  releaseNext(template)
  return { template, project }
}

/**
 * Runs the project's update.
 *
 * @param {string} project - the project.
 * @param {string} template - the source.
 * @param {string} [version] - the version asked for.
 * @returns {{status: number, output: string}} the exit code and output.
 * @example
 * update(project, template, 'v1.1.0')
 */
const update = (project, template, version = 'v1.1.0') =>
  runScript(project, 'template-update.mjs', '--version', version, '--source', template)

/**
 * Checks that an update is refused, saying why, and leaves the project as it was.
 *
 * @param {string} project - the project.
 * @param {string} template - the source.
 * @param {RegExp} reason - what the message must say.
 * @param {string} [version] - the version asked for.
 * @returns {void}
 * @example
 * refused(project, template, /uncommitted/)
 */
function refused(project, template, reason, version) {
  const before = git(project, 'status', '--porcelain', '--untracked-files=all')
  const diff = git(project, 'diff', 'HEAD')
  const result = update(project, template, version)
  assert.equal(result.status, 2, result.output)
  assert.match(result.output, reason)
  assert.equal(git(project, 'status', '--porcelain', '--untracked-files=all'), before)
  assert.equal(git(project, 'diff', 'HEAD'), diff)
}

test("replaces the template's files and nothing of the project's", () => {
  const { template, project } = setUp()
  const head = git(project, 'rev-parse', 'HEAD')
  const result = update(project, template)
  assert.equal(result.status, 0, result.output)

  assert.equal(read(project, 'gorfou/new/tool.mjs'), '// new\n')
  assert.equal(read(project, '.github/workflows/template-new.yml'), 'name: New\n')
  assert.equal(read(project, 'gorfou/config/old.json'), null)
  assert.equal(read(project, '.github/workflows/template-old.yml'), null)
  assert.match(read(project, 'gorfou/scripts/template-update.mjs'), /\/\/ v1\.1\.0\n$/)
  assert.equal(JSON.parse(read(project, 'gorfou/template.json')).version, 'v1.1.0')
  assert.equal(read(project, '.github/workflows/ci.yml'), "name: The project's CI\n")
  assert.equal(read(project, 'src/main.ts'), "// The project's application\n")
  assert.equal(git(project, 'rev-parse', 'HEAD'), head, 'nothing is committed')

  assert.match(result.output, /added: gorfou\/new\/tool\.mjs/)
  assert.match(result.output, /changed: gorfou\/config\/release-please\.base\.json/)
  assert.match(result.output, /removed: gorfou\/config\/old\.json/)
  assert.match(result.output, /removed: \.github\/workflows\/template-old\.yml/)
})

test("runs the received version's steps: notes, generated files, checksums", () => {
  const { template, project } = setUp()
  const result = update(project, template)
  assert.equal(result.status, 0, result.output)

  assert.match(result.output, /Running the generation step of v1\.1\.0/)
  assert.match(result.output, /Grant the new permission/)
  assert.doesNotMatch(result.output, /The first version/)
  assert.match(read(project, '.release/release-please-config.json'), /"simple"/)
  assert.match(result.output, /pnpm-lock\.yaml/)
  assert.match(result.output, /Cargo\.lock/)
  assert.deepEqual(checkChecksums(project), CLEAN)
})

test('never writes the application folder, whatever its name', () => {
  const { template, project } = setUp()
  // The project's folders: the template's own name for it, and one named after the application.
  const mine = {
    'app/frontend/src/customization.ts': "// The project's customization\n",
    'my-app/backend/src/lib.rs': "// The project's commands\n"
  }
  write(project, mine)
  commit(project)
  // The version's tag holds the template repository's own application folder, changed and grown.
  release(template, 'v1.2.0', {
    'app/frontend/src/customization.ts': "// The template's example\n",
    'app/frontend/src/menu.ts': "// The template's example\n",
    'my-app/backend/src/lib.rs': "// The template's example\n"
  })

  const result = update(project, template, 'v1.2.0')
  assert.equal(result.status, 0, result.output)
  for (const [path, content] of Object.entries(mine)) assert.equal(read(project, path), content)
  assert.equal(read(project, 'app/frontend/src/menu.ts'), null)
  assert.doesNotMatch(read(project, CHECKSUMS_FILE), /"(app|my-app)\//)
  assert.doesNotMatch(result.output, /(added|changed|removed): (app|my-app)\//)
})

test('keeps ignored files of gorfou/, even where the version removed the folder', () => {
  const { template, project } = setUp()
  const kept = {
    'gorfou/tools/icon-generator/.fonts/font.ttf': 'font',
    'gorfou/config/target/out': 'out',
    'gorfou/frontend/node_modules/vue/index.js': 'vue'
  }
  write(project, { ...kept, 'notes.txt': 'untracked, outside the template\n' })
  const result = update(project, template)
  assert.equal(result.status, 0, result.output)
  for (const [path, content] of Object.entries(kept)) assert.equal(read(project, path), content)
  assert.equal(read(project, 'notes.txt'), 'untracked, outside the template\n')
  const checksums = read(project, CHECKSUMS_FILE)
  assert.doesNotMatch(checksums, /\.fonts|target|node_modules/)
})

test('can update again once committed, and on a checkout with CRLF line endings', () => {
  const { template, project } = setUp()
  assert.equal(update(project, template).status, 0)
  commit(project)
  release(template, 'v1.2.0', { 'gorfou/new/tool.mjs': '// newer\n' })
  const clone = temporaryDirectory()
  git(clone, 'clone', '--quiet', '--config', 'core.autocrlf=true', project, '.')

  const result = update(clone, template, 'v1.2.0')
  assert.equal(result.status, 0, result.output)
  assert.equal(read(clone, 'gorfou/new/tool.mjs'), '// newer\n')
  assert.doesNotMatch(result.output, /changed: gorfou\/template\.mk/)
  assert.deepEqual(checkChecksums(clone), CLEAN)
})

test('turns a file into a folder and a folder into a file', () => {
  const { template, project } = setUp()
  assert.equal(update(project, template).status, 0)
  commit(project)
  release(template, 'v1.2.0', { 'gorfou/new': null })
  release(template, 'v1.3.0', {
    'gorfou/new': 'a file\n',
    'gorfou/UPGRADE_NOTES.md': null,
    'gorfou/UPGRADE_NOTES.md/index.md': 'a folder\n'
  })
  const result = update(project, template, 'v1.3.0')
  // The notes can't be read from a folder: the finishing steps fail, and both swaps are undone.
  assert.equal(result.status, 2, result.output)
  assert.equal(git(project, 'status', '--porcelain', '--untracked-files=all'), '')
  assert.equal(read(project, 'gorfou/new/tool.mjs'), '// new\n')

  write(template, { 'gorfou/UPGRADE_NOTES.md': null })
  release(template, 'v1.4.0', { 'gorfou/UPGRADE_NOTES.md': NOTES })
  const swapped = update(project, template, 'v1.4.0')
  assert.equal(swapped.status, 0, swapped.output)
  assert.equal(read(project, 'gorfou/new'), 'a file\n')
})

test('records the version asked for when the tag says another', () => {
  const { template, project } = setUp()
  git(template, 'tag', 'v1.5.0', 'v1.1.0')
  const result = update(project, template, 'v1.5.0')
  assert.equal(result.status, 0, result.output)
  assert.equal(JSON.parse(read(project, 'gorfou/template.json')).version, 'v1.5.0')
  assert.deepEqual(checkChecksums(project), CLEAN)
})

test('takes a relative source, from TEMPLATE_SOURCE', () => {
  const { template, project } = setUp()
  const result = spawnSync(
    process.execPath,
    [join(project, 'gorfou/scripts/template-update.mjs'), '--version', 'v1.1.0'],
    {
      cwd: project,
      encoding: 'utf8',
      env: { ...process.env, TEMPLATE_SOURCE: relative(project, template) }
    }
  )
  assert.equal(result.status, 0, `${result.stdout}${result.stderr}`)
})

test('is run by make template-update', unix, () => {
  const { template, project } = setUp()
  const env = { ...process.env }
  for (const name of ['MAKEFLAGS', 'MAKELEVEL', 'MFLAGS', 'MAKEFILES', 'VERSION']) delete env[name]
  /**
   * Runs make in the project.
   *
   * @param {...string} args - its arguments.
   * @returns {import('node:child_process').SpawnSyncReturns<string>} the result.
   * @example
   * make('template-update')
   */
  const make = (...args) => spawnSync('make', args, { cwd: project, encoding: 'utf8', env })

  const without = make('template-update')
  assert.notEqual(without.status, 0)
  assert.match(without.stderr, /no version given: run make template-update VERSION=vX\.Y\.Z/)
  const result = make('template-update', 'VERSION=v1.1.0', `TEMPLATE_SOURCE=${template}`)
  assert.equal(result.status, 0, `${result.stdout}${result.stderr}`)
  assert.equal(read(project, 'gorfou/new/tool.mjs'), '// new\n')
})

test('refuses an invalid version', () => {
  const { template, project } = setUp()
  for (const version of ['', '1.1.0', 'v1.1', 'v01.1.0', 'main', 'v1.1.0; true']) {
    refused(project, template, /version/, version)
  }
})

test('changes nothing when the download fails', () => {
  const { template, project } = setUp()
  refused(project, template, /fetch .* failed/s, 'v9.9.9')
  refused(project, join(template, 'nowhere'), /fetch .* failed/s)
})

test('refuses uncommitted changes, and untracked files among the template’s', () => {
  const cases = [
    { 'src/main.ts': 'edited\n' },
    { 'gorfou/template.mk': 'edited\n' },
    { 'gorfou/config/old.json': null },
    { 'gorfou/mine.txt': 'mine\n' },
    { '.github/workflows/template-mine.yml': 'name: Mine\n' }
  ]
  const { template, project } = setUp()
  for (const files of cases) {
    write(project, files)
    refused(project, template, /uncommitted changes/)
    git(project, 'checkout', '--quiet', '--', '.')
    git(project, 'clean', '--quiet', '--force', '-d')
  }
  write(project, { 'src/staged.ts': 'staged\n' })
  git(project, 'add', 'src/staged.ts')
  refused(project, template, /uncommitted changes/)
})

test('refuses a committed edit, removal or addition among the template’s files', () => {
  const { template, project } = setUp()
  assert.equal(update(project, template).status, 0)
  commit(project)
  release(template, 'v1.2.0')
  for (const [files, reason] of [
    [{ 'gorfou/template.mk': 'edited\n' }, /edited: gorfou\/template\.mk/],
    [{ 'gorfou/new/tool.mjs': null }, /missing: gorfou\/new\/tool\.mjs/],
    [{ 'gorfou/mine.txt': 'mine\n' }, /added: gorfou\/mine\.txt/]
  ]) {
    write(project, files)
    commit(project)
    refused(project, template, reason, 'v1.2.0')
    git(project, 'reset', '--quiet', '--hard', 'HEAD~1')
  }
})

test("refuses to run in the template's own repository", () => {
  const { template, project } = setUp()
  write(project, { 'app.identity.json': '{ "repository": "acme/template" }\n' })
  commit(project)
  refused(project, template, /own repository/)
})

test('refuses a version without the update command', () => {
  const { template, project } = setUp()
  release(template, 'v1.2.0', { [POST_UPDATE]: null })
  refused(project, template, /has no gorfou\/scripts\/template-post-update\.mjs/, 'v1.2.0')
})

test('refuses links, submodules and unsafe paths in the downloaded version', () => {
  const { template, project } = setUp()
  const blob = git(template, 'rev-parse', 'v1.1.0:gorfou/new/tool.mjs').trim()
  const head = git(template, 'rev-parse', 'HEAD').trim()
  const cases = [
    ['120000', blob, 'gorfou/link', /symbolic link or a submodule/],
    ['160000', head, 'gorfou/module', /symbolic link or a submodule/],
    ['120000', blob, '.github/workflows/template-link.yml', /symbolic link or a submodule/],
    ['100644', blob, 'gorfou/node_modules/a.js', /unsafe path/],
    ['100644', blob, 'gorfou/a\\..\\..\\b', /unsafe path|fetch .* failed/s],
    ['100644', blob, 'gorfou/New/other.mjs', /differ only by case/]
  ]
  cases.forEach(([mode, oid, path, reason], index) => {
    const version = `v2.0.${index}`
    // Written in the index only: some of these can't exist on every file system.
    git(template, 'reset', '--quiet', '--hard', 'v1.1.0')
    git(
      template,
      '-c',
      'core.protectNTFS=false',
      'update-index',
      '--add',
      '--cacheinfo',
      `${mode},${oid},${path}`
    )
    git(template, 'commit', '--quiet', '--message', version)
    git(template, 'tag', version)
    refused(project, template, reason, version)
  })
})

test('refuses a new file that git would ignore', () => {
  const { template, project } = setUp()
  release(template, 'v1.2.0', { 'gorfou/new/trace.txt': 'x\n' })
  write(project, { '.gitignore': 'trace.txt\n' })
  commit(project)
  refused(project, template, /git ignores[\s\S]*gorfou\/new\/trace\.txt/, 'v1.2.0')
})

test('refuses to write through a link of the project', unix, () => {
  const { template, project } = setUp()
  const outside = temporaryDirectory()
  // Committed, where the version adds a folder.
  symlinkSync(outside, join(project, 'gorfou/new'))
  commit(project)
  refused(project, template, /gorfou\/new is a symbolic link/)
  assert.equal(read(outside, 'tool.mjs'), null)

  // The workflows' folder, which holds files the update replaces.
  git(project, 'rm', '--quiet', 'gorfou/new')
  git(project, 'rm', '--quiet', '-r', '.github')
  symlinkSync(outside, join(project, '.github'))
  commit(project)
  refused(project, template, /\.github is a symbolic link/)
  assert.equal(read(outside, 'workflows/template-new.yml'), null)
})

test('refuses to replace a folder holding ignored files with a file', () => {
  const { template, project } = setUp()
  assert.equal(update(project, template).status, 0)
  commit(project)
  write(project, { 'gorfou/new/logs/trace': 'kept\n' })
  release(template, 'v1.2.0', { 'gorfou/new': null })
  release(template, 'v1.3.0', { 'gorfou/new': 'a file\n' })
  refused(project, template, /folder holds other files/, 'v1.3.0')
  assert.equal(read(project, 'gorfou/new/logs/trace'), 'kept\n')
})

test('undoes everything when a finishing step fails', () => {
  const { template, project } = setUp()
  release(template, 'v1.2.0', {
    [POST_UPDATE]: [
      "import { writeFileSync } from 'node:fs'",
      "writeFileSync('package.json', 'broken')",
      "writeFileSync('gorfou/generated.txt', 'generated')",
      "writeFileSync('gorfou/checksums.json', '{}')",
      "writeFileSync('generated-outside.txt', 'generated')",
      'process.exit(1)',
      ''
    ].join('\n')
  })
  write(project, { 'gorfou/config/target/out': 'out' })
  const manifest = read(project, 'package.json')
  const result = update(project, template, 'v1.2.0')
  assert.equal(result.status, 2, result.output)
  assert.match(result.output, /Nothing was changed/)
  assert.equal(read(project, 'package.json'), manifest)
  assert.equal(read(project, 'gorfou/config/old.json'), '{}\n')
  assert.equal(read(project, 'gorfou/config/target/out'), 'out')
  assert.equal(read(project, 'gorfou/new/tool.mjs'), null)
  // A file made outside the template's folders is never deleted: it is named.
  assert.match(result.output, /Left untracked.*generated-outside\.txt/)
  assert.equal(git(project, 'status', '--porcelain'), '?? generated-outside.txt\n')
})

test('picks the notes of the versions after the old one, up to the new one', () => {
  const text = [
    '# Upgrade notes',
    '## Unreleased',
    '',
    '## v1.10.0',
    'ten',
    '## v1.9.0',
    '```md',
    '## v0.1.0',
    '```',
    '## v1.2.0',
    'two'
  ].join('\n')
  const titles = upgradeNotes(text, 'v1.2.0', 'v1.10.0').map(({ title }) => title)
  assert.deepEqual(titles, ['v1.10.0', 'v1.9.0'])
  assert.match(upgradeNotes(text, 'v1.2.0', 'v1.9.0')[0].body, /## v0\.1\.0/)
  assert.deepEqual(upgradeNotes(text, 'v1.9.0', 'v1.9.0'), [])
  assert.deepEqual(upgradeNotes(text, 'v1.10.0', 'v1.2.0'), [])
})

test('keeps notes still under Unreleased at a tag', () => {
  const text = '## Unreleased\n\nNot named yet.\n\n## v1.0.0\n\nFirst.\n'
  assert.deepEqual(upgradeNotes(text, 'v1.0.0', 'v1.1.0'), [
    { title: 'Unreleased', body: 'Not named yet.' }
  ])
})

test('has sections of the upgrade notes titled with a version or Unreleased, newest first', () => {
  const text = readFileSync(new URL('../UPGRADE_NOTES.md', import.meta.url), 'utf8')
  const titles = [...text.matchAll(/^## (.*?)\r?$/gm)].map((match) => match[1])
  for (const title of titles) assert.match(title, /^(Unreleased|v\d+\.\d+\.\d+)$/)
  const versions = titles.filter((title) => title !== 'Unreleased')
  const sorted = [...versions].sort((a, b) => b.localeCompare(a, 'en', { numeric: true }))
  assert.deepEqual(versions, sorted)
  if (titles.includes('Unreleased')) assert.equal(titles[0], 'Unreleased')
})

test("brings none of the template's Gorfou documentation back", () => {
  const { template, project } = setUp()
  release(template, 'v1.2.0', {
    'docs/en/gorfou/index.md': '# Gorfou\n',
    'docs/.vitepress/config.mts': "export default { link: '/gorfou/' }\n"
  })
  const result = update(project, template, 'v1.2.0')
  assert.equal(result.status, 0, result.output)
  assert.equal(read(project, 'docs/en/gorfou/index.md'), null)
  assert.equal(read(project, 'docs/.vitepress/config.mts'), null)
})
