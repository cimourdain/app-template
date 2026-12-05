/**
 * The types of what Vite resolves in the frontend: the template's package, its entry point and the
 * application folder's package, such as their SVG and Vue imports. Exports nothing.
 */
/// <reference types="vite/client" />

declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  // The usual Vue shim: the component's props, emits and data are unknown here.
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type, @typescript-eslint/no-explicit-any
  const component: DefineComponent<{}, {}, any>
  export default component
}
