/**
 * The repository's commit-message rules, enforced on every pull request by
 * `.github/workflows/conventional-commits.yml` (which calls the template's job) and usable locally
 * with `pnpm exec commitlint`: the template's (`template/config/commitlint.cjs`) and the
 * repository's own.
 *
 * Add the repository's `rules` here: they replace the template's rule of the same name.
 *
 * Exports the commitlint configuration.
 */
module.exports = {
  extends: ['./template/config/commitlint.cjs']
}
