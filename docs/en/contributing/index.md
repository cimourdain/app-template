# Introduction

This section is for people who work on the code of the app, or of a project generated from this
template. The app is a [Tauri](https://tauri.app/) 2 application: a Vue 3 and TypeScript frontend
shown in the system webview, and a Rust backend. It is still at an early stage: the code is a small
starting screen, and most of the features the template aims for are planned, not built.

- [Local usage](./local-usage.md): prerequisites, `make` targets and build flavors.
- [Development workflow](./dev-workflow.md): commits, CI and releases. The page is not written yet.
  Workflows under `.github/workflows/` check commits and pull requests; the release pipeline is
  planned.
- [Application architecture](./architecture.md): the frontend and backend, Tauri commands, persisted
  data and code patterns.
- [Roadmap](./roadmap.md): where the backlog is, and ideas not yet planned.

The decisions already taken (stack, packaging, identity, licensing and more) are recorded in
[DECISIONS.md](https://github.com/%REPOSITORY%/blob/main/DECISIONS.md).
