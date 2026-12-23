/**
 * Formats lat/lng coordinates to a human-readable string.
 * e.g. formatCoordinates(41.9028, 12.4964) => "41.9028°N, 12.4964°E"
 */
export function formatCoordinates(lat: number, lng: number): string {
  const latDir = lat >= 0 ? 'N' : 'S'
  const lngDir = lng >= 0 ? 'E' : 'W'
  const absLat = Math.abs(lat).toFixed(4)
  const absLng = Math.abs(lng).toFixed(4)
  return `${absLat}°${latDir}, ${absLng}°${lngDir}`
}

/**
 * Formats a year number to a human-readable string with BC/AD notation.
 * e.g. formatYear(-44) => "44 BC"
 *      formatYear(476)  => "476 AD"
 *      formatYear(0)    => "1 BC" (astronomical year 0 = 1 BC)
 */
export function formatYear(year: number): string {
  if (year < 0) {
    return `${Math.abs(year)} BC`
  }
  if (year === 0) {
    return '1 BC'
  }
  return `${year} AD`
}

/** "43 AD – 410 AD", "from 43 AD", "until 410 AD": as much as a source knows. */
export function formatSpan(from?: number | null, to?: number | null): string | undefined {
  // the atlas ends there, the Colosseum does not
  if (to && to >= 1453) to = null
  if (from && to) return from === to ? formatYear(from) : `${formatYear(from)} – ${formatYear(to)}`
  if (from) return `from ${formatYear(from)}`
  return to ? `until ${formatYear(to)}` : undefined
}

/** The distance between two places, near enough for a walk or a ride. */
export function kmBetween(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const rad = Math.PI / 180
  const x = (b.lng - a.lng) * rad * Math.cos(((a.lat + b.lat) / 2) * rad)
  return 6371 * Math.hypot(x, (b.lat - a.lat) * rad)
}
