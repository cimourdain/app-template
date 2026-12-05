# Tauri settings and window title

## Tauri configuration

The application folder's `backend/tauri.app.conf.json` and, for the `dev` and `local` flavors,
`backend/tauri.<flavor>.conf.json` are merged over the template's `tauri.conf.json`
([how](../contributing/architecture.md#tauri-configuration); the flavors are in
[Build flavors](../contributing/local-usage.md#build-flavors)).
`node gorfou/scripts/sync-identity.mjs` writes their names, identifier, update manifest's address
and icons' paths. Any other Tauri setting is the application's to add, for instance a larger
window:

```json
{
  "app": {
    "windows": [{ "label": "main", "create": false, "width": 1024, "height": 768 }]
  }
}
```

added to `app/backend/tauri.app.conf.json`. A list replaces the base's as a whole (JSON merge
patch), so the window keeps `"label": "main"` and `"create": false`, which `run()` relies on.

A setting of one flavor goes in its overlay, `app/backend/tauri.<flavor>.conf.json`, next to what
the file already holds. For instance, a wider window in development only, added to
`tauri.dev.conf.json`:

```json
{
  "app": {
    "windows": [{ "label": "main", "create": false, "width": 1600, "height": 900 }]
  }
}
```

An overlay must not set `identifier` nor `mainBinaryName`: all flavors share them, and the
identifier names the data directory. A test of the template checks it.

## Window title

The optional `emoji` field of `app.identity.json` goes before the display name
in the window title only: the product, package, binary and file names never hold it, and
`sync-identity` writes it into no file. `gorfou/backend/host/build.rs` passes it to the Rust
code, which titles the window when it creates it; `appWindowTitle()` of
`gorfou/frontend/src/appFlavor.ts` gives the same title in TypeScript. Without the field, the
title is the display name alone. It is a string without spaces. For instance, with this in
`app.identity.json`:

```json
{
  "name": "Reading List",
  "emoji": "📚"
}
```

(the other fields unchanged), `make run-dev` titles the window `📚 Reading List - DEV`, and a
release build `📚 Reading List`. No other command is needed. In TypeScript, for instance in a
file of `app/frontend/src/`:

```ts
import { appWindowTitle } from '@template/frontend/appFlavor'

appWindowTitle('dev') // '📚 Reading List - DEV'
```
