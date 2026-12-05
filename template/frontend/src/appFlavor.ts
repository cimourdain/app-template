/**
 * The build flavors of the app (see DECISIONS.md, "Multi-environment identification"). Shared by
 * the frontend and the Node-side build configs, the documentation site's included, so it must not
 * depend on the DOM, Node APIs or anything that only Vite resolves.
 *
 * Part of the template's frontend package, which a template update replaces.
 *
 * Exports the `AppFlavor` type, `appDisplayName`, `appWindowTitle` and `appIconFolder`.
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
 * appDisplayName('dev') // 'Gorfou - DEV'
 */
export function appDisplayName(flavor: AppFlavor): string {
  return `${identity.name}${SUFFIXES[flavor]}`
}

/** The identity fields the window title is made of. */
interface TitleIdentity {
  name: string
  emoji?: string
}

/**
 * Titles the app's window: the identity's emoji, when it has one, then the name and the flavor's
 * suffix. The backend applies the same rule when it creates the window
 * (`template/backend/host/src/lib.rs`).
 *
 * @param flavor - the build flavor.
 * @param fields - the identity's name and optional emoji; those of app.identity.json by default.
 * @returns the window title.
 * @example
 * appWindowTitle('dev') // '🐧 Gorfou - DEV'
 * appWindowTitle('release', { name: 'Reading List' }) // 'Reading List'
 */
export function appWindowTitle(flavor: AppFlavor, fields: TitleIdentity = identity): string {
  const title = `${fields.name}${SUFFIXES[flavor]}`
  return fields.emoji ? `${fields.emoji} ${title}` : title
}

/**
 * Names the flavor's icon set folder, inside the application folder's `resources/`., inside the application folder's `resources/`.
 *
 * @param flavor - the build flavor.
 * @returns the folder's name.
 * @example
 * appIconFolder('local') // 'icons-local'
 */
export function appIconFolder(flavor: AppFlavor): string {
  return `icons-${flavor}`
}
