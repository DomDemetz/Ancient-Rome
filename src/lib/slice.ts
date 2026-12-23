/** The full records are cut into this many slices, so that a page fetches a few
 *  kilobytes and not the texts of the whole atlas (vite-slices.ts). */
export const SLICES = 128

/** Which slice a record is in: a hash of its id (FNV-1a), the same at build
 *  time and in the browser. */
export function sliceOf(id: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 0x01000193)
  return (h >>> 0) % SLICES
}
