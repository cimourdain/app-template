/**
 * Tests of sort-icns.mjs, on .icns files built in memory and on the committed icons. Run with
 * `pnpm test:scripts`. Exports nothing.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import process from 'node:process'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { sortIcns } from './sort-icns.mjs'

const SCRIPT = fileURLToPath(new URL('./sort-icns.mjs', import.meta.url))

/**
 * Builds a typed, length-prefixed block, as an .icns file and its entries are.
 *
 * @param {string} type - the 4 characters type.
 * @param {...(string|Buffer)} content - what follows the header.
 * @returns {Buffer} the block.
 * @example
 * block('ic07', 'png bytes')
 */
function block(type, ...content) {
  const body = Buffer.concat(content.map((part) => Buffer.from(part)))
  const header = Buffer.alloc(8)
  header.write(type, 'latin1')
  header.writeUInt32BE(body.length + 8, 4)
  return Buffer.concat([header, body])
}

test('sorts the entries by type, whatever their order', () => {
  const [a, b, c] = [block('ic07', 'seven'), block('ic08', 'eight'), block('is32', 'small')]
  const sorted = block('icns', a, b, c)
  assert.deepEqual(sortIcns(block('icns', c, a, b)), sorted)
  assert.deepEqual(sortIcns(sorted), sorted)
})

test('rejects what it cannot reorder', () => {
  assert.throws(() => sortIcns(Buffer.from('PNG')), /not an \.icns/)
  assert.throws(() => sortIcns(block('icns', 'abc')), /wrong entry length/)
  assert.throws(
    () => sortIcns(Buffer.concat([block('icns'), Buffer.from('x')])),
    /wrong file length/
  )
  assert.throws(() => sortIcns(block('icns', block('TOC '))), /table of contents/)
})

test("finds the application folder's committed icons sorted", () => {
  const identity = JSON.parse(readFileSync(new URL('../../app.identity.json', import.meta.url)))
  const folder = identity.appFolder ?? identity.packageName
  for (const flavor of ['release', 'local', 'dev']) {
    const icon = readFileSync(
      new URL(`../../${folder}/resources/icons-${flavor}/icon.icns`, import.meta.url)
    )
    assert.deepEqual(sortIcns(icon), icon, flavor)
  }
})

test('fails on a missing file', () => {
  const result = spawnSync(process.execPath, [SCRIPT, 'missing.icns'], { encoding: 'utf8' })
  assert.equal(result.status, 1)
  assert.match(result.stderr, /missing\.icns/)
})
