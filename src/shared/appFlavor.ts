/**
 * The build flavors of the app (see DECISIONS.md, "Multi-environment identification"). Shared by
 * the frontend (`src/`) and the Node-side build configs, so it must not depend on the DOM, Node
 * APIs or anything that only Vite resolves.
 */
import identity from '../../app.identity.json' with { type: 'json' }

/** `release`: built by CI; `local`: built on a developer's machine; `dev`: development run. */
export type AppFlavor = 'release' | 'local' | 'dev'

const SUFFIXES: Record<AppFlavor, string> = {
  release: '',
  local: ' - Local Build',
  dev: ' - DEV'
}

/** The name from app.identity.json, followed by the flavor's suffix. */
export function appDisplayName(flavor: AppFlavor): string {
  return `${identity.name}${SUFFIXES[flavor]}`
}

/** Name of the flavor's icon set folder, inside `src-tauri/`. */
export function appIconFolder(flavor: AppFlavor): string {
  return `icons-${flavor}`
}
