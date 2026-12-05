<script setup lang="ts">
/**
 * The application's root component. Until the navigation exists (Story NAV), it shows the first
 * page of the resolved list, and nothing when every page is hidden.
 *
 * Part of the template's frontend package, which a template update replaces. Exports the
 * component as the default.
 */
import { computed } from 'vue'
import { useAppEntries } from './appEntries'

const { pages } = useAppEntries()
const page = computed(() => pages[0])
console.debug(`[template] Showing the page: ${page.value?.id ?? 'none'}`)
</script>

<template>
  <component :is="page.component" v-if="page" />
</template>
