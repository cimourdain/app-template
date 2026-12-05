// @vitest-environment node
/**
 * Tests of the repository's site configuration: it completes the template's with its menus and
 * sidebars, and every page they name exists. Exports nothing.
 */
import { existsSync } from 'node:fs'
import type { DefaultTheme } from 'vitepress'
import { describe, expect, it } from 'vitest'
import { templateSiteConfig } from '../../template/vitepress/config'
import siteConfig from './config.mts'

/**
 * Lists the pages a sidebar links to, each with the `base` it inherits.
 *
 * @param items - the sidebar's entries.
 * @param base - the base inherited from the parent entry.
 * @returns the pages' addresses.
 * @example
 * links([{ base: '/guide/', items: [{ link: 'list' }] }]) // ['/guide/list']
 */
function links(items: DefaultTheme.SidebarItem[], base = ''): string[] {
  return items.flatMap((item) => {
    const itemBase = item.base ?? base
    const own = item.link ? [`${itemBase}${item.link}`] : []
    return [...own, ...links(item.items ?? [], itemBase)]
  })
}

describe("the repository's site configuration", () => {
  const config = siteConfig({ mode: 'production' })
  const sidebar = config.themeConfig?.sidebar as Record<string, DefaultTheme.SidebarItem[]>

  it("keeps the template's settings", () => {
    const base = templateSiteConfig('production')
    expect(config.srcDir).toBe(base.srcDir)
    expect(config.title).toBe(base.title)
    expect(config.head).toEqual(base.head)
  })

  it('adds a sidebar to every menu', () => {
    const menus = config.themeConfig?.nav as DefaultTheme.NavItemWithLink[]
    expect(menus.map((menu) => menu.link)).toEqual(Object.keys(sidebar))
  })

  it('names only existing pages', () => {
    const pages = Object.values(sidebar).flatMap((items) => links(items))
    expect(pages.length).toBeGreaterThan(0)
    const missing = pages.filter((page) => !existsSync(new URL(`../en${page}.md`, import.meta.url)))
    expect(missing).toEqual([])
  })
})
