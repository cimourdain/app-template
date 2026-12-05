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

include template/template.mk
