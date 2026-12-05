/**
 * Tests of template/template.json, which records the template's GitHub repository and the version
 * of it the project holds. Run with `pnpm test:scripts`. Exports nothing.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const FILE = new URL('../template.json', import.meta.url)

test("holds the template's repository and release tag, and nothing else", () => {
  const template = JSON.parse(readFileSync(FILE, 'utf8'))
  assert.deepEqual(Object.keys(template), ['repository', 'version'])
  assert.match(template.repository, /^[A-Za-z0-9][A-Za-z0-9-]*\/[A-Za-z0-9._-]+$/)
  assert.match(template.version, /^v\d+\.\d+\.\d+$/)
})
