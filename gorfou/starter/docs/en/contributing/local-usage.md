# Local usage

The tooling is the template's. The sections below link to its documentation.

## Prerequisites

Node, pnpm, Rust and Tauri's system dependencies: see the template's
[prerequisites]({{TEMPLATE_DOCS}}contributing/local-usage.html#prerequisites). Then, from the
repository root:

```sh
make install
make run-dev
```

## Make targets

`make help` lists them. The usual ones are `make tests`, `make lint`, `make typecheck`,
`make run-dev` and `make build-docs`. See
[Make targets]({{TEMPLATE_DOCS}}contributing/local-usage.html#make-targets). The project's own
targets go in the root `Makefile`.

## Build flavors

Dev, local and release builds are told apart by their title and icon: see
[Build flavors]({{TEMPLATE_DOCS}}contributing/local-usage.html#build-flavors).

## Application icons

Edit `{{APP_FOLDER}}/resources/app-icons.toml`, run `make icons` and commit the regenerated files. See
[Application icons]({{TEMPLATE_DOCS}}contributing/local-usage.html#application-icons).
