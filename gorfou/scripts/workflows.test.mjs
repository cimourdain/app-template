/**
 * Tests of what crosses the call between each of the repository's workflows and the template's
 * reusable workflow it calls (.github/workflows/<name>.yml and template-<name>.yml): the
 * permissions, secrets, outputs and concurrency groups, which GitHub only checks once a run starts.
 * A caller the repository removed is not checked. The files are read as indented blocks, with no
 * YAML parser: write the callers' "jobs", "permissions", "secrets" and "concurrency" as blocks.
 *
 * Content: the readers of those blocks, and the tests of each pair of workflows.
 * Exports nothing.
 */
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'

const NAMES = ['ci', 'release', 'docs', 'conventional-commits']
const LEVELS = { none: 0, read: 1, write: 2 }

/**
 * Gives the address of a workflow file.
 *
 * @param {string} name - its file name, without ".yml".
 * @returns {URL} its address.
 * @example
 * workflowUrl('ci').pathname // '/path/to/project/.github/workflows/ci.yml'
 */
const workflowUrl = (name) => new URL(`../../.github/workflows/${name}.yml`, import.meta.url)

/**
 * Reads the lines of a workflow, comments and blank lines left out.
 *
 * @param {string} name - its file name, without ".yml".
 * @returns {string[]} its lines.
 * @throws {Error} when the file cannot be read.
 * @example
 * read('ci')[0] // 'name: CI'
 */
const read = (name) =>
  readFileSync(workflowUrl(name), 'utf8')
    .split(/\r?\n/)
    .filter((line) => !/^\s*(#.*)?$/.test(line))

/**
 * Finds every block of a key at a given depth.
 *
 * @param {string[]} lines - the lines to search.
 * @param {string} key - the key opening the block, with nothing but a comment after its colon.
 * @param {number} indent - the number of spaces before the key.
 * @returns {string[][]} the lines of each block, the ones indented deeper than its key.
 * @example
 * blocks(['jobs:', '  lint:'], 'jobs', 0) // [['  lint:']]
 */
function blocks(lines, key, indent) {
  const opening = new RegExp(`^ {${indent}}${key}:\\s*(#.*)?$`)
  const deeper = new RegExp(`^ {${indent + 1}}`)
  return lines.flatMap((line, index) => {
    if (!opening.test(line)) return []
    const rest = lines.slice(index + 1)
    const end = rest.findIndex((next) => !deeper.test(next))
    return [end === -1 ? rest : rest.slice(0, end)]
  })
}

/**
 * Lists the keys at a given depth.
 *
 * @param {string[]} lines - the lines of a block.
 * @param {number} indent - the number of spaces before the keys.
 * @returns {string[]} the keys.
 * @example
 * keys(['  lint:', '    runs-on: x'], 2) // ['lint']
 */
const keys = (lines, indent) =>
  lines.flatMap((line) => line.match(new RegExp(`^ {${indent}}([\\w-]+):`))?.[1] ?? [])

/**
 * Reads the permissions of every "permissions" block at a given depth, keeping the highest level.
 *
 * @param {string[]} lines - the lines to search.
 * @param {number[]} indents - the depths of the blocks to read.
 * @returns {Record<string, number>} the level of each scope.
 * @example
 * permissions(['permissions:', '  contents: read'], [0]) // { contents: 1 }
 */
function permissions(lines, indents) {
  const result = {}
  for (const indent of indents) {
    for (const line of blocks(lines, 'permissions', indent).flat()) {
      const [, scope, level] = line.match(/^\s*([\w-]+):\s*(none|read|write)\b/) ?? []
      if (scope) result[scope] = Math.max(result[scope] ?? 0, LEVELS[level])
    }
  }
  return result
}

/**
 * Finds the job of a caller that calls the template's workflow.
 *
 * @param {string[]} lines - the caller's lines.
 * @param {string} name - the pair's name.
 * @returns {{id: string, body: string[]}} the job's identifier and the lines under it.
 * @throws {Error} when no job calls it.
 * @example
 * callingJob(read('ci'), 'ci').id // 'ci'
 */
function callingJob(lines, name) {
  const jobs = blocks(lines, 'jobs', 0)[0] ?? []
  const uses = `    uses: ./.github/workflows/template-${name}.yml`
  for (const id of keys(jobs, 2)) {
    const body = blocks(jobs, id, 2)[0] ?? []
    if (body.includes(uses)) return { id, body }
  }
  throw new Error(`no job of ${name}.yml calls template-${name}.yml`)
}

/**
 * Lists the concurrency groups a workflow declares, at its top level or on a job.
 *
 * @param {string[]} lines - the workflow's lines.
 * @returns {string[]} the groups.
 * @example
 * groups(read('docs')) // ['pages']
 */
const groups = (lines) =>
  lines.flatMap((line) => line.match(/^(?: {2}| {6})group:\s*(.+?)\s*$/)?.[1] ?? [])

for (const name of NAMES) {
  const skip = !existsSync(workflowUrl(name))

  test(`template-${name}.yml can only be called`, () => {
    const on = blocks(read(`template-${name}`), 'on', 0)[0]
    assert.deepEqual(keys(on, 2), ['workflow_call'])
  })

  test(`${name}.yml grants every permission template-${name}.yml asks for`, { skip }, () => {
    const caller = read(name)
    const { body } = callingJob(caller, name)
    // A job's permissions replace the workflow's.
    const own = body.some((line) => /^ {4}permissions:/.test(line))
    const granted = own ? permissions(body, [4]) : permissions(caller, [0])
    const asked = permissions(read(`template-${name}`), [0, 4])
    for (const [scope, level] of Object.entries(asked)) {
      assert.ok((granted[scope] ?? 0) >= level, `${name}.yml grants too little of "${scope}"`)
    }
  })

  test(`${name}.yml shares no concurrency group with what it calls`, { skip }, () => {
    const called = groups(read(`template-${name}`))
    const shared = groups(read(name)).filter((group) => called.includes(group))
    assert.deepEqual(shared, [])
  })
}

test('template-release.yml declares every secret it reads', () => {
  const lines = read('template-release')
  const used = new Set(lines.join('\n').match(/(?<=\bsecrets\.)\w+/g))
  const call = blocks(blocks(lines, 'on', 0)[0], 'workflow_call', 2)[0]
  const declared = keys(blocks(call, 'secrets', 4)[0], 6)
  assert.deepEqual([...used].sort(), declared.sort())
})

test(
  'release.yml passes each signing secret by name',
  { skip: !existsSync(workflowUrl('release')) },
  () => {
    const { body } = callingJob(read('release'), 'release')
    const passed = blocks(body, 'secrets', 4)[0] ?? []
    for (const secret of ['TAURI_SIGNING_PRIVATE_KEY', 'TAURI_SIGNING_PRIVATE_KEY_PASSWORD']) {
      assert.ok(passed.includes(`      ${secret}: \${{ secrets.${secret} }}`), secret)
    }
  }
)

test('template-release.yml outputs whether it released, and the tag', () => {
  const lines = read('template-release')
  const call = blocks(blocks(lines, 'on', 0)[0], 'workflow_call', 2)[0]
  const outputs = blocks(call, 'outputs', 4)[0]
  assert.deepEqual(keys(outputs, 6), ['release_created', 'tag_name'])
  const job = blocks(blocks(lines, 'jobs', 0)[0], 'release-please', 2)[0]
  for (const output of keys(outputs, 6)) {
    assert.ok(
      blocks(outputs, output, 6)[0].includes(
        `        value: \${{ jobs.release-please.outputs.${output} }}`
      ),
      output
    )
    assert.ok(keys(blocks(job, 'outputs', 4)[0], 6).includes(output), output)
  }
})
