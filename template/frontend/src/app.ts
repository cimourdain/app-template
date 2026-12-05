/**
 * Starts the application: resolves its pages and settings sections from the template's and the
 * repository's customization, creates the Vue application with the template's shell, and gives
 * every component the resolved lists, which `useAppEntries` reads.
 *
 * Part of the template's frontend package, which a template update replaces.
 *
 * Exports the `StartedApp` type, `createTemplateApp` and `startApp`.
 */
import { createApp, type App } from 'vue'
import { APP_ENTRIES, type AppEntries } from './appEntries'
import { resolveEntries, type AppCustomization } from './entries'
import { templatePages, templateSettingsSections } from './templateEntries'
import TemplateShell from './TemplateShell.vue'

/** The application created by `createTemplateApp`, with the lists it shows. */
export interface StartedApp extends AppEntries {
  /** The Vue application, not mounted. */
  app: App
}

/**
 * Creates the application from the template's lists and the repository's customization, without
 * mounting it.
 *
 * @param customization - what the repository adds, hides or replaces.
 * @returns the Vue application and the lists it shows.
 * @throws {AppEntryError} when the customization can't be applied, such as one naming an unknown
 * identifier.
 * @example
 * const { app, pages } = createTemplateApp({ pages: { hide: ['home'] } })
 */
export function createTemplateApp(customization: AppCustomization = {}): StartedApp {
  console.debug('[template] Creating the application')
  const entries: AppEntries = Object.freeze({
    pages: Object.freeze(resolveEntries('page', templatePages, customization.pages)),
    settingsSections: Object.freeze(
      resolveEntries('settings section', templateSettingsSections, customization.settingsSections)
    )
  })
  const app = createApp(TemplateShell)
  app.provide(APP_ENTRIES, entries)
  return { app, ...entries }
}

/**
 * Creates the application and mounts it on the page: what the entry point, `src/main.ts`, calls.
 *
 * @param customization - what the repository adds, hides or replaces.
 * @param selector - the element the application is mounted on.
 * @returns the mounted application and the lists it shows.
 * @throws {AppEntryError} when the customization can't be applied, after logging it.
 * @example
 * startApp({ pages: { add: [{ id: 'reports', title: 'Reports', component: ReportsPage }] } })
 */
export function startApp(customization: AppCustomization = {}, selector = '#app'): StartedApp {
  try {
    const started = createTemplateApp(customization)
    started.app.mount(selector)
    console.info(`[template] The application started with ${started.pages.length} page(s)`)
    return started
  } catch (error) {
    console.error('[template] The application could not start:', error)
    throw error
  }
}
