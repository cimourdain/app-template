/**
 * Tests of the application's start: the template's lists by default, its empty home page shown,
 * the repository's customization applied to what the shell shows, and an unknown identifier
 * stopping the start. Exports nothing.
 */
/* eslint-disable vue/one-component-per-file -- the tests define stand-in pages. */
import { describe, it, expect, afterEach, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { mount } from '@vue/test-utils'
import { AppEntryError } from './entries'
import { createTemplateApp, startApp } from './app'
import { useAppEntries } from './appEntries'
import { templatePages, templateSettingsSections } from './templateEntries'
import HomePage from './pages/HomePage.vue'

// What unmounts the applications a test mounted.
const mounted: (() => void)[] = []
afterEach(() => {
  for (const unmount of mounted.splice(0)) unmount()
  vi.restoreAllMocks()
})

/**
 * Makes a page showing a heading.
 *
 * @param text - the heading's text.
 * @returns the component.
 * @example
 * page('Reports')
 */
const page = (text: string) => defineComponent({ name: `${text}Page`, render: () => h('h1', text) })

/**
 * Mounts an application on a new element of the document.
 *
 * @param app - the application created by `createTemplateApp`.
 * @returns the element, holding what the application shows.
 * @example
 * mountOnPage(createTemplateApp().app).textContent
 */
function mountOnPage(app: ReturnType<typeof createTemplateApp>['app']): HTMLElement {
  const root = document.createElement('div')
  document.body.append(root)
  app.mount(root)
  mounted.push(() => {
    app.unmount()
    root.remove()
  })
  return root
}

describe('createTemplateApp', () => {
  it("resolves the template's lists without a customization", () => {
    const { pages, settingsSections } = createTemplateApp()
    expect(pages).toEqual(templatePages)
    expect(settingsSections).toEqual(templateSettingsSections)
  })

  it('shows an empty home page, without any content of its own', () => {
    expect(templatePages.map((entry) => entry.id)).toEqual(['home'])
    expect(templatePages[0]?.component).toBe(HomePage)
    const root = mountOnPage(createTemplateApp().app)
    expect(root.querySelector('main')?.childElementCount).toBe(0)
    expect(root.textContent).toBe('')
  })

  it("shows a repository's page that replaces the home page", () => {
    const { app } = createTemplateApp({ pages: { replace: { home: { component: page('Mine') } } } })
    expect(mountOnPage(app).querySelector('h1')?.textContent).toBe('Mine')
  })

  it("shows the repository's added page when the home page is hidden", () => {
    const { app, pages } = createTemplateApp({
      pages: {
        hide: ['home'],
        add: [{ id: 'reports', title: 'Reports', component: page('Reports') }]
      }
    })
    expect(pages.map((entry) => entry.id)).toEqual(['reports'])
    expect(mountOnPage(app).querySelector('h1')?.textContent).toBe('Reports')
  })

  it('shows nothing when every page is hidden', () => {
    const { app } = createTemplateApp({ pages: { hide: ['home'] } })
    expect(mountOnPage(app).querySelector('main')).toBeNull()
  })

  it("adds the repository's settings sections", () => {
    const section = { id: 'sync', title: 'Sync', component: page('Sync') }
    const { settingsSections } = createTemplateApp({ settingsSections: { add: [section] } })
    expect(settingsSections).toEqual([...templateSettingsSections, section])
  })

  it('gives the resolved lists to its components', () => {
    const seen: string[] = []
    const Probe = defineComponent({
      name: 'ProbePage',
      setup() {
        seen.push(...useAppEntries().pages.map((entry) => entry.id))
        return () => null
      }
    })
    mountOnPage(createTemplateApp({ pages: { replace: { home: { component: Probe } } } }).app)
    expect(seen).toEqual(['home'])
  })

  it('fails clearly on an unknown identifier', () => {
    expect(() => createTemplateApp({ settingsSections: { hide: ['general'] } })).toThrow(
      AppEntryError
    )
    expect(() => createTemplateApp({ pages: { hide: ['hom'] } })).toThrow(
      `Unknown page "hom" in "hide": the template's page identifiers are "home".`
    )
  })
})

describe('startApp', () => {
  it('mounts the application on the element of the selector', () => {
    const root = document.createElement('div')
    root.id = 'start-app-test'
    document.body.append(root)
    const { app } = startApp(
      { pages: { replace: { home: { component: page('Mine') } } } },
      '#start-app-test'
    )
    mounted.push(() => {
      app.unmount()
      root.remove()
    })
    expect(root.querySelector('h1')?.textContent).toBe('Mine')
  })

  it('logs and rethrows a customization it cannot apply', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() => startApp({ pages: { replace: { list: { title: 'x' } } } })).toThrow(AppEntryError)
    expect(error).toHaveBeenCalledOnce()
  })
})

describe('useAppEntries', () => {
  it('fails outside an application created by createTemplateApp', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const Probe = defineComponent({
      name: 'ProbePage',
      setup() {
        useAppEntries()
        return () => null
      }
    })
    expect(() => mount(Probe)).toThrow('useAppEntries() needs an application')
  })
})
