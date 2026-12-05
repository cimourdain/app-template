/**
 * Base path of the published documentation site. GitHub Pages serves a
 * repository's site under `/<repo>/`, except for the `<owner>.github.io`
 * repository, served at the root of its domain. Only the build published by the
 * documentation workflow (`.github/workflows/template-docs.yml`) uses it: every other run
 * of the site is served at `/`.
 *
 * Exports `siteBase`, used by `config.ts`.
 */

/**
 * Builds the path GitHub Pages serves a repository's site under.
 *
 * @param repository - the GitHub repository, as `owner/repo` (`app.identity.json`).
 * @returns `/<repo>/`, or `/` for the owner's `<owner>.github.io` repository.
 * @example
 * siteBase('acme/app') // '/app/'
 * siteBase('Acme/acme.github.io') // '/'
 */
export function siteBase(repository: string): string {
  const [owner, repo] = repository.split('/')
  // GitHub compares these names ignoring case, but the path keeps the repository's own.
  const isOwnerSite = repo.toLowerCase() === `${owner}.github.io`.toLowerCase()
  const base = isOwnerSite ? '/' : `/${repo}/`
  console.debug(`[docs] Building for GitHub Pages, under ${base}`)
  return base
}
