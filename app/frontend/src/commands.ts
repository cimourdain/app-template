/**
 * Typed wrappers of the application's commands (its plugin, in the `backend/` folder next to this
 * package), which the frontend calls through Tauri's IPC as `plugin:application|<command>`. A
 * capability grants them with the `application:default` permission.
 *
 * Exports `greet`.
 */
import { invoke } from '@tauri-apps/api/core'

/**
 * Asks the backend for a greeting; the starter screen's example command. The name is the user's
 * input: it is not logged.
 *
 * @param name - who to greet.
 * @returns the greeting.
 * @throws when the command fails or its permission is not granted.
 * @example
 * await greet('Ada') // "Hello, Ada! You've been greeted from Rust!"
 */
export async function greet(name: string): Promise<string> {
  console.debug('[application] Calling the greet command')
  return invoke<string>('plugin:application|greet', { name })
}
