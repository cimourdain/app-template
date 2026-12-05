/**
 * The template's own pages and settings sections, which a repository adds to, hides or replaces
 * (see `entries.ts`). Their identifiers are stable: a repository names an entry by it.
 *
 * Today the template has a single page, `home`, which is empty: the application gives it its
 * content. It has no settings section yet.
 *
 * Part of the template's frontend package, which a template update replaces.
 *
 * Exports `templatePages` and `templateSettingsSections`.
 */
import type { PageDefinition, SettingsSectionDefinition } from './entries'
import HomePage from './pages/HomePage.vue'

/** The template's pages, in the order the navigation shows them. */
export const templatePages: readonly PageDefinition[] = Object.freeze([
  { id: 'home', title: 'Home', component: HomePage }
])

/** The template's settings sections, in the order the navigation shows them. None yet. */
export const templateSettingsSections: readonly SettingsSectionDefinition[] = Object.freeze([])
