import type { CircleMarkerOptions } from 'leaflet'

/**
 * Sites the sources place only in a map square (scripts/place-grid-squares.py).
 * A filled dot says "here"; for these the map draws a hollow ring instead, and
 * the popup says how far off the true spot may be.
 */
export function approximateNote(km: number): string {
  return `Exact spot unknown, within about ${km} km`
}

export function approximateStyle(color: string): CircleMarkerOptions {
  return { color, weight: 1.2, opacity: 0.85, fillColor: color, fillOpacity: 0.06 }
}
