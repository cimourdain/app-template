/**
 * The template's commit-message rules (Conventional Commits), which a repository's
 * `commitlint.config.cjs` extends. release-please (the release workflow, template-release.yml)
 * relies on the same convention to compute version bumps and changelog entries.
 *
 * A template update replaces this file: don't edit it in a repository created from the template.
 *
 * Exports the commitlint configuration.
 */
module.exports = {
  extends: ['@commitlint/config-conventional']
}
