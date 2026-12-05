/**
 * The build flavors of the app (see DECISIONS.md, "Multi-environment identification"). Shared by
 * the frontend and the Node-side build configs, the documentation site's included, so it must not
 * depend on the DOM, Node APIs or anything that only Vite resolves.
 *
 * Part of the template's frontend package, which a template update replaces.
 *
 * Exports the `AppFlavor` type, `appDisplayName` and `appIconFolder`.
 */
import identity from '../../../app.identity.json' with { type: 'json' }

/** `release`: built by CI; `local`: built on a developer's machine; `dev`: development run. */
export type AppFlavor = 'release' | 'local' | 'dev'

const SUFFIXES: Record<AppFlavor, string> = {
  release: '',
  local: ' - Local Build',
  dev: ' - DEV'
}

/**
 * Names the app as a flavor shows it: the name from app.identity.json, followed by the flavor's
 * suffix.
 *
 * @param flavor - the build flavor.
 * @returns the display name.
 * @example
 * appDisplayName('dev') // 'App Template - DEV'
 */
export function appDisplayName(flavor: AppFlavor): string {
  return `${identity.name}${SUFFIXES[flavor]}`
}

/**
 * Names the flavor's icon set folder, inside the application folder's `resources/`.
 *
 * @param flavor - the build flavor.
 * @returns the folder's name.
 * @example
 * appIconFolder('local') // 'icons-local'
 */
export function appIconFolder(flavor: AppFlavor): string {
  return `icons-${flavor}`
}
