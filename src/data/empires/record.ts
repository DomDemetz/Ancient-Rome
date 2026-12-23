/** What the page of a state knows of it, cut into slices by vite-slices.ts. */
export interface StateRecord {
  /** its name in Cliopatria */
  n: string
  /** Wikipedia article, Wikidata item */
  wp?: string
  q?: string
  /** how large it was: from, to, square kilometers */
  z: [from: number, to: number, area: number][]
  /** its middle when it was largest */
  l: [lat: number, lng: number]
  /** capitals, by the Seshat Databank */
  c?: string
  /** the opening of its article */
  x?: string
  /** what the stories call it */
  said?: string[]
  /** battles with Rome */
  b?: [id: string, name: string, year: number, lat: number, lng: number][]
}

/** The map has a shape for every change of the borders, "parthian-empire--239":
 *  they are one state. */
export const stateKey = (shapeId: string) => shapeId.replace(/-(-?\d+)(-\d+)?$/, '')

/** Square kilometers in a year; 0 where the state was not, or was gone for a while. */
export const sizeIn = (z: StateRecord['z'], year: number): number =>
  z.find(([from, to]) => year >= from && year <= to)?.[2] ?? 0
