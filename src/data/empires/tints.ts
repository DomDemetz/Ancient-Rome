/**
 * The colors of the states: muted earth-and-mineral tints that belong to the
 * atlas's amber-on-dark identity (a hashed hue wheel read like a board game).
 * Rome's red and Constantinople's purple stay with the territory layer. Which
 * state wears which is settled in scripts/lib/tint-states.ts.
 */
export const TINTS = [
  '#b8966a', // ochre
  '#96a46b', // moss
  '#a9a25c', // mustard
  '#7c98aa', // slate blue
  '#a488b8', // dusty violet
  '#6fa89a', // verdigris
  '#b8a16a', // sand
  '#8a9679', // olive drab
  '#af8c79', // clay
  '#6b96a4', // petrol
  '#9a87a8', // heather
  '#7caa85', // sage
  '#9db0a0', // celadon
  '#87a4b8', // haze blue
  '#a8966f', // bronze
  '#79969a', // pewter
]

/** Cliopatria's memberOf is a semicolon list of parenthesized umbrellas,
 *  outermost first — "(Merovingian Empire);(Kingdom of the Franks)". The
 *  family is the outermost one; rendering the raw string leaks ");(". */
export function parseFamily(memberOf?: string): string | undefined {
  if (!memberOf) return undefined
  const first = memberOf.split(';')[0]?.replace(/[()]/g, '').trim()
  return first && first.length > 2 ? first : undefined
}

/** Vassals wear their suzerain's tint in a shade of their own (-2..2): feudal
 *  fragmentation reads as texture WITHIN a realm (France's duchies, the taifas),
 *  not as unrelated confetti beside it. */
export function tintOf(tint: number, shade: number): string {
  const n = parseInt((TINTS[tint] ?? TINTS[0]!).slice(1), 16)
  const f = (v: number) => {
    const adj = v + shade * 0.06 * (shade > 0 ? 255 - v : v)
    return Math.max(0, Math.min(255, Math.round(adj)))
  }
  const rgb = [n >> 16, (n >> 8) & 255, n & 255].map(f)
  return `#${rgb.map((v) => v.toString(16).padStart(2, '0')).join('')}`
}
