// @vitest-environment node
/**
 * Tests of the documentation's identity placeholders: the replacement itself,
 * its wiring in the site's configuration (code blocks and links included), and
 * the pages that must not type an identity value a second time. Exports nothing.
 */
import { readFileSync } from 'node:fs'
import { createMarkdownRenderer } from 'vitepress'
import { describe, expect, it } from 'vitest'
import identity from '../../app.identity.json' with { type: 'json' }
import siteConfig from './config.mts'
import { replaceIdentityPlaceholders } from './identityPlaceholders'

const FAKE = { name: "Zed's $& App", packageName: 'zed-app', repository: 'zed-org/zed-repo' }

describe('replaceIdentityPlaceholders', () => {
  it('replaces every occurrence, taking the values literally', () => {
    expect(
      replaceIdentityPlaceholders('%APP_NAME% %PACKAGE_NAME% %REPOSITORY% %APP_NAME%', FAKE)
    ).toBe("Zed's $& App zed-app zed-org/zed-repo Zed's $& App")
  })

  it('leaves other percent-delimited words alone', () => {
    const text = '%LOCALAPPDATA% %UNKNOWN% 100%'
    expect(replaceIdentityPlaceholders(text, FAKE)).toBe(text)
  })
})

describe('the documentation site', () => {
  it('fills the placeholders in prose, links, inline code and code blocks', async () => {
    const md = await createMarkdownRenderer('.', siteConfig({ mode: 'production' }).markdown)
    const html = md.render(
      [
        '# %APP_NAME%',
        '',
        '[releases](https://github.com/%REPOSITORY%/releases) `%PACKAGE_NAME%`',
        '',
        '```sh',
        'curl https://api.github.com/repos/%REPOSITORY%/releases/latest',
        './%PACKAGE_NAME%',
        '```'
      ].join('\n')
    )
    // Syntax highlighting splits the code into spans.
    const text = html.replace(/<[^>]*>/g, '')

    expect(html).toContain(`href="https://github.com/${identity.repository}/releases"`)
    expect(text).toContain(identity.name)
    expect(text).toContain(`https://api.github.com/repos/${identity.repository}/releases/latest`)
    expect(text).toContain(`./${identity.packageName}`)
    expect(html).not.toMatch(/%(APP_NAME|PACKAGE_NAME|REPOSITORY)%/)
  })

  it.each(['installation', 'quickstart'])('has no typed identity value in %s.md', (page) => {
    const source = readFileSync(new URL(`../en/guide/usage/${page}.md`, import.meta.url), 'utf8')
    for (const value of [identity.name, identity.packageName, identity.repository]) {
      expect(source).not.toContain(value)
    }
  })
})
