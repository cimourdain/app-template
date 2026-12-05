# Decisions

Records the decisions taken for {{APP_NAME}}, organised by topic. Each topic holds only its
**current** decision: a decision that replaces an earlier one replaces it here too (the history is
in the git log). Open questions and decisions still to review are in [TODO.md](./TODO.md)
(section 1).

**Rule:** every time a decision answers a question of [TODO.md](./TODO.md), or comes from a direct
user request, it is added to the section of its topic (and removed from the questions of
`TODO.md`). A decision that changes an earlier one rewrites it instead of being added next to it.

## 1. Product scope and platform

- **Built from a template** ({{DATE}}): this project was set up from version {{TEMPLATE_VERSION}} of
  [{{TEMPLATE_REPOSITORY}}](https://github.com/{{TEMPLATE_REPOSITORY}}). The template's files
  (`template/` and `.github/workflows/template-*.yml`) are not edited here: they are received by
  template updates.
