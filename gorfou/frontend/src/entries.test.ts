/**
 * Tests of how a repository customizes the template's lists, for the pages and for the settings
 * sections alike: the template's own list, an added entry, a hidden one, a replaced one, and the
 * mistakes that fail with a clear message, an unknown identifier first. Exports nothing.
 */
import { describe, it, expect } from 'vitest'
import { defineComponent } from 'vue'
import { AppEntryError, resolveEntries, type AppEntry } from './entries'

/**
 * Makes a stand-in component, which the lists only carry.
 *
 * @param name - the component's name.
 * @returns the component.
 * @example
 * stub('HomePage')
 */
const stub = (name: string) => defineComponent({ name, render: () => null })

const Home = stub('HomePage')
const About = stub('AboutPage')
const Reports = stub('ReportsPage')
const MyHome = stub('MyHomePage')

describe.each(['page', 'settings section'])('resolveEntries for a %s list', (kind) => {
  const base: readonly AppEntry[] = Object.freeze([
    { id: 'home', title: 'Home', component: Home },
    { id: 'about', title: 'About', component: About }
  ])

  /**
   * Reads the identifiers of a list.
   *
   * @param entries - the list.
   * @returns its identifiers, in order.
   * @example
   * ids(base) // ['home', 'about']
   */
  const ids = (entries: readonly AppEntry[]) => entries.map((entry) => entry.id)

  it("keeps the template's entries without a customization", () => {
    expect(resolveEntries(kind, base)).toEqual(base)
    expect(resolveEntries(kind, base, {})).toEqual(base)
  })

  it("adds the repository's entries after the template's", () => {
    const reports = { id: 'reports', title: 'Reports', component: Reports }
    const resolved = resolveEntries(kind, base, { add: [reports] })
    expect(ids(resolved)).toEqual(['home', 'about', 'reports'])
    expect(resolved[2]).toEqual(reports)
  })

  it("hides a template's entry", () => {
    expect(ids(resolveEntries(kind, base, { hide: ['home'] }))).toEqual(['about'])
  })

  it("replaces a template's entry in place, keeping its identifier", () => {
    const resolved = resolveEntries(kind, base, {
      replace: { home: { component: MyHome, title: 'Start' } }
    })
    expect(resolved).toEqual([
      { id: 'home', title: 'Start', component: MyHome },
      { id: 'about', title: 'About', component: About }
    ])
  })

  it('combines the three, and changes neither argument', () => {
    const customization = {
      add: [{ id: 'reports', title: 'Reports', component: Reports }],
      hide: ['about'],
      replace: { home: { component: MyHome } }
    }
    const before = JSON.stringify(customization)
    const resolved = resolveEntries(kind, base, customization)
    expect(ids(resolved)).toEqual(['home', 'reports'])
    expect(resolved[0]?.component).toBe(MyHome)
    expect(base[0]?.component).toBe(Home)
    expect(JSON.stringify(customization)).toBe(before)
  })

  it('fails clearly on an unknown identifier to hide', () => {
    expect(() => resolveEntries(kind, base, { hide: ['abuot'] })).toThrow(AppEntryError)
    expect(() => resolveEntries(kind, base, { hide: ['abuot'] })).toThrow(
      `Unknown ${kind} "abuot" in "hide": the template's ${kind} identifiers are "home", "about".`
    )
  })

  it('fails clearly on an unknown identifier to replace', () => {
    expect(() => resolveEntries(kind, base, { replace: { abuot: { title: 'x' } } })).toThrow(
      `Unknown ${kind} "abuot" in "replace"`
    )
  })

  it('says so when the template has no entry at all', () => {
    expect(() => resolveEntries(kind, [], { hide: ['home'] })).toThrow(
      `the template's ${kind} identifiers are none.`
    )
  })

  it('refuses an identifier both hidden and replaced', () => {
    expect(() =>
      resolveEntries(kind, base, { hide: ['home'], replace: { home: { title: 'x' } } })
    ).toThrow(`The ${kind} "home" is both hidden and replaced`)
  })

  it("refuses to add an entry under a template's identifier, pointing to replace", () => {
    expect(() =>
      resolveEntries(kind, base, { add: [{ id: 'home', title: 'Home', component: MyHome }] })
    ).toThrow(
      `The ${kind} "home" in "add" already exists. To change the template's, use "replace".`
    )
  })

  it('refuses to add the same identifier twice', () => {
    const reports = { id: 'reports', title: 'Reports', component: Reports }
    expect(() => resolveEntries(kind, base, { add: [reports, reports] })).toThrow(
      `The ${kind} "reports" in "add" already exists.`
    )
  })

  it.each(['', 'Reports', '1st', 'my reports'])('refuses the identifier "%s"', (id) => {
    expect(() =>
      resolveEntries(kind, base, { add: [{ id, title: 'x', component: Reports }] })
    ).toThrow(`Invalid ${kind} identifier "${id}"`)
  })
})
