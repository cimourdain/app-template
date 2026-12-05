# The repository's Makefile: the template's targets (template/template.mk, which a template update
# replaces) and the repository's own. `make` (or `make help`) lists them all.
#
# Add the repository's targets below the include, where they can use its variables, such as
# $(WITH_NODE). A "## description" lists a target in `make help`, and a prerequisite extends a
# template target without redefining it:
#
#   seed: ## Fill the app with sample data
#   	@$(WITH_NODE); node seed.mjs
#
#   tests: my-tests
#
# The Rust checks and tests cover every crate of the repository's Cargo workspace: the template's,
# the application folder's and any crate of the repository's own, which joins them by being listed
# in `members` of the root Cargo.toml (or being a path dependency of one of them).

include template/template.mk
