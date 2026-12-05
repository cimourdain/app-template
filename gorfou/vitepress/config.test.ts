// @vitest-environment node
/**
 * Tests of the template's site configuration and of the merge of a repository's settings into it:
 * a repository's value replaces the template's, and its lists, objects and Markdown set up complete
 * them. Exports nothing.
 */
import { createMarkdownRenderer } from 'vitepress'
import { afterEach, describe, expect, it, vi } from 'vitest'
import identity from '../../app.identity.json' with { type: 'json' }
import { mergeSiteConfig, templateSiteConfig } from './config'

describe("the template's site configuration", () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('leaves the menus and sidebars to the repository', () => {
    expect(templateSiteConfig('production').themeConfig).toBeUndefined()
  })

  it.each([
    ['development', undefined, ' - DEV'],
    ['production', 'local', ' - Local Build'],
    ['production', undefined, '']
  ])('titles a %s run with APP_BUILD=%s', (mode, build, suffix) => {
    vi.stubEnv('APP_BUILD', build)
    expect(templateSiteConfig(mode).title).toBe(`${identity.name}${suffix}`)
  })
})

describe("merging a repository's settings", () => {
  const base = templateSiteConfig('production')

  it("replaces the template's values", () => {
    const config = mergeSiteConfig(base, { title: 'Mine', srcDir: 'pages' })
    expect(config.title).toBe('Mine')
    expect(config.srcDir).toBe('pages')
    expect(config.description).toBe(identity.description)
  })

  it("completes the template's lists and objects", () => {
    const config = mergeSiteConfig(base, {
      head: [['meta', { name: 'author', content: 'me' }]],
      themeConfig: { nav: [{ text: 'Mine', link: '/mine/' }] },
      markdown: { lineNumbers: true }
    })
    expect(config.head).toEqual([...(base.head ?? []), ['meta', { name: 'author', content: 'me' }]])
    expect(config.themeConfig?.nav).toEqual([{ text: 'Mine', link: '/mine/' }])
    expect(config.markdown?.lineNumbers).toBe(true)
    expect(config.markdown?.anchor).toEqual(base.markdown?.anchor)
  })

  it('changes neither argument', () => {
    const repository = { title: 'Mine', markdown: { config: () => {} } }
    const setUp = repository.markdown.config
    mergeSiteConfig(base, repository)
    expect(base.title).toBe(identity.name)
    expect(repository.markdown.config).toBe(setUp)
  })

  it("runs the repository's Markdown set up after the template's", async () => {
    const config = mergeSiteConfig(base, {
      markdown: {
        config: (md) => {
          md.renderer.rules.code_inline = (tokens, index) => `<mine>${tokens[index].content}</mine>`
        }
      }
    })
    const md = await createMarkdownRenderer('.', config.markdown)
    expect(md.render('`%PACKAGE_NAME%`')).toContain(`<mine>${identity.packageName}</mine>`)
  })
})
