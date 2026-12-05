# {{APP_NAME}}

{{DESCRIPTION}}

## Quickstart

Install the [latest release]({{DOCS_SITE}}guide/usage/installation.html), or run the app from its
source code: install the
[prerequisites](./docs/en/contributing/local-usage.md#prerequisites), then, from the repository
root:

```sh
make install
make run-dev
```

## Documentation

The documentation is published at <{{DOCS_SITE}}>, from the `main` branch:

- [Installation]({{DOCS_SITE}}guide/usage/installation.html)
- [Quickstart]({{DOCS_SITE}}guide/usage/quickstart.html)
- [Features]({{DOCS_SITE}}guide/features.html)
- [Contributing]({{DOCS_SITE}}contributing/)

Its sources are in [docs/en/](./docs/en/); `make docs-dev` browses them locally.

## Template

This project is built from [{{TEMPLATE_REPOSITORY}}](https://github.com/{{TEMPLATE_REPOSITORY}}).
To receive a later version of the template, commit your work, then run
`make template-update VERSION=vX.Y.Z`. See
[Using the template](./docs/en/contributing/template.md), which also says which files are the
project's.

## License

This project is licensed under the {{LICENSE}} license. See [LICENSE.md](./LICENSE.md) for the full
text.
