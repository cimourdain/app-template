# Quickstart

A short tour of %APP_NAME%.

::: warning Most of the app is not built yet
The Home, List, Settings and About pages are planned but not available. The app currently shows
only the starter screen of its framework.
:::

## First start

No release has been published yet, so run the app from its source code. After installing the
[prerequisites](../../contributing/local-usage.md#prerequisites), from the repository root:

```sh
make install
make run-dev
```

Once there is a release, [install it](./installation.md) and start %APP_NAME% like any other app.

A single window opens. Its title is the app's name, followed by `- DEV` when run with
`make run-dev`. It shows a "Welcome to Tauri + Vue" screen: type a name and press **Greet** to get
a greeting back. There is nothing to set up.

## What is planned

None of these pages can be opened yet, and the app has no navigation between pages.

| Page                              | What it is meant for                     | Status            |
| --------------------------------- | ---------------------------------------- | ----------------- |
| [Home](./features/home.md)        | The start page, intentionally minimal    | Not yet available |
| [List](./features/list.md)        | Browsing, searching and filtering a list | Not yet available |
| [Settings](./features/general.md) | Preferences, themes and import/export    | Not yet available |
| [About](./features/about.md)      | The app's version and links              | Not yet available |

The About page is planned as an entry of the sidebar, next to Home, List and Settings.
