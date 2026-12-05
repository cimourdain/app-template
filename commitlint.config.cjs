// Commit-message rules for Conventional Commits, enforced on every pull request by
// `.github/workflows/conventional-commits.yml` and usable locally with `pnpm exec commitlint`.
// release-please (the release workflow, release.yml) relies on the same convention to compute version bumps
// and changelog entries.
module.exports = {
  extends: ['@commitlint/config-conventional']
}
