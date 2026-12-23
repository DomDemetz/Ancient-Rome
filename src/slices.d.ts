/** vite-slices.ts */
declare module 'virtual:slices/*' {
  const list: Array<() => Promise<{ default: Record<string, unknown> }>>
  export default list
}
